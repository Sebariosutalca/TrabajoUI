// dashboard.js - Vista que aparece despues de un login correcto (RIU 2)

iniciarVista(function (sesion) {
  document.getElementById("bienvenida").textContent = "Bienvenido " + sesion.nombre;

  const atajos = document.getElementById("atajos");
  const resumen = document.getElementById("resumen");
  const pedidos = Datos.pedidos();
  const productos = Datos.productos();
  const pendientes = pedidos.filter(p => !p.procesamiento).length;

  if (sesion.rol === "admin") {
    document.getElementById("perfil-texto").textContent = "Perfil administrador: gestión de productos y procesamiento de pedidos.";
    atajos.innerHTML =
      '<a class="atajo" href="productos.html"><strong>Productos</strong>Ingresar, editar y eliminar productos y su stock.</a>' +
      '<a class="atajo" href="procesamiento.html"><strong>Procesamiento de Pedido</strong>Dar visto bueno y enviar pedidos a Producción o Bodega.</a>';

    const habilitados = productos.filter(p => p.estado === "Habilitado").length;
    resumen.innerHTML =
      '<div class="atajo"><strong>' + habilitados + "</strong>Productos habilitados</div>" +
      '<div class="atajo"><strong>' + (productos.length - habilitados) + "</strong>Productos deshabilitados</div>" +
      '<div class="atajo"><strong>' + pendientes + "</strong>Pedidos por procesar</div>";
  } else {
    document.getElementById("perfil-texto").textContent = "Perfil usuario: ingreso y seguimiento de pedidos.";
    atajos.innerHTML =
      '<a class="atajo" href="pedidos.html"><strong>Pedidos</strong>Registrar un nuevo pedido de cliente.</a>' +
      '<a class="atajo" href="pedidos-ingresados.html"><strong>Pedidos Ingresados</strong>Revisar, editar o eliminar pedidos registrados.</a>';

    let montoTotal = 0;
    pedidos.forEach(p => { montoTotal += p.total; });
    resumen.innerHTML =
      '<div class="atajo"><strong>' + pedidos.length + "</strong>Pedidos ingresados</div>" +
      '<div class="atajo"><strong>' + pendientes + "</strong>Pendientes de proceso</div>" +
      '<div class="atajo"><strong>' + aCLP(montoTotal) + "</strong>Monto total pedidos</div>";
  }

  // si viene redirigido por intentar entrar a una vista de otro perfil (RIU 10)
  if (location.search.indexOf("denegado") !== -1) {
    history.replaceState(null, "", "dashboard.html");
    Modal.alerta("Acceso denegado",
      "<p>Su perfil <strong>" + sesion.rol + "</strong> no tiene permiso para acceder a esa vista.</p>", "error");
  }
});
