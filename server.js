const crypto = require("node:crypto");
const path = require("node:path");
require("dotenv").config();
const express = require("express");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const { rateLimit } = require("express-rate-limit");
const { Pool } = require("pg");

const app = express();
const port = Number(process.env.PORT) || 3000;
const databaseUrl = process.env.DATABASE_URL;
const pool = new Pool({
  connectionString: databaseUrl,
  options: "-c search_path=quiero_pizza,public"
});
const publicDir = __dirname;
const isProduction = process.env.NODE_ENV === "production";
const sessionSecret = process.env.SESSION_SECRET;

if (!process.env.DATABASE_URL || !sessionSecret) {
  throw new Error("Faltan DATABASE_URL o SESSION_SECRET en la configuración del servidor.");
}

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(express.json({ limit: "40kb" }));
app.use(session({
  store: new PgSession({ pool, tableName: "user_sessions", createTableIfMissing: true }),
  name: "qp_cocina",
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: isProduction, sameSite: "lax", maxAge: 30 * 24 * 60 * 60 * 1000 }
}));
app.use("/api", (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

const menuPrices = {
  muzza: ["Muzzarella", 9800], napolitana: ["Napolitana", 11200], fugazza: ["Fugazzeta", 11400],
  pepperoni: ["Pepperoni", 12800], jamon: ["Jamón y morrones", 11900], "napo-jamon": ["Especial de la casa", 12600],
  "emp-carne": ["Carne suave", 1400], "emp-carne-pic": ["Carne picante", 1450], "emp-jamon": ["Jamón y queso", 1400],
  "emp-pollo": ["Pollo", 1400], "emp-caprese": ["Caprese", 1400], "emp-humita": ["Humita", 1400]
};
const allowedStatuses = new Set(["nuevo", "preparando", "listo", "entregado"]);
const cleanText = (value, maxLength) => String(value ?? "").trim().slice(0, maxLength);
const buenosAiresDay = () => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type) => parts.find((item) => item.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
};
const defaultCash = (day) => ({ day, opened: false, openingAmount: 0, transactions: [], closed: false, closingAmount: null, closedAt: null, closeHistory: [] });
const requireKitchen = (req, res, next) => req.session?.kitchen === true ? next() : res.status(401).json({ error: "Necesitás iniciar sesión para entrar a Cocina." });

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });

app.get("/health", (_req, res) => res.json({ ok: true }));
app.get("/api/auth/me", (req, res) => res.json({ authenticated: req.session?.kitchen === true }));
app.post("/api/auth/login", loginLimiter, (req, res, next) => {
  const expected = process.env.KITCHEN_PASSWORD;
  const supplied = String(req.body?.password ?? "");
  if (!expected) return res.status(503).json({ error: "Falta configurar la clave de Cocina en Render." });
  const expectedDigest = crypto.createHash("sha256").update(expected).digest();
  const suppliedDigest = crypto.createHash("sha256").update(supplied).digest();
  if (!crypto.timingSafeEqual(expectedDigest, suppliedDigest)) return res.status(401).json({ error: "La clave no coincide. Probá otra vez." });
  req.session.regenerate((error) => {
    if (error) return next(error);
    req.session.kitchen = true;
    req.session.save((saveError) => saveError ? next(saveError) : res.json({ authenticated: true }));
  });
});
app.post("/api/auth/logout", requireKitchen, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("qp_cocina", { httpOnly: true, secure: isProduction, sameSite: "lax" });
    res.json({ ok: true });
  });
});

