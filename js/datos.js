// datos.js
// Aqui se guardan los datos del sistema en localStorage (simula la base de datos)

const VERSION_DATOS = "1.0";

const usuariosIniciales = [
  { usuario: "mfuentes", clave: "Nexo2026", nombre: "Matías Fuentes", rol: "admin", bloqueado: false },
  { usuario: "crojas", clave: "Nexo2026", nombre: "Camila Rojas", rol: "user", bloqueado: false },
  { usuario: "pvaldes", clave: "Nexo2026", nombre: "Pedro Valdés", rol: "user", bloqueado: false }
];

// numero, nombre, cantidad, valor
const productosIniciales = [
  [1, "Tallarines 400 g", 80, 990],
  [2, "Tallo de apio (unidad)", 40, 650],
  [3, "Tallo de perejil (atado)", 35, 500],
  [4, "Tallo de brócoli (unidad)", 30, 1290],
  [5, "Arroz grado 1 1 kg", 120, 1490],
  [6, "Aceite maravilla 1 L", 60, 2690],
  [7, "Leche entera 1 L", 150, 1090],
  [8, "Pan molde integral", 45, 2190],
  [9, "Huevos docena", 70, 3290],
  [10, "Azúcar 1 kg", 90, 1190],
  [11, "Café molido 250 g", 25, 4590],
  [12, "Detergente líquido 3 L", 20, 7990],
  [13, "Manzana Fuji 1 kg", 55, 1590],
  [14, "Tomate 1 kg", 0, 1390],   // queda deshabilitado porque no tiene stock
  [15, "Yogur natural 1 kg", 18, 2490]
];

function leerDatos(clave, valorPorDefecto) {
  const texto = localStorage.getItem(clave);
  if (texto === null) return valorPorDefecto;
  try {
    return JSON.parse(texto);
  } catch (e) {
    return valorPorDefecto;
  }
}

function guardarDatos(clave, valor) {
  localStorage.setItem(clave, JSON.stringify(valor));
}

// Carga los datos de prueba la primera vez (o cuando se restablecen)
function cargarDatosIniciales(forzar) {
  if (!forzar && leerDatos("nx_version", null) === VERSION_DATOS) return;

  const productos = productosIniciales.map(function (p) {
    return {
      numero: p[0],
      nombre: p[1],
      cantidad: p[2],
      valor: p[3],
      estado: p[2] > 0 ? "Habilitado" : "Deshabilitado",
      usadoHistorico: false
    };
  });

  guardarDatos("nx_usuarios", usuariosIniciales);
  guardarDatos("nx_intentos", {});
  guardarDatos("nx_productos", productos);
  guardarDatos("nx_pedidos", []);
  guardarDatos("nx_contador_pedidos", 0);
  guardarDatos("nx_version", VERSION_DATOS);
}

