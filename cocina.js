(() => {
  const $ = (selector) => document.querySelector(selector);
  const grid = $("#orders-grid");
  let activeStatus = "todos";
  let activePanel = "pedidos";
  let pendingCashOrderId = null;
  let toastTimer;
  let ordersCache = [];
  let cashCache = null;

  const money = (value) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const todayKey = () => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  };
  const todayCash = () => ({ day: todayKey(), opened: false, openingAmount: 0, transactions: [], closed: false, closingAmount: null, closedAt: null, closeHistory: [] });
  const readOrders = () => ordersCache;
  const readCash = () => cashCache || todayCash();
  const api = async (url, options = {}) => {
    const response = await fetch(url, { ...options, headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "No se pudo completar la operación.");
    return result;
  };
  const refreshOrders = async () => { ordersCache = await api("/api/orders"); renderOrders(); };
  const refreshCash = async () => { cashCache = await api("/api/cash/today"); renderCash(); };
  const saveCash = async (cash) => { cashCache = await api("/api/cash/today", { method: "PUT", body: JSON.stringify(cash) }); };
  const getTime = (dateValue) => {
    const date = new Date(dateValue);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit" }).format(date);
  };
  const statusText = { nuevo: "Nuevo", preparando: "En preparación", listo: "Listo" };
  const chartColors = ["#d92820", "#d6a439", "#5b8061", "#775d92", "#d27b3e", "#3f7180"];

  const showToast = (message) => {
    const toast = $("#kitchen-toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2200);
  };

  const renderOrders = () => {
    const orders = readOrders().filter((order) => order.status !== "entregado").sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const paidOrderIds = new Set(readCash().transactions.filter((item) => item.type === "sale" && item.orderId).map((item) => String(item.orderId)));
    const newCount = orders.filter((order) => order.status === "nuevo").length;
    const preparingCount = orders.filter((order) => order.status === "preparando").length;
    const readyCount = orders.filter((order) => order.status === "listo").length;
    $("#stat-new").textContent = newCount;
    $("#stat-preparing").textContent = preparingCount;
    $("#stat-ready").textContent = readyCount;
    $("#nav-order-count").textContent = orders.length;
    $("#orders-active-count").textContent = `${orders.length} ${orders.length === 1 ? "pedido activo" : "pedidos activos"}`;
    $("#side-count-all").textContent = orders.length;
    $("#side-count-new").textContent = newCount;
    $("#side-count-preparing").textContent = preparingCount;
    $("#side-count-ready").textContent = readyCount;
    const visible = activeStatus === "todos" ? orders : orders.filter((order) => order.status === activeStatus);
    $("#orders-updated").textContent = `Actualizado ${getTime(new Date())}`;

    if (!visible.length) {
      const text = orders.length ? "No hay pedidos en esta etapa." : "Cuando alguien confirme un pedido, va a aparecer acá con su nombre.";
      grid.innerHTML = `<div class="orders-empty"><span class="orders-empty__symbol" aria-hidden="true">✳</span><strong>Por ahora, todo tranquilo.</strong><p>${text}</p></div>`;
      return;
    }

    grid.innerHTML = visible.map((order) => {
      const status = statusText[order.status] ? order.status : "nuevo";
      const paid = order.paymentStatus === "paid" || paidOrderIds.has(String(order.id));
      const next = status === "nuevo" ? { status: "preparando", label: "Empezar a preparar" } : status === "preparando" ? { status: "listo", label: "Marcar como listo" } : { status: "entregado", label: "Entregado / retirado" };
      const items = order.items.map((item) => `<li><span>${Number(item.quantity) || 1} × ${escapeHtml(item.name)}</span><span>${money((Number(item.unitPrice) || 0) * (Number(item.quantity) || 1))}</span></li>`).join("");
      const pickupDetail = order.fulfillment === "Envío" && order.address ? `<span>${escapeHtml(order.address)}</span>` : `<span>Take away</span>`;
      return `<article class="order-card" data-order-id="${escapeHtml(order.id)}">
        <div class="order-card__top"><div><h2 class="order-card__name">${escapeHtml(order.name || "Sin nombre")}</h2><p class="order-card__time">Pedido ${escapeHtml(order.id || "")} · ${getTime(order.createdAt)}</p></div><span class="status-pill status-pill--${status}">${statusText[status]}</span></div>
        <div class="order-card__fulfillment"><strong>${order.fulfillment === "Envío" ? "Envío" : "Retiro"}</strong>${pickupDetail}</div>
        <ul class="order-card__items">${items}</ul>
        ${order.note ? `<p class="order-card__note"><strong>Nota:</strong> ${escapeHtml(order.note)}</p>` : ""}
        <div class="order-card__total"><span>Total</span><span>${money(Number(order.total) || 0)}</span></div>
        <div class="order-card__payment">${paid ? '<span class="payment-pill payment-pill--paid">Cobrado</span>' : '<span class="payment-pill">Pendiente de cobro</span>'}</div>
        <div class="order-card__actions"><button class="button ${status === "listo" ? "button--muted" : "button--red"}" type="button" data-next-status="${next.status}" data-order="${escapeHtml(order.id)}">${next.label}</button>${paid ? "" : `<button class="button button--outline" type="button" data-cash-order="${escapeHtml(order.id)}">Cobrar</button>`}</div>
      </article>`;
    }).join("");
  };

  const cashTotals = (cash) => {
    const sales = cash.transactions.filter((item) => item.type === "sale" && item.paymentMethod !== "transferencia").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const transfers = cash.transactions.filter((item) => item.type === "sale" && item.paymentMethod === "transferencia").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const expenses = cash.transactions.filter((item) => item.type === "expense").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    return { sales, transfers, expenses, expected: Number(cash.openingAmount || 0) + sales - expenses };
  };
  const signedMoney = (value) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${money(Math.abs(value))}`;

  const renderPendingCashOrders = (cash) => {
    const paidIds = new Set(cash.transactions.filter((item) => item.type === "sale" && item.orderId).map((item) => String(item.orderId)));
    const pending = readOrders().filter((order) => order.paymentStatus !== "paid" && !paidIds.has(String(order.id))).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    $("#cash-pending-count").textContent = `${pending.length} ${pending.length === 1 ? "pendiente" : "pendientes"}`;
    $("#cash-pending-orders").innerHTML = pending.length ? pending.map((order) => {
      const items = order.items.map((item) => `${Number(item.quantity) || 1}× ${escapeHtml(item.name)}`).join(" · ");
      return `<article class="cash-pending-order"><div class="cash-pending-order__main"><div><strong>${escapeHtml(order.name || "Sin nombre")}</strong><span>Pedido ${escapeHtml(order.id || "")} · ${getTime(order.createdAt)} · ${order.fulfillment === "Envío" ? "Envío" : "Retiro"}</span><small>${items}</small></div><strong class="cash-pending-order__total">${money(Number(order.total) || 0)}</strong></div><button class="button button--outline" type="button" data-cash-order="${escapeHtml(order.id)}">Cargar cobro</button></article>`;
    }).join("") : '<p class="cash-pending-empty">No hay pedidos pendientes de cobro.</p>';
  };

  const renderProfits = () => {
    const cash = readCash();
    const sales = cash.transactions.filter((item) => item.type === "sale").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const expenses = cash.transactions.filter((item) => item.type === "expense").reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const today = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
    $("#profit-date").textContent = `${today.charAt(0).toUpperCase()}${today.slice(1)} · Solo Caja del día`;
    $("#profit-sales").textContent = money(sales);
    $("#profit-expenses").textContent = money(expenses);
    $("#profit-result").textContent = signedMoney(sales - expenses);
    $("#profit-result").classList.toggle("is-negative", sales - expenses < 0);

    const productCounts = new Map();
    cash.transactions.filter((item) => item.type === "sale" && item.items?.length).forEach((sale) => {
      sale.items.forEach((item) => {
        const name = String(item.name || "Producto");
        productCounts.set(name, (productCounts.get(name) || 0) + Math.max(0, Number(item.quantity) || 0));
      });
    });
    const sorted = [...productCounts.entries()].sort((a, b) => b[1] - a[1]);
    const totalUnits = sorted.reduce((sum, [, quantity]) => sum + quantity, 0);
    $("#profit-units-count").textContent = `${totalUnits} ${totalUnits === 1 ? "unidad" : "unidades"}`;
    const top = sorted.slice(0, 5).map(([name, quantity], index) => ({ name, quantity, color: chartColors[index] }));
    const otherUnits = sorted.slice(5).reduce((sum, [, quantity]) => sum + quantity, 0);
    if (otherUnits) top.push({ name: "Otros", quantity: otherUnits, color: chartColors[5] });

    const pie = $("#profit-pie");
    const empty = top.length === 0;
    $("#profit-pie-empty").hidden = !empty;
    if (empty) {
      pie.style.background = "#ded8cc";
      pie.setAttribute("aria-label", "Todavía no hay unidades vendidas registradas en Caja");
      $("#profit-legend").innerHTML = '<p class="profit-empty">Cobrá un pedido desde Pedidos para cargar sus productos en el gráfico.</p>';
      $("#profit-ranking").innerHTML = '<p class="profit-empty">Todavía no hay productos cobrados hoy.</p>';
      return;
    }
    let start = 0;
    const slices = top.map((item) => {
      const end = start + (item.quantity / totalUnits) * 100;
      const part = `${item.color} ${start}% ${end}%`;
      start = end;
      return part;
    });
    pie.style.background = `conic-gradient(${slices.join(",")})`;
    pie.setAttribute("aria-label", top.map((item) => `${item.name}: ${item.quantity}`).join("; "));
    $("#profit-legend").innerHTML = top.map((item) => `<div class="profit-legend__item"><span class="profit-legend__swatch" style="--swatch:${item.color}"></span><span class="profit-legend__name">${escapeHtml(item.name)}</span><strong>${item.quantity}</strong><small>${Math.round((item.quantity / totalUnits) * 100)}%</small></div>`).join("");
    const max = top[0].quantity || 1;
    $("#profit-ranking").innerHTML = top.map((item, index) => `<div class="profit-rank"><span class="profit-rank__number">${String(index + 1).padStart(2, "0")}</span><div class="profit-rank__body"><div><strong>${escapeHtml(item.name)}</strong><span>${item.quantity} ${item.quantity === 1 ? "unidad" : "unidades"}</span></div><div class="profit-rank__track"><i style="--rank-width:${(item.quantity / max) * 100}%;--rank-color:${item.color}"></i></div></div></div>`).join("");
  };

  const renderCash = () => {
    const cash = readCash();
    const openedDate = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
    $("#cash-date").textContent = `${openedDate.charAt(0).toUpperCase()}${openedDate.slice(1)} · Caja del día`;
    $("#cash-status").textContent = cash.closed ? "Cerrada" : cash.opened ? "Abierta" : "Sin abrir";
    $("#cash-status").className = `cash-status ${cash.closed ? "cash-status--closed" : cash.opened ? "cash-status--open" : "cash-status--closed"}`;
    $("#cash-open-card").hidden = cash.opened || cash.closed;
    $("#cash-workspace").hidden = !cash.opened || cash.closed;
    $("#cash-closed-card").hidden = !cash.closed;
    const totals = cashTotals(cash);
    $("#cash-opening-value").textContent = money(cash.openingAmount || 0);
    $("#cash-sales-value").textContent = money(totals.sales);
    $("#cash-transfers-value").textContent = money(totals.transfers);
    $("#cash-expenses-value").textContent = money(totals.expenses);
    $("#cash-expected-value").textContent = money(totals.expected);
    renderPendingCashOrders(cash);
    $("#cash-closed-card").innerHTML = cash.closed ? `<div><p class="eyebrow eyebrow--dark">Cierre de hoy · ${getTime(cash.closedAt)}</p><h2>Caja cerrada</h2><p>Efectivo esperado: <strong>${money(totals.expected)}</strong></p><p>Efectivo contado: <strong>${money(Number(cash.closingAmount) || 0)}</strong></p><p class="cash-closed-card__difference">Diferencia: <strong>${signedMoney((Number(cash.closingAmount) || 0) - totals.expected)}</strong></p><p>Si necesitás corregir un error, podés reabrirla. Este cierre quedará guardado en el historial.</p><button class="button button--outline" type="button" data-reopen-cash>Volver a abrir la caja</button></div>` : "";
    const history = cash.closeHistory;
    $("#cash-close-history").hidden = history.length === 0;
    $("#cash-close-history-list").innerHTML = [...history].reverse().map((item) => `<article class="cash-close-history__item"><strong>Cierre · ${getTime(item.closedAt)}</strong><span>Contado: ${money(Number(item.closingAmount) || 0)}</span><span>Diferencia: ${signedMoney((Number(item.closingAmount) || 0) - (Number(item.expected) || 0))}</span></article>`).join("");
    renderTransactions(cash);
    updateChangePreview();
    updateClosePreview();
  };

  const renderTransactions = (cash) => {
    const rows = [...cash.transactions].reverse();
    $("#cash-movement-count").textContent = `${rows.length} ${rows.length === 1 ? "movimiento" : "movimientos"}`;
    if (!rows.length) {
      $("#cash-transactions").innerHTML = '<p class="cash-empty">Todavía no hay movimientos registrados.</p>';
      return;
    }
    $("#cash-transactions").innerHTML = rows.map((item) => {
      const isSale = item.type === "sale";
      const paymentMethod = item.paymentMethod || "efectivo";
      const title = isSale ? paymentMethod === "transferencia" ? "Venta por transferencia" : "Venta en efectivo" : "Gasto / retiro";
      const description = item.reference || item.concept || "Sin detalle";
      const detail = isSale ? paymentMethod === "transferencia" ? "Transferencia registrada" : `Recibido ${money(item.received)} · Vuelto ${money(item.change)}` : "";
      return `<article class="cash-transaction"><div class="cash-transaction__icon ${isSale ? "is-sale" : "is-expense"}" aria-hidden="true">${isSale ? "+" : "−"}</div><div class="cash-transaction__detail"><strong>${title}</strong><span>${escapeHtml(description)} · ${getTime(item.createdAt)}</span>${detail ? `<small>${detail}</small>` : ""}</div><strong class="cash-transaction__amount ${isSale ? "is-sale" : "is-expense"}">${isSale ? "+" : "−"}${money(item.amount)}</strong></article>`;
    }).join("");
  };

  const updateChangePreview = () => {
    const paymentMethod = $("#payment-method").value;
    const total = Number($("#sale-total").value || 0);
    const received = Number($("#cash-received").value || 0);
    const isTransfer = paymentMethod === "transferencia";
    $("#cash-received-field").hidden = isTransfer;
    $("#change-result").hidden = isTransfer;
    $("#transfer-info").hidden = !isTransfer;
    $("#cash-received").required = !isTransfer;
    $("#register-sale").textContent = isTransfer ? "Registrar transferencia" : "Registrar cobro";
    if (isTransfer) {
      $("#register-sale").disabled = !(total > 0 && readCash().opened && !readCash().closed);
      return;
    }
    const difference = received - total;
    if (total > 0 && received > 0 && difference < 0) {
      $("#change-label").textContent = "Falta cobrar";
      $("#change-value").textContent = money(Math.abs(difference));
      $("#change-value").classList.add("is-short");
      $("#register-sale").disabled = true;
    } else {
      $("#change-label").textContent = "Vuelto a entregar";
      $("#change-value").textContent = money(Math.max(0, difference));
      $("#change-value").classList.remove("is-short");
      $("#register-sale").disabled = !(total > 0 && received >= total && readCash().opened && !readCash().closed);
    }
  };

  const updateClosePreview = () => {
    const cash = readCash();
    const countInput = $("#cash-counted");
    const counted = Number(countInput.value || 0);
    const difference = counted - cashTotals(cash).expected;
    $("#cash-difference-label").textContent = difference > 0 ? "Sobra" : difference < 0 ? "Falta" : "Diferencia";
    $("#cash-difference-value").textContent = signedMoney(difference);
    $("#cash-difference-value").classList.toggle("is-short", difference < 0);
  };

  const showPanel = (name) => {
    activePanel = name;
    document.querySelectorAll("[data-view]").forEach((panel) => { panel.hidden = panel.dataset.view !== name; });
    document.querySelectorAll("[data-panel-target]").forEach((button) => {
      const selected = button.dataset.panelTarget === name;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    $("#current-section-label").textContent = name === "caja" ? "Caja" : name === "ganancias" ? "Ganancias" : "Pedidos";
    if (name === "caja") renderCash();
    if (name === "ganancias") renderProfits();
  };

  const loadOrderForCash = (orderId) => {
    const order = readOrders().find((item) => String(item.id) === String(orderId));
    const cash = readCash();
    const alreadyPaid = cash.transactions.some((item) => item.type === "sale" && String(item.orderId) === String(orderId));
    if (!order || order.paymentStatus === "paid" || alreadyPaid) return;
    pendingCashOrderId = String(order.id);
    $("#cash-order-banner").textContent = `Pedido ${order.id} · ${order.name} · ${money(Number(order.total) || 0)}. Ingresá el efectivo recibido para calcular el vuelto.`;
    $("#cash-order-banner").hidden = false;
    $("#sale-reference").value = `Pedido ${order.id} · ${order.name}`;
    $("#sale-total").value = Number(order.total) || 0;
    $("#payment-method").value = "efectivo";
    $("#cash-received").value = "";
    $("#sale-feedback").textContent = "Pedido cargado. Completá el efectivo recibido.";
    showPanel("caja");
    updateChangePreview();
    if (!cash.opened) showToast("Abrí la caja para registrar este cobro");
  };

  document.querySelectorAll("[data-panel-target]").forEach((button) => button.addEventListener("click", () => showPanel(button.dataset.panelTarget)));
  document.querySelectorAll(".kitchen-tab").forEach((button) => button.addEventListener("click", () => {
    activeStatus = button.dataset.status;
    document.querySelectorAll(".kitchen-tab").forEach((tab) => {
      const selected = tab === button;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-pressed", String(selected));
    });
    renderOrders();
  }));
  grid.addEventListener("click", async (event) => {
    const cashButton = event.target.closest("[data-cash-order]");
    if (cashButton) {
      loadOrderForCash(cashButton.dataset.cashOrder);
      return;
    }
    const button = event.target.closest("[data-next-status]");
    if (!button) return;
    const orders = readOrders();
    const order = orders.find((item) => String(item.id) === button.dataset.order);
    if (!order) return;
    order.status = button.dataset.nextStatus;
    try {
      await api(`/api/orders/${encodeURIComponent(order.id)}/status`, { method: "PATCH", body: JSON.stringify({ status: order.status }) });
      await refreshOrders();
      showToast(order.status === "entregado" ? "Pedido finalizado" : `Pedido de ${order.name}: ${statusText[order.status]}`);
    } catch (error) { showToast(error.message || "No se pudo actualizar el pedido"); }
  });
  $("#cash-pending-orders").addEventListener("click", (event) => {
    const cashButton = event.target.closest("[data-cash-order]");
    if (cashButton) loadOrderForCash(cashButton.dataset.cashOrder);
  });
  $("#refresh-orders").addEventListener("click", () => refreshOrders().catch((error) => showToast(error.message)));

  $("#cash-open-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const amount = Number(new FormData(event.currentTarget).get("openingAmount"));
    if (!Number.isFinite(amount) || amount < 0) return;
    const cash = todayCash();
    cash.opened = true;
    cash.openingAmount = amount;
    try {
      await saveCash(cash);
      event.currentTarget.reset();
      renderCash();
      showToast("Caja abierta. Buen día de trabajo.");
    } catch (error) { showToast(error.message || "No se pudo guardar la apertura"); }
  });

  ["#sale-total", "#cash-received"].forEach((selector) => $(selector).addEventListener("input", updateChangePreview));
  $("#payment-method").addEventListener("change", updateChangePreview);
  $("#cash-sale-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("saleTotal"));
    const paymentMethod = String(form.get("paymentMethod") || "efectivo");
    const received = Number(form.get("cashReceived"));
    const cash = readCash();
    if (!cash.opened || cash.closed || amount <= 0 || (paymentMethod === "efectivo" && received < amount)) { updateChangePreview(); return; }
    const order = pendingCashOrderId ? readOrders().find((item) => String(item.id) === pendingCashOrderId) : null;
    cash.transactions.push({
      id: `C-${Date.now()}`,
      type: "sale",
      amount,
      paymentMethod,
      received: paymentMethod === "efectivo" ? received : amount,
      change: paymentMethod === "efectivo" ? received - amount : 0,
      reference: String(form.get("reference") || "").trim(),
      orderId: order ? order.id : null,
      items: order ? order.items : [],
      createdAt: new Date().toISOString()
    });
    try {
      await saveCash(cash);
      event.currentTarget.reset();
      pendingCashOrderId = null;
      $("#cash-order-banner").hidden = true;
      $("#sale-feedback").textContent = "";
      renderCash();
      await refreshOrders();
      renderProfits();
      showToast(paymentMethod === "transferencia" ? "Transferencia registrada" : `Cobro registrado · vuelto ${money(received - amount)}`);
    } catch (error) { $("#sale-feedback").textContent = error.message || "No se pudo guardar el cobro."; }
  });

  $("#cash-expense-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("expenseAmount"));
    const concept = String(form.get("concept") || "").trim();
    const cash = readCash();
    if (!cash.opened || cash.closed || amount <= 0 || !concept) return;
    if (amount > cashTotals(cash).expected) {
      $("#expense-feedback").textContent = "El importe supera el efectivo esperado en caja.";
      return;
    }
    cash.transactions.push({ id: `C-${Date.now()}`, type: "expense", amount, concept, createdAt: new Date().toISOString() });
    try {
      await saveCash(cash);
      event.currentTarget.reset();
      renderCash();
      showToast("Salida registrada");
    } catch (error) { $("#expense-feedback").textContent = error.message || "No se pudo guardar la salida."; }
  });

  $("#cash-counted").addEventListener("input", updateClosePreview);
  $("#cash-closed-card").addEventListener("click", async (event) => {
    if (!event.target.closest("[data-reopen-cash]")) return;
    const cash = readCash();
    if (!cash.closed) return;
    cash.closeHistory.push({ closedAt: cash.closedAt, closingAmount: Number(cash.closingAmount) || 0, expected: cashTotals(cash).expected });
    cash.closed = false;
    cash.closingAmount = null;
    cash.closedAt = null;
    $("#cash-close-form").reset();
    try {
      await saveCash(cash);
      renderCash();
      showToast("Caja reabierta. Se conservaron los movimientos y el cierre anterior.");
    } catch (error) { showToast(error.message || "No se pudo reabrir la caja"); }
  });
  $("#cash-close-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const cash = readCash();
    const counted = Number(new FormData(event.currentTarget).get("cashCounted"));
    if (!cash.opened || cash.closed || !Number.isFinite(counted) || counted < 0) return;
    cash.closed = true;
    cash.closingAmount = counted;
    cash.closedAt = new Date().toISOString();
    try {
      await saveCash(cash);
      renderCash();
      showToast("Caja cerrada. Quedó guardado el resumen del día.");
    } catch (error) { showToast(error.message || "No se pudo guardar el cierre"); }
  });

  $("#logout-button").addEventListener("click", async () => {
    try { await api("/api/auth/logout", { method: "POST" }); window.location.href = "/acceso.html"; }
    catch (error) { showToast(error.message || "No se pudo cerrar sesión"); }
  });
  window.setInterval(() => {
    refreshOrders().catch(() => {});
    if (activePanel === "caja") refreshCash().catch(() => {});
    if (activePanel === "ganancias") refreshCash().then(renderProfits).catch(() => {});
  }, 5000);
  showPanel("pedidos");
  Promise.all([refreshOrders(), refreshCash()]).catch((error) => showToast(error.message || "No se pudo conectar con el servidor."));
})();
