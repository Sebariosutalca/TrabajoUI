// producto-form.js - Ingresar producto (RIU 6.1) y Editar producto (RIU 6.2)
// Es el mismo formulario: si viene ?id=N en la URL se cargan los datos para editar

iniciarVista(async function () {
  const form = document.getElementById("form-producto");
  const campoNumero = document.getElementById("numero");
  const campoNombre = document.getElementById("nombre");
  const campoCantidad = document.getElementById("cantidad");
  const campoValor = document.getElementById("valor");
  const selectEstado = document.getElementById("estado");
  const opcionDeshabilitado = selectEstado.querySelector('option[value="Deshabilitado"]');

  const id = new URLSearchParams(location.search).get("id");
  let original = null;
  let enUso = false;
  let valorBloqueado = false;

  if (id !== null) {
    original = Datos.producto(id);
    if (!original) {
      await Modal.alerta("Producto no encontrado", "<p>El producto solicitado no existe.</p>", "error");
      location.replace("productos.html");
      return;
    }
    document.title = "Editar Producto | Nexo Supermercados - Gestión de Pedidos";
    document.getElementById("titulo-form").textContent = "Editar Producto N° " + original.numero;
    document.getElementById("subtitulo-form").textContent = "Modifique los datos del producto seleccionado.";
    campoNumero.readOnly = true;

    enUso = Datos.productoEnUso(original.numero);
    // el valor solo se puede cambiar si el producto no esta deshabilitado
    // y nunca se ha usado en pedidos (ni en el historial)
    valorBloqueado = original.estado === "Deshabilitado" || enUso || original.usadoHistorico;
  }

  function aplicarReglas() {
    const cantidadCero = campoCantidad.value !== "" && Number(campoCantidad.value) === 0;
    const ayudaEstado = document.getElementById("ayuda-estado");

    // no se puede deshabilitar un producto que esta en uso en pedidos
    opcionDeshabilitado.disabled = enUso && !cantidadCero;

    if (cantidadCero) {
      selectEstado.value = "Deshabilitado";
      selectEstado.disabled = true;
      ayudaEstado.textContent = "Cantidad 0: el producto queda deshabilitado automáticamente.";
    } else {
      selectEstado.disabled = false;
      if (enUso && selectEstado.value === "Deshabilitado") selectEstado.value = "Habilitado";
      ayudaEstado.textContent = enUso ? "No se puede deshabilitar: el producto está siendo usado en pedidos." : "";
    }

    campoValor.readOnly = valorBloqueado;
    let ayudaValor = "";
    if (valorBloqueado) {
      ayudaValor = original.estado === "Deshabilitado"
        ? "Valor bloqueado: el producto está deshabilitado."
        : "Valor bloqueado: el producto fue usado en pedidos (vigentes o en el historial).";
    }
    document.getElementById("ayuda-valor").textContent = ayudaValor;
  }

  function cargarDatos() {
    if (original) {
      campoNumero.value = original.numero;
      campoNombre.value = original.nombre;
      campoCantidad.value = original.cantidad;
      campoValor.value = original.valor;
      selectEstado.value = original.estado;
    } else {
      campoNumero.value = Datos.siguienteNumeroProducto();
      selectEstado.value = "Habilitado";
    }
    aplicarReglas();
  }

  campoCantidad.addEventListener("input", aplicarReglas);

  function marcarError(campo, mensaje) {
    document.getElementById(campo).classList.toggle("is-invalid", mensaje !== "");
    document.querySelector('[data-error="' + campo + '"]').textContent = mensaje;
  }

  function validar() {
    const errores = [];
    const numero = Number(campoNumero.value);
    const cantidad = Number(campoCantidad.value);
    const valor = Number(campoValor.value);
    const nombre = campoNombre.value.trim();
    const otros = Datos.productos().filter(p => !original || p.numero !== original.numero);

    let errNumero = "";
    if (campoNumero.value === "" || !Number.isInteger(numero) || numero < 1) errNumero = "Ingrese un número entero mayor a 0.";
    else if (otros.some(p => p.numero === numero)) errNumero = "Ya existe un producto con ese número.";

    let errNombre = "";
    if (nombre === "") errNombre = "El nombre es obligatorio.";
    else if (otros.some(p => normalizar(p.nombre) === normalizar(nombre))) errNombre = "Ya existe un producto con ese nombre.";

    let errCantidad = "";
    if (campoCantidad.value === "" || !Number.isInteger(cantidad) || cantidad < 0) errCantidad = "Ingrese una cantidad entera mayor o igual a 0.";

    let errValor = "";
    if (campoValor.value === "" || !Number.isInteger(valor) || valor < 1) errValor = "Ingrese un valor entero mayor a 0.";

    marcarError("numero", errNumero);
    marcarError("nombre", errNombre);
    marcarError("cantidad", errCantidad);
    marcarError("valor", errValor);

    if (errNumero) errores.push("<strong>Producto Número:</strong> " + errNumero);
    if (errNombre) errores.push("<strong>Nombre:</strong> " + errNombre);
    if (errCantidad) errores.push("<strong>Cantidad:</strong> " + errCantidad);
    if (errValor) errores.push("<strong>Valor:</strong> " + errValor);
    return errores;
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const errores = validar();
    if (errores.length > 0) {
      await Modal.alerta("Error en el formulario",
        "<p>Revise los campos destacados:</p><ul><li>" + errores.join("</li><li>") + "</li></ul>", "error");
      return;
    }

    const producto = {
      numero: Number(campoNumero.value),
      nombre: campoNombre.value.trim(),
      cantidad: Number(campoCantidad.value),
      valor: valorBloqueado ? original.valor : Number(campoValor.value),
      estado: selectEstado.value
    };
    // por si alguien modifica el HTML desde el navegador
    if (enUso && producto.estado === "Deshabilitado" && producto.cantidad > 0) producto.estado = "Habilitado";

    Datos.guardarProducto(producto, original ? original.numero : null);
    const guardado = Datos.producto(producto.numero);
    await Modal.alerta(original ? "Producto actualizado" : "Producto ingresado",
      "<p>El producto <strong>" + escaparHTML(guardado.nombre) + "</strong> se guardó correctamente con estado <strong>" +
      guardado.estado + "</strong>.</p>");
    location.href = "productos.html";
  });

  document.getElementById("btn-borrar").addEventListener("click", async function () {
    const ok = await Modal.confirmar("Borrar formulario", "<p>¿Desea borrar los datos ingresados en el formulario?</p>", "Sí, borrar");
    if (!ok) return;
    ["numero", "nombre", "cantidad", "valor"].forEach(c => marcarError(c, ""));
    if (!original) campoNumero.value = "";
    campoNombre.value = "";
    campoCantidad.value = "";
    if (!valorBloqueado) campoValor.value = "";
    aplicarReglas();
  });

  document.getElementById("btn-volver").addEventListener("click", async function () {
    const ok = await Modal.confirmar("Volver a Productos", "<p>Los cambios no guardados se perderán. ¿Desea volver?</p>", "Sí, volver");
    if (ok) location.href = "productos.html";
  });

  cargarDatos();
});