app.post("/api/orders", async (req, res, next) => {
  try {
    const name = cleanText(req.body?.name, 50);
    const fulfillment = req.body?.fulfillment === "Envío" ? "Envío" : req.body?.fulfillment === "Retiro" ? "Retiro" : null;
    const address = fulfillment === "Envío" ? cleanText(req.body?.address, 140) : "";
    const note = cleanText(req.body?.note, 180);
    const submittedItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (!name || !fulfillment || (fulfillment === "Envío" && !address) || !submittedItems.length || submittedItems.length > 20) {
      return res.status(400).json({ error: "Revisá el nombre, la entrega y los productos del pedido." });
    }
    const items = [];
    for (const submitted of submittedItems) {
      const product = menuPrices[cleanText(submitted?.id, 40)];
      const quantity = Number(submitted?.quantity);
      if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) return res.status(400).json({ error: "El pedido contiene un producto o cantidad inválida." });
      items.push({ id: cleanText(submitted.id, 40), name: product[0], quantity, unitPrice: product[1] });
    }
    const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const id = `QP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const result = await pool.query(
      `INSERT INTO orders (id, name, fulfillment, address, note, items, total, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'nuevo') RETURNING *`,
      [id, name, fulfillment, address, note, JSON.stringify(items), total]
    );
    res.status(201).json(formatOrder(result.rows[0]));
  } catch (error) { next(error); }
});

app.get("/api/orders", requireKitchen, async (_req, res, next) => {
  try {
    const { rows } = await pool.query("SELECT * FROM orders ORDER BY created_at DESC");
    res.json(rows.map(formatOrder));
  } catch (error) { next(error); }
});

app.patch("/api/orders/:id/status", requireKitchen, async (req, res, next) => {
  try {
    const status = cleanText(req.body?.status, 20);
    if (!allowedStatuses.has(status)) return res.status(400).json({ error: "Estado de pedido inválido." });
    const { rows } = await pool.query("UPDATE orders SET status = $1 WHERE id = $2 RETURNING *", [status, cleanText(req.params.id, 20)]);
    if (!rows[0]) return res.status(404).json({ error: "No encontramos ese pedido." });
    res.json(formatOrder(rows[0]));
  } catch (error) { next(error); }
});

app.get("/api/cash/today", requireKitchen, async (_req, res, next) => {
  try {
    const day = buenosAiresDay();
    const { rows } = await pool.query("SELECT * FROM cash_days WHERE day = $1", [day]);
    if (!rows[0]) return res.json(defaultCash(day));
    const { rows: transactions } = await pool.query("SELECT * FROM cash_transactions WHERE day = $1 ORDER BY created_at", [day]);
    res.json(formatCash(rows[0], transactions));
  } catch (error) { next(error); }
});

app.put("/api/cash/today", requireKitchen, async (req, res, next) => {
  const cash = req.body;
  if (!cash || typeof cash !== "object" || !Array.isArray(cash.transactions) || !Array.isArray(cash.closeHistory)) return res.status(400).json({ error: "Datos de caja inválidos." });
  const day = buenosAiresDay();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO cash_days (day, opened, opening_amount, closed, closing_amount, closed_at, close_history)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (day) DO UPDATE SET opened=EXCLUDED.opened, opening_amount=EXCLUDED.opening_amount,
       closed=EXCLUDED.closed, closing_amount=EXCLUDED.closing_amount, closed_at=EXCLUDED.closed_at, close_history=EXCLUDED.close_history`,
      [day, Boolean(cash.opened), Math.max(0, Number(cash.openingAmount) || 0), Boolean(cash.closed), cash.closingAmount === null ? null : Math.max(0, Number(cash.closingAmount) || 0), cash.closedAt || null, JSON.stringify(cash.closeHistory.slice(-30))]
    );
    await client.query("DELETE FROM cash_transactions WHERE day = $1", [day]);
    const savedTransactions = [];
    for (const item of cash.transactions.slice(-500)) {
      const type = item.type === "sale" ? "sale" : item.type === "expense" ? "expense" : null;
      const amount = Number(item.amount);
      if (!type || !Number.isFinite(amount) || amount <= 0) throw Object.assign(new Error("Movimiento de caja inválido."), { status: 400 });
      const paymentMethod = type === "sale" && item.paymentMethod === "transferencia" ? "transferencia" : type === "sale" ? "efectivo" : null;
      const { rows } = await client.query(
        `INSERT INTO cash_transactions (id, day, type, amount, payment_method, received, change_amount, reference, concept, order_id, items, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [cleanText(item.id, 50) || `C-${crypto.randomUUID()}`, day, type, amount, paymentMethod, paymentMethod === "efectivo" ? Number(item.received) || amount : null, paymentMethod === "efectivo" ? Number(item.change) || 0 : null, cleanText(item.reference, 80), cleanText(item.concept, 100), item.orderId ? cleanText(item.orderId, 30) : null, JSON.stringify(Array.isArray(item.items) ? item.items : []), item.createdAt ? new Date(item.createdAt) : new Date()]
      );
      savedTransactions.push(rows[0]);
    }
    await client.query(
      `UPDATE orders SET payment_status='paid', paid_at=now()
       WHERE id IN (SELECT order_id FROM cash_transactions WHERE day=$1 AND type='sale' AND order_id IS NOT NULL)`, [day]
    );
    await client.query("COMMIT");
    const { rows } = await pool.query("SELECT * FROM cash_days WHERE day = $1", [day]);
    res.json(formatCash(rows[0], savedTransactions));
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally { client.release(); }
});

app.get("/acceso.html", async (req, res, next) => {
  if (req.session?.kitchen === true) return res.redirect("/cocina.html");
  res.set("Cache-Control", "no-store");
  res.sendFile(path.join(publicDir, "acceso.html"), (error) => error && next(error));
});
app.get("/cocina.html", (req, res, next) => {
  if (req.session?.kitchen !== true) return res.redirect("/acceso.html");
  res.set("Cache-Control", "no-store");
  res.sendFile(path.join(publicDir, "cocina.html"), (error) => error && next(error));
});
const sendPublicFile = (file) => (_req, res, next) => res.sendFile(path.join(publicDir, file), (error) => error && next(error));
app.get(["/", "/index.html"], sendPublicFile("index.html"));
app.get("/carta.html", sendPublicFile("carta.html"));
app.get(["/styles.css", "/landing.css", "/script.js", "/landing.js", "/cocina.js", "/acceso.css", "/acceso.js"], (req, res, next) => sendPublicFile(req.path.slice(1))(req, res, next));
app.use("/assets", express.static(path.join(publicDir, "assets"), { dotfiles: "ignore", index: false }));
app.use((error, _req, res, _next) => {
  console.error(error);
  const status = Number(error.status) || 500;
  res.status(status).json({ error: status === 500 ? "Ocurrió un error. Intentá de nuevo." : error.message });
});

function formatOrder(row) {
  return { id: row.id, name: row.name, fulfillment: row.fulfillment, address: row.address || "", note: row.note || "", items: row.items || [], total: Number(row.total), status: row.status, paymentStatus: row.payment_status, paidAt: row.paid_at, createdAt: row.created_at };
}
function formatCash(row, rows) {
  return {
    day: String(row.day).slice(0, 10), opened: row.opened, openingAmount: Number(row.opening_amount), closed: row.closed,
    closingAmount: row.closing_amount === null ? null : Number(row.closing_amount), closedAt: row.closed_at,
    closeHistory: row.close_history || [],
    transactions: rows.map((item) => ({
      id: item.id, type: item.type, amount: Number(item.amount), paymentMethod: item.payment_method || undefined,
      received: item.received === null ? null : Number(item.received), change: item.change_amount === null ? null : Number(item.change_amount),
      reference: item.reference || "", concept: item.concept || "", orderId: item.order_id || null, items: item.items || [], createdAt: item.created_at
    }))
  };
}

async function start() {
  const bootstrapPool = new Pool({ connectionString: databaseUrl });
  try {
    await bootstrapPool.query("CREATE SCHEMA IF NOT EXISTS quiero_pizza");
  } finally {
    await bootstrapPool.end();
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, fulfillment TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
      items JSONB NOT NULL, total NUMERIC(12,2) NOT NULL, status TEXT NOT NULL DEFAULT 'nuevo',
      payment_status TEXT NOT NULL DEFAULT 'pending', paid_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS cash_days (
      day DATE PRIMARY KEY, opened BOOLEAN NOT NULL DEFAULT false, opening_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
      closed BOOLEAN NOT NULL DEFAULT false, closing_amount NUMERIC(12,2), closed_at TIMESTAMPTZ, close_history JSONB NOT NULL DEFAULT '[]'::jsonb
    );
    CREATE TABLE IF NOT EXISTS cash_transactions (
      id TEXT PRIMARY KEY, day DATE NOT NULL REFERENCES cash_days(day) ON DELETE CASCADE, type TEXT NOT NULL,
      amount NUMERIC(12,2) NOT NULL, payment_method TEXT, received NUMERIC(12,2), change_amount NUMERIC(12,2),
      reference TEXT NOT NULL DEFAULT '', concept TEXT NOT NULL DEFAULT '', order_id TEXT, items JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at DESC);
    CREATE INDEX IF NOT EXISTS cash_transactions_day_idx ON cash_transactions (day, created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS cash_transactions_order_once_idx ON cash_transactions (order_id) WHERE type='sale' AND order_id IS NOT NULL;
  `);
  app.listen(port, "0.0.0.0", () => console.log(`Quiero Pizza escucha en el puerto ${port}`));
}

start().catch((error) => { console.error("No se pudo iniciar Quiero Pizza:", error); process.exit(1); });
