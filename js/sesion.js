// sesion.js
// Login, bloqueo por intentos y control de acceso segun el perfil (RIU 2, 3, 8, 9 y 10)

const MAX_INTENTOS = 3;

const Sesion = {
  actual() {
    try {
      return JSON.parse(sessionStorage.getItem("nx_sesion"));
    } catch (e) {
      return null;
    }
  },

  // Devuelve un objeto con ok y el motivo cuando falla
  iniciar(usuario, clave) {
    if (usuario.trim() === "" || clave === "") return { ok: false, motivo: "vacio" };

    const u = Datos.buscarUsuario(usuario);
    if (!u) return { ok: false, motivo: "no_existe" };
    if (u.bloqueado) return { ok: false, motivo: "bloqueado" };

    if (u.clave !== clave) {
      const intentos = Datos.sumarIntento(u.usuario);
      if (intentos >= MAX_INTENTOS) {
        Datos.bloquearUsuario(u.usuario);
        return { ok: false, motivo: "bloqueado_ahora" };
      }
      return { ok: false, motivo: "clave", restantes: MAX_INTENTOS - intentos };
    }

    Datos.reiniciarIntentos(u.usuario);
    sessionStorage.setItem("nx_sesion", JSON.stringify({ usuario: u.usuario, nombre: u.nombre, rol: u.rol }));
    return { ok: true };
  },

  cerrar() {
    sessionStorage.removeItem("nx_sesion");
    location.replace("index.html");
  },

  // Cada pagina indica en el body quien puede entrar: data-acceso="publico", "sesion", "admin" o "user".
  // Se revisa antes de mostrar la vista, asi aunque escriban la URL a mano no pueden entrar (RIU 10)
  proteger() {
    const acceso = document.body.dataset.acceso || "sesion";
    const sesion = this.actual();

    if (acceso === "publico") {
      if (sesion) {
        location.replace("dashboard.html");
        return false;
      }
      return true;
    }

    if (!sesion) {
      location.replace("index.html");
      return false;
    }

    if ((acceso === "admin" || acceso === "user") && sesion.rol !== acceso) {
      location.replace("dashboard.html?denegado=1");
      return false;
    }
    return true;
  }
};
