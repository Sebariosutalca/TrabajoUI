// procesamiento.js - Vista Procesamiento de Pedido en 2 pasos (RIU 7)

iniciarVista(function (sesion) {
  const tbody = document.getElementById("tabla-proceso");
  const selectVB = document.getElementById("sel-vb");
  const selectEnviar = document.getElementById("sel-enviar");
  const botonAceptar = document.getElementById("btn-aceptar");
  let pedidoActual = null;

  const clasesVB = { Si: "estado--ok", No: "estado--no", Pendiente: "estado--pend" };

  function textoVB(vb) {
    return vb === "Si" ? "Sí" : vb;
  }

  // Paso 1: listado de pedidos
  function cargarListado() {
    const pedidos = Datos.pedidos();
    if (pedidos.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="tabla-vacia">No hay pedidos ingresados para procesar.</td></tr>';
      return;
    }
    let html = "";
    pedidos.forEach(function (p) {
      const pr = p.procesamiento;
      const vb = pr
        ? '<span class="estado ' + clasesVB[pr.vb] + '">' + textoVB(pr.vb) + "</span>"
        : '<span class="estado estado--pend">Sin procesar</span>';
      html += "<tr>" +
        '<td class="col-check"><input type="checkbox" value="' + p.numero + '" aria-label="Seleccionar pedido ' + p.numero + '"></td>' +
        "<td>" + p.numero + "</td>" +
        "<td>" + escaparHTML(p.nombre) + "</td>" +
        "<td>" + escaparHTML(p.correo) + "</td>" +
        "<td>" + escaparHTML(p.telefono) + "</td>" +
        '<td class="num">' + aCLP(p.total) + "</td>" +
        "<td>" + vb + "</td>" +
        "<td>" + (pr ? pr.destino : "-") + "</td>" +
        "</tr>";
    });
    tbody.innerHTML = html;
  }

  function irAlPaso(paso) {
    document.getElementById("paso1").hidden = paso !== 1;
    document.getElementById("paso2").hidden = paso !== 2;
    document.getElementById("indicador-paso1").classList.toggle("paso--activo", paso === 1);
    document.getElementById("indicador-paso2").classList.toggle("paso--activo", paso === 2);
    window.scrollTo(0, 0);
  }

  activarSeleccionUnica(tbody);

  // Paso 1 -> Paso 2
  document.getElementById("btn-procesar").addEventListener("click", function () {
    const seleccion = obtenerSeleccion(tbody);
    if (!seleccion) {
      Modal.alerta("Seleccione un pedido", '<p>Debe seleccionar una fila del listado antes de "Procesar".</p>', "advertencia");
      return;
    }

    pedidoActual = Datos.pedido(seleccion);
    ["nombre", "run", "telefono", "correo", "direccion"].forEach(function (campo) {
      document.getElementById("ro-" + campo).value = pedidoActual[campo];
    });

    let filasDetalle = "";
    pedidoActual.detalle.forEach(function (d) {
      filasDetalle += '<tr><td class="num">' + d.cantidad + "</td><td>" + escaparHTML(d.nombre) + "</td>" +
        '<td class="num">' + aCLP(d.valorUnitario) + '</td><td class="num">' + aCLP(d.valorVenta) + "</td></tr>";
    });
    document.getElementById("ro-detalle").innerHTML = filasDetalle;
    document.getElementById("ro-total").value = aCLP(pedidoActual.total);
    document.getElementById("titulo-paso2").textContent = "Visto bueno del pedido N° " + pedidoActual.numero;

    // si ya estaba procesado se muestran los valores guardados
    const pr = pedidoActual.procesamiento;
    selectVB.value = pr ? pr.vb : "";
    selectEnviar.value = pr ? pr.destino : "";
    actualizarSelectores();
    irAlPaso(2);
  });

  // Enviar queda deshabilitado hasta elegir V.B. y Aceptar hasta completar los dos
  function actualizarSelectores() {
    selectEnviar.disabled = selectVB.value === "";
    if (selectVB.value === "") selectEnviar.value = "";
    botonAceptar.disabled = selectVB.value === "" || selectEnviar.value === "";
  }
  selectVB.addEventListener("change", actualizarSelectores);
  selectEnviar.addEventListener("change", actualizarSelectores);

  document.getElementById("btn-volver").addEventListener("click", function () {
    pedidoActual = null;
    cargarListado();
    irAlPaso(1);
  });

  botonAceptar.addEventListener("click", async function () {
    if (selectVB.value === "" || selectEnviar.value === "") return;
    Datos.procesarPedido(pedidoActual.numero, selectVB.value, selectEnviar.value, sesion.usuario);
    await Modal.alerta("Pedido procesado",
      "<p>El pedido <strong>N° " + pedidoActual.numero + "</strong> quedó con V.B. <strong>" + textoVB(selectVB.value) +
      "</strong> y fue enviado a <strong>" + selectEnviar.value + "</strong>.</p>");
    pedidoActual = null;
    cargarListado();
    irAlPaso(1);
  });

  cargarListado();
});
