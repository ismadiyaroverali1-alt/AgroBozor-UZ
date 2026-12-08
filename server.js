require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-this-secret";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const db = new Database(path.join(__dirname, "agrobozor.db"));

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'farmer',
  region TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  farmer TEXT NOT NULL,
  product TEXT NOT NULL,
  category TEXT DEFAULT 'Meva-sabzavot',
  quantity REAL NOT NULL,
  unit TEXT DEFAULT 'kg',
  price REAL NOT NULL,
  region TEXT DEFAULT '',
  description TEXT DEFAULT '',
  status TEXT DEFAULT 'Faol',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id INTEGER,
  buyer_name TEXT NOT NULL,
  buyer_contact TEXT DEFAULT '',
  quantity REAL NOT NULL,
  total REAL NOT NULL,
  status TEXT DEFAULT 'Yangi',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(listing_id) REFERENCES listings(id)
);
CREATE TABLE IF NOT EXISTS warehouses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  capacity TEXT DEFAULT '',
  services TEXT DEFAULT '',
  contact TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS bids (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id INTEGER,
  bidder TEXT NOT NULL,
  offered_price REAL NOT NULL,
  note TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(listing_id) REFERENCES listings(id)
);
CREATE TABLE IF NOT EXISTS export_inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  buyer_company TEXT NOT NULL,
  country TEXT NOT NULL,
  product TEXT NOT NULL,
  quantity REAL NOT NULL,
  target_price REAL DEFAULT 0,
  contact TEXT DEFAULT '',
  message TEXT DEFAULT '',
  status TEXT DEFAULT 'Yangi',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS group_buys (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  product TEXT NOT NULL,
  target_quantity REAL NOT NULL,
  current_quantity REAL DEFAULT 0,
  region TEXT DEFAULT '',
  organizer TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

const count = db.prepare("SELECT COUNT(*) AS n FROM listings").get().n;
if (!count) {
  const add = db.prepare(`INSERT INTO listings
    (farmer, product, category, quantity, unit, price, region, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  [
    ["Azizbek fermer xo'jaligi", "Olma", "Meva", 12000, "kg", 8500, "Toshkent viloyati", "Saralangan, yangi hosil."],
    ["Baraka Agro", "Uzum", "Meva", 8000, "kg", 12000, "Samarqand viloyati", "Eksportga mos navlar."],
    ["Yangi Hayot", "Pomidor", "Sabzavot", 5000, "kg", 6500, "Farg'ona viloyati", "Issiqxonada yetishtirilgan."],
    ["Zamin fermer", "Piyoz", "Sabzavot", 15000, "kg", 3200, "Andijon viloyati", "Ulgurji xarid uchun."]
  ].forEach(x => add.run(...x));
}
if (db.prepare("SELECT COUNT(*) AS n FROM warehouses").get().n === 0) {
  const add = db.prepare("INSERT INTO warehouses(name,region,capacity,services,contact) VALUES(?,?,?,?,?)");
  [
    ["Samarqand Agro Ombor", "Samarqand viloyati", "500 tonna", "Sovutish, saralash", "+998 90 000 00 01"],
    ["Toshkent logistika ombori", "Toshkent viloyati", "300 tonna", "Sovutish, qadoqlash", "+998 90 000 00 02"]
  ].forEach(x => add.run(...x));
}
if (db.prepare("SELECT COUNT(*) AS n FROM group_buys").get().n === 0) {
  db.prepare("INSERT INTO group_buys(title,product,target_quantity,current_quantity,region,organizer) VALUES(?,?,?,?,?,?)")
    .run("Birgalikda o'g'it xaridi", "Organik o'g'it", 10000, 4200, "Jizzax viloyati", "AgroHamkor guruhi");
}

function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Kirish talab qilinadi." });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: "Sessiya yaroqsiz. Qayta kiring." }); }
}
function cleanNumber(v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; }

async function askGemini(prompt, expectJson = false) {
  if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY topilmadi.");
  const url = `https://googleapis.com{GEMINI_API_KEY}`;
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    ...(expectJson ? { generationConfig: { responseMimeType: "application/json" } } : {})
  };
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || "Gemini API xatosi");
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return expectJson ? JSON.parse(text) : text;
}

app.get("/api/health", (req, res) => res.json({ ok: true, app: "AgroBozor UZ 3.0", database: "SQLite", ai: !!GEMINI_API_KEY }));

