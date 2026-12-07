// plantilla.js
// Arma el HEAD y el FOOT, que son iguales en todas las vistas (RIU 1).
// El menu cambia segun el perfil del usuario (RIU 8 y 9)

const menus = {
  publico: [
    { id: "home", texto: "Home", href: "index.html" }
  ],
  admin: [
    { id: "home", texto: "Home", href: "dashboard.html" },
    { id: "productos", texto: "Productos", href: "productos.html" },
    { id: "procesamiento", texto: "Procesamiento de Pedido", href: "procesamiento.html" }
  ],
  user: [
    { id: "home", texto: "Home", href: "dashboard.html" },
    { id: "pedidos", texto: "Pedidos", href: "pedidos.html" },
    { id: "ingresados", texto: "Pedidos Ingresados", href: "pedidos-ingresados.html" }
  ]
};

function opcionesMenu() {
  const sesion = Sesion.actual();
  return sesion ? menus[sesion.rol] : menus.publico;
}

function dibujarHead() {
  const sesion = Sesion.actual();
  const vistaActual = document.body.dataset.vista;

  let itemsMenu = "";
  opcionesMenu().forEach(function (op) {
    const activo = op.id === vistaActual ? ' aria-current="page"' : "";
    itemsMenu += '<li><a href="' + op.href + '"' + activo + ">" + op.texto + "</a></li>";
  });

  let datosSesion = "";
  if (sesion) {
    datosSesion =
      '<span class="head__usuario"><strong>' + escaparHTML(sesion.nombre) + "</strong> " +
      '<span class="etiqueta-rol">· ' + sesion.rol + "</span></span>" +
      '<button type="button" class="btn btn--logout" id="btn-logout">Cerrar sesión</button>';
  }

  const head = document.createElement("header");
  head.className = "head";
  head.innerHTML =
    '<div class="head__barra-superior">' +
      '<div class="head__barra-interna">' +
        '<a class="head__logo" href="' + (sesion ? "dashboard.html" : "index.html") + '" aria-label="Nexo Supermercados, ir a Home">' +
          '<span class="head__logo-marca" aria-hidden="true">N</span>' +
          '<span class="head__logo-texto">Nexo Supermercados</span>' +
        "</a>" +
        '<div class="head__sesion">' + datosSesion +
          '<button type="button" class="menu__toggle" aria-label="Abrir menú" aria-expanded="false">☰</button>' +
        "</div>" +
      "</div>" +
    "</div>" +
    '<nav class="menu" aria-label="Menú principal"><ul class="menu__lista">' + itemsMenu + "</ul></nav>";

  document.body.prepend(head);

  // boton del menu en celular
  const botonMenu = head.querySelector(".menu__toggle");
  botonMenu.addEventListener("click", function () {
    const nav = head.querySelector(".menu");
    const abierto = nav.classList.toggle("abierto");
    botonMenu.setAttribute("aria-expanded", abierto);
  });

  const botonLogout = head.querySelector("#btn-logout");
  if (botonLogout) {
    botonLogout.addEventListener("click", function () {
      Sesion.cerrar();
    });
  }
}

function dibujarFoot() {
  let enlaces = "";
  opcionesMenu().forEach(function (op) {
    enlaces += '<li><a href="' + op.href + '">' + op.texto + "</a></li>";
  });

  const foot = document.createElement("footer");
  foot.className = "foot";
  foot.innerHTML =
    '<div class="foot__contenido">' +
      "<section><h2>Navegación</h2><ul>" + enlaces + "</ul></section>" +
      "<section><h2>Nexo Supermercados SpA</h2><ul>" +
        "<li>Av. San Miguel 3456, Talca, Región del Maule</li>" +
        '<li>Teléfono: <a href="tel:+56712345678">+56 71 234 5678</a></li>' +
        '<li><a href="mailto:contacto@nexosupermercados.cl">contacto@nexosupermercados.cl</a></li>' +
      "</ul></section>" +
      "<section><h2>Síguenos</h2><ul>" +
        '<li><a href="https://www.facebook.com/" target="_blank" rel="noopener">Facebook</a></li>' +
        '<li><a href="https://www.instagram.com/" target="_blank" rel="noopener">Instagram</a></li>' +
        '<li><a href="https://x.com/" target="_blank" rel="noopener">X</a></li>' +
      "</ul></section>" +
    "</div>" +
    '<div class="foot__copy">© 2026 Nexo Supermercados SpA. Todos los derechos reservados.</div>';

  document.body.appendChild(foot);
}

// Todas las vistas llaman a esta funcion. Si la sesion no corresponde, se redirige y no se ejecuta nada mas
function iniciarVista(logicaDeLaVista) {
  document.addEventListener("DOMContentLoaded", function () {
    if (!Sesion.proteger()) return;
    dibujarHead();
    dibujarFoot();
    document.body.classList.remove("cargando");
    logicaDeLaVista(Sesion.actual());
  });
}
