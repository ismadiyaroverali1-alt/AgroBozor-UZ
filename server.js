require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("libsql");


const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-this-secret";
const db = process.env.TURSO_DATABASE_URL
  ? new Database(process.env.TURSO_DATABASE_URL, { authToken: process.env.TURSO_AUTH_TOKEN })
  : new Database(path.join(__dirname, "agrobozor.db"));



app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

try { db.pragma("journal_mode = WAL"); } catch {}

db.pragma("foreign_keys = OFF");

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
    image TEXT DEFAULT '',
    delivery TEXT DEFAULT 'Kelishilgan holda',
    packaging TEXT DEFAULT 'Yashik / Qop',
    has_cert INTEGER DEFAULT 0,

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
["image TEXT DEFAULT ''", "phone TEXT DEFAULT ''", "grade TEXT DEFAULT '1-nav'", "min_order REAL DEFAULT 100", "delivery TEXT DEFAULT 'Kelishilgan holda'", "packaging TEXT DEFAULT 'Yashik / Qop'", "has_cert INTEGER DEFAULT 0"].forEach(col => {
 try { db.exec(`ALTER TABLE listings ADD COLUMN ${col}`); } catch {}
});

const count = db.prepare("SELECT COUNT(*) AS n FROM listings").get().n;
if (!count) {
  const add = db.prepare("INSERT INTO listings(farmer,product,category,quantity,unit,price,region,description,phone,grade,min_order,image) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)");
  [
       ["Azizbek fermer xo'jaligi", "Olma (Golden)", "Meva", 12000, "kg", 8500, "Toshkent viloyati", "Eksportbop sara saralangan olma", "+998901234501", "Eksportbop", 500, "https://unsplash.com"],
    ["Baraka Agro", "Uzum (Husayni)", "Meva", 8000, "kg", 12000, "Samarqand viloyati", "Sovutkichli omborda saqlangan yangi hosil", "+998915551202", "Eksportbop", 300, "https://unsplash.com"],
    ["Yangi Hayot issiqxonasi", "Pomidor (Pushti)", "Sabzavot", 5000, "kg", 6500, "Farg'ona viloyati", "Issiqxonada yetishtirilgan, qattiq va sersuv", "+998937773403", "1-nav", 200, "https://unsplash.com"],
    ["Zamin Fermer", "Piyoz", "Sabzavot", 15000, "kg", 3200, "Andijon viloyati", "Quruq, saqlashga chidamli yirik piyoz", "+998944445604", "1-nav", 1000, "https://unsplash.com"],
    ["Sirdaryo Poliz", "Qovun (Mirzacho'l)", "Poliz", 10000, "kg", 4800, "Sirdaryo viloyati", "Shirin va xushbo'y eksportbop qovun", "+998973337805", "Eksportbop", 500, "https://unsplash.com"],
    ["Surxon Agro Eksport", "Karam (Ertagi)", "Sabzavot", 18000, "kg", 2900, "Surxondaryo viloyati", "Daladan to'g'ridan-to'g'ri yuklab beriladi", "+998998112206", "1-nav", 1000, "https://unsplash.com"]

  ].forEach(x => add.run(...x));
}