app.post("/api/auth/register", async (req, res) => {
  const { name, email, password, role = "farmer", region = "" } = req.body || {};
  if (!name || !email || !password || String(password).length < 8)
    return res.status(400).json({ error: "Ism, email va kamida 8 belgili parol kiriting." });
  try {
    const hash = await bcrypt.hash(String(password), 10);
    const result = db.prepare("INSERT INTO users(name,email,password_hash,role,region) VALUES(?,?,?,?,?)")
      .run(String(name).trim(), String(email).toLowerCase().trim(), hash, role === "buyer" ? "buyer" : "farmer", String(region));
    const user = { id: result.lastInsertRowid, name, email, role: role === "buyer" ? "buyer" : "farmer", region };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: "7d" });
    res.status(201).json({ token, user });
  } catch (e) {
    res.status(409).json({ error: "Bu email oldin ro'yxatdan o'tgan bo'lishi mumkin." });
  }
});
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  const userRow = db.prepare("SELECT * FROM users WHERE email = ?").get(String(email || "").toLowerCase().trim());
  if (!userRow || !(await bcrypt.compare(String(password || ""), userRow.password_hash)))
    return res.status(401).json({ error: "Email yoki parol noto'g'ri." });
  const user = { id: userRow.id, name: userRow.name, email: userRow.email, role: userRow.role, region: userRow.region };
  res.json({ token: jwt.sign(user, JWT_SECRET, { expiresIn: "7d" }), user });
});
app.get("/api/me", auth, (req, res) => res.json({ user: req.user }));

