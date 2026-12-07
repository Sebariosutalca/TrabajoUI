// buscador.js
// Selector desplegable con buscador para el campo Producto (RIU 4).
// Muestra resultados desde 3 letras y busca las letras seguidas en cualquier parte
// del nombre, ej: "tal" encuentra "Tallarines" y "Tallo de apio".

const MIN_LETRAS = 3;
let contadorBuscadores = 0;

// celda: donde se dibuja el buscador
// obtenerOpciones: funcion que devuelve la lista de productos disponibles
// alSeleccionar: se llama con el producto elegido (o null si se borra)
function crearBuscador(celda, obtenerOpciones, alSeleccionar) {
  contadorBuscadores++;
  const idLista = "lista-productos-" + contadorBuscadores;

  celda.classList.add("buscador");
  celda.innerHTML =
    '<input type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="' + idLista + '"' +
    ' aria-label="Producto" placeholder="Buscar producto..." maxlength="255" autocomplete="off">' +
    '<ul class="buscador__lista" id="' + idLista + '" role="listbox" hidden></ul>';

  const input = celda.querySelector("input");
  const lista = celda.querySelector("ul");
  let seleccionado = null;
  let posicionActiva = -1;

  function mostrarLista(visible) {
    lista.hidden = !visible;
    input.setAttribute("aria-expanded", visible);
  }

  // marca en el nombre la parte que coincide con lo escrito
  function resaltar(nombre, buscado) {
    const pos = normalizar(nombre).indexOf(buscado);
    if (pos < 0) return escaparHTML(nombre);
    return escaparHTML(nombre.slice(0, pos)) +
      "<mark>" + escaparHTML(nombre.slice(pos, pos + buscado.length)) + "</mark>" +
      escaparHTML(nombre.slice(pos + buscado.length));
  }

  function filtrar() {
    const texto = input.value.trim();
    posicionActiva = -1;

    if (texto.length < MIN_LETRAS) {
      lista.innerHTML = texto.length > 0 ? '<li class="sin-resultados">Escriba al menos 3 letras...</li>' : "";
      mostrarLista(texto.length > 0);
      return;
    }

    const buscado = normalizar(texto);
    const encontrados = obtenerOpciones().filter(p => normalizar(p.nombre).includes(buscado));

    if (encontrados.length === 0) {
      lista.innerHTML = '<li class="sin-resultados">Sin coincidencias disponibles para "' + escaparHTML(texto) + '"</li>';
    } else {
      lista.innerHTML = encontrados.map(function (p, i) {
        return '<li role="option" id="' + idLista + "-" + i + '" data-numero="' + p.numero + '">' +
          "<span>" + resaltar(p.nombre, buscado) + "</span><small>" + (p.detalle || "") + "</small></li>";
      }).join("");
    }
    mostrarLista(true);
  }

  function elegir(numero) {
    const producto = obtenerOpciones().find(p => p.numero === numero);
    if (!producto) return;
    seleccionado = producto;
    input.value = producto.nombre;
    mostrarLista(false);
    alSeleccionar(producto);
  }

  input.addEventListener("input", function () {
    // si cambia el texto despues de elegir, se pierde la seleccion
    if (seleccionado) {
      seleccionado = null;
      alSeleccionar(null);
    }
    filtrar();
  });

  // navegacion con flechas, Enter y Esc
  input.addEventListener("keydown", function (e) {
    const items = lista.querySelectorAll("li[data-numero]");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (items.length === 0) return;
      e.preventDefault();
      const paso = e.key === "ArrowDown" ? 1 : -1;
      posicionActiva = (posicionActiva + paso + items.length) % items.length;
      items.forEach((li, i) => li.classList.toggle("activo", i === posicionActiva));
      input.setAttribute("aria-activedescendant", items[posicionActiva].id);
      items[posicionActiva].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && !lista.hidden && posicionActiva >= 0) {
      e.preventDefault();
      elegir(Number(items[posicionActiva].dataset.numero));
    } else if (e.key === "Escape") {
      mostrarLista(false);
    }
  });

  input.addEventListener("blur", function () {
    setTimeout(function () { mostrarLista(false); }, 150);
  });

  lista.addEventListener("mousedown", function (e) {
    const item = e.target.closest("li[data-numero]");
    if (item) {
      e.preventDefault();
      elegir(Number(item.dataset.numero));
    }
  });

  return {
    input: input,
    // para cargar un producto ya elegido (modo edicion)
    establecer(producto) {
      seleccionado = producto;
      input.value = producto ? producto.nombre : "";
    }
  };
}
