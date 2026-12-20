# Quiero Pizza

Landing pública de Quiero Pizza con identidad basada en el logo nuevo, contacto por WhatsApp y ubicación en Godoy Cruz.

## Desarrollo local

1. Instalá Node.js 22 o posterior.
2. Ejecutá `npm install` y luego `npm start`.
3. Abrí `http://localhost:3000`.

El sitio es una página pública liviana y no necesita base de datos. El contacto de WhatsApp abre el número `+54 9 261 772-6864`. El acceso a la carta de Fudo queda señalado como próximamente hasta tener su enlace público.

La fotografía de pizza de [Ege Meşe en Unsplash](https://unsplash.com/photos/a-whole-pizza-with-cheese-and-spinach-PTDKKdXwpvw) aparece en el hero y en la animación de corte.

## Publicación en Render

`render.yaml` mantiene el servicio Node gratuito que ya está conectado al dominio de Render. Al quitar Cocina, el servicio deja de usar `sequimi-db`; la base y los datos de Sequimi no se modifican. El plan gratuito de Render puede pausar el servidor tras un período sin tráfico, por lo que la primera visita puede tardar en cargar.
