# Quiero Pizza

Carta pública, panel de pedidos y caja diaria conectados a PostgreSQL.

## Desarrollo local

1. Instalá Node.js 22 o posterior y PostgreSQL.
2. Copiá `.env.example` a `.env` y completá `DATABASE_URL`, `SESSION_SECRET` y `KITCHEN_PASSWORD`.
3. Ejecutá `npm install` y luego `npm start`.
4. Abrí `http://localhost:3000` para la landing y `http://localhost:3000/acceso.html` para Cocina.

El servidor crea las tablas al iniciarse. Nunca subas `.env` ni pegues contraseñas en archivos del proyecto.

## Publicación en Render

`render.yaml` configura el servicio Node con el plan gratuito, una clave de sesión aleatoria, una variable secreta para la clave de Cocina y una referencia a la base `sequimi-db` que ya existe en Render. Quiero Pizza crea sus tablas y sesiones dentro del esquema PostgreSQL `quiero_pizza` para evitar colisiones accidentales con las tablas de Sequimi. Las dos aplicaciones comparten la instancia y las credenciales de conexión.

1. Subí este proyecto a un repositorio privado de GitHub.
2. En Render, creá un Blueprint y conectá ese repositorio.
3. Render va a pedir `KITCHEN_PASSWORD`; elegí una clave y guardala en un lugar seguro.
4. Confirmá la creación de los recursos gratuitos y revisá los límites del plan.

El plan gratuito tiene límites importantes para el uso diario: el servidor se pausa tras 15 minutos sin tráfico y puede tardar cerca de un minuto en volver a responder. La base de PostgreSQL vence a los 30 días; después hay 14 días para actualizarla a un plan pago y, si no se actualiza, Render elimina la base y sus datos. El plan gratuito no incluye copias de seguridad. Antes de que venza, exportá los datos o aprobá la base paga separada para cada proyecto. La sesión de Cocina dura 30 días en esa computadora. El botón **Cocina** de la landing lleva al acceso; al iniciar sesión una vez, después entra directamente.

## Antes de recibir pedidos reales

La carta todavía muestra precios de ejemplo. Actualizá los productos y precios en `script.js` y en `server.js` antes de compartir el enlace con clientes.
