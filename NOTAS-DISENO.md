# Notas de diseño — Quiero Pizza

## Identidad visual

- **Logo:** archivo entregado por el cliente, recortado desde el PDF para uso web.
- **Paleta:** crema `#f7f0dd`, rojo `#b51f21` y verde `#214a32`, tomados del cartel; papel tostado `#eee2c2` para detalles.
- **Tipografía:** Roboto Slab para titulares y Lora para lectura, siguiendo el carácter clásico del logotipo.
- **Variación:** alta; composición editorial con filetes, cuadros de mantel y sello, sin tarjetas repetidas.
- **Movimiento:** una capa de mozzarella fotorealista se alarga y baja por encima del logo al desplazarse; se desvanece al revelar la landing. Respeta movimiento reducido.
- **Densidad:** baja; marca, contacto, ubicación y mapa para que se entienda rápido en el teléfono.

## Experiencia

- `index.html` es la única página del proyecto.
- WhatsApp se usa para contacto al `+54 9 261 772-6864`.
- El enlace público de Fudo todavía no está disponible; la landing lo indica como próximamente.
- Se retiraron la carta propia y las páginas de Cocina y acceso.
- La web no usa base de datos ni se conecta a la instancia de Sequimi.
- `landing.css` y `landing.js` contienen estilos y animaciones de la página.
- La textura de queso es un recurso generado para este proyecto y guardado en `assets/cheese-melt.png`.
