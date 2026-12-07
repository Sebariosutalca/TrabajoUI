// productos.js - Vista Productos (RIU 6) y eliminar producto (RIU 6.3)

iniciarVista(function () {
  const tbody = document.getElementById("tabla-productos");

  function cargarTabla() {
    const productos = Datos.productos();
    if (productos.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="tabla-vacia">No hay productos registrados.</td></tr>';
      return;
    }
    let html = "";
    productos.forEach(function (p) {
      const claseEstado = p.estado === "Habilitado" ? "estado--ok" : "estado--no";
      html += "<tr>" +
        '<td class="col-check"><input type="checkbox" value="' + p.numero + '" aria-label="Seleccionar producto ' + p.numero + '"></td>' +
        "<td>" + p.numero + "</td>" +
        "<td>" + escaparHTML(p.nombre) + "</td>" +
        '<td class="num">' + p.cantidad + "</td>" +
        '<td class="num">' + aCLP(p.valor) + "</td>" +
        '<td><span class="estado ' + claseEstado + '">' + p.estado + "</span></td>" +
        "</tr>";
    });
    tbody.innerHTML = html;
  }

  activarSeleccionUnica(tbody);

  function pedirSeleccion(accion) {
    const seleccion = obtenerSeleccion(tbody);
    if (!seleccion) {
      Modal.alerta("Seleccione un producto", "<p>Debe seleccionar una fila de la tabla antes de " + accion + ".</p>", "advertencia");
    }
    return seleccion;
  }

  document.getElementById("btn-ingresar").addEventListener("click", function () {
    location.href = "producto-form.html";
  });

  document.getElementById("btn-editar").addEventListener("click", function () {
    const seleccion = pedirSeleccion("editar");
    if (seleccion) location.href = "producto-form.html?id=" + seleccion;
  });

  document.getElementById("btn-eliminar").addEventListener("click", async function () {
    const seleccion = pedirSeleccion("eliminar");
    if (!seleccion) return;

    const producto = Datos.producto(seleccion);
    // si ya se uso en pedidos no se borra, para no perder el historial
    if (Datos.productoEnUso(producto.numero) || producto.usadoHistorico) {
      Modal.alerta("No se puede eliminar",
        "<p>El producto <strong>" + escaparHTML(producto.nombre) + "</strong> está o estuvo asociado a pedidos, por eso se conserva en el historial.</p>", "advertencia");
      return;
    }

    const ok = await Modal.confirmar("Confirmar eliminación",
      "<p>¿Está seguro de eliminar el producto <strong>N° " + producto.numero + " - " + escaparHTML(producto.nombre) +
      "</strong>?</p><p>Esta acción no se puede deshacer.</p>", "Sí, eliminar", "error");

    if (ok) {
      Datos.eliminarProducto(seleccion);
      cargarTabla();
      Modal.alerta("Producto eliminado", "<p>El producto N° " + seleccion + " fue eliminado.</p>");
    }
  });

  cargarTabla();
});
