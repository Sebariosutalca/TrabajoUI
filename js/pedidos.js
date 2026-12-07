// pedidos.js - Vista Pedidos (RIU 4). Tambien se usa para editar un pedido (RIU 5)

iniciarVista(async function (sesion) {
  const FILAS_INICIALES = 5;
  const FILAS_PARA_SCROLL = 10;
  const CANTIDAD_MAXIMA = 100;
  const CAMPOS = ["nombre", "run", "telefono", "correo", "direccion"];
  const ETIQUETAS = {
    nombre: "Nombre completo",
    run: "RUN",
    telefono: "Teléfono",
    correo: "Correo electrónico",
    direccion: "Dirección"
  };

  const form = document.getElementById("form-pedido");
  const cuerpoTabla = document.getElementById("detalle-cuerpo");
  const contenedorTabla = document.getElementById("contenedor-detalle");
  const campoTotal = document.getElementById("total");
  const filas = []; // cada fila guarda sus inputs y el producto elegido

  // ---------- modo edicion: pedidos.html?editar=N ----------
  const parametros = new URLSearchParams(location.search);
  const numeroEditar = parametros.get("editar");
  let pedidoOriginal = null;

  if (numeroEditar !== null) {
    pedidoOriginal = Datos.pedido(numeroEditar);
    if (!pedidoOriginal) {
      await Modal.alerta("Pedido no encontrado", "<p>El pedido solicitado no existe.</p>", "error");
      location.replace("pedidos-ingresados.html");
      return;
    }
    if (pedidoOriginal.procesamiento) {
      await Modal.alerta("Pedido ya procesado",
        "<p>El pedido N° " + pedidoOriginal.numero + " ya fue procesado por administración y no puede modificarse.</p>", "advertencia");
      location.replace("pedidos-ingresados.html");
      return;
    }
    document.getElementById("titulo-pedido").textContent = "Editar pedido N° " + pedidoOriginal.numero;
    document.getElementById("btn-enviar").textContent = "Guardar cambios";
  }

  // Al editar, el stock que ya tenia reservado el pedido tambien cuenta como disponible
  function cantidadEnPedidoOriginal(numeroProducto) {
    if (!pedidoOriginal) return 0;
    const linea = pedidoOriginal.detalle.find(d => d.producto === numeroProducto);
    return linea ? linea.cantidad : 0;
  }
  function stockDisponible(producto) {
    return producto.cantidad + cantidadEnPedidoOriginal(producto.numero);
  }

  // Productos que puede elegir una fila: habilitados, con stock y que no esten en otra fila
  function productosParaFila(fila) {
    const usados = filas.filter(f => f !== fila && f.producto).map(f => f.producto.numero);
    return Datos.productos()
      .filter(p => (p.estado === "Habilitado" || cantidadEnPedidoOriginal(p.numero) > 0) && stockDisponible(p) > 0)
      .filter(p => usados.indexOf(p.numero) === -1)
      .map(function (p) {
        p.detalle = aCLP(p.valor) + " · stock " + stockDisponible(p);
        return p;
      });
  }

  // ---------- filas de la tabla Detalle pedido ----------
  function crearFila(lineaGuardada) {
    const tr = document.createElement("tr");
    tr.innerHTML =
      '<td class="col-cant"><input type="number" min="1" max="100" step="1" aria-label="Cantidad" inputmode="numeric"></td>' +
      '<td class="celda-producto"></td>' +
      '<td class="col-valor"><input type="text" aria-label="Valor unitario" disabled style="text-align:right"></td>' +
      '<td class="col-valor"><input type="text" aria-label="Valor venta" disabled style="text-align:right"></td>';

    const fila = {
      tr: tr,
      cantidad: tr.querySelector('input[aria-label="Cantidad"]'),
      valorUnitario: tr.querySelector('input[aria-label="Valor unitario"]'),
      valorVenta: tr.querySelector('input[aria-label="Valor venta"]'),
      producto: null
    };

    fila.buscador = crearBuscador(tr.querySelector(".celda-producto"),
      function () { return productosParaFila(fila); },
      function (productoElegido) {
        fila.producto = productoElegido;
        fila.buscador.input.classList.remove("is-invalid");
        calcularTotales();
      });

    fila.cantidad.addEventListener("input", function () {
      // solo numeros enteros y maximo 100
      fila.cantidad.value = fila.cantidad.value.replace(/[^\d]/g, "");
      if (Number(fila.cantidad.value) > CANTIDAD_MAXIMA) fila.cantidad.value = CANTIDAD_MAXIMA;
      fila.cantidad.classList.remove("is-invalid");
      calcularTotales();
    });

    if (lineaGuardada) {
      fila.producto = Datos.producto(lineaGuardada.producto);
      fila.cantidad.value = lineaGuardada.cantidad;
      fila.buscador.establecer(fila.producto);
    }

    filas.push(fila);
    cuerpoTabla.appendChild(tr);
    revisarScroll();
    return fila;
  }

  function filaVacia(fila) {
    return !fila.producto && fila.cantidad.value === "" && fila.buscador.input.value.trim() === "";
  }

  // con mas de 10 filas la tabla queda con scroll
  function revisarScroll() {
    contenedorTabla.classList.toggle("con-scroll", filas.length > FILAS_PARA_SCROLL);
  }

  // Valor venta = cantidad * valor unitario, y el total suma todas las filas
  function calcularTotales() {
    let total = 0;
    filas.forEach(function (fila) {
      const cantidad = Number(fila.cantidad.value);
      if (fila.producto) {
        fila.valorUnitario.value = aCLP(fila.producto.valor);
        if (cantidad > 0) {
          const venta = cantidad * fila.producto.valor;
          fila.valorVenta.value = aCLP(venta);
          total += venta;
        } else {
          fila.valorVenta.value = "";
        }
      } else {
        fila.valorUnitario.value = "";
        fila.valorVenta.value = "";
      }
    });
    campoTotal.value = aCLP(total);
  }

  document.getElementById("btn-agregar-fila").addEventListener("click", function () {
    crearFila().cantidad.focus();
  });

  // Solo se eliminan filas vacias y siempre debe quedar al menos una en blanco
  document.getElementById("btn-eliminar-fila").addEventListener("click", function () {
    const vacias = filas.filter(filaVacia);
    if (vacias.length <= 1) {
      Modal.alerta("No se puede eliminar",
        "<p>Debe quedar como mínimo una fila en blanco y las filas con productos ingresados no se eliminan.</p>", "advertencia");
      return;
    }
    const ultima = vacias[vacias.length - 1];
    ultima.tr.remove();
    filas.splice(filas.indexOf(ultima), 1);
    revisarScroll();
  });

  // ---------- boton Borrar ----------
  function limpiarFormulario() {
    form.reset();
    CAMPOS.forEach(function (campo) {
      document.getElementById(campo).classList.remove("is-invalid");
      document.querySelector('[data-error="' + campo + '"]').textContent = "";
    });
    filas.forEach(f => f.tr.remove());
    filas.length = 0;
    for (let i = 0; i < FILAS_INICIALES; i++) crearFila();
    calcularTotales();
  }

  document.getElementById("btn-borrar").addEventListener("click", async function () {
    const ok = await Modal.confirmar("Borrar formulario",
      "<p>¿Desea borrar todos los datos ingresados en el formulario?</p>", "Sí, borrar");
    if (ok) limpiarFormulario();
  });

  // ---------- validacion de los campos del cliente ----------
  function validarCampo(campo) {
    const input = document.getElementById(campo);
    const error = Validar[campo](input.value);
    input.classList.toggle("is-invalid", error !== "");
    document.querySelector('[data-error="' + campo + '"]').textContent = error;
    return error;
  }

  CAMPOS.forEach(function (campo) {
    document.getElementById(campo).addEventListener("blur", function () { validarCampo(campo); });
  });
  document.getElementById("run").addEventListener("input", function (e) {
    e.target.value = e.target.value.toUpperCase(); // la K siempre en mayuscula
  });
  document.getElementById("nombre").addEventListener("input", function (e) {
    e.target.value = e.target.value.replace(/[0-9]/g, "");
  });
  document.getElementById("telefono").addEventListener("input", function (e) {
    // solo numeros y un + al inicio
    e.target.value = e.target.value.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
  });

  // ---------- boton Enviar ----------
  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const errores = [];

    CAMPOS.forEach(function (campo) {
      const error = validarCampo(campo);
      if (error) errores.push("<strong>" + ETIQUETAS[campo] + ":</strong> " + error);
    });

    const detalle = [];
    let filasConError = 0;

    filas.forEach(function (fila, i) {
      fila.cantidad.classList.remove("is-invalid");
      fila.buscador.input.classList.remove("is-invalid");
      if (filaVacia(fila)) return;

      const cantidad = Number(fila.cantidad.value);
      const numeroFila = "<strong>Fila " + (i + 1) + ":</strong> ";
      let filaOk = true;

      if (!fila.producto) {
        fila.buscador.input.classList.add("is-invalid");
        errores.push(numeroFila + "seleccione un producto de la lista.");
        filaOk = false;
      }
      if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > CANTIDAD_MAXIMA) {
        fila.cantidad.classList.add("is-invalid");
        errores.push(numeroFila + "la cantidad debe ser un entero entre 1 y 100.");
        filaOk = false;
      } else if (fila.producto) {
        const disponible = stockDisponible(Datos.producto(fila.producto.numero));
        if (cantidad > disponible) {
          fila.cantidad.classList.add("is-invalid");
          errores.push(numeroFila + 'stock insuficiente de "' + escaparHTML(fila.producto.nombre) + '" (disponible: ' + disponible + ").");
          filaOk = false;
        }
      }

      if (filaOk) {
        detalle.push({
          producto: fila.producto.numero,
          nombre: fila.producto.nombre,
          cantidad: cantidad,
          valorUnitario: fila.producto.valor,
          valorVenta: cantidad * fila.producto.valor
        });
      } else {
        filasConError++;
      }
    });

    if (detalle.length === 0 && filasConError === 0) {
      errores.push("<strong>Detalle pedido:</strong> debe ingresar al menos un producto con su cantidad.");
      filas[0].cantidad.classList.add("is-invalid");
      filas[0].buscador.input.classList.add("is-invalid");
    }

    if (errores.length > 0) {
      await Modal.alerta("Error en el formulario",
        "<p>Revise los campos destacados en rojo:</p><ul><li>" + errores.join("</li><li>") + "</li></ul>", "error");
      const primerError = form.querySelector(".is-invalid");
      if (primerError) primerError.focus();
      return;
    }

    let total = 0;
    detalle.forEach(d => { total += d.valorVenta; });

    const datos = {
      nombre: document.getElementById("nombre").value.trim(),
      run: document.getElementById("run").value.trim(),
      telefono: document.getElementById("telefono").value.trim(),
      correo: document.getElementById("correo").value.trim(),
      direccion: document.getElementById("direccion").value.trim(),
      detalle: detalle,
      total: total,
      usuario: sesion.usuario
    };

    const numero = Datos.guardarPedido(datos, pedidoOriginal ? pedidoOriginal.numero : null);
    const titulo = pedidoOriginal ? "Pedido actualizado" : "Pedido ingresado";
    const accion = pedidoOriginal ? "actualizó" : "registró";
    await Modal.alerta(titulo, "<p>El pedido <strong>N° " + numero + "</strong> por un total de <strong>" +
      aCLP(total) + "</strong> se " + accion + " correctamente.</p>");
    location.href = "pedidos-ingresados.html";
  });

  // ---------- carga inicial ----------
  if (pedidoOriginal) {
    CAMPOS.forEach(campo => { document.getElementById(campo).value = pedidoOriginal[campo]; });
    pedidoOriginal.detalle.forEach(linea => crearFila(linea));
    for (let i = pedidoOriginal.detalle.length; i < FILAS_INICIALES; i++) crearFila();
    if (!filas.some(filaVacia)) crearFila();
  } else {
    for (let i = 0; i < FILAS_INICIALES; i++) crearFila();
  }
  calcularTotales();
});
