# Quiero Pizza

Carta pública, panel de pedidos y caja diaria conectados a PostgreSQL.

## Desarrollo local

1. Instalá Node.js 22 o posterior y PostgreSQL.
2. Copiá `.env.example` a `.env` y completá `DATABASE_URL`, `SESSION_SECRET` y `KITCHEN_PASSWORD`.
3. Ejecutá `npm install` y luego `npm start`.
4. Abrí `http://localhost:3000` para la landing y `http://localhost:3000/acceso.html` para Cocina.

El servidor crea las tablas al iniciarse. Nunca subas `.env` ni pegues contraseñas en archivos del proyecto.

## Publicación en Render

`render.yaml` configura el servicio Node y Render Postgres con el plan gratuito, una clave de sesión aleatoria y una variable secreta para la clave de Cocina. Render conecta el servicio con la URL interna de PostgreSQL.

1. Subí este proyecto a un repositorio privado de GitHub.
2. En Render, creá un Blueprint y conectá ese repositorio.
3. Render va a pedir `KITCHEN_PASSWORD`; elegí una clave y guardala en un lugar seguro.
4. Confirmá la creación de los recursos gratuitos y revisá los límites del plan.

El plan gratuito tiene límites importantes para el uso diario: el servidor se pausa tras 15 minutos sin tráfico y puede tardar cerca de un minuto en volver a responder. La base de PostgreSQL vence a los 30 días; después hay 14 días para actualizarla a un plan pago y, si no se actualiza, Render elimina la base y sus datos. El plan gratuito no incluye copias de seguridad. No uses esta base para registrar ventas reales por más de 30 días sin exportar los datos o actualizar el plan. La sesión de Cocina dura 30 días en esa computadora. El botón **Cocina** de la landing lleva al acceso; al iniciar sesión una vez, después entra directamente.

## Antes de recibir pedidos reales

La carta todavía muestra precios de ejemplo. Actualizá los productos y precios en `script.js` y en `server.js` antes de compartir el enlace con clientes.
