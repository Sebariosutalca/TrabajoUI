# Plan de pruebas del sistema de pedidos (Playwright)
# Uso: python pruebas/pruebas.py carpeta_capturas
# Hay que tener el sitio corriendo en http://localhost:8765
import json, sys, os
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:8765/")
CAP = sys.argv[1] if len(sys.argv) > 1 else "capturas"
os.makedirs(CAP, exist_ok=True)
resultados = []
errores_consola = []


def caso(cid, riu, tipo, clase, desc, esperado, fn):
    try:
        obtenido, ok = fn()
    except Exception as e:  # noqa
        obtenido, ok = f"EXCEPCIÓN: {e}", False
    resultados.append(dict(id=cid, riu=riu, tipo=tipo, clase=clase, desc=desc,
                           esperado=esperado, obtenido=obtenido, ok=ok))
    print(("OK  " if ok else "FAIL"), cid, desc, "->", obtenido)


with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1280, "height": 860}, locale="es-CL")
    pg = ctx.new_page()
    pg.on("console", lambda m: errores_consola.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errores_consola.append(str(e)))

    def ir(url):
        pg.goto(BASE + url)
        pg.wait_for_load_state("networkidle")

    def login(u, c):
        ir("index.html")
        pg.fill("#usuario", u)
        pg.fill("#clave", c)
        pg.click("#btn-ingresar")
        pg.wait_for_load_state("networkidle")

    def cerrar_modal():
        pg.click("dialog.modal .modal__pie .btn:last-child")

    def logout():
        pg.click("#btn-logout")
        pg.wait_for_load_state("networkidle")

    def shot(nombre, full=False):
        if full:
            pg.evaluate("window.scrollTo(0,0)"); pg.wait_for_timeout(150)
        pg.screenshot(path=f"{CAP}/{nombre}.png", full_page=full)

    ir("index.html")
    pg.evaluate("localStorage.clear(); sessionStorage.clear();")
    ir("index.html")
    shot("01_login")

    # ---------- RIU 1 / 2 ----------
    def t():
        login("noexiste", "x")
        txt = pg.inner_text("#mensaje-login")
        shot("02_usuario_no_existe")
        return txt, "no existe" in txt
    caso("CP-01", "RIU 2", "Validación", "Negativo", "Login con usuario inexistente",
         "Mensaje: el usuario no existe en la base de datos", t)

    def t():
        login("pvaldes", "mala1"); login("pvaldes", "mala2")
        txt = pg.inner_text("#mensaje-login")
        login("pvaldes", "mala3")
        pg.wait_for_selector("dialog.modal")
        titulo = pg.inner_text("dialog.modal .modal__cabecera")
        shot("03_cuenta_bloqueada")
        cerrar_modal()
        return f"2° intento: '{txt[:45]}…'; 3° intento: modal '{titulo}'", "Cuenta bloqueada" in titulo and "1 intento" in txt
    caso("CP-02", "RIU 2", "Validación", "Límite", "Tres contraseñas incorrectas seguidas",
         "Al 3° intento la cuenta se bloquea con mensaje modal", t)

    def t():
        login("pvaldes", "Nexo2026")
        pg.wait_for_selector("dialog.modal")
        titulo = pg.inner_text("dialog.modal .modal__cabecera")
        cerrar_modal()
        return f"Modal: {titulo}; URL: {pg.url.split('/')[-1]}", "bloqueada" in titulo and "index" in pg.url
    caso("CP-03", "RIU 2", "Validación", "Negativo", "Cuenta bloqueada intenta ingresar con clave correcta",
         "No ingresa; modal de cuenta bloqueada", t)

    def t():
        login("", "")
        txt = pg.inner_text("#mensaje-login")
        return txt, "Debe ingresar" in txt
    caso("CP-04", "RIU 2", "Validación", "Negativo", "Login con campos vacíos",
         "Mensaje de campos obligatorios y campos destacados", t)

    def t():
        login("crojas", "Nexo2026")
        bienvenida = pg.inner_text("#bienvenida")
        menu = pg.locator(".menu__lista a").all_inner_texts()
        logout_vis = pg.is_visible("#btn-logout")
        shot("04_dashboard_user")
        return f"'{bienvenida}'; menú={menu}; logout visible={logout_vis}", \
            bienvenida.startswith("Bienvenido") and menu == ["Home", "Pedidos", "Pedidos Ingresados"] and logout_vis
    caso("CP-05", "RIU 2, 9", "Verificación", "Positivo", "Login perfil user",
         "Dashboard 'Bienvenido Usuario…', menú Home/Pedidos/Pedidos Ingresados, botón logout", t)

    def t():
        heads = set(); foots = set()
        for v in ["dashboard.html", "pedidos.html", "pedidos-ingresados.html"]:
            ir(v)
            heads.add(pg.inner_html(".head__barra-superior"))
            foots.add(pg.inner_text(".foot"))
        logo = pg.is_visible(".head__logo-marca")
        primera = pg.locator(".menu__lista a").first.inner_text()
        return f"HEAD distintos={len(heads)}, FOOT distintos={len(foots)}, logo={logo}, 1ª opción={primera}", \
            len(heads) == 1 and len(foots) == 1 and logo and primera == "Home"
    caso("CP-06", "RIU 1", "Verificación", "Positivo", "HEAD y FOOT idénticos entre vistas",
         "Logo arriba a la izquierda, menú con Home primero, FOOT con enlaces, copyright y redes", t)

    # ---------- RIU 10 (user → admin) ----------
    def t():
        ir("productos.html")
        pg.wait_for_selector("dialog.modal")
        titulo = pg.inner_text("dialog.modal .modal__cabecera")
        shot("05_acceso_denegado")
        cerrar_modal()
        ir("procesamiento.html")
        url2 = pg.url
        pg.wait_for_selector("dialog.modal"); cerrar_modal()
        return f"productos.html → {titulo}; procesamiento.html → {url2.split('/')[-1]}", \
            titulo == "Acceso denegado" and "dashboard" in url2
    caso("CP-07", "RIU 10", "Verificación", "Negativo", "User escribe en la URL una vista de admin",
         "Redirección al dashboard con modal 'Acceso denegado'", t)

    # ---------- RIU 4 ----------
    def t():
        ir("pedidos.html")
        filas = pg.locator("#detalle-cuerpo tr").count()
        cols = pg.locator(".detalle-tabla thead th").count()
        deshab = pg.locator("#detalle-cuerpo tr:first-child input:disabled").count()
        shot("06_pedidos_vacio", full=True)
        return f"{filas} filas, {cols} columnas, {deshab} columnas deshabilitadas por fila", filas >= 5 and cols == 4 and deshab == 2
    caso("CP-08", "RIU 4", "Verificación", "Positivo", "Estructura de la tabla Detalle pedido",
         "≥5 filas, 4 columnas, 2 deshabilitadas (valor unitario y venta)", t)

    def t():
        pg.click("#btn-enviar")
        pg.wait_for_selector("dialog.modal")
        titulo = pg.inner_text("dialog.modal .modal__cabecera")
        cerrar_modal()
        inval = pg.locator(".is-invalid").count()
        shot("07_pedido_campos_vacios", full=True)
        return f"Modal '{titulo}', {inval} campos destacados", titulo == "Error en el formulario" and inval >= 5
    caso("CP-09", "RIU 4", "Validación", "Negativo", "Enviar formulario vacío",
         "Modal de error y campos no completados destacados en rojo", t)

    def t():
        pg.fill("#nombre", "Juan Soto"); pg.fill("#run", "12.345.678-9")
        pg.fill("#telefono", "987654321"); pg.fill("#correo", "juan@correo")
        pg.fill("#direccion", "2 Norte 100, Talca")
        pg.click("#btn-enviar"); pg.wait_for_selector("dialog.modal")
        cuerpo = pg.inner_text("dialog.modal .modal__cuerpo")
        cerrar_modal()
        ok = "dígito verificador" in cuerpo and "Teléfono" in cuerpo and "Correo" in cuerpo
        return "Detecta: DV de RUN, formato teléfono y correo", ok
    caso("CP-10", "RIU 4", "Validación", "Negativo", "RUN con DV erróneo, teléfono sin +56, correo sin extensión",
         "Se rechazan los tres formatos con mensaje específico", t)

    def t():
        pg.fill("#run", "12345678-5"); pg.click("#nombre")
        e1 = pg.inner_text("[data-error=run]")
        pg.fill("#run", "12.345.678-5"); pg.click("#nombre")
        e2 = pg.inner_text("[data-error=run]")
        pg.fill("#run", "5.555.555-k"); v = pg.input_value("#run")
        return f"sin puntos → '{e1[:30]}…'; correcto → '{e2}'; 'k' se convierte a '{v[-1]}'", bool(e1) and e2 == "" and v.endswith("K")
    caso("CP-11", "RIU 4", "Validación", "Límite", "Formato del RUN (puntos, guion, K mayúscula)",
         "Rechaza sin puntos, acepta 12.345.678-5 y pasa k a K", t)

    def t():
        inp = pg.locator("#detalle-cuerpo tr:nth-child(1) .buscador input")
        inp.fill("ta")
        txt2 = pg.inner_text("#detalle-cuerpo tr:nth-child(1) .buscador__lista")
        inp.fill("tal")
        pg.wait_for_timeout(100)
        res = pg.locator("#detalle-cuerpo tr:nth-child(1) .buscador__lista li[data-numero]").all_inner_texts()
        shot("08_buscador_tal")
        nombres = [r.split("\n")[0] for r in res]
        return f"2 letras: '{txt2.strip()}'; 3 letras 'tal': {nombres}", \
            "al menos 3" in txt2 and len(nombres) == 4 and all("tal" in n.lower() for n in nombres)
    caso("CP-12", "RIU 4", "Verificación", "Límite", "Buscador de productos con 2 y 3 letras",
         "Con 2 letras no busca; con 'tal' muestra Tallarines y Tallos (apio, perejil, brócoli)", t)

    def t():
        inp = pg.locator("#detalle-cuerpo tr:nth-child(1) .buscador input")
        inp.fill("tom"); pg.wait_for_timeout(100)
        txt = pg.inner_text("#detalle-cuerpo tr:nth-child(1) .buscador__lista")
        return txt.strip(), "Sin coincidencias" in txt
    caso("CP-13", "RIU 4, 6", "Validación", "Negativo", "Producto con cantidad 0 (Tomate) en el buscador",
         "No aparece en el selector (deshabilitado automáticamente)", t)

    def t():
        inp = pg.locator("#detalle-cuerpo tr:nth-child(1) .buscador input")
        inp.fill("tal"); pg.click("#detalle-cuerpo tr:nth-child(1) li[data-numero='1']")
        pg.fill("#detalle-cuerpo tr:nth-child(1) input[type=number]", "3")
        inp2 = pg.locator("#detalle-cuerpo tr:nth-child(2) .buscador input")
        inp2.fill("lec"); pg.click("#detalle-cuerpo tr:nth-child(2) li[data-numero]")
        pg.fill("#detalle-cuerpo tr:nth-child(2) input[type=number]", "2")
        unit = pg.input_value("#detalle-cuerpo tr:nth-child(1) td:nth-child(3) input")
        venta = pg.input_value("#detalle-cuerpo tr:nth-child(1) td:nth-child(4) input")
        total = pg.input_value("#total")
        shot("09_calculo_clp", full=True)
        return f"Unitario {unit}, venta {venta}, total {total}", \
            venta.replace("\xa0", " ") in ("$2.970", "$ 2.970") and total.replace("\xa0", " ") in ("$5.150", "$ 5.150")
    caso("CP-14", "RIU 4", "Verificación", "Positivo", "Cálculo automático en CLP (3 × $990 + 2 × $1.090)",
         "Valor venta $2.970 y Total $5.150", t)

    def t():
        c = pg.locator("#detalle-cuerpo tr:nth-child(3) input[type=number]")
        c.fill("150")
        v = c.input_value()
        c.fill("")
        return f"Ingresado 150 → queda {v}", v == "100"
    caso("CP-15", "RIU 4", "Validación", "Límite", "Cantidad mayor a 100",
         "El campo no permite superar 100", t)

    def t():
        antes = pg.locator("#detalle-cuerpo tr").count()
        for _ in range(4):
            pg.click("#btn-eliminar-fila")
            if pg.is_visible("dialog.modal"):
                cerrar_modal()
        despues = pg.locator("#detalle-cuerpo tr").count()
        prod = pg.input_value("#detalle-cuerpo tr:nth-child(1) .buscador input")
        pg.click("#btn-eliminar-fila"); pg.wait_for_selector("dialog.modal")
        msg = pg.inner_text("dialog.modal .modal__cuerpo"); cerrar_modal()
        return f"{antes} → {despues} filas; productos conservados ('{prod}'); aviso: '{msg[:40]}…'", \
            despues == 3 and prod.startswith("Tallarines")
    caso("CP-16", "RIU 4", "Validación", "Límite", "Eliminar filas hasta el mínimo",
         "No elimina filas con producto y siempre deja una fila en blanco", t)

    def t():
        for _ in range(9):
            pg.click("#btn-agregar-fila")
        filas = pg.locator("#detalle-cuerpo tr").count()
        scroll = pg.evaluate("document.getElementById('contenedor-detalle').classList.contains('con-scroll')")
        alto = pg.evaluate("(()=>{const c=document.getElementById('contenedor-detalle');return c.scrollHeight>c.clientHeight})()")
        shot("10_tabla_scroll", full=True)
        return f"{filas} filas, scroll activo={scroll and alto}", filas > 10 and scroll and alto
    caso("CP-17", "RIU 4", "Verificación", "Límite", "Más de 10 filas en Detalle pedido",
         "La tabla se ajusta y muestra scroll vertical", t)

    def t():
        pg.fill("#run", "12.345.678-5"); pg.fill("#telefono", "+56987654321")
        pg.fill("#correo", "juan@soto.cl")
        pg.click("#btn-enviar"); pg.wait_for_selector("dialog.modal")
        titulo = pg.inner_text("dialog.modal .modal__cabecera")
        shot("11_pedido_ingresado")
        cerrar_modal(); pg.wait_for_url("**/pedidos-ingresados.html")
        return f"Modal '{titulo}', redirige a {pg.url.split('/')[-1]}", titulo == "Pedido ingresado" and "pedidos-ingresados" in pg.url
    caso("CP-18", "RIU 4", "Validación", "Positivo", "Enviar pedido con datos válidos",
         "Pedido N° 1 registrado y se muestra en Pedidos Ingresados", t)

    # segundo pedido para pruebas de selección
    ir("pedidos.html")
    pg.fill("#nombre", "Ana Rojas"); pg.fill("#run", "11.111.111-1"); pg.fill("#telefono", "+56911112222")
    pg.fill("#correo", "ana@rojas.cl"); pg.fill("#direccion", "1 Sur 50, Talca")
    pg.locator("#detalle-cuerpo tr:nth-child(1) .buscador input").fill("caf")
    pg.click("#detalle-cuerpo tr:nth-child(1) li[data-numero]")
    pg.fill("#detalle-cuerpo tr:nth-child(1) input[type=number]", "25")
    pg.click("#btn-enviar"); pg.wait_for_selector("dialog.modal"); cerrar_modal(); pg.wait_for_url("**/pedidos-ingresados.html")

    # ---------- RIU 5 ----------
    def t():
        cols = [c.strip() for c in pg.locator("thead th").all_inner_texts()]
        filas = pg.locator("#tabla-pedidos tr").count()
        shot("12_pedidos_ingresados")
        return f"{filas} pedidos; columnas {cols[1:]}", filas == 2 and cols[1:] == ["NÚMERO PEDIDO", "NOMBRE COMPLETO", "CORREO", "TELÉFONO", "TOTAL"]
    caso("CP-19", "RIU 5", "Verificación", "Positivo", "Listado de Pedidos Ingresados",
         "Tabla con checkbox, N° pedido, nombre, correo, teléfono y total", t)

    def t():
        pg.click("#btn-editar"); pg.wait_for_selector("dialog.modal")
        m = pg.inner_text("dialog.modal .modal__cuerpo"); cerrar_modal()
        return m, "Debe seleccionar" in m
    caso("CP-20", "RIU 5", "Validación", "Negativo", "Editar sin seleccionar fila",
         "Modal exige seleccionar una fila", t)

    def t():
        cb = pg.locator("#tabla-pedidos input[type=checkbox]")
        cb.nth(0).check(); cb.nth(1).check()
        n = pg.locator("#tabla-pedidos input[type=checkbox]:checked").count()
        return f"Filas marcadas tras marcar 2: {n}", n == 1
    caso("CP-21", "RIU 5", "Validación", "Negativo", "Intentar seleccionar dos filas",
         "Solo queda una fila seleccionada", t)

    def t():
        pg.locator("#tabla-pedidos input[type=checkbox]").nth(0).check()
        pg.click("#btn-editar"); pg.wait_for_load_state("networkidle")
        titulo = pg.inner_text("#titulo-pedido"); nombre = pg.input_value("#nombre")
        shot("13_editar_pedido", full=True)
        pg.fill("#nombre", "Juan Andrés Soto")
        pg.click("#btn-enviar"); pg.wait_for_selector("dialog.modal"); cerrar_modal(); pg.wait_for_url("**/pedidos-ingresados.html")
        nuevo = pg.inner_text("#tabla-pedidos tr:first-child td:nth-child(3)")
        return f"'{titulo}' con '{nombre}' → guardado '{nuevo}'", "Editar pedido" in titulo and nuevo == "Juan Andrés Soto"
    caso("CP-22", "RIU 5", "Verificación", "Positivo", "Editar pedido seleccionado",
         "Carga datos en Vista Pedido y guarda la modificación", t)

    def t():
        pg.locator("#tabla-pedidos input[type=checkbox]").nth(1).check()
        pg.click("#btn-eliminar"); pg.wait_for_selector("dialog.modal")
        shot("14_modal_eliminar_pedido")
        pg.click("dialog.modal .btn--secundario")  # cancelar
        n = pg.locator("#tabla-pedidos tr").count()
        return f"Modal de confirmación; al cancelar quedan {n} pedidos", n == 2
    caso("CP-23", "RIU 5", "Validación", "Positivo", "Eliminar pedido muestra advertencia",
         "Modal de confirmación; al cancelar no se elimina", t)

    def t():
        ir("index.html")
        u = pg.url
        logout()
        u2 = pg.url
        vis = pg.is_visible("#form-login")
        ir("pedidos.html")
        u3 = pg.url
        return f"Logout → {u2.split('/')[-1]}; acceso posterior a pedidos.html → {u3.split('/')[-1]}", \
            "index" in u2 and vis and "index" in u3
    caso("CP-24", "RIU 2, 5", "Verificación", "Negativo", "Logout y acceso sin sesión",
         "Vuelve al login; las vistas protegidas no cargan sin sesión", t)

    # ---------- RIU 8 / 6 ----------
    def t():
        login("mfuentes", "Nexo2026")
        menu = pg.locator(".menu__lista a").all_inner_texts()
        shot("15_dashboard_admin")
        ir("pedidos.html")
        pg.wait_for_selector("dialog.modal"); titulo = pg.inner_text("dialog.modal .modal__cabecera"); cerrar_modal()
        return f"menú={menu}; admin → pedidos.html: {titulo}", menu == ["Home", "Productos", "Procesamiento de Pedido"] and titulo == "Acceso denegado"
    caso("CP-25", "RIU 8, 10", "Verificación", "Positivo", "Login admin y acceso cruzado a vista user",
         "Menú Home/Productos/Procesamiento; Pedidos queda denegado", t)

    def t():
        ir("productos.html")
        cols = [c.strip() for c in pg.locator("thead th").all_inner_texts()][1:]
        tomate = pg.inner_text("#tabla-productos tr:nth-child(14)")
        shot("16_productos", full=True)
        return f"columnas {cols}; '{' '.join(tomate.split())}'", "Deshabilitado" in tomate and len(cols) == 5
    caso("CP-26", "RIU 6", "Verificación", "Positivo", "Vista Productos",
         "Tabla PRODUCTO_NUMERO, NOMBRE, CANTIDAD, VALOR, ESTADO; Tomate (0) deshabilitado", t)

    def t():
        pg.locator("#tabla-productos input[type=checkbox]").nth(0).check()
        pg.click("#btn-editar"); pg.wait_for_load_state("networkidle")
        valor_ro = pg.evaluate("document.getElementById('valor').readOnly")
        opt = pg.evaluate("document.querySelector('#estado option[value=Deshabilitado]').disabled")
        shot("17_editar_producto_en_uso", full=True)
        return f"Tallarines (en uso): valor bloqueado={valor_ro}, opción Deshabilitado bloqueada={opt}", valor_ro and opt
    caso("CP-27", "RIU 6, 6.2", "Validación", "Negativo", "Editar producto usado en pedidos",
         "No se puede deshabilitar ni cambiar el valor", t)

    def t():
        ir("producto-form.html")
        pg.fill("#nombre", "Fideos espirales 400 g"); pg.fill("#cantidad", "0"); pg.fill("#valor", "1050")
        est = pg.input_value("#estado"); dis = pg.is_disabled("#estado")
        shot("18_ingresar_producto_cero", full=True)
        pg.click("#btn-guardar"); pg.wait_for_selector("dialog.modal")
        m = pg.inner_text("dialog.modal .modal__cuerpo"); cerrar_modal(); pg.wait_for_url("**/productos.html")
        return f"Estado forzado '{est}' (selector bloqueado={dis}); guardado: '{m[:60]}…'", est == "Deshabilitado" and dis and "Deshabilitado" in m
    caso("CP-28", "RIU 6, 6.1", "Validación", "Límite", "Ingresar producto con cantidad 0",
         "Se guarda deshabilitado automáticamente", t)

    def t():
        ir("producto-form.html")
        pg.fill("#nombre", "Tallarines 400 g"); pg.fill("#cantidad", "5"); pg.fill("#valor", "")
        pg.click("#btn-guardar"); pg.wait_for_selector("dialog.modal")
        m = pg.inner_text("dialog.modal .modal__cuerpo"); cerrar_modal()
        return "Rechaza nombre duplicado y valor vacío", "Ya existe un producto con ese nombre" in m and "Valor" in m
    caso("CP-29", "RIU 6.1", "Validación", "Negativo", "Ingresar producto con nombre repetido y sin valor",
         "Modal de error con campos destacados", t)

    def t():
        pg.click("#btn-volver"); pg.wait_for_selector("dialog.modal")
        t1 = pg.inner_text("dialog.modal .modal__cabecera")
        pg.click("dialog.modal .btn--primario"); pg.wait_for_url("**/productos.html")
        return f"Modal '{t1}' → {pg.url.split('/')[-1]}", "productos.html" in pg.url
    caso("CP-30", "RIU 6.1", "Verificación", "Positivo", "Botón Volver con modal",
         "Pide confirmación y regresa a Productos", t)

    def t():
        pg.locator("#tabla-productos input[type=checkbox]").nth(0).check()
        pg.click("#btn-eliminar"); pg.wait_for_selector("dialog.modal")
        m1 = pg.inner_text("dialog.modal .modal__cabecera"); cerrar_modal()
        pg.locator("#tabla-productos input[type=checkbox]").last.check()
        pg.click("#btn-eliminar"); pg.wait_for_selector("dialog.modal")
        m2 = pg.inner_text("dialog.modal .modal__cabecera")
        shot("19_eliminar_producto")
        pg.click("dialog.modal .btn--peligro"); pg.wait_for_selector("dialog.modal"); cerrar_modal()
        n = pg.locator("#tabla-productos tr").count()
        return f"En uso → '{m1}'; libre → '{m2}', quedan {n} productos", m1 == "No se puede eliminar" and m2 == "Confirmar eliminación" and n == 15
    caso("CP-31", "RIU 6.3", "Validación", "Positivo", "Eliminar producto (en uso y libre)",
         "En uso: se bloquea; libre: modal de confirmación y se elimina", t)

    # ---------- RIU 7 ----------
    def t():
        ir("procesamiento.html")
        pg.click("#btn-procesar"); pg.wait_for_selector("dialog.modal")
        m = pg.inner_text("dialog.modal .modal__cuerpo"); cerrar_modal()
        shot("20_procesamiento_paso1")
        return m, "antes de" in m
    caso("CP-32", "RIU 7", "Validación", "Negativo", "Procesar sin seleccionar pedido",
         "Modal exige seleccionar una fila", t)

    def t():
        pg.locator("#tabla-proceso input[type=checkbox]").nth(0).check()
        pg.click("#btn-procesar")
        ro = pg.evaluate("document.getElementById('ro-nombre').readOnly")
        env = pg.is_disabled("#sel-enviar"); acc = pg.is_disabled("#btn-aceptar")
        shot("21_procesamiento_paso2", full=True)
        pg.select_option("#sel-vb", "Si")
        env2 = pg.is_disabled("#sel-enviar"); acc2 = pg.is_disabled("#btn-aceptar")
        pg.select_option("#sel-enviar", "Bodega")
        acc3 = pg.is_disabled("#btn-aceptar")
        return (f"Solo lectura={ro}; inicio: Enviar bloq={env}, Aceptar bloq={acc}; con V.B.: Enviar bloq={env2}, "
                f"Aceptar bloq={acc2}; con ambos: Aceptar bloq={acc3}"), ro and env and acc and not env2 and acc2 and not acc3
    caso("CP-33", "RIU 7", "Verificación", "Límite", "Reglas de selectores del Paso 2",
         "Campos solo lectura; Enviar se habilita tras V.B.; Aceptar tras ambos", t)

    def t():
        pg.click("#btn-aceptar"); pg.wait_for_selector("dialog.modal")
        m = pg.inner_text("dialog.modal .modal__cuerpo"); cerrar_modal(); pg.wait_for_timeout(300)
        fila = " ".join(pg.inner_text("#tabla-proceso tr:first-child").split())
        shot("22_pedido_procesado")
        return f"'{m[:55]}…'; fila: {fila}", "Bodega" in fila and pg.is_visible("#paso1")
    caso("CP-34", "RIU 7", "Validación", "Positivo", "Aceptar el procesamiento",
         "Guarda V.B. y destino; vuelve al Paso 1", t)

    def t():
        pg.locator("#tabla-proceso input[type=checkbox]").nth(1).check()
        pg.click("#btn-procesar"); pg.click("#btn-volver")
        return f"Paso 1 visible={pg.is_visible('#paso1')}", pg.is_visible("#paso1") and not pg.is_visible("#paso2")
    caso("CP-35", "RIU 7", "Verificación", "Positivo", "Botón Volver del Paso 2",
         "Regresa al listado (Paso 1)", t)

    # ---------- Responsivo ----------
    def t():
        pg.set_viewport_size({"width": 390, "height": 800})
        ir("productos.html")
        vis_antes = pg.is_visible(".menu__lista")
        shot("23_movil_menu_cerrado")
        pg.click(".menu__toggle")
        vis = pg.is_visible(".menu__lista")
        shot("24_movil_menu_abierto")
        anchura = pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
        pg.set_viewport_size({"width": 1280, "height": 860})
        return f"Menú oculto={not vis_antes}, se abre con ☰={vis}, sin desborde horizontal={anchura}", (not vis_antes) and vis and anchura
    caso("CP-36", "RIU 1", "Validación", "Positivo", "Diseño responsivo (390 px)",
         "Menú colapsable y sin desborde horizontal", t)

    # ---------- user: pedido procesado no editable ----------
    def t():
        logout(); login("crojas", "Nexo2026")
        ir("pedidos-ingresados.html")
        pg.locator("#tabla-pedidos input[type=checkbox]").nth(0).check()
        pg.click("#btn-editar"); pg.wait_for_selector("dialog.modal")
        tt = pg.inner_text("dialog.modal .modal__cabecera"); cerrar_modal()
        pg.wait_for_load_state("networkidle")
        return f"Modal '{tt}'", tt == "Pedido ya procesado"
    caso("CP-37", "RIU 5, 7", "Validación", "Negativo", "User intenta editar un pedido ya procesado",
         "Se impide la edición", t)

    b.close()

json.dump({"casos": resultados, "consola": errores_consola}, open(f"{CAP}/../resultados.json", "w"), ensure_ascii=False, indent=1)
print("TOTAL", len(resultados), "OK", sum(r["ok"] for r in resultados), "Errores consola:", errores_consola)
