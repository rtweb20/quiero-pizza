# Notas de diseño — Quiero Pizza

## Dirección visual

- **Paleta:** negro cálido `#171513`, rojo `#d92820` y crema `#f4eedf`, tomando el logo existente como referencia.
- **Variación:** media/alta; composición editorial, ilustración de pizza hecha con CSS y bloques tipográficos con ritmo propio.
- **Movimiento:** bajo; feedback breve al sumar productos y abrir el pedido.
- **Densidad:** media; catálogo en tarjetas, dos columnas en móvil y cuatro en pantallas anchas.

## Experiencia

- `index.html` conserva la Landing original. Su botón “Ver la carta” abre `carta.html`.
- `carta.html` es la carta pública. El nombre se solicita en el paso de confirmación, junto con retiro o envío.
- `cocina.html` es una vista de operaciones con navegación lateral izquierda para pedidos, caja y ganancias.
- La caja contempla fondo inicial, cobros en efectivo con cálculo de vuelto, gastos/retiros y cierre con diferencia contra el efectivo contado. Los pedidos se pueden cobrar desde la bandeja y sus productos pasan al registro de Caja.
- Ganancias resume ventas cobradas y gastos del día; su torta y ranking cuentan unidades de pedidos cobrados. El resultado queda como parcial hasta cargar costos de productos/ingredientes.
- `landing.css` y `landing.js` conservan el diseño y la animación de entrada de la Landing.
- `script.js` envía los pedidos al servidor Node; `cocina.js` consulta el mismo origen y los guarda con Caja en PostgreSQL.
- `server.js` sirve Landing, carta y Cocina, valida las operaciones, protege el acceso con sesión y contraseñas guardadas como variables de entorno.
- `render.yaml` declara el servicio web y la base Render Postgres. Las sesiones de Cocina se recuerdan por 30 días en esa computadora.

## Datos de muestra pendientes

Los nombres, descripciones y precios de productos son contenido inicial de ejemplo. Dirección, horarios, medios de pago, WhatsApp y política de envío todavía no están configurados. Antes de operar con clientes, actualizá esos datos, configurá `KITCHEN_PASSWORD` en Render y publicá el Blueprint. La caja usa datos del día y guarda el historial de cierres en PostgreSQL.