app.get("/api/listings", (req, res) => {
  const q = `%${String(req.query.q || "").trim()}%`;
  const rows = db.prepare(`SELECT * FROM listings WHERE product LIKE ? OR farmer LIKE ? OR region LIKE ? ORDER BY id DESC`)
    .all(q, q, q);
  res.json(rows);
});
app.post("/api/listings", auth, (req, res) => {
  const { product, category, quantity, unit, price, region, description } = req.body || {};
  const qty = cleanNumber(quantity), cost = cleanNumber(price);
  if (!product || !qty || !cost) return res.status(400).json({ error: "Mahsulot, miqdor va narxni to'g'ri kiriting." });
  const r = db.prepare(`INSERT INTO listings(user_id,farmer,product,category,quantity,unit,price,region,description)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(req.user.id, req.user.name, product, category || "Meva-sabzavot", qty, unit || "kg", cost, region || req.user.region || "", description || "");
  res.status(201).json(db.prepare("SELECT * FROM listings WHERE id=?").get(r.lastInsertRowid));
});
app.post("/api/orders", (req, res) => {
  const { listing_id, buyer_name, buyer_contact, quantity } = req.body || {};
  const qty = cleanNumber(quantity);
  const item = db.prepare("SELECT * FROM listings WHERE id=?").get(Number(listing_id));
  if (!item || !buyer_name || !qty || qty > item.quantity) return res.status(400).json({ error: "Buyurtma ma'lumotlarini tekshiring." });
  const total = qty * item.price;
  const r = db.prepare("INSERT INTO orders(listing_id,buyer_name,buyer_contact,quantity,total) VALUES(?,?,?,?,?)")
    .run(item.id, buyer_name, buyer_contact || "", qty, total);
  db.prepare("UPDATE listings SET quantity=quantity-? WHERE id=?").run(qty, item.id);
  res.status(201).json({ id: r.lastInsertRowid, total, status: "Yangi" });
});
app.get("/api/orders", auth, (req, res) => res.json(db.prepare("SELECT * FROM orders ORDER BY id DESC LIMIT 100").all()));

app.get("/api/warehouses", (req, res) => res.json(db.prepare("SELECT * FROM warehouses ORDER BY id DESC").all()));
app.post("/api/warehouses", auth, (req, res) => {
  const { name, region, capacity, services, contact } = req.body || {};
  if (!name || !region) return res.status(400).json({ error: "Ombor nomi va hududini kiriting." });
  const r = db.prepare("INSERT INTO warehouses(name,region,capacity,services,contact) VALUES(?,?,?,?,?)")
    .run(name, region, capacity || "", services || "", contact || "");
  res.status(201).json(db.prepare("SELECT * FROM warehouses WHERE id=?").get(r.lastInsertRowid));
});
app.post("/api/bids", (req, res) => {
  const { listing_id, bidder, offered_price, note } = req.body || {};
  const price = cleanNumber(offered_price);
  if (!db.prepare("SELECT id FROM listings WHERE id=?").get(Number(listing_id)) || !bidder || !price)
    return res.status(400).json({ error: "Taklif ma'lumotlarini tekshiring." });
  const r = db.prepare("INSERT INTO bids(listing_id,bidder,offered_price,note) VALUES(?,?,?,?)")
    .run(Number(listing_id), bidder, price, note || "");
  res.status(201).json({ id: r.lastInsertRowid, message: "Narx taklifi yuborildi." });
});
app.get("/api/bids", (req, res) => res.json(db.prepare(`SELECT bids.*, listings.product FROM bids LEFT JOIN listings ON listings.id=bids.listing_id ORDER BY bids.id DESC LIMIT 100`).all()));

app.get("/api/group-buys", (req, res) => res.json(db.prepare("SELECT * FROM group_buys ORDER BY id DESC").all()));
app.post("/api/group-buys", auth, (req, res) => {
  const { title, product, target_quantity, region } = req.body || {};
  const qty = cleanNumber(target_quantity);
  if (!title || !product || !qty) return res.status(400).json({ error: "Guruh xaridi ma'lumotlarini to'ldiring." });
  const r = db.prepare("INSERT INTO group_buys(title,product,target_quantity,region,organizer) VALUES(?,?,?,?,?)")
    .run(title, product, qty, region || "", req.user.name);
  res.status(201).json(db.prepare("SELECT * FROM group_buys WHERE id=?").get(r.lastInsertRowid));
});
app.post("/api/group-buys/:id/join", (req, res) => {
  const qty = cleanNumber(req.body.quantity);
  const group = db.prepare("SELECT * FROM group_buys WHERE id=?").get(Number(req.params.id));
  if (!group || !qty) return res.status(400).json({ error: "Guruh yoki miqdor noto'g'ri." });
  db.prepare("UPDATE group_buys SET current_quantity=MIN(target_quantity,current_quantity+?) WHERE id=?").run(qty, group.id);
  res.json(db.prepare("SELECT * FROM group_buys WHERE id=?").get(group.id));
});

app.get("/api/export/buyers", (req, res) => res.json([
  { id: "b1", company: "Central Asia Fresh Import", country: "Qozog'iston", products: "Olma, uzum, quritilgan meva", requirement: "Sifat saralangan, qadoqlangan mahsulot", contact: "buyer@example.com" },
  { id: "b2", company: "Silk Road Produce Trading", country: "BAA", products: "Gilos, uzum, anor", requirement: "Eksport qadoqlash va kelib chiqish hujjatlari", contact: "trade@example.com" },
  { id: "b3", company: "East Market Foods", country: "Janubiy Koreya", products: "Quritilgan meva, dukkakli", requirement: "Partiya va sifat hujjatlari kelishiladi", contact: "sourcing@example.com" },
  { id: "b4", company: "Volga Agro Import", country: "Rossiya", products: "Piyoz, sabzi, olma", requirement: "Ulgurji yetkazib berish", contact: "supply@example.com" }
]));
app.post("/api/export/inquiries", (req, res) => {
  const { buyer_company, country, product, quantity, target_price, contact, message } = req.body || {};
  const qty = cleanNumber(quantity);
  if (!buyer_company || !country || !product || !qty) return res.status(400).json({ error: "Eksport so'rovi maydonlarini to'ldiring." });
  const r = db.prepare(`INSERT INTO export_inquiries(buyer_company,country,product,quantity,target_price,contact,message)
    VALUES(?,?,?,?,?,?,?)`).run(buyer_company, country, product, qty, Number(target_price) || 0, contact || "", message || "");
  res.status(201).json({ id: r.lastInsertRowid, status: "Yangi so'rov qabul qilindi" });
});
app.get("/api/export/inquiries", auth, (req, res) => res.json(db.prepare("SELECT * FROM export_inquiries ORDER BY id DESC").all()));

app.get("/api/chat", (req, res) => res.json(db.prepare("SELECT * FROM messages ORDER BY id DESC LIMIT 40").all().reverse()));
app.post("/api/chat", (req, res) => {
  const { sender, message } = req.body || {};
  if (!sender || !message || String(message).length > 1000) return res.status(400).json({ error: "Xabarni tekshiring (1000 belgigacha)." });
  db.prepare("INSERT INTO messages(sender,message) VALUES(?,?)").run(sender, message);
  res.status(201).json({ ok: true });
});

app.post("/api/agroai/price", async (req, res) => {
  const { product, region, quantity } = req.body || {};
  const prod = String(product || "Mahsulot").trim();
  const reg = String(region || "O'zbekiston").trim();
  const qty = Number(quantity) || 1;
  const market = db.prepare("SELECT AVG(price) AS avg FROM listings WHERE product LIKE ?").get(`%${prod}%`);

  try {
    const prompt = `Sen O'zbekiston qishloq xo'jaligi bozori bo'yicha AI tahlilchisan.
Mahsulot: "${prod}", Hudud: "${reg}", Miqdor: ${qty} kg.
Platformadagi o'rtacha narx: ${market.avg ? Math.round(market.avg) + " so'm/kg" : "ma'lumot yo'q"}.
O'zbekiston ichki bozoridagi real ulgurji narxlarni hisobga olib, faqat quyidagi JSON formatda javob ber:
{
  "suggested_min": (1 kg uchun minimal tavsiya narx, faqat butun son, masalan 8000),
  "suggested_max": (1 kg uchun maksimal tavsiya narx, faqat butun son, masalan 9500),
  "explanation": "O'zbek tilida 2-3 gaplik qisqa va aniq bozor tahlili, mavsumiylik va sotish bo'yicha maslahat"
}`;
    const ai = await askGemini(prompt, true);
    const low = Number(ai.suggested_min) || 7000;
    const high = Number(ai.suggested_max) || 9000;
    return res.json({
      product: prod, region: reg,
      suggested_min: low, suggested_max: high,
      estimated_total_min: low * qty, estimated_total_max: high * qty,
      explanation: ai.explanation,
      data_source: "Gemini AI + AgroBozor bozor tahlili"
    });
  } catch (err) {
    const reference = market.avg || 7000;
    const low = Math.round(reference * 0.92), high = Math.round(reference * 1.08);
    return res.json({
      product: prod, region: reg,
      suggested_min: low, suggested_max: high,
      estimated_total_min: low * qty, estimated_total_max: high * qty,
      explanation: "AI vaqtincha band bo'lgani uchun bazaviy narxdan hisoblandi.",
      data_source: "AgroBozor zaxira hisobi"
    });
  }
});

app.post("/api/agroai/export-match", async (req, res) => {
  const { product, quantity } = req.body || {};
  const prod = String(product || "Mahsulot").trim();
  const qty = Number(quantity) || 1000;

  try {
    const prompt = `Sen O'zbekiston qishloq xo'jaligi mahsulotlari eksporti bo'yicha AI maslahatchisan.
Fermer "${prod}" mahsulotidan ${qty} kg eksport qilmoqchi.
Ushbu mahsulot uchun eng mos 3 ta potensial xorijiy bozor/xaridor yo'nalishini va eksport talablarini aniqla.
Faqat quyidagi JSON formatda javob ber:
{
  "matches": [
    { "company": "Xaridor turi yoki kompaniya yo'nalishi", "country": "Davlat nomi", "products": ["Qadoqlash, sertifikat va asosiy talablar"] }
  ],
  "note": "O'zbek tilida eksport hujjatlari (fitosanitariya, bojxona) va logistika bo'yicha 2 gaplik amaliy AI tavsiyasi"
}`;
    const ai = await askGemini(prompt, true);
    return res.json({ product: prod, quantity: qty, matches: ai.matches || [], note: ai.note || "" });
  } catch (err) {
    return res.json({
      product: prod, quantity: qty,
      matches: [{ company: "Central Asia Fresh Import", country: "Qozog'iston", products: [prod, "Saralangan ulgurji partiya"] }],
      note: "Zaxira katalogdan ko'rsatildi."
    });
  }
});

app.get("/api/dashboard", (req, res) => {
  const listings = db.prepare("SELECT COUNT(*) AS n FROM listings").get().n;
  const orders = db.prepare("SELECT COUNT(*) AS n FROM orders").get().n;
  const exports = db.prepare("SELECT COUNT(*) AS n FROM export_inquiries").get().n;
  const farmers = db.prepare("SELECT COUNT(DISTINCT farmer) AS n FROM listings").get().n;
  res.json({ listings, orders, exports, farmers });
});

app.use("/api", (req, res) => res.status(404).json({ error: "API manzili topilmadi." }));
app.listen(PORT, () => console.log(`AgroBozor UZ 3.0: http://localhost:${PORT}`));

