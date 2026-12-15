(() => {
  const CART_KEY = "quiero-pizza-cart-v1";
  const products = [
    { id: "muzza", name: "Muzzarella", category: "pizza", tag: "La clásica", description: "Salsa de tomate, muzzarella y aceitunas.", price: 9800, photo: "photo-1627626775846-122b778965ae" },
    { id: "napolitana", name: "Napolitana", category: "pizza", tag: "Bien nuestra", description: "Muzzarella, tomate fresco, ajo y perejil.", price: 11200, photo: "photo-1682264788192-9abdec90c425" },
    { id: "fugazza", name: "Fugazzeta", category: "pizza", tag: "Con cebolla", description: "Muzzarella abundante y cebolla dorada.", price: 11400, photo: "photo-1602658014714-26b99d5a45cf" },
    { id: "pepperoni", name: "Pepperoni", category: "pizza", tag: "Un poco picante", description: "Muzzarella y pepperoni con carácter.", price: 12800, photo: "photo-1578301807752-33631801f8aa" },
    { id: "jamon", name: "Jamón y morrones", category: "pizza", tag: "Para compartir", description: "Jamón, morrones asados y muzzarella.", price: 11900, photo: "photo-1627626775846-122b778965ae" },
    { id: "napo-jamon", name: "Especial de la casa", category: "pizza", tag: "De la casa", description: "Muzzarella, jamón, tomate y aceitunas.", price: 12600, photo: "photo-1682264788192-9abdec90c425" },
    { id: "emp-carne", name: "Carne suave", category: "empanada", tag: "Al horno", description: "Carne cortada a cuchillo, cebolla y condimentos.", price: 1400, photo: "photo-1774971343509-d575ec6bd3af" },
    { id: "emp-carne-pic", name: "Carne picante", category: "empanada", tag: "Con un toque", description: "Carne, cebolla y un toque de ají.", price: 1450, photo: "photo-1774971343509-d575ec6bd3af" },
    { id: "emp-jamon", name: "Jamón y queso", category: "empanada", tag: "La favorita", description: "Jamón cocido y queso fundido.", price: 1400, photo: "photo-1774971343509-d575ec6bd3af" },
    { id: "emp-pollo", name: "Pollo", category: "empanada", tag: "Al horno", description: "Pollo, cebolla y condimentos suaves.", price: 1400, photo: "photo-1774971343509-d575ec6bd3af" },
    { id: "emp-caprese", name: "Caprese", category: "empanada", tag: "Sin carne", description: "Tomate, albahaca y queso.", price: 1400, photo: "photo-1774971343509-d575ec6bd3af" },
    { id: "emp-humita", name: "Humita", category: "empanada", tag: "Sin carne", description: "Choclo cremoso, cebolla y queso.", price: 1400, photo: "photo-1774971343509-d575ec6bd3af" }
  ];
  const $ = (selector) => document.querySelector(selector);
  const grid = $("#product-grid");
  const cartItems = $("#cart-items");
  const panel = $("#cart-panel");
  const overlay = $("#cart-overlay");
  const cart = new Map();
  let activeCategory = "pizza";
  let toastTimer;

  const money = (value) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);
  const readJson = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const persistCart = () => {
    try { localStorage.setItem(CART_KEY, JSON.stringify([...cart.entries()])); }
    catch { /* The order still works for this page session if storage is unavailable. */ }
  };

  const productPhoto = (product) => `<img src="https://images.unsplash.com/${product.photo}?auto=format&fit=crop&w=900&q=80" alt="Foto ilustrativa de ${escapeHtml(product.category === "pizza" ? `pizza ${product.name}` : `empanadas ${product.name}`)}" loading="lazy" decoding="async" />`;

  const renderProducts = () => {
    const visibleProducts = activeCategory === "todos" ? products : products.filter((product) => product.category === activeCategory);
    const title = activeCategory === "pizza" ? "Pizzas" : activeCategory === "empanada" ? "Empanadas" : "La carta";
    $("#menu-title").innerHTML = `${title}<span class="red-dot">.</span>`;
    $("#menu-count").textContent = `${visibleProducts.length} ${activeCategory === "pizza" ? "pizzas" : activeCategory === "empanada" ? "empanadas" : "cosas ricas"}`;
    grid.innerHTML = visibleProducts.map((product) => `
      <article class="product-card">
        <div class="product-card__visual">
          ${productPhoto(product)}
          <span class="product-card__tag">${escapeHtml(product.tag)}</span>
        </div>
        <div class="product-card__body">
          <p class="product-card__meta">${product.category === "pizza" ? "Pizza" : "Empanada · unidad"}</p>
          <h3>${escapeHtml(product.name)}</h3>
          <p class="product-card__description">${escapeHtml(product.description)}</p>
          <div class="product-card__foot">
            <span class="product-price">${money(product.price)}<small>precio de ejemplo</small></span>
            <button class="add-button" type="button" data-add="${product.id}" aria-label="Sumar ${escapeHtml(product.name)} al pedido">Sumar <span aria-hidden="true">＋</span></button>
          </div>
        </div>
      </article>`).join("");
  };

  const cartQuantity = () => [...cart.values()].reduce((sum, quantity) => sum + quantity, 0);
  const cartTotal = () => [...cart.entries()].reduce((sum, [id, quantity]) => sum + products.find((product) => product.id === id).price * quantity, 0);
  const renderCart = () => {
    const count = cartQuantity();
    $("#cart-count").textContent = count;
    $("#cart-open").setAttribute("aria-label", `Abrir pedido, ${count} ${count === 1 ? "producto" : "productos"}`);
    $("#cart-total").textContent = money(cartTotal());
    if (cart.size === 0) {
      cartItems.innerHTML = '<p class="cart-empty">Todavía no sumaste nada. La muzzarella te está esperando.</p>';
      $(".checkout__submit").disabled = true;
      $(".checkout__submit").classList.add("is-disabled");
    } else {
      cartItems.innerHTML = [...cart.entries()].map(([id, quantity]) => {
        const product = products.find((item) => item.id === id);
        return `<div class="cart-line">
          <span class="cart-line__name">${escapeHtml(product.name)}</span><span class="cart-line__price">${money(product.price * quantity)}</span>
          <div class="cart-line__controls"><div class="quantity-control"><button type="button" data-quantity="${id}" data-delta="-1" aria-label="Quitar una unidad de ${escapeHtml(product.name)}">−</button><strong>${quantity}</strong><button type="button" data-quantity="${id}" data-delta="1" aria-label="Sumar una unidad de ${escapeHtml(product.name)}">＋</button></div><button class="remove-item" type="button" data-remove="${id}">Quitar</button></div>
        </div>`;
      }).join("");
      $(".checkout__submit").disabled = false;
      $(".checkout__submit").classList.remove("is-disabled");
    }
  };

  const showToast = (message) => {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2200);
  };
  const openCart = () => {
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    overlay.hidden = false;
    requestAnimationFrame(() => overlay.classList.add("is-visible"));
    $("#cart-open").setAttribute("aria-expanded", "true");
    $("#cart-close").focus();
    document.body.classList.add("cart-open");
  };
  const closeCart = () => {
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    overlay.classList.remove("is-visible");
    $("#cart-open").setAttribute("aria-expanded", "false");
    document.body.classList.remove("cart-open");
    window.setTimeout(() => { overlay.hidden = true; }, 220);
  };

  try {
    const saved = readJson(CART_KEY, []);
    if (Array.isArray(saved)) saved.forEach(([id, quantity]) => { if (products.some((product) => product.id === id) && Number(quantity) > 0) cart.set(id, Math.min(99, Number(quantity))); });
  } catch { /* Start with an empty cart. */ }

  renderProducts();
  renderCart();
  grid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-add]");
    if (!button) return;
    const id = button.dataset.add;
    cart.set(id, (cart.get(id) || 0) + 1);
    persistCart();
    renderCart();
    showToast("Sumado a tu pedido");
  });
  $(".category-tabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    activeCategory = button.dataset.category;
    document.querySelectorAll(".category-tab").forEach((tab) => {
      const selected = tab === button;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-pressed", String(selected));
    });
    renderProducts();
  });
  $("#cart-open").addEventListener("click", openCart);
  $("#cart-close").addEventListener("click", closeCart);
  overlay.addEventListener("click", closeCart);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && panel.classList.contains("is-open")) { closeCart(); $("#cart-open").focus(); } });
  cartItems.addEventListener("click", (event) => {
    const quantityButton = event.target.closest("[data-quantity]");
    const removeButton = event.target.closest("[data-remove]");
    if (removeButton) cart.delete(removeButton.dataset.remove);
    if (quantityButton) {
      const id = quantityButton.dataset.quantity;
      const next = (cart.get(id) || 0) + Number(quantityButton.dataset.delta);
      if (next <= 0) cart.delete(id); else cart.set(id, next);
    }
    persistCart();
    renderCart();
  });

  const addressInput = $("#delivery-address");
  const addressLabel = $(".address-label");
  document.querySelectorAll('input[name="fulfillment"]').forEach((input) => input.addEventListener("change", () => {
    const delivery = input.checked && input.value === "Envío";
    addressInput.hidden = !delivery;
    addressLabel.hidden = !delivery;
    addressInput.required = delivery;
  }));

  $("#checkout-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (cart.size === 0) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("buyerName") || "").trim();
    const fulfillment = String(form.get("fulfillment") || "Retiro");
    const address = String(form.get("address") || "").trim();
    if (!name || (fulfillment === "Envío" && !address)) return;
    const order = {
      name,
      fulfillment,
      address: fulfillment === "Envío" ? address : "",
      note: String(form.get("note") || "").trim(),
      items: [...cart.entries()].map(([id, quantity]) => ({ id, quantity }))
    };
    const submitButton = $(".checkout__submit");
    submitButton.disabled = true;
    submitButton.textContent = "Enviando pedido…";
    try {
      const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo enviar el pedido.");
      cart.clear();
      persistCart();
      renderCart();
      event.currentTarget.reset();
      addressInput.hidden = true;
      addressLabel.hidden = true;
      addressInput.required = false;
      $("#checkout-message").textContent = "";
      closeCart();
      showToast(`¡Gracias, ${name}! Pedido enviado a Cocina.`);
      window.setTimeout(() => window.alert(`¡Gracias, ${name}! Recibimos tu pedido ${result.id}.`), 200);
    } catch (error) {
      $("#checkout-message").textContent = error.message || "No se pudo enviar. Revisá la conexión e intentá otra vez.";
    } finally {
      submitButton.disabled = cart.size === 0;
      submitButton.innerHTML = 'Confirmar pedido <span aria-hidden="true">→</span>';
    }
  });
})();
