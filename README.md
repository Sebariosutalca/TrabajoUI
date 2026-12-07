# Nexo Supermercados - Sistema de Gestión de Pedidos

Evaluación 3 de Interfaces de Usuario (Universidad de Talca, 2026).
Programación de las interfaces del sistema de pedidos de la cadena Nexo Supermercados, a partir del diseño que hicimos en la Evaluación 2.

Está hecho con HTML5, CSS3 y JavaScript, sin librerías. Como no tiene servidor, los datos se guardan en el navegador (localStorage) y la sesión en sessionStorage.

## Cómo ejecutarlo

1. Descargar o clonar el repositorio.
2. Abrir `index.html` en Chrome, Edge o Firefox.

También se puede abrir con la extensión Live Server de VS Code, o con un servidor local:

```
python -m http.server 8000
```

y entrar a http://localhost:8000

## Usuarios de prueba

| Perfil | Usuario | Contraseña |
|---|---|---|
| admin | mfuentes | Nexo2026 |
| user | crojas | Nexo2026 |
| user | pvaldes | Nexo2026 |

- El admin ve Home, Productos y Procesamiento de Pedido.
- El user ve Home, Pedidos y Pedidos Ingresados.
- Si se equivocan 3 veces en la contraseña la cuenta se bloquea. Para desbloquearla (y volver a los datos iniciales) está el link "Restablecer datos de demostración" debajo del login.

Datos para probar el formulario de pedidos: RUN `12.345.678-5`, teléfono `+56987654321`, correo `nombre@apellido.cl`.

## Archivos

| Archivo | Qué contiene |
|---|---|
| index.html | Login (RIU 2) |
| dashboard.html | Pantalla de bienvenida según perfil |
| pedidos.html | Vista Pedidos, perfil user (RIU 4) |
| pedidos-ingresados.html | Vista Pedidos Ingresados, perfil user (RIU 5) |
| productos.html | Vista Productos, perfil admin (RIU 6 y 6.3) |
| producto-form.html | Ingresar y editar producto (RIU 6.1 y 6.2) |
| procesamiento.html | Procesamiento de Pedido en 2 pasos (RIU 7) |
| css/styles.css | Todos los estilos |
| js/datos.js | Datos de prueba y funciones para guardar/leer |
| js/sesion.js | Login, bloqueo y control de acceso por perfil |
| js/plantilla.js | HEAD y FOOT comunes a todas las vistas |
| js/utilidades.js | Validaciones, formato en pesos y modales |
| js/buscador.js | Buscador de productos del detalle de pedido |
| js/(nombre de la vista).js | Lógica de cada vista |
| pruebas/ | Script de pruebas y capturas de evidencia |

## Control de acceso

Cada página tiene en el `<body>` el atributo `data-acceso` con el perfil que puede verla. Antes de mostrar la vista, `sesion.js` revisa la sesión; si un usuario escribe en la URL una página que no le corresponde, lo devuelve al Home con un aviso de acceso denegado.

Ojo: al no tener backend, este control es solo en el navegador. En un sistema real habría que validar la sesión en el servidor.

## Pruebas

En `pruebas/pruebas.py` está el plan de pruebas automatizado con Playwright (37 casos). Para ejecutarlo:

```
pip install playwright
playwright install chromium
python -m http.server 8765
python pruebas/pruebas.py pruebas/evidencias
```

## Integrantes

| Integrante | Rol |
|---|---|
| Valentin Jara | Jefe de Grupo |
| Sebastián Ríos | Integrante |
| Dante Loyola Rodríguez | Integrante |
| Hernan Acevedo | Integrante |
