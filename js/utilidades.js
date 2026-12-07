// utilidades.js
// Funciones que se usan en varias vistas: formato de pesos, validaciones, modales y seleccion de filas

// Formato peso chileno, ej: 2970 -> "$2.970"
function aCLP(numero) {
  return "$" + Math.round(Number(numero) || 0).toLocaleString("es-CL");
}

// Quita tildes y pasa a minuscula (para el buscador)
function normalizar(texto) {
  return String(texto).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Evita que se inserte HTML cuando mostramos texto ingresado por el usuario
function escaparHTML(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ---------------- Validaciones del formulario de pedidos (RIU 4) ----------------
// Cada funcion devuelve "" si esta bien, o el mensaje de error

const Validar = {
  nombre(valor) {
    valor = valor.trim();
    if (valor === "") return "El nombre completo es obligatorio.";
    if (valor.length > 255) return "Máximo 255 caracteres.";
    if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]+$/.test(valor)) return "Solo se permiten letras y espacios.";
    return "";
  },

  run(valor) {
    valor = valor.trim();
    if (valor === "") return "El RUN es obligatorio.";
    if (valor.length > 255) return "Máximo 255 caracteres.";
    if (!/^\d{1,2}\.\d{3}\.\d{3}-[\dK]$/.test(valor)) {
      return "Formato inválido. Ejemplo: 12.345.678-K (K en mayúscula).";
    }
    const partes = valor.replace(/\./g, "").split("-");
    if (calcularDV(partes[0]) !== partes[1]) return "El dígito verificador no corresponde al RUN.";
    return "";
  },

  // + codigo de pais + numero. Dejamos minimo 8 digitos para aceptar numeros de otros paises
  telefono(valor) {
    valor = valor.trim();
    if (valor === "") return "El teléfono es obligatorio.";
    if (!/^\+\d{8,12}$/.test(valor)) return "Formato: + código país y número, máx. 12 dígitos. Ej: +56987654321";
    return "";
  },

  correo(valor) {
    valor = valor.trim();
    if (valor === "") return "El correo electrónico es obligatorio.";
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(valor)) {
      return "Formato: nombre@dominio.cl";
    }
    return "";
  },

  direccion(valor) {
    valor = valor.trim();
    if (valor === "") return "La dirección es obligatoria.";
    if (valor.length > 255) return "Máximo 255 caracteres.";
    return "";
  }
};

// Digito verificador con modulo 11
function calcularDV(cuerpo) {
  let suma = 0;
  let multiplo = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * multiplo;
    multiplo = multiplo === 7 ? 2 : multiplo + 1;
  }
  const resto = 11 - (suma % 11);
  if (resto === 11) return "0";
  if (resto === 10) return "K";
  return String(resto);
}

// ---------------- Modales ----------------
// Usamos la etiqueta <dialog>. Las funciones devuelven una promesa
// para poder esperar la respuesta con await (true = acepto, false = cancelo)

function abrirModal(titulo, contenidoHTML, tipo, botones) {
  return new Promise(function (resolver) {
    const modal = document.createElement("dialog");
    modal.className = "modal modal--" + tipo;
    modal.innerHTML =
      '<div class="modal__cabecera">' + escaparHTML(titulo) + "</div>" +
      '<div class="modal__cuerpo">' + contenidoHTML + "</div>" +
      '<div class="modal__pie"></div>';

    const pie = modal.querySelector(".modal__pie");
    botones.forEach(function (b) {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "btn " + b.clase;
      boton.textContent = b.texto;
      boton.addEventListener("click", function () {
        modal.close(b.valor ? "si" : "no");
      });
      pie.appendChild(boton);
    });

    // si cierran con Esc cuenta como cancelar
    modal.addEventListener("cancel", function () {
      modal.returnValue = "no";
    });
    modal.addEventListener("close", function () {
      resolver(modal.returnValue === "si");
      modal.remove();
    });

    document.body.appendChild(modal);
    modal.showModal();
    pie.lastElementChild.focus();
  });
}

const Modal = {
  alerta(titulo, html, tipo) {
    return abrirModal(titulo, html, tipo || "info", [
      { texto: "Aceptar", clase: "btn--primario", valor: true }
    ]);
  },
  confirmar(titulo, html, textoBoton, tipo) {
    tipo = tipo || "advertencia";
    return abrirModal(titulo, html, tipo, [
      { texto: "Cancelar", clase: "btn--secundario", valor: false },
      { texto: textoBoton || "Sí, confirmar", clase: tipo === "error" ? "btn--peligro" : "btn--primario", valor: true }
    ]);
  }
};

// ---------------- Seleccion de una sola fila (RIU 5, 6 y 7) ----------------

function activarSeleccionUnica(tbody) {
  tbody.addEventListener("change", function (e) {
    if (!e.target.matches('input[type="checkbox"]')) return;

    // si marca otra fila, desmarcamos la anterior
    if (e.target.checked) {
      tbody.querySelectorAll('input[type="checkbox"]').forEach(function (check) {
        if (check !== e.target) check.checked = false;
      });
    }
    tbody.querySelectorAll("tr").forEach(function (fila) {
      const check = fila.querySelector('input[type="checkbox"]');
      fila.classList.toggle("seleccionada", check !== null && check.checked);
    });
  });
}

function obtenerSeleccion(tbody) {
  const marcado = tbody.querySelector('input[type="checkbox"]:checked');
  return marcado ? marcado.value : null;
}
