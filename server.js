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

app.get("/api/health", (req, res) => res.json({ ok: true, app: "AgroBozor UZ 3.0", database: "SQLite" }));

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

app.post("/api/agroai/price", (req, res) => {
  const { product, region, quantity } = req.body || {};
  const base = { "Olma": 8500, "Uzum": 12000, "Pomidor": 6500, "Piyoz": 3200, "Gilos": 18000, "Anor": 14000, "Kartoshka": 4000 };
  const market = db.prepare("SELECT AVG(price) AS avg, MIN(price) AS min, MAX(price) AS max FROM listings WHERE product LIKE ?")
    .get(`%${String(product || "")}%`);
  const reference = market.avg || base[product] || 7000;
  const qty = Number(quantity) || 1;
  const low = Math.round(reference * 0.92), high = Math.round(reference * 1.08);
  res.json({
    product: product || "Mahsulot", region: region || "Hudud ko'rsatilmagan",
    suggested_min: low, suggested_max: high, estimated_total_min: low * qty, estimated_total_max: high * qty,
    explanation: "Bu dastlabki demo bahosi: platformadagi e'lonlar yoki namunaviy narxdan hisoblandi. Rasmiy bozor kotirovkasi yoki kafolatlangan prognoz emas.",
    data_source: market.avg ? "AgroBozor e'lonlarining o'rtacha narxi" : "Namunaviy ma'lumot"
  });
});
app.post("/api/agroai/export-match", (req, res) => {
  const { product, quantity } = req.body || {};
  const buyers = [
    { company: "Central Asia Fresh Import", country: "Qozog'iston", products: ["Olma", "Uzum", "Piyoz"] },
    { company: "Silk Road Produce Trading", country: "BAA", products: ["Gilos", "Uzum", "Anor"] },
    { company: "East Market Foods", country: "Janubiy Koreya", products: ["Quritilgan meva", "Loviya"] },
    { company: "Volga Agro Import", country: "Rossiya", products: ["Piyoz", "Sabzi", "Olma", "Kartoshka"] }
  ];
  const matches = buyers.filter(b => b.products.some(p => String(product || "").toLowerCase().includes(p.toLowerCase()) || p.toLowerCase().includes(String(product || "").toLowerCase())));
  res.json({ product, quantity: Number(quantity) || 0, matches, note: "Moslik mahsulot nomi asosidagi demo qidiruv. Xaridorlar namunaviy; real shartnoma yoki xarid kafolati emas." });
});
app.get("/api/dashboard", (req, res) => {
  const listings = db.prepare("SELECT COUNT(*) n FROM listings").get().n;
  const orders = db.prepare("SELECT COUNT(*) n FROM orders").get().n;
  const exports = db.prepare("SELECT COUNT(*) n FROM export_inquiries").get().n;
  const farmers = db.prepare("SELECT COUNT(DISTINCT farmer) n FROM listings").get().n;
  res.json({ listings, orders, exports, farmers });
});

app.use("/api", (req, res) => res.status(404).json({ error: "API manzili topilmadi." }));
app.listen(PORT, () => console.log(`AgroBozor UZ 3.0: http://localhost:${PORT}`));
