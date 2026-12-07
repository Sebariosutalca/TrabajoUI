// login.js - Vista Index / Home (RIU 2)

iniciarVista(function () {
  const form = document.getElementById("form-login");
  const campoUsuario = document.getElementById("usuario");
  const campoClave = document.getElementById("clave");
  const mensaje = document.getElementById("mensaje-login");

  function mostrarMensaje(texto) {
    mensaje.textContent = texto;
    mensaje.hidden = false;
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    mensaje.hidden = true;
    campoUsuario.classList.remove("is-invalid");
    campoClave.classList.remove("is-invalid");

    const usuario = campoUsuario.value.trim();
    const clave = campoClave.value;

    if (usuario === "" || clave === "") {
      if (usuario === "") campoUsuario.classList.add("is-invalid");
      if (clave === "") campoClave.classList.add("is-invalid");
      mostrarMensaje("Debe ingresar usuario y contraseña.");
      return;
    }
    if (!/^[A-Za-z0-9._-]+$/.test(usuario)) {
      campoUsuario.classList.add("is-invalid");
      mostrarMensaje("El usuario solo admite caracteres alfanuméricos.");
      return;
    }

    const resultado = Sesion.iniciar(usuario, clave);
    if (resultado.ok) {
      location.replace("dashboard.html");
      return;
    }

    if (resultado.motivo === "no_existe") {
      campoUsuario.classList.add("is-invalid");
      mostrarMensaje("El usuario ingresado no existe en la base de datos del sistema.");
    } else if (resultado.motivo === "clave") {
      campoClave.classList.add("is-invalid");
      campoClave.value = "";
      mostrarMensaje("Contraseña incorrecta. Le quedan " + resultado.restantes + " intento(s) antes de bloquear la cuenta.");
    } else if (resultado.motivo === "bloqueado_ahora") {
      campoClave.value = "";
      await Modal.alerta("Cuenta bloqueada",
        "<p>Se registraron <strong>3 intentos fallidos</strong>. Su cuenta de usuario ha sido <strong>bloqueada</strong>.</p>" +
        "<p>Contacte al administrador del sistema.</p>", "error");
    } else if (resultado.motivo === "bloqueado") {
      campoClave.value = "";
      await Modal.alerta("Cuenta bloqueada",
        "<p>Esta cuenta se encuentra <strong>bloqueada</strong> por intentos fallidos. Contacte al administrador del sistema.</p>", "error");
    }
  });

  // Para la demo: vuelve todo a los datos iniciales y desbloquea las cuentas
  document.getElementById("btn-restablecer").addEventListener("click", async function () {
    const ok = await Modal.confirmar("Restablecer datos",
      "<p>Se eliminarán los pedidos, los cambios en productos y los bloqueos de cuentas.</p>", "Restablecer");
    if (ok) {
      Datos.inicializar(true);
      await Modal.alerta("Datos restablecidos", "<p>Los datos de demostración fueron restaurados.</p>");
    }
  });
});
