// pedidos-ingresados.js - Vista Pedidos Ingresados (RIU 5)

iniciarVista(function () {
  const tbody = document.getElementById("tabla-pedidos");

  function cargarTabla() {
    const pedidos = Datos.pedidos();
    if (pedidos.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="tabla-vacia">Aún no hay pedidos ingresados. <a href="pedidos.html">Ingresar un pedido</a></td></tr>';
      return;
    }
    let html = "";
    pedidos.forEach(function (p) {
      const etiqueta = p.procesamiento ? ' <span class="estado estado--ok">Procesado</span>' : "";
      html += "<tr>" +
        '<td class="col-check"><input type="checkbox" value="' + p.numero + '" aria-label="Seleccionar pedido ' + p.numero + '"></td>' +
        "<td>" + p.numero + etiqueta + "</td>" +
        "<td>" + escaparHTML(p.nombre) + "</td>" +
        "<td>" + escaparHTML(p.correo) + "</td>" +
        "<td>" + escaparHTML(p.telefono) + "</td>" +
        '<td class="num">' + aCLP(p.total) + "</td>" +
        "</tr>";
    });
    tbody.innerHTML = html;
  }

  activarSeleccionUnica(tbody);

  // antes de editar o eliminar hay que marcar una fila
  function pedirSeleccion(accion) {
    const seleccion = obtenerSeleccion(tbody);
    if (!seleccion) {
      Modal.alerta("Seleccione un pedido", "<p>Debe seleccionar una fila de la tabla antes de " + accion + ".</p>", "advertencia");
    }
    return seleccion;
  }

  document.getElementById("btn-editar").addEventListener("click", function () {
    const seleccion = pedirSeleccion("editar");
    if (seleccion) location.href = "pedidos.html?editar=" + seleccion;
  });

  document.getElementById("btn-eliminar").addEventListener("click", async function () {
    const seleccion = pedirSeleccion("eliminar");
    if (!seleccion) return;

    const pedido = Datos.pedido(seleccion);
    if (pedido.procesamiento) {
      Modal.alerta("Pedido procesado",
        "<p>El pedido N° " + pedido.numero + " ya fue procesado por administración y no puede eliminarse.</p>", "advertencia");
      return;
    }

    const ok = await Modal.confirmar("Confirmar eliminación",
      "<p>¿Está seguro de eliminar el pedido <strong>N° " + pedido.numero + "</strong> de " + escaparHTML(pedido.nombre) +
      " por " + aCLP(pedido.total) + "?</p><p>Esta acción no se puede deshacer.</p>", "Sí, eliminar", "error");

    if (ok) {
      Datos.eliminarPedido(seleccion);
      cargarTabla();
      Modal.alerta("Pedido eliminado", "<p>El pedido N° " + seleccion + " fue eliminado y su stock fue devuelto.</p>");
    }
  });

  cargarTabla();
});