if (db.prepare("SELECT COUNT(*) AS n FROM warehouses").get().n === 0) {
  const add = db.prepare("INSERT INTO warehouses(name,region,capacity,services,contact) VALUES(?,?,?,?,?)");
  [
    ["Samarqand Agro Ombor", "Samarqand viloyati", "500 tonna", "Sovutish (-2°C...+8°C), saralash, qadoqlash", "+998 90 111 22 33"],
    ["Toshkent Logistika Ombori", "Toshkent viloyati", "800 tonna", "Sovutish, eksport bojxona va fitosanitariya hujjatlari", "+998 90 444 55 66"],
    ["Farg'ona Vodiy Cold Chain", "Farg'ona viloyati", "650 tonna", "Gaz muhitida (ULO) uzoq muddatli saqlash, kalibrlash", "+998 91 650 77 88"],
    ["Surxon Eksport Terminali", "Surxondaryo viloyati", "1 200 tonna", "Tezkor sovutish (pre-cooling), ref-konteyner yuklash", "+998 99 800 99 11"]
  ].forEach(x => add.run(...x));
}
if (db.prepare("SELECT COUNT(*) AS n FROM export_inquiries").get().n === 0) {
  const addExp = db.prepare("INSERT INTO export_inquiries(buyer_company,country,product,quantity,target_price,contact,message,status) VALUES (?,?,?,?,?,?,?,?)");
  [
    ["Magnit Agro Import LLC", "Rossiya (Moskva)", "Yangi uzum (Husayni / Qora kishmish)", 40000, 14500, "+7 495 926-44-10 | agro@magnit-import.ru", "Refrijerator fura orqali DDP Moskva sharti bilan, fitosanitar sertifikat talab qilinadi.", "Faol so'rov"],
    ["Almaty Fresh Trade TOO", "Qozog'iston (Olmaota)", "Issiqxona pomidori (Pushti, 1-nav)", 25000, 11000, "+7 727 312-88-90 | import@almatyfresh.kz", "Haftalik muntazam yetkazib berish, 8-10 kg li karton qutilarda qadoqlangan.", "Faol so'rov"],
    ["Gulf Oasis Foodstuff Trading", "BAA (Dubay)", "Gilos (Bull's Heart, 28+ mm)", 15000, 38000, "+971 4 388-5120 | procurement@gulfoasis.ae", "Avia-kargo (Toshkent - Dubay) uchun 2-5 kg li sovutilgan eksport qutilarda.", "Faol so'rov"],
    ["Xinjiang SilkRoad Dried Fruits Co.", "Xitoy (Urumchi)", "Quritilgan o'rik (Subxoni) va mayiz", 60000, 29000, "+86 991 452-7719 | trade@xjsilkroad.cn", "Xorgos chegara posti orqali, namlik darajasi 16% dan oshmasligi shart.", "Faol so'rov"],
    ["Anadolu Kuruyemiş A.Ş.", "Turkiya (Istanbul)", "Tozalangan yong'oq mag'zi (Yarimtalik)", 20000, 62000, "+90 212 544-1900 | satin@anadolukuru.com.tr", "Vakuum paketlarda 10 kg dan qadoqlangan, sifat laboratoriyasi xulosasi bilan.", "Faol so'rov"],
    ["Seoul Green Valley Corp.", "Janubiy Koreya (Seul)", "Qovun (Mirzacho'l / Torpeda)", 18000, 9500, "+82 2 6011-8430 | global@seoulgreen.kr", "Maxsus zarbaga chidamli to'rli qutilarda, shakar miqdori (Brix) 14%+ bo'lishi kerak.", "Faol so'rov"]
  ].forEach(x => addExp.run(...x));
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
const https = require("https");

async function askGemini(prompt, expectJson = false) {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) throw new Error("GEMINI_API_KEY kiritilmagan.");

  const models = ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.5-flash-lite"];
    


 
  const payload = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
           
      temperature: 0.7, maxOutputTokens: 8192,

      ...(expectJson ? { responseMimeType: "application/json" } : {})
    }
  });

 

  const callModel = (model) => new Promise((resolve, reject) => {
    const req = https.request({
            hostname: ["generativelanguage", "googleapis", "com"].join("."),

      path: `/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      method: "POST",
      timeout: 30000,
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(payload)
      }
    }, res => {
      let raw = "";
      res.on("data", chunk => raw += chunk);
      res.on("end", () => {
        try {
          const data = JSON.parse(raw);
          if (res.statusCode >= 400) return reject(new Error(data.error?.message || "API xato: " + res.statusCode));
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
          resolve(expectJson ? JSON.parse(text) : text);
        } catch (e) {
          reject(new Error("Javobni o'qishda xato: " + e.message));
        }
      });
    });
    req.on("timeout", () => { req.destroy(); reject(new Error("Vaqt tugadi")); });
    req.on("error", err => reject(new Error("Ulanish xatosi: " + err.message)));
    req.write(payload);
    req.end();
  });

  let lastErr;
  for (const model of models) {
    try {
      return await callModel(model);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("AI javob bera olmadi.");
}




app.get("/api/health", (req, res) => res.json({ ok: true, app: "AgroBozor UZ 3.0", database: "SQLite", ai: !!GEMINI_API_KEY }));

["phone TEXT DEFAULT ''", "company TEXT DEFAULT ''", "specialty TEXT DEFAULT ''", "avatar TEXT DEFAULT ''"].forEach(col => {
  try { db.exec(`ALTER TABLE users ADD COLUMN ${col}`); } catch {}
});

app.post("/api/auth/register", async (req, res) => {
  const { name, email, password, role = "farmer", region = "", phone = "", company = "", specialty = "" } = req.body || {};
  if (!name || !email || !password || String(password).length < 8)
    return res.status(400).json({ error: "Ism, email va kamida 8 belgili parol kiriting." });
  if (!phone || String(phone).trim().length < 7)
    return res.status(400).json({ error: "Telefon raqamingizni to'liq kiriting." });
  try {
    const hash = await bcrypt.hash(String(password), 10);
    const cleanRole = role === "buyer" ? "buyer" : "farmer";
    const result = db.prepare("INSERT INTO users(name,email,password_hash,role,region,phone,company,specialty) VALUES(?,?,?,?,?,?,?,?)")
      .run(String(name).trim(), String(email).toLowerCase().trim(), hash, cleanRole, String(region).trim(), String(phone).trim(), String(company).trim(), String(specialty).trim());
    const user = { id: result.lastInsertRowid, name: String(name).trim(), email: String(email).toLowerCase().trim(), role: cleanRole, region: String(region).trim(), phone: String(phone).trim(), company: String(company).trim(), specialty: String(specialty).trim() };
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
   const tokenUser = { id: userRow.id, name: userRow.name, email: userRow.email, role: userRow.role };
  const user = { id: userRow.id, name: userRow.name, email: userRow.email, role: userRow.role, region: userRow.region || "", phone: userRow.phone || "", company: userRow.company || "", specialty: userRow.specialty || "", avatar: userRow.avatar || "" };
  res.json({ token: jwt.sign(tokenUser, JWT_SECRET, { expiresIn: "7d" }), user });

});
app.post("/api/auth/google", (req, res) => {
  const { email, name, avatar } = req.body || {};
  if (!email) return res.status(400).json({ error: "Google email topilmadi" });
  const cleanEmail = String(email).trim().toLowerCase();
  let userRow = db.prepare("SELECT * FROM users WHERE email = ?").get(cleanEmail);
  if (!userRow) {
    const fakeHash = bcrypt.hashSync(Math.random().toString(36) + Date.now(), 10);
    const info = db.prepare("INSERT INTO users (name, email, password_hash, role, region, avatar) VALUES (?, ?, ?, ?, ?, ?)").run(
      String(name || cleanEmail.split("@")[0]).trim(),
      cleanEmail,
      fakeHash,
      "farmer",
      "O'zbekiston",
      String(avatar || "")
    );
    userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(info.lastInsertRowid);
  } else if (avatar && !userRow.avatar) {
    db.prepare("UPDATE users SET avatar = ? WHERE id = ?").run(String(avatar), userRow.id);
    userRow.avatar = String(avatar);
  }
  const tokenUser = { id: userRow.id, name: userRow.name, email: userRow.email, role: userRow.role };
  const user = { id: userRow.id, name: userRow.name, email: userRow.email, role: userRow.role, region: userRow.region || "", phone: userRow.phone || "", company: userRow.company || "", specialty: userRow.specialty || "", avatar: userRow.avatar || "" };
  res.json({ token: jwt.sign(tokenUser, JWT_SECRET, { expiresIn: "7d" }), user });
});

app.patch("/api/auth/profile", auth, (req, res) => {
  const { name, phone = "", company = "", region = "", specialty = "", avatar = "" } = req.body || {};
  if (!name || String(name).trim().length < 2) return res.status(400).json({ error: "Ism kamida 2 ta harf bo'lsin." });
  const cleanName = String(name).trim(), cleanPhone = String(phone).trim(), cleanComp = String(company).trim(), cleanReg = String(region).trim(), cleanSpec = String(specialty).trim(), cleanAv = String(avatar || "");
  db.prepare("UPDATE users SET name=?, phone=?, company=?, region=?, specialty=?, avatar=? WHERE email=?").run(cleanName, cleanPhone, cleanComp, cleanReg, cleanSpec, cleanAv, req.user.email);
  const u = db.prepare("SELECT * FROM users WHERE email = ?").get(req.user.email) || req.user;
  const tokenUser = { id: u.id, name: cleanName, email: u.email, role: u.role };
  const user = { id: u.id, name: cleanName, email: u.email, role: u.role, region: cleanReg, phone: cleanPhone, company: cleanComp, specialty: cleanSpec, avatar: cleanAv };
  res.json({ token: jwt.sign(tokenUser, JWT_SECRET, { expiresIn: "7d" }), user });
});


app.patch("/api/auth/password", auth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 8) return res.status(400).json({ error: "Yangi parol kamida 8 ta belgi bo'lsin." });
  const u = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  if (!u || !(await bcrypt.compare(String(currentPassword || ""), u.password_hash)))
    return res.status(401).json({ error: "Joriy parol noto'g'ri." });
  const hash = await bcrypt.hash(String(newPassword), 10);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, req.user.id);
  res.json({ ok: true });
});

app.get("/api/me", auth, (req, res) => {
  const u = db.prepare("SELECT id, name, email, role, region, phone, company, specialty, avatar FROM users WHERE email = ? OR id = ?").get(req.user.email || "", req.user.id || 0);
  res.json({ user: u || req.user });
});


app.get("/api/listings", (req, res) => {
  const q = `%${String(req.query.q || "").trim()}%`;
  const rows = db.prepare(`SELECT * FROM listings WHERE product LIKE ? OR farmer LIKE ? OR region LIKE ? ORDER BY id DESC`)
    .all(q, q, q);
  res.json(rows);
});
app.post("/api/listings", (req, res) => {
  let u = req.user || null;
  if (!u) {
    try {
      const h = req.headers.authorization || "";
      if (h.startsWith("Bearer ")) {
        const dec = jwt.verify(h.slice(7), JWT_SECRET);
        u = db.prepare("SELECT * FROM users WHERE id = ? OR email = ?").get(dec.id || 0, dec.email || "");
      }
    } catch {}
  }
  const { product, category, quantity, unit, price, region, description, farmer, phone, grade, min_order, image, delivery, packaging, has_cert } = req.body || {};
  const qty = cleanNumber(quantity), cost = cleanNumber(price);
  if (!product || !qty || !cost) return res.status(400).json({ error: "Mahsulot, miqdor va narxni to'g'ri kiriting." });
  const farmerName = (farmer || u?.company || u?.name || "Fermer xo'jaligi").trim();
  const phoneVal = (phone || u?.phone || "").trim();
  const gradeVal = (grade || "1-nav").trim();
  const minOrd = cleanNumber(min_order) || 100;
  const delivVal = (delivery || "Kelishilgan holda").trim();
  const packVal = (packaging || "Yashik / Qop").trim();
  const certVal = has_cert ? 1 : 0;
  const r = db.prepare("INSERT INTO listings(user_id,farmer,product,category,quantity,unit,price,region,description,phone,grade,min_order,image,delivery,packaging,has_cert) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(u?.id || null, farmerName, product.trim(), category || "Meva-sabzavot", qty, unit || "kg", cost, region || u?.region || "O'zbekiston", (description || "").trim(), phoneVal, gradeVal, minOrd, image || "", delivVal, packVal, certVal);
  res.status(201).json(db.prepare("SELECT * FROM listings WHERE id=?").get(r.lastInsertRowid));

});


async function sendTelegramNotify(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chats = (process.env.TELEGRAM_CHAT_ID || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!token || !chats.length) return;
  for (const chat_id of chats) {
    try {
        const tgUrl = ["https://", "api.", "telegram.org/bot", token, "/sendMessage"].join("");
      const r = await fetch(tgUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id, text })
      });
      console.log("TG_STATUS:", chat_id, r.status, await r.text());
    } catch (e) { console.error("TG_ERR:", e.message); }
   
  }
}

app.post("/api/orders", (req, res) => {
  const { listing_id, buyer_name, buyer_contact, quantity } = req.body || {};
  const qty = cleanNumber(quantity);
  const item = db.prepare("SELECT * FROM listings WHERE id=?").get(Number(listing_id));
  if (!item || !buyer_name || !qty || qty > item.quantity) return res.status(400).json({ error: "Buyurtma ma'lumotlari noto'g'ri yoki mahsulot yetarli emas." });
  const total = qty * item.price;
  const r = db.prepare("INSERT INTO orders(listing_id,buyer_name,buyer_contact,quantity,total) VALUES(?,?,?,?,?)")
    .run(item.id, buyer_name, buyer_contact || "", qty, total);
  db.prepare("UPDATE listings SET quantity=quantity-? WHERE id=?").run(qty, item.id);
  const msg = `YANGI B2B BUYURTMA (#${r.lastInsertRowid})\n\nMahsulot: ${item.product}\nSotuvchi: ${item.farmer} (${item.region})\nXaridor: ${buyer_name}\nAloqa: ${buyer_contact || "Ko'rsatilmagan"}\nMiqdor: ${qty.toLocaleString()} ${item.unit || "kg"}\nJami summa: ${total.toLocaleString()} so'm`;
  sendTelegramNotify(msg);
  res.status(201).json({ id: r.lastInsertRowid, total, status: "Yangi" });
});

app.get("/api/orders", auth, (req, res) => res.json(db.prepare("SELECT * FROM orders ORDER BY id DESC LIMIT 100").all()));
app.delete("/api/listings/:id", auth, (req, res) => {
  const item = db.prepare("SELECT * FROM listings WHERE id = ?").get(req.params.id);
  if (!item) return res.status(404).json({ error: "E'lon topilmadi." });
  if (item.user_id !== req.user.id) return res.status(403).json({ error: "Faqat o'z e'loningizni o'chira olasiz." });
  db.prepare("DELETE FROM listings WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.patch("/api/orders/:id", auth, (req, res) => {
  const { status } = req.body || {};
  if (!["Tasdiqlandi", "Yetkazilmoqda", "Yakunlandi", "Bekor qilindi"].includes(status))
    return res.status(400).json({ error: "Noto'g'ri holat." });
  db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, req.params.id);
  res.json({ ok: true });
});
app.get("/api/export/buyers", (req, res) => {
  res.json(db.prepare("SELECT * FROM export_inquiries ORDER BY id DESC").all());
});
app.post("/api/export/inquiries", (req, res) => {
  const { buyer_company, country, product, quantity, target_price, contact, message } = req.body || {};
  if (!product) return res.status(400).json({ error: "Mahsulot nomini kiriting." });
  const r = db.prepare("INSERT INTO export_inquiries(buyer_company,country,product,quantity,target_price,contact,message,status) VALUES (?,?,?,?,?,?,?,?)")
    .run(buyer_company || "O'zbekiston eksportyori", country || "O'zbekiston", product, Number(quantity) || 0, Number(target_price) || 0, contact || "", message || "", "Taklif yuborildi");
  res.status(201).json(db.prepare("SELECT * FROM export_inquiries WHERE id = ?").get(r.lastInsertRowid));
});


app.get("/api/warehouses", (req, res) => res.json(db.prepare("SELECT * FROM warehouses ORDER BY id DESC").all()));
app.post("/api/warehouses", auth, (req, res) => {
  const { name, region, capacity, services, contact } = req.body || {};
  if (!name || !region) return res.status(400).json({ error: "Ombor nomi va hududini kiriting." });
  const r = db.prepare("INSERT INTO warehouses(name,region,capacity,services,contact) VALUES(?,?,?,?,?)")
    .run(name, region, capacity || "", services || "", contact || "");
   res.status(201).json(db.prepare("SELECT * FROM warehouses WHERE id=?").get(r.lastInsertRowid));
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
  "suggested_min": 8000,
  "suggested_max": 9500,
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
    return res.status(500).json({ error: "Gemini AI xatosi: " + err.message });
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
    return res.status(500).json({ error: "Gemini AI xatosi: " + err.message });
  }
});
app.post("/api/agroai/chat", async (req, res) => {
  const { message, history = [] } = req.body || {};
  const msg = String(message || "").trim();
  if (!msg) return res.status(400).json({ error: "Savol yozing." });

  try {
    const context = Array.isArray(history)
      ? history.slice(-6).map(m => `${m.role === "user" ? "Foydalanuvchi" : "AgroAI"}: ${m.text}`).join("\n")
      : "";
       const prompt = `Sen "AgroBozor UZ 3.0" — O'zbekiston ulgurji qishloq xo'jaligi savdo platformasining AI Agronomi va Bozor maslahatchisisan.
Platforma bo'limlari: Mahsulotlar bozori (ulgurji savdo), Narx takliflari, Guruh xaridi, Sovutkichli omborlar, AgroExport (xorijiy xaridorlar) va Fermerlar hamjamiyati chati.

Qoidalar:
- O'zbek tilida samimiy, aniq va amaliy javob ber.
- Javobni cho'zib yuborma: 120–180 so'z atrofida (2–3 qisqa xatboshi yoki 4–5 ta lo'nda bandda) to'liq, tugallangan holda yoz. Gap oxirida fikr chala qolmasin.
- Muhim so'zlarni **qalin** qilib ajrat va oxirida bitta qisqa amaliy tavsiya ber.
${context ? "\nOldingi suhbat:\n" + context + "\n" : ""}
Savol: ${msg}`;
 

    const reply = await askGemini(prompt, false);
    return res.json({ reply });
  } catch (err) {
    return res.status(500).json({ error: "AI javob bera olmadi: " + err.message });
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