const Datos = {
  inicializar: cargarDatosIniciales,

  // ---- usuarios ----
  usuarios() {
    return leerDatos("nx_usuarios", []);
  },
  buscarUsuario(nombreUsuario) {
    const buscado = nombreUsuario.trim().toLowerCase();
    return this.usuarios().find(u => u.usuario.toLowerCase() === buscado);
  },
  bloquearUsuario(nombreUsuario) {
    const lista = this.usuarios();
    lista.forEach(u => {
      if (u.usuario === nombreUsuario) u.bloqueado = true;
    });
    guardarDatos("nx_usuarios", lista);
  },
  sumarIntento(nombreUsuario) {
    const intentos = leerDatos("nx_intentos", {});
    intentos[nombreUsuario] = (intentos[nombreUsuario] || 0) + 1;
    guardarDatos("nx_intentos", intentos);
    return intentos[nombreUsuario];
  },
  reiniciarIntentos(nombreUsuario) {
    const intentos = leerDatos("nx_intentos", {});
    delete intentos[nombreUsuario];
    guardarDatos("nx_intentos", intentos);
  },

  // ---- productos ----
  productos() {
    return leerDatos("nx_productos", []);
  },
  producto(numero) {
    return this.productos().find(p => p.numero === Number(numero));
  },
  guardarProducto(producto, numeroOriginal) {
    // si la cantidad queda en 0 el producto se deshabilita solo (RIU 6)
    if (producto.cantidad <= 0) {
      producto.cantidad = 0;
      producto.estado = "Deshabilitado";
    }
    const lista = this.productos();
    const numeroBuscado = numeroOriginal != null ? Number(numeroOriginal) : producto.numero;
    const pos = lista.findIndex(p => p.numero === numeroBuscado);

    if (pos >= 0) {
      lista[pos] = Object.assign(lista[pos], producto);
    } else {
      producto.usadoHistorico = false;
      lista.push(producto);
    }
    lista.sort((a, b) => a.numero - b.numero);
    guardarDatos("nx_productos", lista);
  },
  eliminarProducto(numero) {
    const lista = this.productos().filter(p => p.numero !== Number(numero));
    guardarDatos("nx_productos", lista);
  },
  siguienteNumeroProducto() {
    let mayor = 0;
    this.productos().forEach(p => {
      if (p.numero > mayor) mayor = p.numero;
    });
    return mayor + 1;
  },
  // un producto esta "en uso" si aparece en algun pedido guardado
  productoEnUso(numero) {
    return this.pedidos().some(ped => ped.detalle.some(d => d.producto === Number(numero)));
  },

  // ---- pedidos ----
  pedidos() {
    return leerDatos("nx_pedidos", []);
  },
  pedido(numero) {
    return this.pedidos().find(p => p.numero === Number(numero));
  },

  // devuelve el stock del detalle anterior y descuenta el del detalle nuevo
  ajustarStock(detalleAnterior, detalleNuevo) {
    const lista = this.productos();

    detalleAnterior.forEach(d => {
      const prod = lista.find(p => p.numero === d.producto);
      if (prod) prod.cantidad += d.cantidad;
    });
    detalleNuevo.forEach(d => {
      const prod = lista.find(p => p.numero === d.producto);
      if (prod) {
        prod.cantidad -= d.cantidad;
        prod.usadoHistorico = true;
      }
    });
    lista.forEach(prod => {
      if (prod.cantidad <= 0) {
        prod.cantidad = 0;
        prod.estado = "Deshabilitado";
      }
    });
    guardarDatos("nx_productos", lista);
  },

  guardarPedido(datos, numeroEditar) {
    const lista = this.pedidos();

    if (numeroEditar != null) {
      const pos = lista.findIndex(p => p.numero === Number(numeroEditar));
      this.ajustarStock(lista[pos].detalle, datos.detalle);
      lista[pos] = Object.assign(lista[pos], datos);
      lista[pos].modificado = new Date().toISOString();
      guardarDatos("nx_pedidos", lista);
      return lista[pos].numero;
    }

    const numero = leerDatos("nx_contador_pedidos", 0) + 1;
    guardarDatos("nx_contador_pedidos", numero);
    this.ajustarStock([], datos.detalle);

    datos.numero = numero;
    datos.creado = new Date().toISOString();
    datos.procesamiento = null;
    lista.push(datos);
    guardarDatos("nx_pedidos", lista);
    return numero;
  },

  eliminarPedido(numero) {
    const lista = this.pedidos();
    const pedido = lista.find(p => p.numero === Number(numero));
    if (pedido) this.ajustarStock(pedido.detalle, []);
    guardarDatos("nx_pedidos", lista.filter(p => p.numero !== Number(numero)));
  },

  procesarPedido(numero, vb, destino, admin) {
    const lista = this.pedidos();
    const pedido = lista.find(p => p.numero === Number(numero));
    pedido.procesamiento = { vb: vb, destino: destino, admin: admin, fecha: new Date().toISOString() };
    guardarDatos("nx_pedidos", lista);
  }
};

cargarDatosIniciales(false);
