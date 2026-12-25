// ==============================================================
// 📱 MINI APP SERVERI — botdagi barcha foydalanuvchi bo'limlari
// --------------------------------------------------------------
// Qo'shimcha paket kerak emas: Node.js ichki modullari + loyihadagi axios va sharp.
// Bot bilan bitta jarayonda ishlaydi, bitta bazadan va bitta qoidalar to'plamidan
// foydalanadi: har bir amal (e'lon berish, sotildi, narx, tahrir, VIP, UP, diler...)
// index.js dagi umumiy funksiyani chaqiradi — bot ham aynan shu funksiyani chaqiradi.
//
// Bo'limlar:
//   Bozor (qidiruv)       GET  /api/ads, GET /api/ads/:id
//   E'lon berish          POST /api/upload, POST /api/ads
//   Mening e'lonlarim     GET  /api/my/ads, GET /api/my/ads/:id
//                         POST /api/my/ads/:id/{sold,price,edit,vip,up}
//   Saqlanganlar          GET  /api/favorites, POST /api/favorites/:id
//   Obunalar              GET/POST /api/alerts, DELETE /api/alerts/:id
//   Narx takliflari       POST /api/offers, POST /api/offers/:id (accept|reject|counter|agree|decline), GET /api/offers?adId=
//   Xizmatlar             POST /api/evaluate, GET /api/referral, POST /api/dealer,
//                         GET/POST /api/salon-ad
//   Rasmlar               GET  /api/photo/:adId/:idx  (imzolangan havola, bot tokeni oshkor qilinmaydi)
//
// Xavfsizlik: har bir so'rovda Telegram yuborgan initData bot tokeni bilan tekshiriladi.
// ==============================================================
const { dealStatus } = require("./market");
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const zlib = require("zlib");

let axios = null, sharp = null;
try { axios = require("axios"); } catch (e) {}
// Telegram fayl serveridan yuklash: aloqa uzilsa (ECONNRESET, timeout, 5xx) 3 martagacha qayta urinadi
async function tgGet(url, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await axios.get(url, { responseType: "arraybuffer", timeout: 20000 }); }
    catch (e) {
      last = e;
      const st = e.response && e.response.status;
      if (!(["ECONNRESET", "ETIMEDOUT", "ECONNABORTED", "EAI_AGAIN", "EPIPE"].includes(e.code) || (st && st >= 500) || st === 429)) break;
      await new Promise((r) => setTimeout(r, 600 * (i + 1)));
    }
  }
  throw last;
}
try { sharp = require("sharp"); } catch (e) {}

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;   // 10 MB (forma rasmlarni oldindan kichraytiradi)
const MAX_VIDEO_BYTES = 49 * 1024 * 1024;   // Telegram Bot API yuklash chegarasi ~50 MB
const MAX_JSON_BYTES = 64 * 1024;
const UPLOAD_TTL_MS = 3 * 60 * 60 * 1000;   // yuklangan fayl 3 soat ichida ishlatilishi kerak
const UPLOADS_PER_WINDOW = 30;              // bitta foydalanuvchi 30 daqiqada eng ko'pi 30 ta fayl
const UPLOAD_WINDOW_MS = 30 * 60 * 1000;
const PAGE_SIZE = 20;
const PHOTO_CACHE_MAX = 60; // 💸 Railway RAM tejash (400 edi) — kattalashtirilmasin
const STATIC_FILES = {
  "/": "index.html", "/index.html": "index.html", "/app.js": "app.js", "/app.css": "app.css",
  // Shriftlar o'zimizda (Google Fonts'ga bog'liq emas — sekin internetda ham tez ochiladi)
  "/fonts/onest.woff": "fonts/onest.woff", "/fonts/unbounded.woff": "fonts/unbounded.woff", "/fonts/permanent-marker.woff": "fonts/permanent-marker.woff",
};
// Marka nomidan fayl nomi: "Mercedes-Benz" → "mercedes-benz", "Lada (VAZ)" → "lada-vaz"
const brandSlug = (name) => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// webapp/brands papkasidagi logotiplar ro'yxati (1 daqiqa keshlanadi): { slug: "/brands/slug.png" }
let logoCache = { t: 0, map: {} };
function brandLogos() {
  if (Date.now() - logoCache.t < 60000) return logoCache.map;
  const map = {};
  try {
    for (const f of fs.readdirSync(path.join(__dirname, "webapp", "brands"))) {
      const m = f.toLowerCase().match(/^([a-z0-9-]{1,40})\.(png|svg|webp)$/);
      if (m && (!map[m[1]] || m[2] === "svg")) map[m[1]] = `/brands/${m[1]}.${m[2]}`;
    }
  } catch (e) { /* papka yo'q — logotipsiz */ }
  logoCache = { t: Date.now(), map };
  return map;
}
const STATIC_TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff": "font/woff" };

// Telegram initData imzosini tekshiradi. To'g'ri bo'lsa foydalanuvchi obyektini qaytaradi.
// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
function validateInitData(initData, botToken, maxAgeSec = 24 * 60 * 60) {
  if (!initData || !botToken) return null;
  let params;
  try { params = new URLSearchParams(initData); } catch (e) { return null; }
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return null;

  const pairs = [];
  for (const [k, v] of params.entries()) if (k !== "hash") pairs.push([k, v]);
  pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const dataCheckString = pairs.map(([k, v]) => `${k}=${v}`).join("\n");

  const secret = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const calc = crypto.createHmac("sha256", secret).update(dataCheckString).digest("hex");
  if (!crypto.timingSafeEqual(Buffer.from(calc, "hex"), Buffer.from(hash.toLowerCase(), "hex"))) return null;

  const authDate = Number(params.get("auth_date"));
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return null;

  try {
    const user = JSON.parse(params.get("user") || "null");
    return user && user.id ? user : null;
  } catch (e) {
    return null;
  }
}

function stripHtml(s) {
  return String(s || "").replace(/<[^>]+>/g, "").replace(/^[❗️❌⏳✅🚫]+\s*/u, "").trim();
}

// ⚡ Tezlik: 1 KB dan katta javoblar siqiladi (gzip — sekin internetda 5–8 barobar kam trafik).
//   o.etag — javob o'zgarmagan bo'lsa 304 (ilova qayta yuklamaydi; katalog kabi kam o'zgaradigan ma'lumot uchun)
function sendJson(res, status, obj, o = {}) {
  const body = JSON.stringify(obj);
  const h = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": o.etag ? "private, no-cache" : "no-store" };
  if (o.etag && status === 200) {
    const tag = `"j${crypto.createHash("sha1").update(body).digest("base64url").slice(0, 20)}"`;
    h.ETag = tag;
    if (res.__inm && res.__inm === tag) { res.writeHead(304, h); return res.end(); }
  }
  if (body.length > 1024 && /\bgzip\b/.test(res.__ae || "")) {
    const z = zlib.gzipSync(body, { level: 6 });
    res.writeHead(status, { ...h, "Content-Encoding": "gzip", Vary: "Accept-Encoding", "Content-Length": z.length });
    return res.end(z);
  }
  res.writeHead(status, { ...h, "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}

// ⚡ Statik fayllar (app.js, app.css, index.html): bir marta o'qiladi va oldindan siqiladi (brotli + gzip).
//   app.js / app.css havolalariga «?v=<hash>» qo'shiladi → telefon ularni 1 yil keshda saqlaydi va har ochilishda
//   qayta yuklamaydi; yangi versiya chiqsa hash o'zgaradi va yangisi avtomatik olinadi. index.html — har safar
//   tekshiriladi, lekin o'zgarmagan bo'lsa 304 (bir necha bayt).
let slowLogAt = 0;
const staticCache = new Map(); // file -> { raw, gz, br, etag, hash }
function staticEntry(file, transform) {
  let e = staticCache.get(file);
  if (e) return e;
  let raw = fs.readFileSync(file);
  if (transform) raw = Buffer.from(transform(raw.toString("utf8")));
  const hash = crypto.createHash("sha1").update(raw).digest("hex").slice(0, 12);
  const compressible = /\.(js|css|html|svg|json)$/.test(file);
  e = { raw, hash, etag: `"s${hash}"`,
    gz: compressible ? zlib.gzipSync(raw, { level: 9 }) : null,
    br: compressible ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }) : null };
  staticCache.set(file, e);
  return e;
}
function sendStatic(req, res, e, type, cache) {
  const h = { "Content-Type": type, "Cache-Control": cache, ETag: e.etag, Vary: "Accept-Encoding", "X-Content-Type-Options": "nosniff" };
  if (req.headers["if-none-match"] === e.etag) { res.writeHead(304, h); return res.end(); }
  const ae = String(req.headers["accept-encoding"] || "");
  let body = e.raw;
  if (e.br && /\bbr\b/.test(ae)) { body = e.br; h["Content-Encoding"] = "br"; }
  else if (e.gz && /\bgzip\b/.test(ae)) { body = e.gz; h["Content-Encoding"] = "gzip"; }
  h["Content-Length"] = body.length;
  res.writeHead(200, h);
  res.end(req.method === "HEAD" ? undefined : body);
}

// So'rov tanasini chegaralangan hajmda o'qiydi
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers["content-length"] || 0);
    if (declared > limit) { reject(Object.assign(new Error("Fayl juda katta"), { status: 413 })); req.resume(); return; }
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error("Fayl juda katta"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJson(req) {
  const buf = await readBody(req, MAX_JSON_BYTES);
  if (!buf.length) return {};
  return JSON.parse(buf.toString("utf8"));
}

const int = (v, def = null) => { const n = parseInt(String(v ?? "").replace(/[^\d-]/g, ""), 10); return Number.isFinite(n) ? n : def; };

function startWebApp(deps) {
  const {
    bot, db, catalog, InputFile, mainMenu,
    ADMIN_ID, LOG_CHANNEL_ID, WEBAPP_URL,
    checkCanPostAd, submitNewAdToAdmin, sanitizeText, normalizePhone, parseAdPrice,
    requestSoldToAdmin, changeAdPrice, submitAdEditToAdmin, submitVipRequest, useFreeUp,
    estimateCarPrice, market, submitDealerApplication, getSalonAdStatus, submitSalonAd, getReferralInfo, SALON_LIMITS, SALON_MEDIA_TIP,
    VIP_PRICE, VIP_CARD, VIP_CARD_NAME, payCard, payCardName, salonDailyLimit, promoEnabled, logUserAction, getAdVotes,
    getPrice, getVipDays, PROMOS, PROMO_KINDS, promoDays, paidAdsOn, paidSalonOn, getSalonCredits, SALON_PLANS, salonAppDays, salonPlacement, SALON_PLAN_DESC,
  } = deps;
  // 🔑 Ijara (rent.js)
  const RENT = deps.RENT || null, rentSvc = deps.rentSvc || null;
  const NAS = deps.NAS || null, nasOn = () => !!(deps.nasOn && deps.nasOn()); // 💳 nasiya
  const rentOn = () => !!(deps.rentOn && deps.rentOn());

  const PORT = Number(process.env.PORT) || 3000;
  const BOT_TOKEN = process.env.BOT_TOKEN;
  const STATIC_DIR = path.join(__dirname, "webapp");
  const CHANNEL_URL = "https://t.me/engarzonidamoshina";
  const PHOTO_KEY = crypto.createHmac("sha256", "photo-links").update(String(BOT_TOKEN)).digest();

  const uploads = new Map();        // token -> { userId, kind, fileId, createdAt }
  const uploadCounters = new Map(); // userId -> [timestamps]
  const busy = new Set();           // bir vaqtda ikki marta yuborilmasligi uchun: "userId:amal"
  const photoCache = new Map();     // "adId:idx:w" -> Buffer (eng eskisi birinchi o'chiriladi)
  const recentLogs = new Map();     // "userId|kalit" -> vaqt (bir xil amal logga qayta-qayta yozilmasin)
  const trackCounters = new Map();  // userId -> [timestamps] (/api/track ni suiiste'mol qilmaslik uchun)

  setInterval(() => {
    const now = Date.now();
    for (const [token, u] of uploads) if (now - u.createdAt > UPLOAD_TTL_MS) uploads.delete(token);
    for (const [uid, list] of uploadCounters) {
      const fresh = list.filter(t => now - t < UPLOAD_WINDOW_MS);
      if (fresh.length) uploadCounters.set(uid, fresh); else uploadCounters.delete(uid);
    }
    for (const [k, t] of recentLogs) if (now - t > 30 * 60 * 1000) recentLogs.delete(k);
    for (const [uid, list] of trackCounters) if (!list.some(t => now - t < 60 * 1000)) trackCounters.delete(uid);
  }, 10 * 60 * 1000).unref();

  // ---------- Yordamchilar ----------
  const photoSig = (adId) => crypto.createHmac("sha256", PHOTO_KEY).update(String(adId)).digest("hex").slice(0, 16);
  const photoUrl = (adId, idx, w) => `/api/photo/${adId}/${idx}?w=${w}&s=${photoSig(adId)}`;
  const photoList = (ad) => String(ad.photoId || "").split(",").filter(Boolean);
  // 🏪 Xizmat rasmi: imzolangan havola (file_id oshkor qilinmaydi)
  const svcPhoto = (it) => { if (it) { it.photo = it.ph ? `/api/svc-photo/${it.id}?w=480&h=${it.ph}&s=${photoSig("s" + it.id)}` : null; delete it.ph; } return it; };
  const channelLink = (ad) => (ad.channelMsgId ? `${CHANNEL_URL}/${ad.channelMsgId}` : null);
  const digits = (s) => String(s ?? "").replace(/\D/g, "");
  const spaced = (n) => String(digits(n) || "0").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const money = (n) => `${spaced(n)}$`;
  const adLabel = (ad) => `#${ad.id} ${ad.carDetails}${ad.year ? `, ${ad.year}` : ""}${digits(ad.price) ? `, ${money(ad.price)}` : ""}`;

  // Admin log-kanaliga (botdagi kuzatuv bilan bitta xabarga) "📱" belgisi bilan yozadi.
  // dedupeKey — shu amal windowMs ichida takrorlansa, qayta yozilmaydi.
  function logLine(user, text, dedupeKey = null, windowMs = 10 * 60 * 1000) {
    if (!logUserAction || !text) return;
    if (dedupeKey) {
      const k = `${user.id}|${dedupeKey}`, now = Date.now(), t = recentLogs.get(k);
      if (t && now - t < windowMs) return;
      recentLogs.set(k, now);
    }
    logUserAction({ id: user.id, first_name: user.first_name, username: user.username }, `📱 ${text}`);
  }

  async function once(key, fn) {
    if (busy.has(key)) return { ok: false, error: "Amal bajarilmoqda, biroz kuting..." };
    busy.add(key);
    try { return await fn(); } finally { busy.delete(key); }
  }

  function takeUpload(token, userId, kind) {
    const u = uploads.get(String(token || ""));
    if (!u || u.userId !== userId || (kind && u.kind !== kind)) return null;
    return u;
  }

  // Bozor narxiga solishtirish — kanaldagi belgi bilan BIR XIL hisob (market.js: model + yil + karobka, mediana).
  // Faqat ishonchli bo'lsa (kamida 5 ta o'xshash e'lon) belgi qo'yiladi.
  async function priceBadges(items) {
    const out = new Map();
    if (!market) return out;
    await Promise.all(items.map(async (ad) => {
      try {
        if (ad.deal_type === "rent" || Number(ad.price_is_cash) === 0) return; // 🔑 ijara / 💳 faqat nasiya narxi — solishtirilmaydi
        const c = await market.compareAd(ad);
        if (!c || !c.confident) return;
        if (c.kind === "cheap") out.set(ad.id, { type: "cheap", pct: Math.abs(c.diff), text: `Bozordan ${Math.abs(c.diff)}% arzon`, trusted: dealStatus(ad, c) === "trusted" });
        else if (c.kind === "market") out.set(ad.id, { type: "market", text: "Bozor narxida" });
      } catch (e) {}
    }));
    return out;
  }

  async function favoriteSet(userId, ids) {
    if (!ids.length) return new Set();
    const [rows] = await db.execute(`SELECT adId FROM favorites WHERE userId = ? AND adId IN (${ids.map(() => "?").join(",")})`, [userId, ...ids]);
    return new Set(rows.map(r => Number(r.adId)));
  }

  // ⭐ Statuslar va bepul belgilar (🆕 Yangi, 📉 Narxi tushdi)
  const isoIfActive = (v) => (v && new Date(v).getTime() > Date.now() ? new Date(v).toISOString() : null);
  function promoFlags(ad) {
    const on = ad.status === "active";
    const promos = {
      urgent: on ? isoIfActive(ad.urgent_until) : null, top: on ? isoIfActive(ad.top_until) : null,
      vip: on ? isoIfActive(ad.vip_until) : null, premium: on ? isoIfActive(ad.premium_until) : null,
    };
    const oldP = parseInt(digits(ad.old_price)) || 0, nowP = parseInt(digits(ad.price)) || 0;
    const dropped = on && oldP > nowP && nowP > 0 && ad.price_dropped_at && Date.now() - new Date(ad.price_dropped_at).getTime() < 7 * 864e5;
    return {
      promos,
      isPremium: !!promos.premium, isVip: !!(promos.vip || promos.premium), isUrgent: !!promos.urgent, isTop: !!(promos.top || promos.premium),
      vipUntil: promos.premium && (!promos.vip || promos.premium > promos.vip) ? promos.premium : promos.vip,
      isNew: on && !!ad.posted_at && Date.now() - new Date(ad.posted_at).getTime() < 864e5,
      priceDrop: dropped ? { old: String(oldP), pct: Math.round((1 - nowP / oldP) * 100) } : null,
    };
  }
  function card(ad, badges, favs) {
    const photos = photoList(ad);
    return {
      id: ad.id, title: ad.carDetails, price: digits(ad.price), year: String(ad.year || ""),
      priceUzs: ad.price_uzs ? Number(ad.price_uzs) : null, // 💱 so'mda kiritilgan bo'lsa
      probeg: ad.probeg, region: ad.region, district: ad.district || null, trans: ad.transmission, fuel: ad.fuel,
      photo: photos.length ? photoUrl(ad.id, 0, 480) : null, photosCount: photos.length,
      badge: badges ? badges.get(ad.id) || null : null,
      isFav: favs ? favs.has(Number(ad.id)) : false,
      hasNasiya: !!(ad.nasiya && ad.nasiya !== "Yo'q"),
      status: ad.status, soldPrice: ad.sold_price ? digits(ad.sold_price) : null,
      createdAt: ad.created_at, channelUrl: channelLink(ad),
      modelId: ad.model_id || null, brandId: ad.brand_id || null,
      category: ad.category || "car", capacity: ad.capacity || null, hours: ad.hours != null ? Number(ad.hours) : null, // 🚚 / 🚜
      deal: ad.deal_type === "rent" ? "rent" : "sale", rent: ad.deal_type === "rent" && RENT ? RENT.view(ad) : null, // 🔑 ijara
      inspected: ad.inspected || null, // 🔍 tekshirilgan mashina
      nas: ad.nasiya_json && NAS ? NAS.view(ad) : null, // 💳 nasiya shartlari
      ...promoFlags(ad),
    };
  }
  // Karobka guruhi (avtomat / mexanika) — SQL shart
  function transGroupSql(g) {
    if (g === "A") return "LOWER(transmission) REGEXP 'avto|robot|variator|tiptronic|tiptronik|cvt|dsg|amt|dct'";
    if (g === "M") return "LOWER(transmission) LIKE '%mex%'";
    return null;
  }

  // Ro'yxat boshida turadiganlar: avval 💎 Premium, keyin 🌟 VIP (muddati tugamaganlari)
  async function activeVipIds() {
    try {
      const [rows] = await db.execute("SELECT id, premium_until FROM ads WHERE status = 'active' AND (vip_until > NOW() OR premium_until > NOW())");
      const prem = [], vip = [];
      rows.forEach(r => (r.premium_until && new Date(r.premium_until).getTime() > Date.now() ? prem : vip).push(Number(r.id)));
      return { prem, vip };
    } catch (e) { return { prem: [], vip: [] }; }
  }

  // ---------- Bozor: qidiruv ----------
  async function handleSearch(req, res, user, url) {
    const q = url.searchParams;
    const where = ["status = 'active'"];
    const params = [];
    const brandId = int(q.get("brandId"));
    const modelId = int(q.get("modelId"));
    let modelName = null;

    if (modelId) {
      const m = catalog.modelById(modelId);
      if (m) {
        modelName = m.name;
        const f = catalog.modelFilter(m.id, m.name);
        where.push(f.sql); params.push(...f.params);
      }
    } else if (brandId) {
      const b = catalog.brandById(brandId);
      if (b) { where.push("(brand_id = ? OR (brand_id IS NULL AND carDetails LIKE ?))"); params.push(b.id, `${b.name}%`); }
    }
    const text = sanitizeText(q.get("q"), 60);
    if (text) { where.push("carDetails LIKE ?"); params.push(`%${text}%`); }
    const minPrice = int(q.get("minPrice")), maxPrice = int(q.get("maxPrice"));
    if (minPrice) { where.push("CAST(price AS UNSIGNED) >= ?"); params.push(minPrice); }
    if (maxPrice) { where.push("CAST(price AS UNSIGNED) <= ?"); params.push(maxPrice); }
    const yearFrom = int(q.get("yearFrom")), yearTo = int(q.get("yearTo"));
    if (yearFrom) { where.push("CAST(year AS UNSIGNED) >= ?"); params.push(yearFrom); }
    if (yearTo) { where.push("CAST(year AS UNSIGNED) <= ?"); params.push(yearTo); }
    const opts = catalog.AD_OPTIONS;
    const logParts = []; // admin log uchun qisqa tavsif
    const region = q.get("region"); if (region && opts.regions.includes(region)) { where.push("region = ?"); params.push(region); logParts.push(region); }
    const district = q.get("district"); if (region && district && deps.DIST && deps.DIST.valid(region, district)) { where.push("district = ?"); params.push(district); logParts.push(district); } // 🏘
    // 🚚 / 🚜 Toifa filtri
    const cat = q.get("cat"); if (cat && catalog.CATEGORIES && catalog.CATEGORIES[cat]) { where.push("category = ?"); params.push(cat); logParts.push(catalog.CATEGORIES[cat].short); }
    const trans = q.get("trans"); if (trans && opts.transmissions.includes(trans)) { where.push("transmission = ?"); params.push(trans); logParts.push(trans); }
    const fuel = q.get("fuel"); if (fuel && opts.fuels.includes(fuel)) { where.push("fuel = ?"); params.push(fuel); logParts.push(fuel); }
    if (q.get("nasiya") === "1") { where.push("nasiya IS NOT NULL AND nasiya <> 'Yo''q'"); logParts.push("nasiyaga"); }
    const dmx = int(q.get("downMax")); if (dmx > 0 && dmx <= 100) { where.push("nasiya_json IS NOT NULL AND COALESCE(nas_down, 0) <= ?"); params.push(dmx); logParts.push(`boshlang'ich ${dmx}% gacha`); }
    if (q.get("urgent") === "1") { where.push("urgent_until > NOW()"); logParts.push("shoshilinch"); }
    // ⚡ Tez filtrlar (bosh sahifadagi tugmalar)
    if (q.get("drop") === "1") { where.push("old_price IS NOT NULL AND price_dropped_at > NOW() - INTERVAL 14 DAY AND CAST(old_price AS UNSIGNED) > CAST(price AS UNSIGNED)"); logParts.push("narxi tushgan"); }
    if (q.get("today") === "1") { where.push("created_at > NOW() - INTERVAL 24 HOUR"); logParts.push("bugungi"); }
    if (q.get("prem") === "1") { where.push("(premium_until > NOW() OR vip_until > NOW())"); }
    const since = q.get("since") ? new Date(q.get("since")) : null;
    if (since && !isNaN(since.getTime())) { where.push("created_at > ?"); params.push(since); logParts.push("oxirgi kirishdan beri"); }
    const tg = transGroupSql(q.get("transg")); if (tg) { where.push(tg); logParts.push(q.get("transg") === "A" ? "avtomat" : "mexanika"); }
    // 🔑 Sotuv | Ijara (ijara o'chirilgan bo'lsa — faqat sotuv)
    const dealQ = rentOn() && q.get("dealType") === "rent" ? "rent" : "sale";
    where.push(dealQ === "rent" ? "deal_type = 'rent'" : "COALESCE(deal_type, 'sale') = 'sale'");
    if (dealQ === "rent") {
      logParts.push("ijara");
      const per = q.get("period"); if (per && /^(day|week|month|hour|shift|trip)$/.test(per)) { where.push("rent_json LIKE ?"); params.push(`%"${per}":%`); logParts.push(per === "day" ? "kunlik" : per === "month" ? "oylik" : per); }
      const drv = q.get("driver"); if (drv === "no" || drv === "yes") { where.push("(rent_json LIKE ? OR rent_json LIKE '%\"driver\":\"both\"%')"); params.push(`%"driver":"${drv}"%`); logParts.push(drv === "no" ? "haydovchisiz" : "haydovchi bilan"); }
      if (q.get("free") === "1") { where.push("COALESCE(rent_status, 'free') = 'free'"); logParts.push("bo'sh"); }
    }
    const dealOnly = q.get("deal") === "1";
    if (dealOnly) logParts.push("bozordan arzon");

    const sorts = { new: "created_at DESC, id DESC", price_asc: "CAST(price AS UNSIGNED) ASC, id DESC", price_desc: "CAST(price AS UNSIGNED) DESC, id DESC" };
    // ⭐ VIP e'lonlar har doim birinchi (to'lov tasdiqlangandan keyin VIP_TOP_DAYS kun davomida)
    const top = await activeVipIds();
    const inList = (ids) => (ids.length ? `(id IN (${ids.map(() => "?").join(",")})) DESC, ` : "");
    const vipOrder = inList(top.prem) + inList(top.vip);
    const vipIds = top.prem.concat(top.vip);
    const order = vipOrder + (sorts[q.get("sort")] || sorts.new);
    const page = Math.max(1, int(q.get("page"), 1));
    const whereSql = where.join(" AND ");

    const COLS = "id, carDetails, brand_id, model_id, price, year, probeg, region, transmission, fuel, photoId, nasiya, status, sold_price, created_at, channelMsgId, vip_until, premium_until, urgent_until, top_until, posted_at, old_price, price_dropped_at, price_uzs, category, capacity, hours, deal_type, rent_json, rent_status, rent_from, inspected, nasiya_json, price_is_cash, nas_down, district";
    let cnt, rows, badges;
    if (dealOnly) {
      // «🔥 Arzon»: bozor narxidan kamida 5% arzon (ishonchli hisob) — eng katta chegirmadan boshlab
      const [all] = await db.execute(`SELECT ${COLS} FROM ads WHERE ${whereSql} ORDER BY created_at DESC LIMIT 500`, params);
      const b = await priceBadges(all);
      // Faqat ishonchli arzonlar (7–35%, nasiyasiz) — kanaldagi «eng yaxshi takliflar» bilan bir xil qoida
      const deals = all.filter(r => (b.get(r.id) || {}).type === "cheap" && b.get(r.id).trusted).sort((x, y) => b.get(y.id).pct - b.get(x.id).pct);
      cnt = { total: deals.length };
      rows = deals.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      badges = b;
    } else {
      [[cnt]] = await db.execute(`SELECT COUNT(*) AS total FROM ads WHERE ${whereSql}`, params);
      [rows] = await db.execute(
        `SELECT ${COLS} FROM ads WHERE ${whereSql} ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
        params.concat(vipIds)
      );
      badges = await priceBadges(rows);
    }
    const favs = await favoriteSet(user.id, rows.map(r => Number(r.id)));

    // Qidiruv statistikasi (botdagi kabi): model tanlangan bo'lsa, faqat 1-sahifada
    if (modelId && page === 1 && modelName) {
      db.execute("INSERT INTO search_logs (query, model_id) VALUES (?, ?)", [modelName.toLowerCase(), modelId]).catch(() => {});
    }
    // Admin log: faqat 1-sahifa va biror filtr tanlangan bo'lsa (bo'sh bozorni ochish "Ilovani ochdi" da ko'rinadi)
    if (page === 1) {
      const head = [];
      const mm = modelId ? catalog.modelById(modelId) : null;
      if (mm) head.push(`${mm.brandName} ${mm.name}`);
      else if (brandId && catalog.brandById(brandId)) head.push(catalog.brandById(brandId).name);
      if (text) head.push(`"${text}"`);
      if (minPrice || maxPrice) head.push(minPrice && maxPrice ? `${money(minPrice)}–${money(maxPrice)}` : minPrice ? `${money(minPrice)} dan` : `${money(maxPrice)} gacha`);
      if (yearFrom || yearTo) head.push(yearFrom && yearTo ? `${yearFrom}–${yearTo} yil` : yearFrom ? `${yearFrom} yildan` : `${yearTo} yilgacha`);
      const sortName = { price_asc: "arzonidan", price_desc: "qimmatidan" }[q.get("sort")];
      const parts = head.concat(logParts, sortName ? [sortName] : []);
      if (parts.length) logLine(user, `Qidirdi: ${parts.join(" · ")} → ${Number(cnt.total)} ta e'lon`, `search:${parts.join("|")}`, 2 * 60 * 1000);
    }
    sendJson(res, 200, {
      ok: true, total: Number(cnt.total), page, pages: Math.max(1, Math.ceil(Number(cnt.total) / PAGE_SIZE)),
      items: rows.map(r => card(r, badges, favs)),
    });
  }

  // E'lon sahifasidagi «narx shkalasi» uchun: bozor narxi (mediana), o'rta yarmi oralig'i va nima bilan solishtirilgani
  async function marketStats(ad) {
    if (!market) return null;
    const c = await market.compareAd(ad);
    if (!c) return null;
    return { count: c.count, avg: c.median, median: c.median, min: c.low, max: c.high, label: c.label, confident: c.confident };
  }
  // «O'xshash e'lonlar»: shu model, yili eng yaqinlari
  async function similarAds(ad, user) {
    if (!ad.model_id) return [];
    const [rows] = await db.execute(
      "SELECT a.* FROM ads a WHERE a.status = 'active' AND COALESCE(a.deal_type, 'sale') = '" + (ad.deal_type === "rent" ? "rent" : "sale") + "' AND a.model_id = ? AND a.id <> ? ORDER BY ABS(CAST(a.year AS SIGNED) - ?) ASC, a.created_at DESC LIMIT 8",
      [ad.model_id, ad.id, int(ad.year, 0)]
    );
    if (!rows.length) return [];
    const [badges, favs] = await Promise.all([priceBadges(rows), favoriteSet(user.id, rows.map(r => Number(r.id)))]);
    return rows.map(r => card(r, badges, favs));
  }

  // ---------- Bozor: bitta e'lon ----------
  async function handleAdDetail(req, res, user, adId) {
    const [rows] = await db.execute("SELECT * FROM ads WHERE id = ?", [adId]);
    const ad = rows[0];
    const isOwner = ad && (Number(ad.userId) === user.id || user.id === ADMIN_ID);
    if (!ad || (!["active", "sold"].includes(ad.status) && !isOwner)) return sendJson(res, 404, { ok: false, error: "E'lon topilmadi yoki o'chirilgan." });

    const [[dealer]] = await db.execute("SELECT is_dealer, dealer_name, dealer_paused FROM users WHERE id = ?", [ad.userId]);
    // Faol e'lonlar soni faqat avtosalonlar uchun ko'rsatiladi (admin joylagan e'lonlar va xususiy sotuvchilarda — yo'q)
    let sellerAds = 0;
    const isSalon = !!(dealer && dealer.is_dealer === 1 && dealer.dealer_paused !== 1) && Number(ad.userId) !== ADMIN_ID;
    if (isSalon) try { const [[sc]] = await db.execute("SELECT COUNT(*) AS c FROM ads WHERE userId = ? AND status = 'active'", [ad.userId]); sellerAds = Number(sc?.c) || 0; } catch (e) {}
    const [[saves]] = await db.execute("SELECT COUNT(*) AS cnt FROM favorites WHERE adId = ?", [ad.id]);
    const [badges, favs, market, similar] = await Promise.all([
      priceBadges([ad]), favoriteSet(user.id, [Number(ad.id)]),
      ad.deal_type === "rent" ? null : marketStats(ad).catch(() => null), similarAds(ad, user).catch(() => []),
    ]);
    const photos = photoList(ad);
    logLine(user, `E'lonni ko'rdi: ${adLabel(ad)}${ad.status === "sold" ? " (sotilgan)" : ""}`, `ad:${ad.id}`);
    // 👁 Ko'rishlar: egasi o'z statistikasini doim ko'radi; xaridorga — faqat admin belgilagan chegaradan boshlab
    const V = deps.views;
    let views = Number(ad.views) || 0, viewStats = null;
    if (V) {
      if (await V.record(ad, user.id)) views += 1;
      if (isOwner) {
        const today = await V.today([Number(ad.id)]);
        viewStats = { views, contacts: Number(ad.contacts) || 0, today: today.get(Number(ad.id)) || 0 };
      }
    }
    const showViews = viewStats ? views : V && views >= V.minShow() && views > 0 ? views : null;
    // 💬 Narx taklifi: xaridorga — tugma/holat, egasiga — javob kutayotganlar soni
    let offer = null;
    if (deps.offers && ad.deal_type !== "rent") {
      try {
        if (Number(ad.userId) === user.id) offer = { pending: (await deps.offers.pendingCounts([Number(ad.id)])).get(Number(ad.id)) || 0 };
        else if (!isOwner) {
          const mine = await deps.offers.forBuyer(ad.id, user.id);
          const can = deps.offers.allowedFor(ad, user.id);
          if (can || mine) offer = { can, mine };
        }
      } catch (e) {}
    }
    // 📵 Ijara mashinasi band bo'lsa — raqam faqat egasi va adminga ko'rinadi
    const RM = require("./rent");
    const phoneHidden = !isOwner && RM.hidePhone(ad, deps.rentHidePhone ? deps.rentHidePhone() : true);
    sendJson(res, 200, {
      ok: true,
      ad: {
        ...card(ad, badges, favs),
        paint: ad.paint, color: ad.color, phone: phoneHidden ? null : ad.phone, phone2: phoneHidden ? null : ad.phone2 || null,
        phoneHidden: phoneHidden ? (RM.isPerm(ad) ? "perm" : "busy") : null,
        history: ad.history && ad.history !== "Ko'rsatilmagan" ? ad.history : null,
        barter: ad.barter && ad.barter !== "Yo'q" ? ad.barter : null,
        nasiya: ad.nasiya && ad.nasiya !== "Yo'q" ? ad.nasiya : null,
        dealerOffer: ad.dealer_offer || null,
        photos: photos.map((_, i) => photoUrl(ad.id, i, 1080)),
        thumbs: photos.map((_, i) => photoUrl(ad.id, i, 480)),
        hasVideo: !!ad.videoId,
        dealer: dealer && dealer.is_dealer === 1 && dealer.dealer_paused !== 1 ? dealer.dealer_name : null,
        saves: Number(saves.cnt), isOwner: !!isOwner,
        sellerAds,
        views: showViews, viewStats,
        offer,
        market, // { count, avg, min, max } yoki null
        // 🔑 Ijara: kalkulyator namunalari, bozor narxi, so'rov tugmasi
        rentInfo: ad.deal_type === "rent" && rentSvc ? {
          calc: [1, 3, 7, 30].map((n) => ({ days: n, c: rentSvc.calcCost(ad, n) })).filter((x) => x.c).map(({ days, c }) => ({ days, total: c.total, deposit: c.deposit, cur: c.cur, text: c.text })),
          market: await rentSvc.market(ad).catch(() => null),
          canRequest: !!(deps.rentRequestsOn && deps.rentRequestsOn()) && !isOwner && ad.status === "active" && !require("./rent").isPerm(ad),
          trusted: !!(dealer && dealer.is_dealer === 1 && dealer.dealer_paused !== 1),
          busy: rentSvc.calOn() ? await rentSvc.busyDays(ad.id).catch(() => []) : null, // 📅 band kunlar
        } : null,
      },
      similar,
    });
  }

  // ---------- 🏢 Avtosalon kabineti ----------
  async function cabinetUser(user) {
    if (!(deps.flags && deps.flags().cabinet)) return { error: "Kabinet vaqtincha o'chirilgan." };
    const [[u]] = await db.execute("SELECT is_dealer, dealer_paused, dealer_name FROM users WHERE id = ?", [user.id]);
    if (!u || Number(u.is_dealer) !== 1) return { error: "Kabinet faqat tasdiqlangan avtosalonlar uchun." };
    return { u };
  }
  async function handleCabinet(req, res, user) {
    const c = await cabinetUser(user); if (c.error) return sendJson(res, 403, { ok: false, error: c.error });
    const one = async (sql, p) => { try { const [[r]] = await db.execute(sql, p); return r || {}; } catch (e) { return {}; } };
    const uid = user.id;
    const [act, sold, fav, off, qs] = await Promise.all([
      one("SELECT COUNT(*) n, COALESCE(SUM(views),0) views, COALESCE(SUM(contacts),0) contacts, SUM(deal_type = 'rent') rent FROM ads WHERE userId = ? AND status = 'active'", [uid]),
      one("SELECT COUNT(*) n, AVG(DATEDIFF(sold_at, created_at)) days FROM ads WHERE userId = ? AND status = 'sold' AND sold_at >= NOW() - INTERVAL 30 DAY", [uid]),
      one("SELECT COUNT(*) n FROM favorites f JOIN ads a ON a.id = f.adId WHERE a.userId = ? AND a.status = 'active'", [uid]),
      one("SELECT COUNT(*) n FROM offers WHERE sellerId = ? AND created_at >= NOW() - INTERVAL 30 DAY", [uid]),
      one("SELECT COUNT(*) n FROM quick_offers WHERE dealer_id = ? AND created_at >= NOW() - INTERVAL 30 DAY", [uid]),
    ]);
    sendJson(res, 200, { ok: true, name: c.u.dealer_name, paused: Number(c.u.dealer_paused) === 1,
      kpi: { active: Number(act.n) || 0, rent: Number(act.rent) || 0, views: Number(act.views) || 0, contacts: Number(act.contacts) || 0, saves: Number(fav.n) || 0,
        sold30: Number(sold.n) || 0, sellDays: sold.days != null ? Math.round(Number(sold.days)) : null, offers30: Number(off.n) || 0, quickOffers30: Number(qs.n) || 0 } });
  }
  async function handleCabinetBulk(req, res, user) {
    const c = await cabinetUser(user); if (c.error) return sendJson(res, 403, { ok: false, error: c.error });
    const b = (await readJson(req)) || {};
    const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map((x) => int(x)).filter(Boolean))].slice(0, 30);
    if (!ids.length) return sendJson(res, 400, { ok: false, error: "E'lon tanlanmagan." });
    let done = 0; const errors = [];
    for (const id of ids) {
      try {
        const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ? AND userId = ? AND status = 'active'", [id, user.id]);
        if (!ad) { errors.push(`#${id}: topilmadi`); continue; }
        let r = { ok: false, error: "Noma'lum amal" };
        if (b.action === "price_pct") {
          const pct = Math.max(1, Math.min(30, int(b.value)));
          if (ad.deal_type === "rent") { errors.push(`#${id}: ijara e'loni`); continue; }
          const nv = ad.price_uzs ? Math.round((Number(ad.price_uzs) * (100 - pct)) / 100 / 100000) * 100000 : Math.round((Number(String(ad.price).replace(/\D/g, "")) * (100 - pct)) / 100 / 10) * 10;
          r = await changeAdPrice({ adId: id, userId: user.id, newPrice: String(nv) });
        } else if (b.action === "rent_free" || b.action === "rent_busy") {
          r = rentSvc ? await rentSvc.setStatus(id, user.id, b.action === "rent_busy" ? "busy" : "free", null) : r;
        } else if (b.action === "sold") {
          if (ad.deal_type === "rent") { errors.push(`#${id}: ijara e'loni`); continue; }
          r = await requestSoldToAdmin({ adId: id, userId: user.id, firstName: user.first_name, soldPrice: null });
        }
        if (r && r.ok) done++; else errors.push(`#${id}: ${String((r && r.error) || "xato").replace(/<[^>]+>/g, "")}`);
      } catch (e) { errors.push(`#${id}: ${e.message}`); }
      await new Promise((r) => setTimeout(r, 150));
    }
    logLine(user, `🏢 Kabinet: ${b.action} — ${done}/${ids.length}`, "cab");
    sendJson(res, 200, { ok: true, done, errors });
  }

  // ---------- 🔑 Ijara: so'rov va bo'sh/band ----------
  async function handleRentRequest(req, res, user) {
    if (!rentSvc || !(deps.rentRequestsOn && deps.rentRequestsOn())) return sendJson(res, 403, { ok: false, error: "Ijara so'rovlari vaqtincha o'chirilgan." });
    const body = await readJson(req);
    const r = await rentSvc.createRequest({ adId: int(body.adId), user, startDate: body.startDate, days: body.days, phone: sanitizeText(body.phone, 20), note: sanitizeText(body.note, 200) });
    if (r.ok) logLine(user, `Ijaraga so'rov yubordi: #${int(body.adId)}, ${int(body.days)} kun`, `rentreq:${int(body.adId)}`);
    sendJson(res, r.ok ? 200 : 400, r);
  }
  async function handleRentStatus(req, res, user, adId) {
    if (!rentSvc) return sendJson(res, 404, { ok: false, error: "Topilmadi" });
    const body = await readJson(req);
    const r = await rentSvc.setStatus(adId, user.id, body.status === "perm" ? "perm" : body.status === "busy" ? "busy" : "free", body.from || null);
    sendJson(res, r.ok ? 200 : 400, r);
  }

  // ---------- Rasm proksi (bot tokeni brauzerga chiqmaydi) ----------
  // 🖼 Rasm proksi — Telegram'ga yuk kamroq, tarmoq uzilishlariga chidamli:
  //   • file_path keshi (getFile natijasi ~1 soat amal qiladi; faqat qisqa matnlar — RAM'ga deyarli ta'sir qilmaydi)
  //   • bir vaqtda ko'pi bilan 4 ta yuklash (bozor ochilganda 20+ rasm birdan so'ralganda tarmoq «tiqilib» qolmasin)
  //   • bir xil rasmga parallel so'rovlar birlashtiriladi; tarmoq xatosida 3 martagacha qayta urinish
  //   • baribir bo'lmasa — 503 (ilova rasmni o'zi qayta so'raydi), logga daqiqasiga bitta qisqa qator
  const filePathCache = new Map(); // fileId -> { p, t }
  const FILEPATH_MAX = 800, FILEPATH_TTL = 50 * 60 * 1000;
  const photoInflight = new Map();
  let photoActive = 0; const photoQueue = [];
  const photoSlot = () => new Promise((r) => { if (photoActive < 4) { photoActive++; r(); } else photoQueue.push(r); });
  const photoFree = () => { const n = photoQueue.shift(); if (n) n(); else photoActive--; };
  const isNetErr = (e) => !!e && (/Network request|ECONNRESET|ETIMEDOUT|ECONNREFUSED|EAI_AGAIN|socket hang up|fetch failed|timeout/i.test(String(e.message || "")) || (e.error_code >= 500) || e.error_code === 429);
  async function filePathOf(fileId) {
    const c = filePathCache.get(fileId);
    if (c && Date.now() - c.t < FILEPATH_TTL) return c.p;
    let last;
    for (let i = 0; i < 3; i++) {
      try {
        const f = await bot.api.getFile(fileId);
        filePathCache.set(fileId, { p: f.file_path, t: Date.now() });
        if (filePathCache.size > FILEPATH_MAX) filePathCache.delete(filePathCache.keys().next().value);
        return f.file_path;
      } catch (e) {
        last = e;
        if (!isNetErr(e)) break;
        await new Promise((r) => setTimeout(r, 500 * (i + 1) + Math.random() * 300));
      }
    }
    throw last;
  }
  let photoErrN = 0, photoErrAt = 0;
  function photoErrLog(adId, e) {
    photoErrN++;
    if (Date.now() - photoErrAt < 60000) return;
    photoErrAt = Date.now();
    console.error(`🖼 Rasm yuklanmadi (oxirgi 1 daqiqada ${photoErrN} ta, masalan #${adId}): ${String(e && e.message || e).slice(0, 120)}`);
    photoErrN = 0;
  }
  // ⚡ Diskdagi rasm keshi: kichraytirilgan rasmlar konteyner diskida saqlanadi (RAM sarflanmaydi).
  //   RAM keshidan (60 ta) chiqib ketgan rasm Telegram'dan qayta yuklanmaydi — diskdan bir zumda beriladi.
  //   Hajmi ~150 MB bilan cheklangan; eng eskilari o'chiriladi. Qayta deploy'da tozalanadi — bu normal.
  const PHOTO_DIR = path.join(require("os").tmpdir(), "ab-photo");
  const PHOTO_DISK_MAX = 150 * 1024 * 1024;
  let photoDiskOk = true, photoWrites = 0;
  try { fs.mkdirSync(PHOTO_DIR, { recursive: true }); } catch (e) { photoDiskOk = false; }
  function prunePhotoDisk() {
    fs.promises.readdir(PHOTO_DIR).then(async (names) => {
      const st = [];
      for (const n of names) { try { const x = await fs.promises.stat(path.join(PHOTO_DIR, n)); st.push([n, x.size, x.atimeMs || x.mtimeMs]); } catch (e) {} }
      let total = st.reduce((a, x) => a + x[1], 0);
      if (total <= PHOTO_DISK_MAX) return;
      st.sort((a, b) => a[2] - b[2]);
      for (const [n, size] of st) { if (total <= PHOTO_DISK_MAX * 0.8) break; await fs.promises.unlink(path.join(PHOTO_DIR, n)).catch(() => {}); total -= size; }
    }).catch(() => {});
  }
  async function loadPhoto(adId, idx, w, fmt = "jpeg", fid) {
    let fileId = fid;
    if (fileId === undefined) { const [rows] = await db.execute("SELECT photoId FROM ads WHERE id = ?", [adId]); fileId = rows[0] ? photoList(rows[0])[idx] : null; }
    if (!fileId || !axios) return null;
    // fayl nomida rasm id'sining xeshi — e'lon rasmi almashtirilsa eski rasm berilmaydi
    const diskFile = photoDiskOk ? path.join(PHOTO_DIR, `${adId}_${idx}_${w}_${crypto.createHash("sha1").update(fileId).digest("hex").slice(0, 10)}.${fmt === "webp" ? "webp" : "jpg"}`) : null;
    if (diskFile) { try { return await fs.promises.readFile(diskFile); } catch (e) {} }
    await photoSlot();
    try {
      let resp;
      try { resp = await tgGet(`https://api.telegram.org/file/bot${BOT_TOKEN}/${await filePathOf(fileId)}`); }
      catch (e) { // fayl yo'li eskirgan bo'lishi mumkin — yangisini olib, yana bir marta
        filePathCache.delete(fileId);
        resp = await tgGet(`https://api.telegram.org/file/bot${BOT_TOKEN}/${await filePathOf(fileId)}`);
      }
      let buf = Buffer.from(resp.data);
      if (sharp) {
        // WebP — JPEG'dan ~30% yengil, sifat bir xil (Telegram ichidagi brauzerlar qo'llaydi)
        try { const im = sharp(buf).rotate().resize({ width: w, withoutEnlargement: true }); buf = await (fmt === "webp" ? im.webp({ quality: 72, effort: 3 }) : im.jpeg({ quality: 78, mozjpeg: true })).toBuffer(); } catch (e) {}
        if (diskFile) fs.promises.writeFile(diskFile, buf).then(() => { if (++photoWrites % 100 === 0) prunePhotoDisk(); }).catch(() => {});
      }
      return buf;
    } finally { photoFree(); }
  }
  async function handlePhoto(req, res, adId, idx, url, svcId) {
    if (url.searchParams.get("s") !== photoSig(svcId ? "s" + svcId : adId)) { res.writeHead(403); return res.end(); }
    let fid;
    if (svcId) { fid = deps.services ? await deps.services.photoFile(svcId) : null; if (!fid) { res.writeHead(404); return res.end(); } adId = "s" + svcId; }
    const w = [240, 480, 1080].includes(int(url.searchParams.get("w"))) ? int(url.searchParams.get("w")) : 480;
    const fmt = /image\/webp/.test(String(req.headers.accept || "")) ? "webp" : "jpeg";
    const key = `${adId}:${idx}:${w}:${fmt}${fid ? ":" + fid.slice(-12) : ""}`;
    let buf = photoCache.get(key);
    if (!buf) {
      let pr = photoInflight.get(key);
      if (!pr) { pr = loadPhoto(adId, idx, w, fmt, fid).finally(() => photoInflight.delete(key)); photoInflight.set(key, pr); }
      try { buf = await pr; }
      catch (e) {
        photoErrLog(adId, e);
        res.writeHead(503, { "Retry-After": "2", "Cache-Control": "no-store" });
        return res.end();
      }
      if (!buf) { res.writeHead(404); return res.end(); }
      photoCache.set(key, buf);
      if (photoCache.size > PHOTO_CACHE_MAX) photoCache.delete(photoCache.keys().next().value);
    }
    const isWebp = buf.length > 12 && buf.toString("ascii", 8, 12) === "WEBP";
    res.writeHead(200, { "Content-Type": isWebp ? "image/webp" : "image/jpeg", "Cache-Control": "public, max-age=86400", Vary: "Accept", "Content-Length": buf.length });
    res.end(buf);
  }

  // ---------- Foydalanuvchi holati ----------
  // ⚡ Obuna tekshiruvi keshi: Telegram'ga har ochilishda so'rov yuborilmaydi (faqat «obuna» natijasi, 10 daqiqa)
  const subCache = new Map(); // userId -> vaqt
  async function isSubscribed(uid) {
    if (uid === ADMIN_ID) return true;
    const t = subCache.get(uid);
    if (t && Date.now() - t < 10 * 60 * 1000) return true;
    try {
      const member = await bot.api.getChatMember(deps.CHANNEL_ID, uid);
      const ok = ["creator", "administrator", "member"].includes(member.status);
      if (ok) { subCache.set(uid, Date.now()); if (subCache.size > 5000) subCache.delete(subCache.keys().next().value); }
      else subCache.delete(uid);
      return ok;
    } catch (e) { return false; }
  }
  // ⚡ /api/me: bir-biriga bog'liq bo'lmagan so'rovlar parallel bajariladi (avval ~12 ta ketma-ket so'rov edi)
  async function handleMe(req, res, user, url) {
    const [, subscribed] = await Promise.all([
      db.execute("INSERT IGNORE INTO users (id, first_name, username) VALUES (?, ?, ?)", [
        user.id, String(user.first_name || "").slice(0, 255), user.username ? `@${user.username}` : "",
      ]).catch(() => {}),
      isSubscribed(user.id),
    ]);
    const [check, [[u]], todayRow, [lastRows]] = await Promise.all([
      subscribed ? checkCanPostAd(user.id) : { ok: false, code: "not_subscribed", message: "Kanalimizga obuna bo'ling." },
      db.execute("SELECT is_dealer, dealer_paused, dealer_name, dealer_phone, free_ups, app_seen_at, app_prev_seen, app_role, quiet_hours FROM users WHERE id = ?", [user.id]),
      db.execute("SELECT COUNT(*) AS c FROM ads WHERE status = 'active' AND created_at > NOW() - INTERVAL 24 HOUR").then(([[t]]) => t).catch(() => null),
      db.execute("SELECT phone FROM ads WHERE userId = ? ORDER BY id DESC LIMIT 1", [user.id]),
    ]);
    // 🆕 «Oxirgi kirganingizdan beri»: 30 daqiqadan ko'p tanaffusdan keyin yangi sessiya hisoblanadi
    let since = null, firstVisit = false, seenQ;
    try {
      const seen = u?.app_seen_at ? new Date(u.app_seen_at) : null;
      if (!seen) { firstVisit = true; seenQ = db.execute("UPDATE users SET app_seen_at = NOW() WHERE id = ?", [user.id]); }
      else if (Date.now() - seen.getTime() > 30 * 60 * 1000) { since = seen; seenQ = db.execute("UPDATE users SET app_prev_seen = app_seen_at, app_seen_at = NOW() WHERE id = ?", [user.id]); }
      else { since = u.app_prev_seen ? new Date(u.app_prev_seen) : null; seenQ = db.execute("UPDATE users SET app_seen_at = NOW() WHERE id = ?", [user.id]); }
    } catch (e) {}
    let newSince = null, activeCount = 0;
    const todayCount = Number(todayRow?.c) || 0;
    try {
      const [, ac, recent] = await Promise.all([
        seenQ ? seenQ.catch(() => {}) : null,
        firstVisit || !u?.app_role ? db.execute("SELECT COUNT(*) AS c FROM ads WHERE status = 'active'").then(([[r]]) => r) : null,
        since && Date.now() - since.getTime() < 30 * 86400000
          ? db.execute("SELECT id, carDetails, model_id, price, year, transmission FROM ads WHERE status = 'active' AND created_at > ? ORDER BY id DESC LIMIT 150", [since]).then(([r]) => r) : [],
      ]);
      activeCount = Number(ac?.c) || 0;
      if (recent.length) {
        const b = await priceBadges(recent);
        newSince = { since: since.toISOString(), count: recent.length, cheap: recent.filter(r => (b.get(r.id) || {}).type === "cheap").length };
      }
    } catch (e) {}
    if (url && url.searchParams.get("open") === "1") {
      // Qayerdan kelgani (kanal postidagi tugma) — reklama samarasini ko'rish uchun
      const src = String(url.searchParams.get("src") || "");
      let from = "";
      const cdSrc = src.match(/^(cmp|gr|ev)_(\d{1,10})$/);
      if (cdSrc && deps.share) deps.share.social.hit(Number(cdSrc[2]), user.id).catch(() => {}); // 🎴 kartadagi tugmadan
      const adSrc = src.match(/^ad_(\d{1,10})$/), shSrc = src.match(/^sh_(\d{1,10})$/), qrSrc = src.match(/^qr_(\d{1,10})$/);
      if (qrSrc && deps.share) deps.share.qrHit(Number(qrSrc[1]), user.id).catch((e) => console.error("🖨 QR hisob:", e.message)); // 🖨 oynadagi QR
      if (shSrc && deps.share) deps.share.hit(Number(shSrc[1]), user.id).catch((e) => console.error("📤 hisob:", e.message)); // 📤 sotuvchi ulashgan havola
      if (cdSrc) from = ` — do'sti yuborgan kartadan (${{ cmp: "Qaysi birini olay?", gr: "Muborak", ev: "Baholash" }[cdSrc[1]]})`;
      else if (qrSrc) from = ` — mashina oynasidagi QR koddan (#${qrSrc[1]})`;
      else if (shSrc) from = ` — sotuvchi ulashgan #${shSrc[1]} e'lon havolasidan`;
      else if (adSrc) from = ` — kanaldagi #${adSrc[1]} e'lon tugmasidan`;
      else if (src === "new") from = " — kanaldagi «E'lon berish» tugmasidan";
      else if (src === "evaluate") from = " — kanaldagi «Baholash» tugmasidan";
      logLine(user, (subscribed ? "Ilovani ochdi" : "Ilovani ochdi (kanalga obuna emas)") + from, `open:${from ? src : ""}`, 60 * 1000);
    }
    sendJson(res, 200, {
      ok: true,
      user: { id: user.id, first_name: user.first_name || "" },
      subscribed,
      canPost: check.ok,
      code: check.code || null,
      adLimit: check.limit != null ? check.limit : null, // admin paneldagi «E'lon limiti» (0 = cheksiz)
      message: check.ok ? null : stripHtml(check.message),
      isDealer: !!(u && u.is_dealer === 1 && u.dealer_paused !== 1),
      dealerName: u?.dealer_name || null,
      dealerPhone: u?.dealer_phone || null,
      dealerPending: !!(u && u.is_dealer !== 1 && u.dealer_name),
      freeUps: u?.free_ups || 0,
      lastPhone: lastRows[0]?.phone || null,
      role: u?.app_role || null, firstVisit, newSince, todayCount, activeCount, quiet: !u || Number(u.quiet_hours) !== 0,
      channelUrl: CHANNEL_URL,
      vip: { price: getPrice ? String(getPrice("vip")) : VIP_PRICE, days: getVipDays ? getVipDays() : 7, card: payCard ? payCard() : VIP_CARD, cardName: payCardName ? payCardName() : VIP_CARD_NAME },
      salonLimit: salonDailyLimit ? salonDailyLimit() : 2,
      isAdmin: user.id === ADMIN_ID && !!deps.admin,
      salonPaid: !!(paidSalonOn && paidSalonOn()),
      salonPrice: getPrice ? String(getPrice("salon_single")) : "",
      salonPrices: getPrice ? { single: getPrice("salon_single"), app: getPrice("salon_app"), both: getPrice("salon_both") } : null,
      salonCredits: u && u.is_dealer === 1 && getSalonCredits ? await getSalonCredits(user.id).catch(() => 0) : 0,
      promos: PROMOS ? PROMO_KINDS.filter(k => !promoEnabled || promoEnabled(k)).map(k => ({ kind: k, title: PROMOS[k].title, perks: PROMOS[k].perks, price: String(getPrice(k)), days: promoDays(k) })) : [],
      // 💳 Pullik rejimlar va narxlar (admin panel → «💰 Narxlar va to'lovlar»)
      paidAds: !!(paidAdsOn && paidAdsOn() && user.id !== ADMIN_ID),
      adPrice: getPrice ? getPrice("ad") : null,
    });
  }

  // ---------- Fayl yuklash: POST /api/upload?kind=photo|video ----------
  async function handleUpload(req, res, user, url) {
    const kind = url.searchParams.get("kind") === "video" ? "video" : "photo";
    const type = String(req.headers["content-type"] || "");
    if (kind === "photo" && !/^image\//.test(type)) return sendJson(res, 400, { ok: false, error: "Faqat rasm yuklash mumkin." });
    if (kind === "video" && !/^video\//.test(type)) return sendJson(res, 400, { ok: false, error: "Faqat video yuklash mumkin." });

    const now = Date.now();
    const recent = (uploadCounters.get(user.id) || []).filter(t => now - t < UPLOAD_WINDOW_MS);
    if (recent.length >= UPLOADS_PER_WINDOW) return sendJson(res, 429, { ok: false, error: "Juda ko'p fayl yuklandi. Birozdan keyin urinib ko'ring." });

    let buf;
    try {
      buf = await readBody(req, kind === "video" ? MAX_VIDEO_BYTES : MAX_PHOTO_BYTES);
    } catch (e) {
      return sendJson(res, e.status || 400, { ok: false, error: kind === "video" ? "Video 49 MB dan katta bo'lmasin." : "Rasm juda katta." });
    }
    if (!buf.length) return sendJson(res, 400, { ok: false, error: "Fayl bo'sh." });
    recent.push(now);
    uploadCounters.set(user.id, recent);

    // Telegram'ga yuklab file_id olamiz, keyin log-kanaldagi xabarni o'chiramiz (file_id o'chmaydi)
    let msg;
    try {
      if (kind === "photo") {
        msg = await bot.api.sendPhoto(LOG_CHANNEL_ID, new InputFile(buf, "photo.jpg"), { disable_notification: true });
      } else {
        const ext = type.includes("quicktime") ? "mov" : "mp4";
        msg = await bot.api.sendVideo(LOG_CHANNEL_ID, new InputFile(buf, `video.${ext}`), { disable_notification: true, supports_streaming: true });
      }
    } catch (e) {
      console.error("Mini App: faylni Telegram'ga yuklashda xato:", e.message);
      return sendJson(res, 502, { ok: false, error: "Faylni yuklab bo'lmadi. Qayta urinib ko'ring." });
    }
    const fileId = kind === "photo" ? msg.photo?.[msg.photo.length - 1]?.file_id : (msg.video?.file_id || msg.document?.file_id);
    bot.api.deleteMessage(LOG_CHANNEL_ID, msg.message_id).catch(() => {});
    if (!fileId) return sendJson(res, 502, { ok: false, error: "Faylni qayta ishlab bo'lmadi." });

    const token = crypto.randomBytes(16).toString("hex");
    const thumbId = kind === "video" ? (msg.video?.thumbnail?.file_id || null) : null; // salon reklamasi uchun muqova
    uploads.set(token, { userId: user.id, kind, fileId, thumbId, createdAt: now });
    sendJson(res, 200, { ok: true, token, kind });
  }

  // Formadan kelgan ma'lumotni botdagi bilan bir xil "ad" obyektiga aylantiradi.
  // existing — tahrirlanayotgan e'lon (rasmlar "old:0" kabi eski rasmga ishora qilishi mumkin)
  function buildAd(body, user, isDealer, existing = null) {
    const opts = catalog.AD_OPTIONS;
    const err = (m) => ({ error: m });
    const ad = { urgent: !!body.urgent };

    const brandId = Number(body.brandId);
    if (brandId > 0) {
      const brand = catalog.brandById(brandId);
      if (!brand) return err("Marka topilmadi. Sahifani yangilang.");
      ad.brand = brand.name;
      ad.brand_id = brand.id;
      const modelId = Number(body.modelId);
      if (modelId > 0) {
        const model = catalog.modelById(modelId);
        if (!model || model.brandId !== brand.id) return err("Model topilmadi. Qaytadan tanlang.");
        ad.model = model.name;
        ad.model_id = model.id;
      } else {
        const text = sanitizeText(body.modelText, 60);
        if (text.length < 1) return err("Modelni tanlang yoki yozing.");
        const found = catalog.findModel(brand.id, text);
        ad.model = found ? found.name : text;
        ad.model_id = found ? found.id : null;
      }
    } else {
      const text = sanitizeText(body.fullName, 60);
      if (text.length < 2) return err("Mashina markasi va modelini yozing (masalan: Changan UNI-K).");
      ad.brand = "Boshqa";
      ad.model = text;
      ad.brand_id = null;
      ad.model_id = null; // umumiy funksiya to'liq nomdan aniqlashga harakat qiladi
    }

    const year = parseInt(body.year, 10);
    const maxYear = new Date().getFullYear() + 1;
    if (!year || year < 1985 || year > maxYear) return err("Yilini to'g'ri tanlang.");
    ad.year = String(year);

    // 🚚 / 🚜 Toifa: katalogdagi model bo'lsa — modeldan, aks holda tanlangani
    const CATS = catalog.CATEGORIES || { car: 1 };
    ad.category = ad.model_id && catalog.categoryOfModel ? catalog.categoryOfModel(ad.model_id) || "car" : (CATS[body.category] ? body.category : "car");
    ad.capacity = null; ad.hours = null;
    if (ad.category === "truck" && body.capacity) {
      const t = parseFloat(String(body.capacity).replace(",", "."));
      if (!(t > 0 && t <= 100)) return err("Yuk ko'tarish quvvatini tonnada yozing (masalan: 5).");
      ad.capacity = String(Math.round(t * 10) / 10);
    }

    if (ad.category === "special") {
      // Maxsus texnika: probeg o'rniga moto-soat (ixtiyoriy)
      const hrs = parseInt(String(body.hours || "").replace(/\D/g, ""), 10);
      if (body.hours && !(hrs >= 0 && hrs < 200000)) return err("Moto-soatni raqam bilan yozing (masalan: 9400).");
      ad.hours = body.hours ? hrs : null;
      ad.probeg = body.salon || hrs === 0 ? "Salon" : "Ko'rsatilmagan";
    } else if (body.salon) {
      ad.probeg = "Salon";
    } else if (body.probegSpecial && opts.probegs && opts.probegs.includes(body.probegSpecial)) {
      ad.probeg = body.probegSpecial; // admin qo'shgan variant, masalan «Noma'lum»
    } else {
      const km = parseInt(String(body.probeg || "").replace(/\D/g, ""), 10);
      if (isNaN(km) || km < 0 || km > 3000000) return err("Probegni km da kiriting (masalan: 35000) yoki «Salon» ni belgilang.");
      ad.probeg = String(km);
    }

    if (!opts.paints.includes(body.paint)) return err("Kraska holatini tanlang.");
    ad.paint = body.paint;
    const color = opts.colors.includes(body.color) ? body.color : sanitizeText(body.color, 30);
    if (!color) return err("Rangini tanlang yoki yozing.");
    ad.color = color;
    if (!opts.transmissions.includes(body.trans)) return err("Korobka turini tanlang.");
    ad.trans = body.trans;
    if (!opts.fuels.includes(body.fuel)) return err("Yoqilg'i turini tanlang.");
    ad.fuel = body.fuel;

    // 🔑 Ijara: narx o'rniga shartlar (body.deal = "rent", body.rent = {...})
    if (body.deal === "rent" && rentOn() && RENT) {
      const r = RENT.normalize(body.rent || {}, ad.category);
      if (r.error) return err(r.error);
      ad.deal_type = "rent"; ad.rent_json = r.rent;
      const pf = RENT.priceFields(r.rent); ad.price = pf.price; ad.price_uzs = pf.price_uzs;
    } else if (body.deal === "nasiya" && nasOn() && NAS) {
      // 💳 Nasiya: naqd/umumiy narx, boshlang'ich — ixtiyoriy (narxlardan kamida bittasi)
      const r = NAS.normalize(body.nas || {});
      if (r.error) return err(r.error);
      ad.deal_type = "sale"; ad.nasiya_json = r.nas;
      const pf = NAS.priceFields(r.nas); ad.price = pf.price; ad.price_uzs = pf.price_uzs; ad.price_is_cash = pf.price_is_cash;
    } else {
    // 💱 Narx: dollarda yoki so'mda (body.currency: "USD" | "UZS")
    const price = parseAdPrice(body.price, body.currency === "UZS" ? "UZS" : "USD");
    if (price.error) return err(stripHtml(price.error));
    ad.price = price.value;
    ad.price_uzs = price.uzs || null;
    ad.deal_type = "sale";
    }

    const phone = normalizePhone(body.phone);
    if (!phone) return err("Telefon raqamni to'g'ri kiriting (masalan: 90 123 45 67).");
    ad.phone = phone;
    // ☎️ 2-raqam (ixtiyoriy)
    if (body.phone2 && String(body.phone2).replace(/\D/g, "")) {
      const p2 = normalizePhone(body.phone2);
      if (!p2) return err("Ikkinchi raqamni to'g'ri kiriting yoki bo'sh qoldiring.");
      if (p2 !== phone) ad.phone2 = p2;
    }

    if (!opts.regions.includes(body.region)) return err("Viloyatni tanlang.");
    ad.region = body.region;
    // 🏘 Tuman (ixtiyoriy) — faqat shu viloyat ro'yxatidan
    ad.district = deps.DIST && body.district && deps.DIST.valid(ad.region, String(body.district)) ? String(body.district) : null;

    ad.history = sanitizeText(body.history, 400) || "Ko'rsatilmagan";
    ad.barter = ad.deal_type === "rent" ? "Yo'q" : sanitizeText(body.barter, 150) || "Yo'q";
    ad.nasiya = ad.nasiya_json && NAS ? NAS.summary(ad.nasiya_json) : ad.deal_type !== "rent" && body.nasiya ? (sanitizeText(body.nasiyaTerms, 200) || "Bor (shartlari kelishiladi)") : "Yo'q";
    ad.dealer_offer = isDealer ? (sanitizeText(body.offer, 300) || null) : null;

    // Rasm va video: yangi yuklangan (token) yoki tahrirda eski ("old:<raqam>" / "old")
    const oldPhotos = existing ? photoList(existing) : [];
    const refs = Array.isArray(body.photos) ? body.photos.slice(0, 6) : [];
    if (refs.length === 0) return err("Kamida 1 ta rasm yuklang.");
    ad.photos = [];
    const usedTokens = [];
    for (const r of refs) {
      const s = String(r || "");
      if (s.startsWith("old:")) {
        const fid = oldPhotos[int(s.slice(4), -1)];
        if (!fid) return err("Eski rasmlardan biri topilmadi. Sahifani yangilang.");
        ad.photos.push(fid);
        continue;
      }
      const u = takeUpload(s, user.id, "photo");
      if (!u) return { error: "Rasmlardan biri eskirgan, qayta yuklanmoqda...", code: "upload_expired" };
      ad.photos.push(u.fileId);
      usedTokens.push(s);
    }
    ad.videoId = null;
    if (body.video === "old" && existing && existing.videoId) {
      ad.videoId = existing.videoId;
    } else if (body.video) {
      const u = takeUpload(body.video, user.id, "video");
      if (!u) return { error: "Video eskirgan, qayta yuklanmoqda...", code: "upload_expired" };
      ad.videoId = u.fileId;
      usedTokens.push(String(body.video));
    }
    return { ad, tokens: usedTokens };
  }

  function notifyUser(userId, html) {
    bot.api.sendMessage(userId, html, { parse_mode: "HTML", reply_markup: mainMenu }).catch(() => {});
  }

  // ---------- E'lon berish: POST /api/ads ----------
  async function handleSubmit(req, res, user) {
    const r = await once(`${user.id}:submit`, async () => {
      const body = await readJson(req);
      const check = await checkCanPostAd(user.id);
      if (!check.ok) return { status: 403, ok: false, code: check.code, error: stripHtml(check.message) };
      const built = buildAd(body, user, check.isDealer);
      if (built.error) return { status: 400, ok: false, error: built.error, code: built.code || null };
      let receiptFileId = null;
      if (paidAdsOn && paidAdsOn() && user.id !== ADMIN_ID) {
        const rc = takeUpload(body.receipt, user.id, "photo");
        if (!rc) return { status: 400, ok: false, code: "receipt_required", error: "To'lov chekini (skrinshot) yuklang." };
        receiptFileId = rc.fileId;
        uploads.delete(String(body.receipt));
      }
      const adId = await submitNewAdToAdmin({ ad: built.ad, userId: user.id, firstName: user.first_name, source: "miniapp", receiptFileId });
      built.tokens.forEach(t => uploads.delete(t));
      const carName = catalog.carName(built.ad.brand, built.ad.model);
      notifyUser(user.id, `✅ <b>E'loningiz adminga muvaffaqiyatli yuborildi!</b>\n\n🚗 ${carName}\n🆔 ID: ${adId}\n\nTekshiruvdan so'ng kanalga joylanadi.`);
      logLine(user, `E'lon yubordi: ${carName} (ID: ${adId})`);
      return { ok: true, adId };
    });
    sendJson(res, r.status || (r.ok ? 200 : 400), r);
  }

  // ---------- Mening e'lonlarim ----------
  async function handleMyAds(req, res, user) {
    const [rows] = await db.execute(
      "SELECT * FROM ads WHERE userId = ? AND status IN ('active', 'sold', 'pending', 'queued') ORDER BY FIELD(status, 'queued', 'pending', 'active', 'sold'), created_at DESC",
      [user.id]
    );
    // ⏱ Tasdiqlangan, kanalga chiqish navbatida — foydalanuvchiga «tekshiruvda» kabi ko'rinadi, belgisi boshqa
    rows.forEach((r) => { if (r.status === "queued") { r.status = "pending"; r._queued = true; } });
    const [[u]] = await db.execute("SELECT free_ups FROM users WHERE id = ?", [user.id]);
    const [editRows] = await db.execute("SELECT oldAdId FROM ad_edits WHERE userId = ?", [user.id]);
    const editing = new Set(editRows.map(e => Number(e.oldAdId)));
    const badges = await priceBadges(rows.filter(r => r.status === "active"));
    // Kanaldagi «Narxga baho» reaksiyalari (🔥 arzon · 👍 normal · 🤔 qimmat) — faqat faol e'lonlar uchun
    const votes = new Map();
    if (getAdVotes) {
      await Promise.all(rows.filter(r => r.status === "active").map(async (r) => {
        const v = await getAdVotes(r.id, r.channelMsgId);
        if (v) votes.set(Number(r.id), v);
      }));
    }
    // 👁 Har bir e'lon statistikasi (faqat egasiga): ko'rishlar, bugun, qo'ng'iroqlar, saqlaganlar
    const ids = rows.map(r => Number(r.id));
    const today = deps.views && ids.length ? await deps.views.today(ids) : new Map();
    const savesMap = new Map();
    if (ids.length) {
      try {
        const [sv] = await db.execute(`SELECT adId, COUNT(*) AS c FROM favorites WHERE adId IN (${ids.map(() => "?").join(",")}) GROUP BY adId`, ids);
        sv.forEach(x => savesMap.set(Number(x.adId), Number(x.c)));
      } catch (e) {}
    }
    const offersMap = deps.offers && ids.length ? await deps.offers.pendingCounts(ids) : new Map();
    const statsOf = (r) => r.status === "pending" ? null : { views: Number(r.views) || 0, today: today.get(Number(r.id)) || 0, contacts: Number(r.contacts) || 0, saves: savesMap.get(Number(r.id)) || 0, offers: offersMap.get(Number(r.id)) || 0 };
    const shareMap = deps.share ? await deps.share.forAds(rows.filter(r => r.status === "active").map(r => Number(r.id))).catch(() => new Map()) : new Map();
    logLine(user, `Mening e'lonlarimni ochdi (${rows.length} ta)`, "my");
    sendJson(res, 200, {
      ok: true, freeUps: u?.free_ups || 0,
      items: rows.map(r => ({ ...card(r, badges, null), editPending: editing.has(Number(r.id)), queued: !!r._queued, votes: votes.get(Number(r.id)) || null, stats: statsOf(r), share: shareMap.get(Number(r.id)) || null })),
    });
  }

  // Tahrirlash uchun e'lonning to'liq ma'lumoti (formani to'ldirish)
  async function handleMyAdGet(req, res, user, adId) {
    const [rows] = await db.execute("SELECT * FROM ads WHERE id = ? AND userId = ?", [adId, user.id]);
    const ad = rows[0];
    if (!ad) return sendJson(res, 404, { ok: false, error: "E'lon topilmadi." });
    const m = ad.model_id ? catalog.modelById(ad.model_id) : null;
    let brandId = 0, modelId = null, modelText = "", fullName = "";
    if (m) { brandId = m.brandId; modelId = m.id; }
    else if (ad.brand_id && catalog.brandById(ad.brand_id) && String(ad.carDetails).toLowerCase().startsWith(catalog.brandById(ad.brand_id).name.toLowerCase() + " ")) {
      brandId = ad.brand_id; modelText = String(ad.carDetails).slice(catalog.brandById(ad.brand_id).name.length + 1);
    } else { fullName = ad.carDetails; }
    const opts = catalog.AD_OPTIONS;
    sendJson(res, 200, {
      ok: true,
      ad: {
        id: ad.id, status: ad.status, brandId, modelId, modelText, customModel: !!modelText, fullName,
        year: String(ad.year || ""), salon: ad.probeg === "Salon",
        probegSpecial: ad.probeg !== "Salon" && (opts.probegs || []).includes(ad.probeg) ? ad.probeg : "",
        probeg: ad.probeg === "Salon" || (opts.probegs || []).includes(ad.probeg) ? "" : digits(ad.probeg),
        paint: opts.paints.includes(ad.paint) ? ad.paint : "",
        color: opts.colors.includes(ad.color) ? ad.color : (ad.color ? "__other" : ""), colorCustom: opts.colors.includes(ad.color) ? "" : (ad.color || ""),
        trans: ad.transmission, fuel: ad.fuel, price: ad.price_uzs ? String(ad.price_uzs) : digits(ad.price), currency: ad.price_uzs ? "UZS" : "USD", category: ad.category || "car",
        deal: ad.deal_type === "rent" ? "rent" : ad.nasiya_json ? "nasiya" : "sale", rent: ad.deal_type === "rent" && RENT ? RENT.parse(ad) : null,
        nas: ad.nasiya_json && NAS ? NAS.parse(ad) : null, capacity: ad.capacity || "", hours: ad.hours != null ? String(ad.hours) : "", phone: String(ad.phone || "").replace(/^998/, ""), phone2: String(ad.phone2 || "").replace(/^998/, ""),
        region: ad.region, district: ad.district || "", history: ad.history && ad.history !== "Ko'rsatilmagan" ? ad.history : "",
        barter: ad.barter && ad.barter !== "Yo'q" ? ad.barter : "",
        nasiya: !!(ad.nasiya && ad.nasiya !== "Yo'q"), nasiyaTerms: ad.nasiya && !["Yo'q", "Bor (shartlari kelishiladi)"].includes(ad.nasiya) ? ad.nasiya : "",
        offer: ad.dealer_offer || "", urgent: false,
        photos: photoList(ad).map((_, i) => ({ ref: `old:${i}`, url: photoUrl(ad.id, i, 480) })),
        hasVideo: !!ad.videoId,
      },
    });
  }

  async function handleMyAdAction(req, res, user, adId, action) {
    const r = await once(`${user.id}:${action}:${adId}`, async () => {
      const body = await readJson(req);
      if (action === "sold") {
        const out = await requestSoldToAdmin({ adId, userId: user.id, firstName: user.first_name, soldPrice: digits(body.price) || null });
        if (out.ok) logLine(user, `«Sotildi» so'rovi yubordi (ID: ${adId}${out.soldPrice ? `, ${money(out.soldPrice)}` : ""})`);
        return out.ok ? { ok: true, soldPrice: out.soldPrice } : { ok: false, error: stripHtml(out.error) };
      }
      if (action === "price") {
        const out = await changeAdPrice({ adId, userId: user.id, newPrice: body.price });
        if (out.ok) logLine(user, `Narxni o'zgartirdi (ID: ${adId}): ${money(out.oldPrice)} → ${money(out.newPrice)}`);
        return out.ok ? { ok: true, newPrice: out.newPrice, dropped: out.dropped } : { ok: false, error: stripHtml(out.error) };
      }
      if (action === "edit") {
        const [rows] = await db.execute("SELECT * FROM ads WHERE id = ? AND userId = ?", [adId, user.id]);
        if (!rows[0] || rows[0].status !== "active") return { ok: false, error: "Faqat faol e'lonni tahrirlash mumkin." };
        const check = await checkCanPostAd(user.id).catch(() => ({}));
        const built = buildAd(body, user, !!check.isDealer, rows[0]);
        if (built.error) return { ok: false, error: built.error, code: built.code || null };
        const out = await submitAdEditToAdmin({ adId, ad: built.ad, userId: user.id, firstName: user.first_name, source: "miniapp" });
        if (!out.ok) return { ok: false, error: stripHtml(out.error) };
        built.tokens.forEach(t => uploads.delete(t));
        notifyUser(user.id, `✅ <b>Tahrirlangan e'lon adminga yuborildi!</b>\n\nTekshiruvdan so'ng kanaldagi e'lon yangilanadi.`);
        logLine(user, `Tahrir yubordi (ID: ${adId})`);
        return { ok: true, editId: out.editId };
      }
      if (action === "vip") {
        const u = takeUpload(body.token, user.id, "photo");
        if (!u) return { ok: false, error: "Chek rasmini qayta yuklang." };
        const kind = PROMOS && PROMOS[body.kind] ? body.kind : "vip";
        const out = await submitVipRequest({ adId, userId: user.id, firstName: user.first_name, username: user.username, screenshotFileId: u.fileId, kind });
        if (!out.ok) return { ok: false, error: stripHtml(out.error) };
        uploads.delete(String(body.token));
        logLine(user, `${PROMOS ? PROMOS[kind].title : "VIP"} to'lov chekini yubordi (ID: ${adId})`);
        return { ok: true };
      }
      if (action === "up") {
        const out = await useFreeUp({ adId, userId: user.id });
        if (out.ok) { logLine(user, `Bepul UP ishlatdi (ID: ${adId})`); if (deps.share && out.ad) deps.share.onUp(out.ad, out.channelMsgId).catch(() => {}); }
        return out.ok ? { ok: true, freeUpsLeft: out.freeUpsLeft } : { ok: false, error: stripHtml(out.error) };
      }
      return { ok: false, error: "Noma'lum amal." };
    });
    sendJson(res, r.ok ? 200 : 400, r);
  }

  // ---------- Saqlanganlar ----------
  async function handleFavorites(req, res, user) {
    const [rows] = await db.execute(
      "SELECT a.*, f.saved_price AS fav_saved_price FROM favorites f JOIN ads a ON a.id = f.adId WHERE f.userId = ? AND a.status IN ('active', 'sold') ORDER BY f.created_at DESC",
      [user.id]
    );
    const badges = await priceBadges(rows.filter(r => r.status === "active"));
    const favs = new Set(rows.map(r => Number(r.id)));
    logLine(user, `Saqlanganlarni ochdi (${rows.length} ta)`, "fav");
    // 📉 Saqlagandan beri qancha arzonladi
    sendJson(res, 200, { ok: true, items: rows.map(r => {
      const c = card(r, badges, favs), saved = Number(r.fav_saved_price) || 0, now = int(digits(r.price)) || 0;
      c.savedDrop = r.status === "active" && saved > now && now > 0 ? saved - now : (c.priceDrop ? (int(c.priceDrop.old) - now) : 0);
      c.savedFrom = saved > now ? String(saved) : (c.priceDrop ? c.priceDrop.old : null);
      return c;
    }) });
  }
  async function handleFavoriteToggle(req, res, user, adId) {
    const body = await readJson(req);
    const [rows] = await db.execute("SELECT * FROM ads WHERE id = ?", [adId]);
    const ad = rows[0];
    if (body.on) {
      if (!ad || ad.status !== "active") return sendJson(res, 404, { ok: false, error: "E'lon faol emas." });
      await db.execute("INSERT IGNORE INTO favorites (userId, adId, saved_price) VALUES (?, ?, ?)", [user.id, adId, int(digits(ad.price)) || null]);
      logLine(user, `Saqladi ❤️: ${adLabel(ad)}`);
    } else {
      await db.execute("DELETE FROM favorites WHERE userId = ? AND adId = ?", [user.id, adId]);
      logLine(user, `Saqlanganlardan olib tashladi: ${ad ? adLabel(ad) : `#${adId}`}`);
    }
    sendJson(res, 200, { ok: true, isFav: !!body.on });
  }

  // ---------- Obunalar (qidiruv bo'yicha xabarnoma) ----------
  async function handleAlerts(req, res, user) {
    const [rows] = await db.execute("SELECT * FROM alerts WHERE userId = ? ORDER BY id DESC", [user.id]);
    logLine(user, `Obunalarini ochdi (${rows.length} ta)`, "alerts");
    sendJson(res, 200, {
      ok: true,
      items: rows.map(a => ({ id: a.id, title: alertTitle(a), maxPrice: a.maxPrice, modelId: a.model_id || null, brandId: a.brand_id || null, minYear: a.min_year || null, trans: a.trans_group || null, region: a.region || null, notifyDrop: Number(a.notify_drop) !== 0, conditions: alertConditions(a) })),
    });
  }
  function alertTitle(a) {
    const m = a.model_id ? catalog.modelById(a.model_id) : null;
    if (m) return `${m.brandName} ${m.name}`;
    const b = !a.model_id && a.brand_id ? catalog.brandById(a.brand_id) : null;
    if (b) return b.name;
    return String(a.query || "").replace(/^./, c => c.toUpperCase());
  }
  function alertConditions(a) {
    const out = [];
    if (a.maxPrice && a.maxPrice < 999999) out.push(`${money(a.maxPrice)} gacha`);
    if (a.min_year) out.push(`${a.min_year}+`);
    if (a.trans_group) out.push(a.trans_group === "A" ? "Avtomat" : "Mexanika");
    if (a.region) out.push(a.region);
    return out;
  }
  async function handleAlertCreate(req, res, user) {
    const body = await readJson(req);
    const m = int(body.modelId) ? catalog.modelById(int(body.modelId)) : null;
    const b = !m && int(body.brandId) ? catalog.brandById(int(body.brandId)) : null;
    const query = m ? m.name.toLowerCase() : b ? b.name.toLowerCase() : sanitizeText(body.query, 60).toLowerCase();
    if (!query) return sendJson(res, 400, { ok: false, error: "Avval marka yoki modelni tanlang." });
    const maxPrice = Math.min(int(body.maxPrice, 999999) || 999999, 999999);
    const minYear = int(body.minYear) > 1950 ? int(body.minYear) : null;
    const transG = ["A", "M"].includes(body.trans) ? body.trans : null;
    const region = body.region && catalog.AD_OPTIONS.regions.includes(body.region) ? body.region : null;
    const notifyDrop = body.notifyDrop === false ? 0 : 1;
    const [[cnt]] = await db.execute("SELECT COUNT(*) AS c FROM alerts WHERE userId = ?", [user.id]);
    if (Number(cnt.c) >= 20) return sendJson(res, 400, { ok: false, error: "Ko'pi bilan 20 ta obuna bo'lishi mumkin. Keraksizlarini o'chiring." });
    const [ins] = await db.execute("INSERT INTO alerts (userId, query, maxPrice, model_id, brand_id, min_year, trans_group, region, notify_drop) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [user.id, query, maxPrice, m ? m.id : null, b ? b.id : null, minYear, transG, region, notifyDrop]);
    const a = { query, model_id: m ? m.id : null, brand_id: b ? b.id : null, maxPrice, min_year: minYear, trans_group: transG, region };
    logLine(user, `Obuna bo'ldi 🔔: ${alertTitle(a)}${alertConditions(a).length ? ` · ${alertConditions(a).join(" · ")}` : ""}`);
    sendJson(res, 200, { ok: true, id: ins && ins.insertId, title: alertTitle(a), conditions: alertConditions(a) });
  }
  async function handleAlertDelete(req, res, user, alertId) {
    const [rows] = await db.execute("SELECT * FROM alerts WHERE id = ? AND userId = ?", [alertId, user.id]);
    await db.execute("DELETE FROM alerts WHERE id = ? AND userId = ?", [alertId, user.id]);
    if (rows[0]) logLine(user, `Obunani o'chirdi: ${alertTitle(rows[0])}`);
    sendJson(res, 200, { ok: true });
  }

  async function handleAlertUpdate(req, res, user, alertId) {
    const body = await readJson(req);
    if (typeof body.notifyDrop === "boolean") await db.execute("UPDATE alerts SET notify_drop = ? WHERE id = ? AND userId = ?", [body.notifyDrop ? 1 : 0, alertId, user.id]);
    sendJson(res, 200, { ok: true });
  }
  // 👋 Birinchi kirish: «sotib olaman» / «sotaman»
  // 💬 Narx taklif qilish
  async function handleOfferCreate(req, res, user) {
    if (!deps.offers) return sendJson(res, 400, { ok: false, error: "Bu imkoniyat o'chirilgan." });
    const body = await readJson(req);
    const r = await once(`${user.id}:offer`, () => deps.offers.create({ adId: int(body.adId), buyer: user, amount: body.amount }));
    if (!r.ok) return sendJson(res, 400, r);
    sendJson(res, 200, { ok: true, id: r.id });
  }
  // Javob: sotuvchi — accept | reject | counter (amount); xaridor — agree | decline
  async function handleOfferAction(req, res, user, offerId) {
    if (!deps.offers) return sendJson(res, 400, { ok: false, error: "Bu imkoniyat o'chirilgan." });
    const body = await readJson(req);
    const a = String(body.action || "");
    let r;
    if (["accept", "reject", "counter"].includes(a)) {
      r = await once(`${user.id}:offer`, () => deps.offers.respond({ offerId, sellerId: user.id, action: a, counter: body.amount }));
      if (r.ok) logLine(user, `Narx taklifiga javob: #${r.ad.id} — ${a === "accept" ? "qabul qildi" : a === "reject" ? "rad etdi" : `qarshi taklif ${money(r.counter)}`}`);
    } else if (["agree", "decline"].includes(a)) {
      r = await once(`${user.id}:offer`, () => deps.offers.buyerRespond({ offerId, buyerId: user.id, action: a === "agree" ? "accept" : "reject" }));
      if (r.ok) logLine(user, `Qarshi taklifga ${a === "agree" ? "rozi bo'ldi" : "rozi bo'lmadi"}: #${r.ad.id}`);
    } else return sendJson(res, 400, { ok: false, error: "Noma'lum amal." });
    if (!r.ok) return sendJson(res, 400, r);
    sendJson(res, 200, { ok: true, status: r.status, counter: r.counter || null });
  }
  // Sotuvchiga: e'loniga kelgan takliflar
  async function handleOfferList(req, res, user, url) {
    const adId = int(url.searchParams.get("adId"));
    const [[ad]] = await db.execute("SELECT id, userId, price FROM ads WHERE id = ?", [adId]);
    if (!ad || Number(ad.userId) !== user.id || !deps.offers) return sendJson(res, 200, { ok: true, items: [], on: false });
    sendJson(res, 200, { ok: true, items: await deps.offers.forSeller(ad.id, user.id), price: int(digits(ad.price)), on: deps.offers.isOn() });
  }
  async function handleRole(req, res, user) {
    const body = await readJson(req);
    const role = ["buy", "sell"].includes(body.role) ? body.role : null;
    if (!role) return sendJson(res, 400, { ok: false, error: "Tanlang." });
    await db.execute("UPDATE users SET app_role = ? WHERE id = ?", [role, user.id]);
    logLine(user, role === "buy" ? "Yo'nalish tanladi: 🚗 sotib olaman" : "Yo'nalish tanladi: 💰 sotaman");
    sendJson(res, 200, { ok: true, role });
  }
  // 🌙 Tungi sokinlik (22:00–08:00 xabarnomalar ertalab keladi)
  async function handlePrefs(req, res, user) {
    const body = await readJson(req);
    if (typeof body.quiet === "boolean") await db.execute("UPDATE users SET quiet_hours = ? WHERE id = ?", [body.quiet ? 1 : 0, user.id]);
    sendJson(res, 200, { ok: true });
  }
  // 💡 E'lon berishda narx maslahati: shu model + yil + karobka bozor narxi
  async function handlePriceHint(req, res, user) {
    const body = await readJson(req);
    if (!market) return sendJson(res, 200, { ok: true, found: false });
    const m = int(body.modelId) ? catalog.modelById(int(body.modelId)) : null;
    const text = sanitizeText(body.text, 60);
    const modelId = m ? m.id : text ? catalog.matchCarDetails(text).modelId : null;
    const year = int(body.year);
    if (!year || (!modelId && !text)) return sendJson(res, 200, { ok: true, found: false });
    const r = await market.marketPrice({ modelId, model: m ? m.name : text, year, transmission: body.trans || "" });
    if (!r.ok) return sendJson(res, 200, { ok: true, found: false });
    const price = int(digits(body.price));
    const diff = price ? Math.round(((price - r.median) / r.median) * 100) : null;
    sendJson(res, 200, { ok: true, found: true, median: r.median, low: r.low, high: r.high, count: r.count, confident: r.confident, label: r.label, diff });
  }

  // ---------- Xizmatlar ----------
  async function handleEvaluate(req, res, user) {
    const body = await readJson(req);
    let modelId = null, model = "", title = "";
    const m = int(body.modelId) ? catalog.modelById(int(body.modelId)) : null;
    if (m) { modelId = m.id; model = m.name; title = `${m.brandName} ${m.name}`; }
    else {
      const text = sanitizeText(body.text, 60);
      if (!text) return sendJson(res, 400, { ok: false, error: "Mashina modelini tanlang yoki yozing." });
      const hit = catalog.matchCarDetails(text);
      modelId = hit.modelId; model = text; title = text;
    }
    const year = int(body.year);
    if (!year) return sendJson(res, 400, { ok: false, error: "Yilini tanlang." });
    const transmission = /^(Avtomat|Mexanika)$/.test(String(body.transmission || "")) ? body.transmission : "";
    const out = await estimateCarPrice({ modelId, model, year, transmission });
    logLine(user, `Narx aniqladi: ${title}, ${year}${transmission ? `, ${transmission}` : ""} → ${out.ok ? `${money(out.minPrice)}–${money(out.maxPrice)} (${out.count} ta e'lon)` : "ma'lumot topilmadi"}`);
    sendJson(res, 200, { ok: true, title, year, transmission, ...(out.ok ? { found: true, minPrice: out.minPrice, maxPrice: out.maxPrice, median: out.median, count: out.count, label: out.label, confident: out.confident } : { found: false }) });
  }

  async function handleDealer(req, res, user) {
    const r = await once(`${user.id}:dealer`, async () => {
      const body = await readJson(req);
      const out = await submitDealerApplication({ userId: user.id, firstName: user.first_name, username: user.username, name: body.name, phone: body.phone });
      if (out.ok) logLine(user, `Avtosalon arizasi yubordi: ${out.dealerName}`);
      return out.ok ? { ok: true } : { ok: false, code: out.code || null, error: stripHtml(out.error) };
    });
    sendJson(res, r.ok ? 200 : 400, r);
  }

  async function handleSalonStatus(req, res, user) {
    const st = await getSalonAdStatus(user.id);
    logLine(user, "Salon reklamasi bo'limini ochdi", "salon");
    const paid = !!(paidSalonOn && paidSalonOn() && user.id !== ADMIN_ID);
    // Narxlar ro'yxati hammaga ko'rinadi (diler bo'lmaganlarga ham — reklama sifatida); tanlash faqat pullik rejimda
    const priceList = Object.entries(SALON_PLANS).map(([key, p]) => ({ key, title: p.title, price: getPrice(p.priceKey), channel: !!p.channel, app: !!p.app, desc: SALON_PLAN_DESC ? SALON_PLAN_DESC[key] : "" }));
    const plans = paid ? priceList : [];
    const credits = paid && getSalonCredits ? await getSalonCredits(user.id) : 0;
    sendJson(res, 200, { ok: true, allowed: st.ok, code: st.code, message: st.ok ? null : stripHtml(st.error), todayCount: st.todayCount, dailyLimit: st.dailyLimit || 2, dealerName: st.dealerName, dealerPhone: st.dealerPhone, paid, isAdmin: user.id === ADMIN_ID, salonPaidMode: !!(paidSalonOn && paidSalonOn()), priceList, plans, credits, appDays: salonAppDays ? salonAppDays() : 7, card: payCard ? payCard() : VIP_CARD, cardName: payCardName ? payCardName() : VIP_CARD_NAME, limits: SALON_LIMITS || null });
  }
  async function handleSalonSubmit(req, res, user) {
    const r = await once(`${user.id}:salon`, async () => {
      const body = await readJson(req);
      const u = takeUpload(body.media, user.id, null);
      if (!u) return { ok: false, error: "Rasm yoki videoni qayta yuklang." };
      const plan = body.plan === "credit" || /^free_(single|app|both)$/.test(String(body.plan || "")) || (SALON_PLANS && SALON_PLANS[body.plan]) ? body.plan : null;
      let receiptId = null;
      if (plan && plan !== "credit") {
        const rc = takeUpload(body.receipt, user.id, "photo");
        if (rc) { receiptId = rc.fileId; }
      }
      const out = await submitSalonAd({
        userId: user.id, adText: sanitizeText(body.text, (SALON_LIMITS && SALON_LIMITS.text) || 650), mediaType: u.kind, mediaId: u.fileId, thumbId: u.thumbId || null,
        location: sanitizeText(body.location, (SALON_LIMITS && SALON_LIMITS.location) || 120), phone: sanitizeText(body.phone, (SALON_LIMITS && SALON_LIMITS.phone) || 60), plan, receiptId,
      });
      if (out.ok && body.receipt) uploads.delete(String(body.receipt));
      if (!out.ok) return { ok: false, code: out.code || null, error: stripHtml(out.error) };
      uploads.delete(String(body.media));
      notifyUser(user.id, "✅ <b>Reklamangiz adminga yuborildi!</b>\n\nTekshiruvdan so'ng tanlagan joyingizga (kanal / ilova) chiqadi.");
      logLine(user, "Salon reklamasi yubordi");
      return { ok: true };
    });
    sendJson(res, r.ok ? 200 : 400, r);
  }

  // ---------- 🏢 Salon reklamalari ilovada (bozor tepasidagi lenta, e'lonlar orasida, salon sahifasi) ----------
  const salonSig = (id) => crypto.createHmac("sha256", PHOTO_KEY).update("salon:" + id).digest("hex").slice(0, 16);
  const salonImg = (sa) => (sa.mediaType === "photo" || sa.thumbId ? `/api/salon-media/${sa.id}/img?s=${salonSig(sa.id)}` : null);
  const salonVideo = (sa) => (sa.mediaType === "video" ? `/api/salon-media/${sa.id}/video?s=${salonSig(sa.id)}` : null);
  const splitPhones = (p) => String(p || "").split(/[,;\n]/).map(x => x.trim()).filter(x => digits(x).length >= 9).slice(0, 4);
  function salonCard(sa) {
    const text = String(sa.adText || "");
    return {
      id: Number(sa.id), salonName: sa.salonName || "Avtosalon", text, short: text.replace(/\s+/g, " ").slice(0, 140),
      location: sa.location || "", phones: splitPhones(sa.phone), mediaType: sa.mediaType,
      img: salonImg(sa), video: salonVideo(sa), channelUrl: channelLink(sa), until: sa.app_until ? new Date(sa.app_until).toISOString() : null,
    };
  }
  let salonListCache = { at: 0, rows: [] };
  async function activeSalonAds() {
    if (Date.now() - salonListCache.at < 60 * 1000) return salonListCache.rows;
    const [rows] = await db.execute("SELECT * FROM salon_ads WHERE status = 'active' AND app_until > NOW() ORDER BY id DESC LIMIT 30");
    salonListCache = { at: Date.now(), rows };
    return rows;
  }
  async function handleSalonList(req, res, user) {
    const rows = await activeSalonAds().catch(() => []);
    // Har ochilganda tartib aralashadi — hamma to'lagan salon navbat bilan birinchi turadi
    const items = rows.map(salonCard);
    for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
    sendJson(res, 200, { ok: true, items });
  }
  const salonSeen = new Map(); // "user:ad:event" -> vaqt (bir odam qayta-qayta ochsa ham bir marta sanaladi)
  function salonCountOnce(userId, id, ev, ms) {
    const k = `${userId}:${id}:${ev}`, t = salonSeen.get(k);
    if (t && Date.now() - t < ms) return false;
    salonSeen.set(k, Date.now());
    if (salonSeen.size > 20000) salonSeen.delete(salonSeen.keys().next().value);
    return true;
  }
  async function handleSalonDetail(req, res, user, id) {
    const [[sa]] = await db.execute("SELECT * FROM salon_ads WHERE id = ? AND status = 'active'", [id]);
    if (!sa || !(sa.app_until && new Date(sa.app_until).getTime() > Date.now()) && Number(sa.userId) !== user.id && user.id !== ADMIN_ID)
      return sendJson(res, 404, { ok: false, error: "Bu reklama endi ko'rsatilmaydi." });
    const [ads] = await db.execute("SELECT * FROM ads WHERE userId = ? AND status = 'active' ORDER BY created_at DESC LIMIT 20", [sa.userId]);
    const [badges, favs] = await Promise.all([priceBadges(ads), favoriteSet(user.id, ads.map(r => Number(r.id)))]);
    if (user.id !== Number(sa.userId) && salonCountOnce(user.id, id, "open", 6 * 3600e3)) {
      db.execute("UPDATE salon_ads SET app_opens = app_opens + 1 WHERE id = ?", [id]).catch(() => {});
      logLine(user, `Salon reklamasini ochdi: ${sa.salonName}`, `salon_open:${id}`, 10 * 60 * 1000);
    }
    sendJson(res, 200, { ok: true, salon: salonCard(sa), ads: ads.map(a => card(a, badges, favs)), isOwner: Number(sa.userId) === user.id,
      stats: Number(sa.userId) === user.id || user.id === ADMIN_ID ? { opens: Number(sa.app_opens) || 0, calls: Number(sa.app_calls) || 0 } : null });
  }
  async function handleSalonCall(req, res, user, id) {
    if (salonCountOnce(user.id, id, "call", 10 * 60 * 1000)) {
      const [[sa]] = await db.execute("SELECT id, userId, salonName FROM salon_ads WHERE id = ?", [id]);
      if (sa && Number(sa.userId) !== user.id) {
        await db.execute("UPDATE salon_ads SET app_calls = app_calls + 1 WHERE id = ?", [id]).catch(() => {});
        logLine(user, `Salonga qo'ng'iroq tugmasini bosdi 📞: ${sa.salonName}`, `salon_call:${id}`, 2 * 60 * 1000);
      }
    }
    sendJson(res, 200, { ok: true });
  }
  const salonMediaCache = new Map();
  async function handleSalonMedia(req, res, id, kind, url) {
    if (url.searchParams.get("s") !== salonSig(id)) { res.writeHead(403); return res.end(); }
    const [[sa]] = await db.execute("SELECT id, mediaType, mediaId, thumbId FROM salon_ads WHERE id = ?", [id]);
    if (!sa || !axios) { res.writeHead(404); return res.end(); }
    if (kind === "img") {
      let buf = salonMediaCache.get(id);
      if (!buf) {
        const fid = sa.mediaType === "photo" ? sa.mediaId : sa.thumbId;
        if (!fid) { res.writeHead(404); return res.end(); }
        const resp = await tgGet(`https://api.telegram.org/file/bot${BOT_TOKEN}/${await filePathOf(fid)}`); // keshlangan + qayta urinish
        buf = Buffer.from(resp.data);
        if (sharp) { try { buf = await sharp(buf).rotate().resize({ width: 960, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer(); } catch (e) {} }
        salonMediaCache.set(id, buf);
        if (salonMediaCache.size > 15) /* 💸 RAM tejash (60 edi) */ salonMediaCache.delete(salonMediaCache.keys().next().value);
      }
      res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400", "Content-Length": buf.length });
      return res.end(buf);
    }
    // Video: Telegram'dan oqim bilan (Range — iPhone'da ijro etish uchun shart). 20 MB dan katta bo'lsa Telegram bermaydi.
    if (sa.mediaType !== "video") { res.writeHead(404); return res.end(); }
    let file;
    try { file = { file_path: await filePathOf(sa.mediaId) }; } catch (e) { res.writeHead(404); return res.end(); }
    const headers = {};
    if (req.headers.range) headers.Range = req.headers.range;
    const up = await axios.get(`https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`, { responseType: "stream", timeout: 30000, headers, validateStatus: (s) => s < 400 });
    const out = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=3600" };
    for (const hname of ["content-length", "content-range"]) if (up.headers[hname]) out[hname] = up.headers[hname];
    res.writeHead(up.status === 206 ? 206 : 200, out);
    up.data.pipe(res);
    req.on("close", () => { try { up.data.destroy(); } catch (e) {} });
  }

  // =====================================================================
  // 🖥 ADMIN PANELI (faqat ADMIN_ID): bosh panel, kutayotganlar, foydalanuvchilar, rassilka,
  // va botdagi har bir admin tugmasi/buyrug'i (runAdminAction) — bot bilan bir xil natija.
  // =====================================================================
  const A = deps.admin || null;
  const isAdmin = (u) => !!u && u.id === ADMIN_ID;
  const fileSig = (fid) => crypto.createHmac("sha256", PHOTO_KEY).update("af:" + fid).digest("hex").slice(0, 16);
  const fileUrl = (fid, w = 720) => (fid ? `/api/admin-file/${encodeURIComponent(fid)}?w=${w}&s=${fileSig(fid)}` : null);
  const blobUrl = (t) => `/api/admin-blob/${t}`;
  const split = (s) => String(s || "").split(",").map(x => x.trim()).filter(Boolean);
  const count = async (sql, p = []) => { try { const [[r]] = await db.execute(sql, p); return Number(r && (r.c ?? Object.values(r)[0])) || 0; } catch (e) { return 0; } };
  function needAdmin(res, user) { if (isAdmin(user) && A) return true; sendJson(res, 403, { ok: false, error: "Faqat admin uchun." }); return false; }
  // Bot xabaridagi rasm/videoni ilovada ko'rsatish uchun havolaga aylantiramiz
  function webMessages(list) {
    return (list || []).map(m => ({ text: m.text || "", kb: m.kb || null, type: m.type || "text",
      url: m.media ? (m.media.blob ? blobUrl(m.media.blob) : m.type === "photo" ? fileUrl(m.media.fileId, 960) : null) : null }));
  }
  const webResult = (r) => ({ ...r, messages: webMessages(r.messages) });

  async function handleAdminSummary(req, res, user) {
    if (!needAdmin(res, user)) return;
    const [ads, edits, bumps, sold, pays, salons, dealers] = await Promise.all([
      count("SELECT COUNT(*) AS c FROM ads WHERE status = 'pending'"),
      count("SELECT COUNT(*) AS c FROM ad_edits"),
      count("SELECT COUNT(*) AS c FROM admin_queue q JOIN ads a ON a.id = q.refId WHERE q.kind = 'bump' AND q.status = 'pending' AND a.status = 'active'"),
      count("SELECT COUNT(*) AS c FROM admin_queue q JOIN ads a ON a.id = q.refId WHERE q.kind = 'sold' AND q.status = 'pending' AND a.status = 'active'"),
      count("SELECT COUNT(*) AS c FROM vip_requests WHERE status = 'pending'"),
      count("SELECT COUNT(*) AS c FROM salon_ads WHERE status = 'pending'"),
      count("SELECT COUNT(*) AS c FROM users WHERE COALESCE(is_dealer, 0) = 0 AND dealer_name IS NOT NULL"),
    ]);
    const wantedN = deps.wanted ? await deps.wanted.pendingCount().catch(() => 0) : 0;
    const [users, usersToday, activeAds, adsToday, soldWeek, dealersN, banned, income30, salonIncome30, paidAds30] = await Promise.all([
      count("SELECT COUNT(*) AS c FROM users"),
      count("SELECT COUNT(*) AS c FROM users WHERE joined_at >= CURDATE()"),
      count("SELECT COUNT(*) AS c FROM ads WHERE status = 'active'"),
      count("SELECT COUNT(*) AS c FROM ads WHERE created_at >= CURDATE()"),
      count("SELECT COUNT(*) AS c FROM ads WHERE status = 'sold' AND created_at >= NOW() - INTERVAL 7 DAY"),
      count("SELECT COUNT(*) AS c FROM users WHERE is_dealer = 1"),
      count("SELECT COUNT(*) AS c FROM banned_users"),
      count("SELECT COALESCE(SUM(amount), 0) AS c FROM vip_requests WHERE status = 'approved' AND created_at >= NOW() - INTERVAL 30 DAY"),
      count("SELECT COALESCE(SUM(price), 0) AS c FROM salon_ads WHERE status IN ('active', 'deleted') AND created_at >= NOW() - INTERVAL 30 DAY"),
      count("SELECT COALESCE(SUM(paid_amount), 0) AS c FROM ads WHERE paid_amount > 0 AND status IN ('active', 'sold') AND created_at >= NOW() - INTERVAL 30 DAY"),
    ]);
    sendJson(res, 200, { ok: true,
      queue: { ads, edits, bumps, sold, payments: pays, salons, dealers, wanted: wantedN, total: ads + edits + bumps + sold + pays + salons + dealers + wantedN },
      stats: { users, usersToday, activeAds, adsToday, soldWeek, dealers: dealersN, banned, income30: income30 + salonIncome30 + paidAds30 },
      awaitingInput: A.adminAwaiting(), broadcast: A.broadcastStatus(),
      maintenance: deps.maintenance ? deps.maintenance.info() : { on: false } });
  }

  // =====================================================================
  // 📊 BOSHQARUV PANELI (dashboard) va ⚙️ IMKONIYATLAR (har bir funksiyani yoqish / o'chirish)
  // =====================================================================
  const AF = () => deps.features || null;
  async function handleAdminDashboard(req, res, user) {
    if (!needAdmin(res, user)) return;
    const F = AF(), K = F && F.kanal;
    const [activeAds, adsToday, adsYesterday, soldWeek, drops7, offers7, income30, salonIncome30, paidAds30, users, usersToday, queued] = await Promise.all([
      count("SELECT COUNT(*) AS c FROM ads WHERE status = 'active'"),
      count("SELECT COUNT(*) AS c FROM ads WHERE created_at >= CURDATE()"),
      count("SELECT COUNT(*) AS c FROM ads WHERE created_at >= CURDATE() - INTERVAL 1 DAY AND created_at < CURDATE()"),
      count("SELECT COUNT(*) AS c FROM ads WHERE status = 'sold' AND sold_at >= NOW() - INTERVAL 7 DAY"),
      count("SELECT COUNT(*) AS c FROM ads WHERE price_dropped_at >= NOW() - INTERVAL 7 DAY"),
      count("SELECT COUNT(*) AS c FROM offers WHERE created_at >= NOW() - INTERVAL 7 DAY"),
      count("SELECT COALESCE(SUM(amount), 0) AS c FROM vip_requests WHERE status = 'approved' AND created_at >= NOW() - INTERVAL 30 DAY"),
      count("SELECT COALESCE(SUM(price), 0) AS c FROM salon_ads WHERE status IN ('active', 'deleted') AND created_at >= NOW() - INTERVAL 30 DAY"),
      count("SELECT COALESCE(SUM(paid_amount), 0) AS c FROM ads WHERE paid_amount > 0 AND status IN ('active', 'sold') AND created_at >= NOW() - INTERVAL 30 DAY"),
      count("SELECT COUNT(*) AS c FROM users"),
      count("SELECT COUNT(*) AS c FROM users WHERE joined_at >= CURDATE()"),
      count("SELECT COUNT(*) AS c FROM ads WHERE status = 'queued'"),
    ]);
    const payCount30 = await count("SELECT COUNT(*) AS c FROM vip_requests WHERE status = 'approved' AND created_at >= NOW() - INTERVAL 30 DAY");
    // 14 kunlik yangi e'lonlar
    const series = [];
    try {
      const [rows] = await db.execute("SELECT DATE(created_at) AS d, COUNT(*) AS c FROM ads WHERE created_at >= CURDATE() - INTERVAL 13 DAY GROUP BY DATE(created_at)");
      const m = new Map(rows.map((r) => [new Date(r.d).toISOString().slice(0, 10), Number(r.c)]));
      const [[now]] = await db.execute("SELECT CURDATE() AS d");
      const base = new Date(now.d);
      for (let i = 13; i >= 0; i--) { const dt = new Date(base.getTime() - i * 86400000); const k = dt.toISOString().slice(0, 10); series.push({ d: k, day: dt.getUTCDate(), c: m.get(k) || 0 }); }
    } catch (e) {}
    // Moderatsiya: birinchi 5 ta + ogohlantirishlar
    const [pend] = await db.execute("SELECT * FROM ads WHERE status = 'pending' ORDER BY id ASC LIMIT 20");
    const [pc] = await db.execute("SELECT COUNT(*) AS c FROM ads WHERE status = 'pending'");
    let warnAds = 0;
    const mod = [];
    for (const a of pend) {
      const ws = K ? await K.adWarnings(a).catch(() => []) : [];
      if (ws.some((w) => w.level !== "ok")) warnAds++;
      if (mod.length < 5) {
        const fid = split(a.photoId)[0];
        mod.push({ id: Number(a.id), title: a.carDetails, year: a.year, price: digits(a.price), region: a.region, source: a.source || "bot", at: a.created_at, thumb: fid ? fileUrl(fid, 240) : null, warnings: ws });
      }
    }
    let subs = null, subsWeek = null;
    if (K) { subs = await K.subscribers(); subsWeek = await count("SELECT COALESCE(SUM(joined) - SUM(left_count), 0) AS c FROM channel_events WHERE channel_id = 'main' AND date >= CURDATE() - INTERVAL 6 DAY"); }
    // Bugun kanalda
    let timeline = K ? K.todayTimeline(F.baseTimeline || []) : [];
    try {
      if (deps.postMaker) {
        const today = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
        for (const p of await deps.postMaker.list()) {
          const t = new Date(new Date(p.runAt).getTime() + 5 * 3600e3);
          if (t.toISOString().slice(0, 10) === today) timeline.push({ time: t.toISOString().slice(11, 16), title: "🎨 " + (p.title || "Post"), key: "pm", on: true, planned: true });
        }
        timeline.sort((a, b) => a.time.localeCompare(b.time));
      }
    } catch (e) {}
    const quick = ["smooth_post", "offers", "adm_warn", "comment_spam", "digest", "quiz"].map((k) => { const it = F && F.items().find((x) => x.key === k); return it ? { key: k, title: it.btn, on: it.on } : null; }).filter(Boolean);
    sendJson(res, 200, { ok: true,
      kpi: { activeAds, adsToday, adsYesterday, pending: Number(pc[0].c) || 0, warnAds, subs, subsWeek, income30: income30 + salonIncome30 + paidAds30, payCount30, users, usersToday, queued },
      week: { sold: soldWeek, drops: drops7, offers: offers7 },
      series, moderation: mod, timeline, quick,
      postStyle: F ? F.postStyle() : null, postLookName: F && F.postLook ? F.postLook().name : null,
      feed: (F ? F.recentActions() : []).slice(0, 8),
      kanal: K ? K.status() : null,
    });
  }
  async function handleAdminFeatures(req, res, user) {
    if (!needAdmin(res, user)) return;
    const F = AF();
    if (!F) return sendJson(res, 400, { ok: false, error: "Mavjud emas" });
    // 📝 E'lon berish usuli va oxirgi 14 kunda qayerdan berilgani
    let adSources = { app: 0, bot: 0 };
    try { const [rs] = await db.execute("SELECT source, COUNT(*) AS c FROM ads WHERE created_at >= NOW() - INTERVAL 14 DAY GROUP BY source"); rs.forEach((r) => { if (r.source === "miniapp") adSources.app += Number(r.c); else adSources.bot += Number(r.c); }); } catch (e) {}
    const imp = F.importer ? { days: F.importer.days(), stats: await F.importer.stats().catch(() => []) } : null;
    const refInfo = F.referral ? { need: F.referral.need(), days: F.referral.days(), on: F.referral.on(), stats: await F.referral.stats() } : null;
    sendJson(res, 200, { ok: true, refInfo, importInfo: imp, adMode: F.adMode(), adModes: F.adModes, hasWebApp: F.hasWebApp, adSources, groups: F.groups, items: F.items(), styles: F.styles(), style: F.postStyle(), look: F.postLook ? F.postLook() : null, soldLook: F.soldLook ? await F.soldLook() : null, kanal: F.kanal.status(), regionsList: F.kanal.REGIONS, queue: await F.kanal.queueList() });
  }
  async function handleAdminFeatureSet(req, res, user) {
    if (!needAdmin(res, user)) return;
    const F = AF(), b = (await readJson(req)) || {};
    if (!F) return sendJson(res, 400, { ok: false, error: "Mavjud emas" });
    if (b.key) {
      const it = F.items().find((x) => x.key === b.key);
      if (!it) return sendJson(res, 404, { ok: false, error: "Topilmadi" });
      await F.setOn(b.key, !!b.on);
      logLine(user, `🖥 Admin (ilova): ${b.on ? "yoqdi" : "o'chirdi"} — ${it.btn}`, null, 0);
      return sendJson(res, 200, { ok: true, on: !!b.on });
    }
    if (b.all != null) { for (const it of F.items()) if (it.key !== "top3_classic" && it.key !== "ui_v2") await F.setOn(it.key, !!b.all); return sendJson(res, 200, { ok: true }); }
    if (b.refNeed != null || b.refDays != null) { // 🎁 referal: do'stlar soni va VIP kunlari
      if (!F.referral) return sendJson(res, 400, { ok: false, error: "Mavjud emas" });
      const r = await F.referral.setConfig({ need: b.refNeed, days: b.refDays });
      if (r.ok) logLine(user, `🖥 Admin (ilova): referal — ${r.need} ta do'st = ${r.days} kun VIP`, null, 0);
      return sendJson(res, r.ok ? 200 : 400, r);
    }
    if (b.postImg != null || b.postCap != null) { // 🎨 post rasmi va matni — alohida
      if (!F.setPostLook) return sendJson(res, 400, { ok: false, error: "Mavjud emas" });
      const ok = b.postImg != null ? await F.setPostLook("img", String(b.postImg)) : await F.setPostLook("cap", String(b.postCap));
      if (!ok) return sendJson(res, 400, { ok: false, error: "Noma'lum uslub" });
      const L = F.postLook();
      logLine(user, `🖥 Admin (ilova): post ko'rinishi — ${L.name}`, null, 0);
      return sendJson(res, 200, { ok: true, look: L });
    }
    if (b.soldImg != null || b.soldCap != null) { // 🎉 «Sotildi» xabari: rasm va matn
      if (!F.setSoldLook) return sendJson(res, 400, { ok: false, error: "Mavjud emas" });
      const ok = b.soldImg != null ? await F.setSoldLook("img", String(b.soldImg)) : await F.setSoldLook("cap", String(b.soldCap));
      if (!ok) return sendJson(res, 400, { ok: false, error: "Noma'lum uslub" });
      const L = await F.soldLook();
      logLine(user, `🖥 Admin (ilova): «Sotildi» ko'rinishi — ${L.name}`, null, 0);
      return sendJson(res, 200, { ok: true, soldLook: L });
    }
    if (b.importDays != null) {
      if (!F.importer || !(await F.importer.setDays(b.importDays))) return sendJson(res, 400, { ok: false, error: "Noto'g'ri muddat" });
      return sendJson(res, 200, { ok: true });
    }
    if (b.adMode != null) {
      if (!F.adModes[b.adMode]) return sendJson(res, 400, { ok: false, error: "Noto'g'ri rejim" });
      await F.setSetting("ad:mode", String(b.adMode));
      logLine(user, `🖥 Admin (ilova): e'lon berish usuli — ${F.adModes[b.adMode]}`, null, 0);
      return sendJson(res, 200, { ok: true });
    }
    if (b.gap != null) {
      const n = int(b.gap); if (![3, 5, 7, 10, 15, 20, 30].includes(n)) return sendJson(res, 400, { ok: false, error: "Noto'g'ri oraliq" });
      await F.setSetting("smooth:gap", String(n)); return sendJson(res, 200, { ok: true });
    }
    if (b.region) { const r = await F.kanal.setRegionChannel(String(b.region), String(b.channel || "")); return sendJson(res, r.ok ? 200 : 400, r); }
    sendJson(res, 400, { ok: false, error: "Noto'g'ri so'rov" });
  }
  async function handleAdminFeatureRun(req, res, user) {
    if (!needAdmin(res, user)) return;
    const F = AF(), b = (await readJson(req)) || {};
    if (!F) return sendJson(res, 400, { ok: false, error: "Mavjud emas" });
    const key = String(b.key || "");
    if (b.mode === "flush") { const n = await F.kanal.flushQueue(); return sendJson(res, 200, { ok: true, text: `${n} ta e'lon kanalga chiqarildi` }); }
    if (b.mode === "preview") {
      const r = F.isKanal(key) ? await F.kanal.previewTo(ADMIN_ID, key).catch((e) => ({ ok: false, error: e.message })) : await F.previewChart(key);
      return sendJson(res, r.ok ? 200 : 400, r.ok ? { ok: true, text: "👁 Namuna botdagi chatingizga yuborildi — kanalga hech narsa ketmadi." } : r);
    }
    const r = await F.run(key);
    logLine(user, `🖥 Admin (ilova): hozir yubordi — ${key}`, null, 0);
    sendJson(res, r && r.ok === false ? 400 : 200, r && r.ok === false ? r : { ok: true, text: "✅ Kanalga yuborildi" });
  }

  // 🛠 Texnik ishlar rejimini yoqish / o'chirish (kanalga xabar ham shu yerda ketadi)
  async function handleAdminMaintenance(req, res, user) {
    if (!needAdmin(res, user)) return;
    if (!deps.maintenance) return sendJson(res, 400, { ok: false, error: "Bu imkoniyat mavjud emas." });
    const body = await readJson(req);
    const r = await deps.maintenance.set(!!(body && body.on));
    sendJson(res, r.ok ? 200 : 409, r);
  }

  async function handleAdminQueue(req, res, user) {
    if (!needAdmin(res, user)) return;
    const userMap = async (ids) => {
      ids = [...new Set(ids.filter(Boolean).map(Number))];
      if (!ids.length) return {};
      const [rows] = await db.execute(`SELECT id, first_name, username, is_dealer, dealer_name FROM users WHERE id IN (${ids.map(() => "?").join(",")})`, ids);
      return Object.fromEntries(rows.map(r => [Number(r.id), r]));
    };
    const who = (m, id) => { const u = m[Number(id)] || {}; return { id: Number(id), name: u.first_name || "Foydalanuvchi", username: u.username || "", dealer: u.is_dealer === 1 ? u.dealer_name : null }; };
    const [ads] = await db.execute("SELECT * FROM ads WHERE status = 'pending' ORDER BY id ASC LIMIT 30");
    const [edits] = await db.execute("SELECT * FROM ad_edits ORDER BY editId ASC LIMIT 30");
    const [qs] = await db.execute("SELECT q.id AS qid, q.kind, q.refId, q.created_at AS qAt, a.* FROM admin_queue q JOIN ads a ON a.id = q.refId WHERE q.status = 'pending' AND a.status = 'active' ORDER BY q.id ASC LIMIT 40");
    const [pays] = await db.execute("SELECT v.id AS reqId, v.kind, v.amount, v.screenshotId, v.created_at AS reqAt, v.userId AS payer, a.* FROM vip_requests v LEFT JOIN ads a ON a.id = v.adId WHERE v.status = 'pending' ORDER BY v.id ASC LIMIT 30");
    const [salons] = await db.execute("SELECT * FROM salon_ads WHERE status = 'pending' ORDER BY id ASC LIMIT 20");
    const [dealers] = await db.execute("SELECT id, first_name, username, dealer_name, dealer_phone, joined_at FROM users WHERE COALESCE(is_dealer, 0) = 0 AND dealer_name IS NOT NULL ORDER BY id DESC LIMIT 30");
    const wants = deps.wanted ? await deps.wanted.pending().catch(() => []) : [];
    const um = await userMap([...ads, ...edits, ...qs, ...salons, ...wants].map(x => x.userId).concat(pays.map(p => p.payer)));
    const warnMap = new Map();
    if (AF() && AF().kanal) for (const a of ads) warnMap.set(Number(a.id), await AF().kanal.adWarnings(a).catch(() => []));
    const adView = (a) => ({
      id: Number(a.id), title: a.carDetails, price: digits(a.price), year: a.year, probeg: a.probeg, paint: a.paint, color: a.color,
      transmission: a.transmission, fuel: a.fuel, region: a.region, phone: a.phone, history: a.history, barter: a.barter, nasiya: a.nasiya,
      offer: a.dealer_offer || null, photos: split(a.photoId).slice(0, 10).map(f => fileUrl(f)), hasVideo: !!a.videoId,
      priceLocked: a.deal_type === "rent" || !!a.nasiya_json, priceUzs: a.price_uzs ? Number(a.price_uzs) : null,
    });
    const P = PROMOS || {};
    sendJson(res, 200, { ok: true,
      wanted: wants.map(w => ({ ...w, user: who(um, w.userId), at: w.createdAt })),
      ads: ads.map(a => ({ ...adView(a), warnings: warnMap.get(Number(a.id)) || [], user: who(um, a.userId), urgent: !!a.urgent, paid: Number(a.paid_amount) || 0, receipt: fileUrl(a.receiptId, 960), createdAt: a.created_at })),
      edits: edits.map(e => ({ ...adView(e), editId: Number(e.editId), oldAdId: Number(e.oldAdId), user: who(um, e.userId), createdAt: e.created_at })),
      bumps: qs.filter(q => q.kind === "bump").map(q => ({ ...adView(q), user: who(um, q.userId), at: q.qAt })),
      sold: qs.filter(q => q.kind === "sold").map(q => ({ ...adView(q), soldPrice: q.sold_price ? digits(q.sold_price) : null, user: who(um, q.userId), at: q.qAt })),
      payments: pays.map(p => ({ reqId: Number(p.reqId), kind: p.kind || "vip", title: (P[p.kind] || P.vip || { title: "VIP" }).title, amount: Number(p.amount) || (getPrice ? getPrice(p.kind || "vip") : 0),
        adId: p.id ? Number(p.id) : null, car: p.carDetails || "E'lon o'chirilgan", adStatus: p.status || null, receipt: fileUrl(p.screenshotId, 960), photo: split(p.photoId).map(f => fileUrl(f, 480))[0] || null, user: who(um, p.payer), at: p.reqAt })),
      salons: salons.map(s => {
        const pl = salonPlacement ? salonPlacement(s.plan) : { channel: true, app: false };
        return { id: Number(s.id), salonName: s.salonName, text: s.adText, location: s.location, phone: s.phone, mediaType: s.mediaType,
          media: s.mediaType === "photo" ? fileUrl(s.mediaId, 960) : (s.thumbId ? fileUrl(s.thumbId, 960) : null),
          plan: s.plan, planTitle: s.plan === "credit" ? "🎟 Paketdan" : /^free/.test(s.plan || "") ? "🆓 To'lovsiz" : (SALON_PLANS && SALON_PLANS[s.plan] ? SALON_PLANS[s.plan].title : s.plan || ""),
          price: Number(s.price) || 0, receipt: fileUrl(s.receiptId, 960), channel: pl.channel, app: pl.app, user: who(um, s.userId), at: s.created_at };
      }),
      dealers: dealers.map(d => ({ id: Number(d.id), name: d.dealer_name, phone: d.dealer_phone, user: { id: Number(d.id), name: d.first_name || "Foydalanuvchi", username: d.username || "" }, at: d.joined_at })),
    });
  }

  async function handleAdminFile(req, res, fid, url) {
    if (url.searchParams.get("s") !== fileSig(fid)) { res.writeHead(403); return res.end(); }
    const w = Math.min(1280, Math.max(160, parseInt(url.searchParams.get("w"), 10) || 720));
    const key = fid + ":" + w;
    let buf = adminFileCache.get(key);
    if (!buf) {
      try {
        const resp = await tgGet(`https://api.telegram.org/file/bot${BOT_TOKEN}/${await filePathOf(fid)}`); // keshlangan + qayta urinish
        buf = Buffer.from(resp.data);
        if (sharp) { try { buf = await sharp(buf).rotate().resize({ width: w, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer(); } catch (e) {} }
        adminFileCache.set(key, buf);
        if (adminFileCache.size > 20) /* 💸 RAM tejash (150 edi) */ adminFileCache.delete(adminFileCache.keys().next().value);
      } catch (e) { res.writeHead(404); return res.end(); }
    }
    res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400", "Content-Length": buf.length });
    res.end(buf);
  }
  const adminFileCache = new Map();
  function handleAdminBlob(req, res, token) {
    const b = A && A.adminBlobs.get(token);
    if (!b) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": b.type, "Cache-Control": "private, max-age=1800", "Content-Length": b.buf.length });
    res.end(b.buf);
  }

  async function handleAdminAction(req, res, user) {
    if (!needAdmin(res, user)) return;
    const body = await readJson(req);
    const data = String(body.data || "");
    if (!data || data.length > 64) return sendJson(res, 400, { ok: false, error: "Noto'g'ri tugma." });
    const r = await A.runAdminAction(data);
    logLine(user, `🖥 Admin (ilova): ${data}`, null, 0);
    sendJson(res, 200, webResult(r));
  }
  async function handleAdminText(req, res, user) {
    if (!needAdmin(res, user)) return;
    const body = await readJson(req);
    const text = String(body.text || "").slice(0, 4000);
    if (!text.trim()) return sendJson(res, 400, { ok: false, error: "Matn bo'sh." });
    sendJson(res, 200, webResult(await A.runAdminText(text)));
  }
  async function handleAdminCommand(req, res, user) {
    if (!needAdmin(res, user)) return;
    const body = await readJson(req);
    sendJson(res, 200, webResult(await A.runAdminCommand(String(body.line || "").slice(0, 4000))));
  }
  async function handleAdminCancel(req, res, user) {
    if (!needAdmin(res, user)) return;
    A.cancelAdminInput();
    sendJson(res, 200, { ok: true });
  }
  async function handleAdminReject(req, res, user) {
    if (!needAdmin(res, user)) return;
    const body = await readJson(req);
    const r = await A.rejectAdWithReason({ id: int(body.id), isEdit: !!body.isEdit, reason: body.reason });
    sendJson(res, r.ok ? 200 : 400, r);
  }
  async function handleAdminDismiss(req, res, user) {
    if (!needAdmin(res, user)) return;
    const body = await readJson(req);
    if (!["bump", "sold"].includes(body.kind)) return sendJson(res, 400, { ok: false });
    await A.queueDone(body.kind, int(body.id));
    sendJson(res, 200, { ok: true });
  }

  // ✏️ Admin: kutayotgan e'lon yoki tahrirni tasdiqlashdan oldin tuzatish (sotuvchi noto'g'ri tanlagan bo'lsa)
  const ADM_EDIT_LABELS = { carDetails: "Mashina", year: "Yili", probeg: "Probeg", paint: "Kraska", color: "Rangi", transmission: "Korobka", fuel: "Yoqilg'i", price: "Narxi", phone: "Telefon", region: "Viloyat", history: "Tarixi", barter: "Barter", nasiya: "Nasiya" };
  const escH = (t) => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  async function handleAdminAdEdit(req, res, user) {
    if (!needAdmin(res, user)) return;
    if (deps.flags && deps.flags().adminEdit === false) return sendJson(res, 400, { ok: false, error: "Admin tahriri o'chirilgan (Imkoniyatlar → Tizim)." });
    const b = (await readJson(req)) || {}, f = b.f || {};
    const isEdit = b.kind === "edits", isLive = b.kind === "active", id = int(b.id);
    if (!id) return sendJson(res, 400, { ok: false, error: "ID yo'q." });
    const [[row]] = isEdit ? await db.execute("SELECT * FROM ad_edits WHERE editId = ?", [id]) : await db.execute("SELECT * FROM ads WHERE id = ?", [id]);
    if (!row) return sendJson(res, 404, { ok: false, error: "Topilmadi — allaqachon ko'rib chiqilgan bo'lishi mumkin." });
    if (!isEdit && !isLive && row.status !== "pending") return sendJson(res, 409, { ok: false, error: "Bu e'lon allaqachon ko'rib chiqilgan." });
    if (isLive && !["active", "pending"].includes(row.status)) return sendJson(res, 409, { ok: false, error: "Faqat faol yoki kutayotgan e'lonni tuzatish mumkin." });
    const opts = catalog.AD_OPTIONS;
    const set = {}, err = (m) => sendJson(res, 400, { ok: false, error: m });
    const has = (k) => Object.prototype.hasOwnProperty.call(f, k);
    if (has("carDetails")) { const t = sanitizeText(f.carDetails, 80); if (t.length < 2) return err("Mashina nomini yozing."); set.carDetails = t; }
    if (has("year")) { const y = parseInt(f.year, 10); if (!y || y < 1985 || y > new Date().getFullYear() + 1) return err("Yil noto'g'ri."); set.year = y; }
    if (has("probeg")) {
      const raw = String(f.probeg || "").trim();
      if (/^salon$/i.test(raw)) set.probeg = "Salon";
      else if (opts.probegs && opts.probegs.includes(raw)) set.probeg = raw;
      else { const km = parseInt(raw.replace(/\D/g, ""), 10); if (isNaN(km) || km < 0 || km > 3000000) return err("Probegni km da yozing yoki «Salon»."); set.probeg = String(km); }
    }
    if (has("paint")) { if (!opts.paints.includes(f.paint)) return err("Kraska holatini tanlang."); set.paint = f.paint; }
    if (has("color")) { const c = opts.colors.includes(f.color) ? f.color : sanitizeText(f.color, 30); if (!c) return err("Rangini yozing."); set.color = c; }
    if (has("transmission")) { if (!opts.transmissions.includes(f.transmission)) return err("Korobka turini tanlang."); set.transmission = f.transmission; }
    if (has("fuel")) { if (!opts.fuels.includes(f.fuel)) return err("Yoqilg'i turini tanlang."); set.fuel = f.fuel; }
    if (has("region")) { if (!opts.regions.includes(f.region)) return err("Viloyatni tanlang."); set.region = f.region; }
    if (has("phone")) { const ph = normalizePhone(f.phone); if (!ph) return err("Telefon raqam noto'g'ri."); set.phone = ph; }
    if (has("price")) {
      if (row.deal_type === "rent" || row.nasiya_json) return err("Ijara/nasiya e'lonida narxni bu yerdan o'zgartirib bo'lmaydi.");
      const pr = parseAdPrice(f.price, f.currency === "UZS" ? "UZS" : "USD");
      if (pr.error) return err(stripHtml(pr.error));
      set.price = pr.value; set.price_uzs = pr.uzs || null;
    }
    for (const k of ["history", "barter", "nasiya"]) if (has(k)) set[k] = sanitizeText(f[k], k === "history" ? 500 : 200) || (k === "history" ? "Ko'rsatilmagan" : "Yo'q");
    // faqat haqiqatan o'zgarganlari
    const changed = Object.keys(set).filter((k) => String(set[k] ?? "") !== String(row[k] ?? ""));
    if (!changed.length) return sendJson(res, 200, { ok: true, changed: 0, text: "O'zgarish yo'q." });
    if (!isEdit && changed.includes("carDetails") && catalog.matchCarDetails) {
      const m = catalog.matchCarDetails(set.carDetails) || {};
      set.brand_id = m.brandId || null; set.model_id = m.modelId || null; changed.push("brand_id", "model_id");
    }
    if (changed.includes("price") && !changed.includes("price_uzs")) changed.push("price_uzs");
    const cols = [...new Set(changed)];
    await db.execute(`UPDATE ${isEdit ? "ad_edits" : "ads"} SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE ${isEdit ? "editId" : "id"} = ?`, [...cols.map((c) => set[c] ?? null), id]);
    const shown = cols.filter((c) => ADM_EDIT_LABELS[c]);
    logLine(user, `✏️ Admin (ilova): ${isEdit ? "tahrir #" + id : "e'lon #" + id} tuzatildi — ${shown.map((c) => ADM_EDIT_LABELS[c]).join(", ")}`, null, 0);
    // Kanalda turgan e'lon: postni (rasm + matn) qayta chizamiz
    let postNote = "";
    if (!isEdit && row.status === "active" && deps.adminRefreshPost) {
      const pr = await deps.adminRefreshPost(id).catch((e) => ({ ok: false, error: e.message }));
      postNote = pr.skipped ? "" : pr.ok ? (pr.textOnly ? " · kanal matni yangilandi (rasm emas)" : " · kanal posti yangilandi") : " · ⚠️ kanal posti yangilanmadi: " + String(pr.error || "").slice(0, 80);
    }
    if (b.notify && row.userId) {
      const val = (c, v) => (c === "price" ? (digits(v) ? Number(digits(v)).toLocaleString("ru-RU").replace(/,/g, " ") + " $" : v) : v);
      const lines = shown.map((c) => `• ${ADM_EDIT_LABELS[c]}: <s>${escH(val(c, row[c]))}</s> → <b>${escH(val(c, set[c]))}</b>`).join("\n");
      bot.api.sendMessage(row.userId, `✏️ <b>Admin e'loningizdagi ma'lumotni tuzatdi</b>${row.carDetails ? " (" + escH(row.carDetails) + ")" : ""}:\n\n${lines}\n\n<i>Xato deb o'ylasangiz, adminga yozing.</i>`, { parse_mode: "HTML" }).catch(() => {});
    }
    sendJson(res, 200, { ok: true, changed: shown.length, text: `✅ ${shown.length} ta maydon tuzatildi${postNote}` });
  }
  // Bitta e'lon (admin tuzatish oynasi uchun)
  async function handleAdminAdGet(req, res, user, id) {
    if (!needAdmin(res, user)) return;
    const [[a]] = await db.execute("SELECT * FROM ads WHERE id = ?", [id]);
    if (!a) return sendJson(res, 404, { ok: false, error: "E'lon topilmadi." });
    sendJson(res, 200, { ok: true, ad: { id: Number(a.id), status: a.status, title: a.carDetails, price: digits(a.price), year: a.year, probeg: a.probeg, paint: a.paint, color: a.color,
      transmission: a.transmission, fuel: a.fuel, region: a.region, phone: a.phone, history: a.history, barter: a.barter, nasiya: a.nasiya,
      priceLocked: a.deal_type === "rent" || !!a.nasiya_json, priceUzs: a.price_uzs ? Number(a.price_uzs) : null } });
  }

  async function handleAdminUsers(req, res, user, url) {
    if (!needAdmin(res, user)) return;
    const q = String(url.searchParams.get("q") || "").trim().slice(0, 64);
    let rows;
    if (!q) [rows] = await db.execute("SELECT * FROM users ORDER BY joined_at DESC LIMIT 30");
    else if (/^\d{5,}$/.test(q)) [rows] = await db.execute("SELECT * FROM users WHERE id = ? OR dealer_phone LIKE ? LIMIT 30", [q, `%${q.slice(-9)}%`]);
    else {
      const like = `%${q.replace(/^@/, "").replace(/[%_]/g, "")}%`;
      [rows] = await db.execute("SELECT * FROM users WHERE first_name LIKE ? OR username LIKE ? OR dealer_name LIKE ? ORDER BY joined_at DESC LIMIT 30", [like, like, like]);
    }
    // Telefon bo'yicha: e'lonlardagi raqamdan ham qidiramiz
    if (/^\+?\d[\d\s-]{6,}$/.test(q)) {
      const [byAd] = await db.execute("SELECT DISTINCT userId FROM ads WHERE phone LIKE ? LIMIT 20", [`%${digits(q).slice(-9)}%`]);
      const extra = byAd.map(r => Number(r.userId)).filter(id => !rows.some(u => Number(u.id) === id));
      if (extra.length) { const [more] = await db.execute(`SELECT * FROM users WHERE id IN (${extra.map(() => "?").join(",")})`, extra); rows = rows.concat(more); }
    }
    const ids = rows.map(r => Number(r.id));
    const [banned] = ids.length ? await db.execute(`SELECT userId FROM banned_users WHERE userId IN (${ids.map(() => "?").join(",")})`, ids) : [[]];
    const bset = new Set(banned.map(b => Number(b.userId)));
    sendJson(res, 200, { ok: true, items: rows.map(u => ({ id: Number(u.id), name: u.first_name || "Foydalanuvchi", username: u.username || "", joined: u.joined_at,
      dealer: u.is_dealer === 1 ? u.dealer_name : null, banned: bset.has(Number(u.id)) })) });
  }
  async function handleAdminUser(req, res, user, id) {
    if (!needAdmin(res, user)) return;
    const [[u]] = await db.execute("SELECT * FROM users WHERE id = ?", [id]);
    if (!u) return sendJson(res, 404, { ok: false, error: "Foydalanuvchi topilmadi." });
    const [ads] = await db.execute("SELECT * FROM ads WHERE userId = ? ORDER BY id DESC LIMIT 30", [id]);
    const banned = await count("SELECT COUNT(*) AS c FROM banned_users WHERE userId = ?", [id]);
    const [pays] = await db.execute("SELECT kind, amount, status, created_at FROM vip_requests WHERE userId = ? ORDER BY id DESC LIMIT 10", [id]).catch(() => [[]]);
    const [badges, favs] = await Promise.all([priceBadges(ads), favoriteSet(user.id, ads.map(r => Number(r.id)))]);
    sendJson(res, 200, { ok: true, user: {
      id: Number(u.id), name: u.first_name || "Foydalanuvchi", username: u.username || "", joined: u.joined_at, banned: !!banned,
      dealer: u.is_dealer === 1 ? { name: u.dealer_name, phone: u.dealer_phone, paused: u.dealer_paused === 1, credits: Number(u.salon_credits) || 0 } : null,
      freeUps: Number(u.free_ups) || 0, referrals: Number(u.referral_count) || 0,
      ref: deps.referral ? { on: deps.referral.on(), need: deps.referral.need(), days: deps.referral.days() } : null, contest: Number(u.contest_score) || 0,
    }, ads: ads.map(a => card(a, badges, favs)), payments: pays.map(p => ({ title: ((PROMOS || {})[p.kind] || { title: "VIP" }).title, amount: Number(p.amount) || 0, status: p.status, at: p.created_at })) });
  }
  // 🎨 Post konstruktori (ilova): ko'rish, yuborish yoki rejalashtirish
  function pmRecord(body, user) {
    const P = deps.postMaker.PM;
    const b = body || {};
    const tpl = P.TEMPLATES[b.tpl] ? b.tpl : "news";
    const spec = {
      tpl, color: P.THEMES[b.color] ? b.color : "blue", tag: sanitizeText(b.tag, 18),
      title: String(b.title || "").replace(/\r/g, "").split("\n").slice(0, 2).map((x) => sanitizeText(x, 60)).join("\n"),
      subtitle: sanitizeText(b.subtitle, 160), body: String(b.body || "").replace(/\r/g, "").slice(0, 600),
      items: P.parseItems(String(b.items || "").slice(0, 900)),
      icon: P.ICONS.includes(b.icon) ? b.icon : "info",
      presets: Array.isArray(b.presets) ? b.presets.filter((k) => ["sell", "app", "channel", "deal"].includes(k)) : [],
      buttons: P.parseButtonLines(b.buttons),
      footer: b.footerOff ? { off: true } : { title: sanitizeText(b.footerTitle, 40) || undefined, btn: sanitizeText(b.footerBtn, 24) || undefined },
    };
    let photoId = null;
    if (b.photo) { const u = takeUpload(b.photo, user.id, "photo"); if (!u) return { error: "Rasm topilmadi, qayta yuklang." }; photoId = u.fileId; }
    return { rec: { spec, caption: P.liteToHtml(b.caption), photoId, pin: !!b.pin } };
  }
  async function handleAdminPostPreview(req, res, user) {
    if (!needAdmin(res, user)) return;
    if (!deps.postMaker) return sendJson(res, 400, { ok: false, error: "Bu imkoniyat mavjud emas." });
    const r = pmRecord(await readJson(req), user);
    if (r.error) return sendJson(res, 400, { ok: false, error: r.error });
    const err = deps.postMaker.check(r.rec);
    try {
      const img = await deps.postMaker.image(r.rec);
      sendJson(res, 200, { ok: true, image: img ? "data:image/jpeg;base64," + img.toString("base64") : null, caption: r.rec.caption, warning: err });
    } catch (e) { sendJson(res, 400, { ok: false, error: e.message }); }
  }
  async function handleAdminPostSend(req, res, user) {
    if (!needAdmin(res, user)) return;
    if (!deps.postMaker) return sendJson(res, 400, { ok: false, error: "Bu imkoniyat mavjud emas." });
    const body = await readJson(req);
    const r = pmRecord(body, user);
    if (r.error) return sendJson(res, 400, { ok: false, error: r.error });
    const out = await once(`${user.id}:post`, async () => {
      try {
        if (body.when) {
          const at = deps.postMaker.parseWhen(body.when);
          if (!at) return { ok: false, error: "Vaqtni «18:30» yoki «25.11 09:00» ko'rinishida yozing." };
          return deps.postMaker.schedule(r.rec, at);
        }
        return await deps.postMaker.publish(r.rec);
      } catch (e) { return { ok: false, error: e.description || e.message }; }
    });
    if (out.ok) logLine(user, body.when ? "🎨 Kanal posti rejalashtirildi (ilovadan)" : "🎨 Kanalga post chiqardi (ilovadan)", null, 0);
    sendJson(res, out.ok ? 200 : 400, out);
  }
  async function handleAdminPostList(req, res, user) {
    if (!needAdmin(res, user)) return;
    sendJson(res, 200, { ok: true, items: deps.postMaker ? await deps.postMaker.list() : [] });
  }
  async function handleAdminPostCancel(req, res, user, id) {
    if (!needAdmin(res, user)) return;
    sendJson(res, 200, { ok: !!(deps.postMaker && (await deps.postMaker.cancel(id))) });
  }
  async function handleAdminBroadcast(req, res, user) {
    if (!needAdmin(res, user)) return;
    const body = await readJson(req);
    let photoId = null;
    if (body.photo) {
      const u = takeUpload(body.photo, user.id);
      if (!u || u.kind !== "photo") return sendJson(res, 400, { ok: false, error: "Rasm topilmadi, qayta yuklang." });
      photoId = u.fileId;
    }
    const r = await A.startBroadcast({ text: body.text, photoId });
    if (r.ok) logLine(user, `📢 Rassilka boshlandi (ilovadan): ${r.total} ta foydalanuvchi`, null, 0);
    sendJson(res, r.ok ? 200 : 400, r);
  }
  async function handleAdminBroadcastStatus(req, res, user) {
    if (!needAdmin(res, user)) return;
    const users = await count("SELECT COUNT(*) AS c FROM users");
    sendJson(res, 200, { ok: true, job: A.broadcastStatus(), users });
  }

  // ---------- Faqat ilova ichida bo'ladigan bosishlar (admin log uchun): POST /api/track ----------
  async function handleTrack(req, res, user) {
    const body = await readJson(req);
    const now = Date.now();
    const recent = (trackCounters.get(user.id) || []).filter(t => now - t < 60 * 1000);
    if (recent.length >= 30) return sendJson(res, 200, { ok: true }); // daqiqasiga 30 tadan ortig'i yozilmaydi
    recent.push(now);
    trackCounters.set(user.id, recent);

    const event = String(body.event || "");
    const adId = int(body.adId);
    let ad = null;
    if (adId && ["call", "copy_phone", "channel"].includes(event)) {
      const [rows] = await db.execute("SELECT * FROM ads WHERE id = ?", [adId]);
      ad = rows[0] || null;
    }
    const adText = ad ? adLabel(ad) : `#${adId}`;
    if (ad && (event === "call" || event === "copy_phone") && deps.views) deps.views.record(ad, user.id, "c"); // 📞 qiziqish statistikasi
    let text = null, key = null, win = 10 * 60 * 1000;
    if (event === "call" && adId) { text = `Qo'ng'iroq tugmasini bosdi 📞: ${adText}`; key = `call:${adId}`; win = 2 * 60 * 1000; }
    else if (event === "copy_phone" && adId) { text = `Sotuvchi raqamini nusxaladi: ${adText}`; key = `copy:${adId}`; win = 2 * 60 * 1000; }
    else if (event === "channel" && adId) { text = `Kanalda ko'rishni bosdi: ${adText}`; key = `channel:${adId}`; }
    else if (event === "share_ad" && adId) { text = `E'lonni ulashishni bosdi: ${adText}`; key = `share_ad:${adId}`; }
    else if (event === "share_ref") { text = "Taklif havolasini ulashishni bosdi"; key = "share"; win = 60 * 1000; }
    else if (event === "form_open") { text = "E'lon berish formasini ochdi"; key = "form"; win = 60 * 1000; }
    else if (event === "form_blocked") {
      const why = { pending: "oldingi e'loni tekshiruvda", limit: "faol e'lonlar chegarasiga yetgan", banned: "bloklangan" }[body.code] || "ruxsat yo'q";
      text = `E'lon berishga urindi — ${why}`; key = "form_blocked"; win = 60 * 1000;
    } else if (event === "credit") {
      const price = int(body.price), down = int(body.down), months = int(body.months);
      const rate = Math.min(Math.max(parseFloat(body.rate) || 0, 0), 100);
      const cur = (n) => (body.cur === "uzs" ? `${spaced(n)} so'm` : money(n));
      if (price && months) text = `Kredit hisobladi: ${cur(price)}, boshlang'ich ${cur(down)}, ${months} oy, ${rate}%`;
    }
    if (text) logLine(user, text, key, win);
    sendJson(res, 200, { ok: true });
  }

  // ---------- Marshrutlar ----------
  const routes = [
    ["GET", /^\/api\/me$/, (q, s, u, m, url) => handleMe(q, s, u, url)],
    ["POST", /^\/api\/track$/, (q, s, u) => handleTrack(q, s, u)],
    ["GET", /^\/api\/ads$/, (q, s, u, m, url) => handleSearch(q, s, u, url)],
    ["POST", /^\/api\/ads$/, (q, s, u) => handleSubmit(q, s, u)],
    ["GET", /^\/api\/ads\/(\d+)$/, (q, s, u, m) => handleAdDetail(q, s, u, int(m[1]))],
    ["POST", /^\/api\/upload$/, (q, s, u, m, url) => handleUpload(q, s, u, url)],
    ["GET", /^\/api\/my\/ads$/, (q, s, u) => handleMyAds(q, s, u)],
    ["GET", /^\/api\/my\/ads\/(\d+)$/, (q, s, u, m) => handleMyAdGet(q, s, u, int(m[1]))],
    ["POST", /^\/api\/my\/ads\/(\d+)\/(sold|price|edit|vip|up)$/, (q, s, u, m) => handleMyAdAction(q, s, u, int(m[1]), m[2])],
    ["GET", /^\/api\/favorites$/, (q, s, u) => handleFavorites(q, s, u)],
    ["POST", /^\/api\/rent\/request$/, (q, s, u) => handleRentRequest(q, s, u)],
    ["POST", /^\/api\/my\/ads\/(\d+)\/rent\/days$/, async (q, s, u, m) => { // 📅 ijara kalendari
      if (!rentSvc || !rentSvc.calOn()) return sendJson(s, 400, { ok: false, error: "Kalendar o'chirilgan" });
      const b = await readJson(q); const r = await rentSvc.setDays(int(m[1]), u.id, Array.isArray(b.days) ? b.days : [], !!b.busy);
      sendJson(s, r.ok ? 200 : 400, r);
    }],
    ["GET", /^\/api\/my\/ads\/(\d+)\/rent\/days$/, async (q, s, u, m) => sendJson(s, 200, { ok: true, days: rentSvc ? await rentSvc.busyDays(int(m[1])) : [] })],
    ["POST", /^\/api\/my\/ads\/(\d+)\/rent$/, (q, s, u, m) => handleRentStatus(q, s, u, int(m[1]))],
    ["POST", /^\/api\/role$/, (q, s, u) => handleRole(q, s, u)],
    ["POST", /^\/api\/offers$/, (q, s, u) => handleOfferCreate(q, s, u)],
    ["GET", /^\/api\/offers$/, (q, s, u, m, url) => handleOfferList(q, s, u, url)],
    ["POST", /^\/api\/offers\/(\d+)$/, (q, s, u, m) => handleOfferAction(q, s, u, int(m[1]))],
    ["POST", /^\/api\/prefs$/, (q, s, u) => handlePrefs(q, s, u)],
    ["POST", /^\/api\/price-hint$/, (q, s, u) => handlePriceHint(q, s, u)],
    ["POST", /^\/api\/favorites\/(\d+)$/, (q, s, u, m) => handleFavoriteToggle(q, s, u, int(m[1]))],
    ["GET", /^\/api\/alerts$/, (q, s, u) => handleAlerts(q, s, u)],
    ["POST", /^\/api\/alerts$/, (q, s, u) => handleAlertCreate(q, s, u)],
    ["DELETE", /^\/api\/alerts\/(\d+)$/, (q, s, u, m) => handleAlertDelete(q, s, u, int(m[1]))],
    ["POST", /^\/api\/alerts\/(\d+)$/, (q, s, u, m) => handleAlertUpdate(q, s, u, int(m[1]))],
    ["POST", /^\/api\/evaluate$/, (q, s, u) => handleEvaluate(q, s, u)],
    // 🏢 Avtosalon kabineti
    ["GET", /^\/api\/cabinet$/, (q, s, u) => handleCabinet(q, s, u)],
    ["POST", /^\/api\/cabinet\/bulk$/, (q, s, u) => handleCabinetBulk(q, s, u)],
    // 🛠 Avto xizmatlar
    ["GET", /^\/api\/services$/, async (q, s, u) => {
      const S = deps.services; if (!S || !S.on()) return sendJson(s, 200, { ok: true, on: false, items: [], cats: [] });
      const p = new URL(q.url, "http://x").searchParams;
      const [items, counts] = await Promise.all([p.get("cat") ? S.list({ cat: p.get("cat"), region: p.get("region") || "", district: p.get("district") || "" }) : [], S.counts()]);
      sendJson(s, 200, { ok: true, on: true, cats: S.CATS.map((c) => ({ ...c, count: counts[c.id] || 0 })), items: items.map(svcPhoto), reg: S.regInfo() });
    }],
    ["GET", /^\/api\/services\/(\d+)$/, async (q, s, u, m) => {
      const S = deps.services; if (!S || !S.on()) return sendJson(s, 404, { ok: false, error: "Bo'lim o'chirilgan." });
      const r = await S.detail(int(m[1]), u); if (r.ok) svcPhoto(r.item); sendJson(s, r.ok ? 200 : 404, r);
    }],
    // 🔎 So'rov e'lonlari — «Ijaraga olaman» (wanted.js)
    ["GET", /^\/api\/wanted$/, async (q, s, u, m, url) => { const W = deps.wanted; sendJson(s, 200, W ? await W.list(u, { region: url.searchParams.get("region"), kind: url.searchParams.get("kind") }) : { ok: true, on: false, items: [], mine: [] }); }],
    ["GET", /^\/api\/wanted\/summary$/, async (q, s, u, m, url) => { const W = deps.wanted; sendJson(s, 200, W ? await W.summary({ region: url.searchParams.get("region"), kind: url.searchParams.get("kind") }) : { ok: true, on: false, count: 0 }); }],
    ["POST", /^\/api\/wanted$/, async (q, s, u) => {
      const W = deps.wanted; if (!W) return sendJson(s, 404, { ok: false, error: "Topilmadi" });
      const b = await readJson(q);
      const r = await once(`${u.id}:wanted`, () => W.apply(u, b)); if (r.ok) logLine(u, "🔎 «Ijaraga olaman» so'rovi yubordi", "wanted"); sendJson(s, r.ok ? 200 : 400, r);
    }],
    ["POST", /^\/api\/wanted\/(\d+)\/close$/, async (q, s, u, m) => { const W = deps.wanted; const r = W ? await W.close(int(m[1]), u, isAdmin(u)) : { ok: false, error: "Topilmadi" }; sendJson(s, r.ok ? 200 : 400, r); }],
    ["GET", /^\/api\/wanted\/for-ad\/(\d+)$/, async (q, s, u, m) => {
      const W = deps.wanted; if (!W) return sendJson(s, 200, { ok: true, items: [] });
      const [[ad]] = await db.execute("SELECT id, userId, carDetails, year, region, deal_type, status, rent_status, nasiya_json, price, price_is_cash, probeg, transmission, category FROM ads WHERE id = ?", [int(m[1])]);
      if (!ad || (Number(ad.userId) !== Number(u.id) && !isAdmin(u))) return sendJson(s, 200, { ok: true, items: [] });
      sendJson(s, 200, { ok: true, items: await W.forAd(ad) });
    }],
    ["POST", /^\/api\/services\/apply$/, async (q, s, u) => { const r = deps.services ? await deps.services.apply(u, await readJson(q)) : { ok: false, error: "Topilmadi" }; if (r.ok) logLine(u, "🛠 Xizmat arizasi yubordi", "svc"); sendJson(s, r.ok ? 200 : 400, r); }],
    ["POST", /^\/api\/services\/(\d+)\/call$/, async (q, s, u, m) => { if (deps.services) await deps.services.call(int(m[1])); sendJson(s, 200, { ok: true }); }],
    // 📅 Bron / so'rov (svcbook.js)
    ["GET", /^\/api\/services\/(\d+)\/slots$/, async (q, s, u, m) => {
      const B = deps.svcBook; if (!B || !B.on()) return sendJson(s, 400, { ok: false, error: "Bron o'chirilgan." });
      const p = new URL(q.url, "http://x").searchParams;
      const r = await B.slotsApi(int(m[1]), p.get("day") || "", p.get("items") || "", u); sendJson(s, r.ok ? 200 : 400, r);
    }],
    ["POST", /^\/api\/services\/(\d+)\/book$/, async (q, s, u, m) => {
      const B = deps.svcBook; const r = B ? await B.book(int(m[1]), u, await readJson(q)) : { ok: false, error: "Topilmadi" };
      if (r.ok) logLine(u, r.kind === "slot" ? "📅 Xizmatga bron qildi" : r.kind === "now" ? "🆘 Evakuator chaqirdi" : "❓ Xizmatga so'rov yubordi", "svc");
      sendJson(s, r.ok ? 200 : 400, r);
    }],
    ["GET", /^\/api\/svc\/bookings$/, async (q, s, u) => { const B = deps.svcBook; sendJson(s, 200, { ok: true, items: B ? await B.mine(u) : [] }); }],
    ["POST", /^\/api\/svc\/bookings\/(\d+)$/, async (q, s, u, m) => { const B = deps.svcBook; const b = await readJson(q); const r = B ? await B.userAction(int(m[1]), u, b.do) : { ok: false, error: "Topilmadi" }; sendJson(s, r.ok ? 200 : 400, r); }],
    ["GET", /^\/api\/svc\/cab\/(\d+)\/book$/, async (q, s, u, m) => { const B = deps.svcBook; const p = new URL(q.url, "http://x").searchParams; const r = B ? await B.ownerView(int(m[1]), u, p.get("day") || "") : { ok: false, error: "Topilmadi" }; sendJson(s, r.ok ? 200 : 400, r); }],
    // 🏪 Xizmat egasi kabineti
    // 🏠 Bosh oyna: hududga qarab xizmatlar soni va eng arzon narx
    ["GET", /^\/api\/svc\/home$/, async (q, s, u) => {
      const S = deps.services; if (!S || !S.on()) return sendJson(s, 200, { ok: true, on: false });
      const p = new URL(q.url, "http://x").searchParams;
      sendJson(s, 200, { on: true, ...(await S.homeInfo(u, { region: p.get("region") || "", district: p.get("district") || "", ctx: p.get("ctx") || "" })) });
    }],
    ["POST", /^\/api\/svc\/home$/, async (q, s, u) => { const S = deps.services; const r = S ? await S.setHome(u, await readJson(q)) : { ok: false }; sendJson(s, 200, r); }],
    // 🔔 Android ilova: push tokenini ro'yxatdan o'tkazish
    ["POST", /^\/api\/app\/push-token$/, async (q, s, u) => { const P = deps.push; const b = await readJson(q); sendJson(s, 200, P ? (b.remove ? await P.unregister(u, b.token) : await P.register(u, b.token, b.platform)) : { ok: false }); }],
    ["GET", /^\/api\/svc\/mine$/, async (q, s, u) => { const S = deps.services; sendJson(s, 200, { ok: true, on: !!(S && S.cabOn()), items: S && S.on() ? (await S.mine(u)).map(svcPhoto) : [] }); }],
    ["GET", /^\/api\/svc\/cab\/(\d+)$/, async (q, s, u, m) => { const S = deps.services; const r = S ? await S.cabinet(int(m[1]), u) : { ok: false, error: "Topilmadi" }; if (r.ok) svcPhoto(r.item); sendJson(s, r.ok ? 200 : 400, r); }],
    ["POST", /^\/api\/svc\/cab\/(\d+)$/, async (q, s, u, m) => { const S = deps.services; const b = await readJson(q);
      if (b.action === "profile") { // 🖼 rasm: yuklangan fayl tokeni → file_id (faqat o'zi yuklagani)
        if (b.photoToken) { const up = uploads.get(String(b.photoToken)); if (!up || up.userId !== u.id || up.kind !== "photo") return sendJson(s, 400, { ok: false, error: "Rasm topilmadi — qayta yuklang." }); b.photo = up.fileId; uploads.delete(String(b.photoToken)); }
        else if (b.removePhoto) b.photo = null; else delete b.photo;
      }
      if ((b.action === "book_cfg" || b.action === "bk") && deps.svcBook) { const r = await deps.svcBook.ownerAction(int(m[1]), u, b); return sendJson(s, r.ok ? 200 : 400, r); }
      const r = S ? await S.cabAction(int(m[1]), u, b) : { ok: false, error: "Topilmadi" }; if (r.ok && b.action === "pay") logLine(u, "💳 Xizmat tarifi uchun to'lov so'radi", "svc"); sendJson(s, r.ok ? 200 : 400, r); }],
    ["GET", /^\/api\/admin\/services$/, async (q, s, u) => { if (!needAdmin(s, u)) return; sendJson(s, 200, { ok: true, items: deps.services ? (await deps.services.adminList()).map(svcPhoto) : [], cats: deps.services ? deps.services.CATS : [] }); }],
    ["POST", /^\/api\/admin\/services$/, async (q, s, u) => { if (!needAdmin(s, u)) return; const b = await readJson(q); const r = b.id ? await deps.services.adminSet(int(b.id), b.action, b) : await deps.services.adminCreate(b); sendJson(s, r.ok ? 200 : 400, r); }],
    // 💳 Xizmatlar ro'yxatdan o'tish narxi (faqat admin)
    ["GET", /^\/api\/admin\/svc-pricing$/, async (q, s, u) => { if (!needAdmin(s, u)) return; sendJson(s, 200, deps.services ? await deps.services.adminPricing() : { ok: false, error: "Topilmadi" }); }],
    ["POST", /^\/api\/admin\/svc-pricing$/, async (q, s, u) => { if (!needAdmin(s, u)) return; const r = await deps.services.adminPricingSet(await readJson(q)); sendJson(s, r.ok ? 200 : 400, r); }],
    ["POST", /^\/api\/admin\/svc-codes$/, async (q, s, u) => { if (!needAdmin(s, u)) return; const r = await deps.services.adminCode(await readJson(q)); sendJson(s, r.ok ? 200 : 400, r); }],
    // ⚡ Tez sotish
    ["POST", /^\/api\/quick\/start$/, async (q, s, u) => {
      if (!deps.quickSell) return sendJson(s, 404, { ok: false, error: "Topilmadi" });
      const b = await readJson(q); const r = await deps.quickSell.start(u.id, int(b.adId)).catch((e) => ({ ok: false, error: e.message }));
      if (r.ok && !r.already) logLine(u, `⚡ Tez sotish: #${int(b.adId)} — ${r.sent} ta salonga`, `qs:${int(b.adId)}`);
      sendJson(s, r.ok ? 200 : 400, r);
    }],
    ["GET", /^\/api\/quick\/ad\/(\d+)$/, async (q, s, u, m) => sendJson(s, 200, deps.quickSell ? await deps.quickSell.forSeller(u.id, int(m[1])) : { ok: true, on: false })],
    ["GET", /^\/api\/quick\/(\d+)$/, async (q, s, u, m) => { const r = deps.quickSell ? await deps.quickSell.forDealer(u.id, int(m[1])) : { ok: false, error: "Topilmadi" }; sendJson(s, r.ok ? 200 : 404, r); }],
    ["POST", /^\/api\/quick\/(\d+)\/offer$/, async (q, s, u, m) => {
      const b = await readJson(q); const r = await deps.quickSell.offer(u.id, int(m[1]), b.price, b.currency, sanitizeText(b.note, 200)).catch((e) => ({ ok: false, error: e.message }));
      if (r.ok) logLine(u, `⚡ Salon narx taklif qildi: so'rov #${int(m[1])}`, `qso:${int(m[1])}`);
      sendJson(s, r.ok ? 200 : 400, r);
    }],
    ["POST", /^\/api\/quick\/offer\/(\d+)\/accept$/, async (q, s, u, m) => { const r = await deps.quickSell.accept(u.id, int(m[1])).catch((e) => ({ ok: false, error: e.message })); sendJson(s, r.ok ? 200 : 400, r); }],
    ["POST", /^\/api\/referral\/claim$/, async (q, s, u) => {
      if (!deps.referral) return sendJson(s, 404, { ok: false, error: "Topilmadi" });
      const body = await readJson(q);
      const r = await deps.referral.claim(u.id, int(body.adId)).catch((e) => ({ ok: false, error: e.message }));
      if (r.ok) logLine(u, `Referal bonus: #${r.adId} ga ${r.days} kun VIP`, "ref");
      sendJson(s, r.ok ? 200 : 400, r);
    }],
    ["GET", /^\/api\/referral$/, async (q, s, u) => { logLine(u, "Taklif (bepul UP) bo'limini ochdi", "ref"); sendJson(s, 200, await getReferralInfo(u.id)); }],
    ["POST", /^\/api\/dealer$/, (q, s, u) => handleDealer(q, s, u)],
    ["GET", /^\/api\/salon-ad$/, (q, s, u) => handleSalonStatus(q, s, u)],
    ["POST", /^\/api\/salon-ad$/, (q, s, u) => handleSalonSubmit(q, s, u)],
    ["GET", /^\/api\/salon-ads$/, (q, s, u) => handleSalonList(q, s, u)],
    // 🖥 Admin paneli
    ["GET", /^\/api\/admin\/summary$/, (q, s, u) => handleAdminSummary(q, s, u)],
    ["POST", /^\/api\/admin\/maintenance$/, (q, s, u) => handleAdminMaintenance(q, s, u)],
    ["GET", /^\/api\/admin\/dashboard$/, (q, s, u) => handleAdminDashboard(q, s, u)],
    ["GET", /^\/api\/admin\/features$/, (q, s, u) => handleAdminFeatures(q, s, u)],
    ["POST", /^\/api\/admin\/features$/, (q, s, u) => handleAdminFeatureSet(q, s, u)],
    // 📤 Ulashish: ko'rinishlar, sonlar, statistika
    ["GET", /^\/api\/admin\/share$/, async (q, s, u) => { if (!needAdmin(s, u)) return; if (!deps.share) return sendJson(s, 400, { ok: false, error: "Mavjud emas" }); sendJson(s, 200, await deps.share.adminInfo()); }],
    ["POST", /^\/api\/admin\/share$/, async (q, s, u) => {
      if (!needAdmin(s, u)) return;
      const S = deps.share, b = (await readJson(q)) || {};
      if (!S) return sendJson(s, 400, { ok: false, error: "Mavjud emas" });
      const r = b.sample ? await S.sendSample(int(b.sample), String(b.v || "")) : b.part ? await S.setVariant(int(b.part), String(b.v || "")) : b.num ? await S.setNum(String(b.num), b.val) : { ok: false, error: "Noto'g'ri so'rov" };
      if (r.ok && !b.sample) logLine(u, `🖥 Admin (ilova): ulashish — ${b.part ? `${int(b.part)}${b.v} ko'rinishi` : `${b.num} = ${r.val}`}`, null, 0);
      sendJson(s, r.ok ? 200 : 400, r);
    }],
    // 📤 Tayyor xabar: Telegram'ning «kimga yuborasiz» oynasi uchun (WebApp.shareMessage)
    ["POST", /^\/api\/share\/prepare$/, async (q, s, u) => {
      const b = (await readJson(q)) || {}, S = deps.share, ad = int(b.ad), cd = int(b.card);
      if (!S || (!ad && !cd)) return sendJson(s, 400, { ok: false, error: "Noto'g'ri so'rov" });
      const r = await S.prepare(u.id, { ad, card: cd });
      if (r.ok && ad) { const [[a]] = await db.execute("SELECT * FROM ads WHERE id = ?", [ad]); r.photo = a ? card(a, new Map(), null).photo : null; logLine(u, `📤 «Guruhlarga yuborish» oynasi (ID: ${ad})`, `shr:${ad}`); }
      sendJson(s, r.ok ? 200 : 400, r);
    }],
    // 📤 Sotuvchi e'lonini guruhga yuboradi: inline rejim bo'lsa rasmli, bo'lmasa matn va havola
    // 🎴 Kartalar: solishtirish, tabrik, baholash (social.js)
    ["POST", /^\/api\/cards$/, async (q, s, u) => {
      const b = (await readJson(q)) || {}, C = deps.share && deps.share.social;
      if (!C) return sendJson(s, 400, { ok: false, error: "Mavjud emas" });
      const r = await once(`card:${u.id}`, async () => {
        try {
          if (b.kind === "c") return await C.makeCompare(u.id, b.ids);
          if (b.kind === "v") return await C.makeValue(u.id, { modelId: int(b.modelId), year: int(b.year), transmission: String(b.transmission || "") });
          if (b.kind === "g") {
            const up = b.photoToken ? takeUpload(b.photoToken, u.id, "photo") : null;
            if (b.photoToken && !up) return { ok: false, error: "Rasm topilmadi — qayta yuklang." };
            return await C.makeGreet(u.id, { name: b.name, car: b.car, year: b.year, v: String(b.v || ""), photo: up ? up.fileId : null });
          }
          return { ok: false, error: "Noto'g'ri so'rov" };
        } catch (e) { console.error("🎴 karta:", e.description || e.message); return { ok: false, error: "Karta yasab bo'lmadi. Qayta urinib ko'ring." }; }
      });
      if (!r.ok) return sendJson(s, 400, r);
      logLine(u, `🎴 Karta yasadi: ${{ c: "Qaysi birini olay?", g: "Yangi mashina muborak", v: "Baholash" }[b.kind]}`, null, 0);
      sendJson(s, 200, { ok: true, id: r.id, img: "data:image/jpeg;base64," + r.buf.toString("base64"), inline: (await deps.share.inlineReady()) ? "k" + r.id : null });
    }],
    ["POST", /^\/api\/cards\/(\d+)\/chat$/, async (q, s, u, m) => { const r = deps.share ? await once(`cardchat:${u.id}`, () => deps.share.social.cardToChat(int(m[1]), u.id)) : { ok: false, error: "Mavjud emas" }; sendJson(s, r.ok ? 200 : 400, r); }],
    ["GET", /^\/api\/cmp\/(\d+)$/, async (q, s, u, m) => {
      const c = deps.share ? await deps.share.social.cmpInfo(int(m[1]), u.id) : null;
      if (!c) return sendJson(s, 404, { ok: false, error: "So'rov topilmadi." });
      const [rows] = await db.execute(`SELECT * FROM ads WHERE id IN (${c.ids.map(() => "?").join(",")}) AND status IN ('active', 'sold')`, c.ids);
      const badges = await priceBadges(rows.filter((x) => x.status === "active")), by = new Map(rows.map((x) => [Number(x.id), x]));
      sendJson(s, 200, { ok: true, votes: c.votes, mine: c.mine, owner: c.owner, items: c.ids.map((id, i) => ({ n: i + 1, name: c.names[i], ad: by.get(Number(id)) ? card(by.get(Number(id)), badges, null) : null })) });
    }],
    ["POST", /^\/api\/cmp\/(\d+)$/, async (q, s, u, m) => { const b = (await readJson(q)) || {}, r = deps.share ? await deps.share.social.vote(int(m[1]), u.id, int(b.choice)) : { ok: false }; sendJson(s, r.ok ? 200 : 400, r.ok ? { ok: true, votes: r.votes } : r); }],
    // 🖨 Oynaga QR qog'oz: ko'rinishlar va PDF ni botdagi chatga yuborish
    ["GET", /^\/api\/my\/ads\/(\d+)\/poster$/, async (q, s, u, m) => {
      const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ? AND userId = ? AND status = 'active'", [int(m[1]), u.id]);
      if (!ad || !deps.share || !deps.share.posterOn()) return sendJson(s, 404, { ok: false, error: "E'lon topilmadi yoki bo'lim yopiq." });
      sendJson(s, 200, { ok: true, items: await deps.share.posterPreviews(ad) });
    }],
    ["POST", /^\/api\/my\/ads\/(\d+)\/poster$/, async (q, s, u, m) => {
      const b = (await readJson(q)) || {};
      const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ? AND userId = ? AND status = 'active'", [int(m[1]), u.id]);
      if (!ad || !deps.share || !deps.share.posterOn()) return sendJson(s, 404, { ok: false, error: "E'lon topilmadi yoki bo'lim yopiq." });
      const r = await once(`poster:${u.id}`, () => deps.share.sendPoster(u.id, ad, String(b.v || "")));
      if (r.ok) logLine(u, `🖨 Oynaga QR qog'oz oldi (ID: ${ad.id})`, `qrp:${ad.id}`);
      sendJson(s, r.ok ? 200 : 400, r);
    }],
    ["GET", /^\/api\/my\/ads\/(\d+)\/share$/, async (q, s, u, m) => {
      const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ? AND userId = ? AND status = 'active'", [int(m[1]), u.id]);
      if (!ad || !deps.share) return sendJson(s, 404, { ok: false, error: "E'lon topilmadi." });
      logLine(u, `📤 «Guruhlarga yuborish»ni bosdi (ID: ${ad.id})`, `shr:${ad.id}`);
      sendJson(s, 200, { ok: true, inline: deps.share.v(2) === "B" && (await deps.share.inlineReady()) ? "e" + ad.id : null, url: deps.share.shareUrl(ad) });
    }],
    ["POST", /^\/api\/admin\/features\/run$/, (q, s, u) => handleAdminFeatureRun(q, s, u)],
    ["POST", /^\/api\/admin\/post\/preview$/, (q, s, u) => handleAdminPostPreview(q, s, u)],
    ["POST", /^\/api\/admin\/post\/send$/, (q, s, u) => handleAdminPostSend(q, s, u)],
    ["GET", /^\/api\/admin\/post\/list$/, (q, s, u) => handleAdminPostList(q, s, u)],
    ["POST", /^\/api\/admin\/post\/(\d+)\/cancel$/, (q, s, u, m) => handleAdminPostCancel(q, s, u, int(m[1]))],
    // 🔎 «Olaman» e'loni: tasdiqlash / sabab bilan rad etish / tuzatish
    ["POST", /^\/api\/admin\/wanted$/, async (q, s, u) => {
      if (!needAdmin(s, u)) return;
      const W = deps.wanted, b = (await readJson(q)) || {}, id = int(b.id);
      if (!W || !id) return sendJson(s, 400, { ok: false, error: "Topilmadi." });
      const r = await once(`wanted:${id}`, () => (b.action === "ok" ? W.approve(id) : b.action === "no" ? W.reject(id, b.reason) : b.action === "edit" ? W.adminEdit(id, b.f) : { ok: false, error: "Noma'lum amal." }));
      if (r.ok) logLine(u, `🖥 Admin (ilova): olaman S${id} — ${b.action}`, null, 0);
      sendJson(s, r.ok ? 200 : 400, r);
    }],
    ["GET", /^\/api\/admin\/queue$/, (q, s, u) => handleAdminQueue(q, s, u)],
    ["POST", /^\/api\/admin\/action$/, (q, s, u) => handleAdminAction(q, s, u)],
    ["POST", /^\/api\/admin\/text$/, (q, s, u) => handleAdminText(q, s, u)],
    ["POST", /^\/api\/admin\/command$/, (q, s, u) => handleAdminCommand(q, s, u)],
    ["POST", /^\/api\/admin\/cancel$/, (q, s, u) => handleAdminCancel(q, s, u)],
    ["POST", /^\/api\/admin\/reject$/, (q, s, u) => handleAdminReject(q, s, u)],
    ["POST", /^\/api\/admin\/dismiss$/, (q, s, u) => handleAdminDismiss(q, s, u)],
    ["POST", /^\/api\/admin\/ad-edit$/, (q, s, u) => handleAdminAdEdit(q, s, u)],
    ["GET", /^\/api\/admin\/ad\/(\d+)$/, (q, s, u, m) => handleAdminAdGet(q, s, u, int(m[1]))],
    ["GET", /^\/api\/admin\/users$/, (q, s, u, m, url) => handleAdminUsers(q, s, u, url)],
    ["GET", /^\/api\/admin\/users\/(\d+)$/, (q, s, u, m) => handleAdminUser(q, s, u, int(m[1]))],
    ["POST", /^\/api\/admin\/broadcast$/, (q, s, u) => handleAdminBroadcast(q, s, u)],
    ["GET", /^\/api\/admin\/broadcast$/, (q, s, u) => handleAdminBroadcastStatus(q, s, u)],
    ["GET", /^\/api\/salon-ads\/(\d+)$/, (q, s, u, m) => handleSalonDetail(q, s, u, int(m[1]))],
    ["POST", /^\/api\/salon-ads\/(\d+)\/call$/, (q, s, u, m) => handleSalonCall(q, s, u, int(m[1]))],
  ];

  const server = http.createServer(async (req, res) => {
    let url;
    try { url = new URL(req.url, "http://localhost"); } catch (e) { res.writeHead(400); return res.end(); }
    const p = url.pathname;
    res.__ae = req.headers["accept-encoding"]; res.__inm = req.headers["if-none-match"]; // sendJson uchun (siqish, 304)
    // ⏱ Sekin javoblar logi: server 1,5 soniyadan ko'p o'ylansa — qaysi so'rov ekani ko'rinadi (daqiqasiga 1 ta qator)
    if (p.startsWith("/api/") && !p.startsWith("/api/photo/")) {
      const t0 = Date.now();
      res.on("finish", () => { const ms = Date.now() - t0; if (ms > 1500 && Date.now() - slowLogAt > 60000) { slowLogAt = Date.now(); console.log(`⏱ Sekin javob: ${req.method} ${p} — ${ms} ms`); } });
    }

    try {
      if ((req.method === "GET" || req.method === "HEAD") && STATIC_FILES[p]) {
        let file = path.join(STATIC_DIR, STATIC_FILES[p]);
        // Shriftlar webapp/fonts/ da bo'lmasa — loyiha ildizidagi fonts/ papkasidan ham qidiramiz
        if (!staticCache.has(file) && !fs.existsSync(file) && file.endsWith(".woff")) file = path.join(__dirname, STATIC_FILES[p]);
        if (!staticCache.has(file) && !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
        const ext = path.extname(file);
        if (ext === ".html") {
          // index.html: app.js / app.css havolalariga versiya qo'shiladi
          const js = staticEntry(path.join(STATIC_DIR, "app.js")), css = staticEntry(path.join(STATIC_DIR, "app.css"));
          const e = staticEntry(file, (html) => html
            .replace(/(src=["'])(?:\.?\/)?app\.js(?:\?[^"']*)?(["'])/, `$1/app.js?v=${js.hash}$2`)
            .replace(/(href=["'])(?:\.?\/)?app\.css(?:\?[^"']*)?(["'])/, `$1/app.css?v=${css.hash}$2`)
            // asosiy shriftni oldindan yuklash (matn shrift almashib «sakramasin»)
            .replace(/<link rel="stylesheet"/, '<link rel="preload" href="/fonts/onest.woff" as="font" type="font/woff" crossorigin><link rel="stylesheet"'));
          return sendStatic(req, res, e, STATIC_TYPES[ext], "no-cache");
        }
        const e = staticEntry(file);
        const versioned = url.searchParams.get("v") === e.hash;
        return sendStatic(req, res, e, STATIC_TYPES[ext], ext === ".woff" || versioned ? "public, max-age=31536000, immutable" : "no-cache");
      }
      // 🏷 Marka logotiplari: webapp/brands/<marka>.png|svg|webp (siz yuklagan fayllar)
      const lg = req.method === "GET" && p.match(/^\/brands\/([a-z0-9-]{1,40})\.(png|svg|webp)$/);
      if (lg) {
        const file = path.join(STATIC_DIR, "brands", `${lg[1]}.${lg[2]}`);
        if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
        const type = { png: "image/png", svg: "image/svg+xml", webp: "image/webp" }[lg[2]];
        res.writeHead(200, { "Content-Type": type, "Cache-Control": "public, max-age=604800", "X-Content-Type-Options": "nosniff", ...(lg[2] === "svg" ? { "Content-Security-Policy": "script-src 'none'" } : {}) });
        return res.end(fs.readFileSync(file));
      }
      // 🎉 «Sotildi» kartasi — kanaldagi eski matnli tabrik xabariga rasm (havola ko'rinishi) shu manzildan olinadi
      const sc = req.method === "GET" && p.match(/^\/sold-card\/(\d{1,10})\.jpg$/);
      if (sc) {
        const F = AF();
        const buf = F && F.soldCard ? await F.soldCard(Number(sc[1])).catch(() => null) : null;
        if (!buf) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" });
        return res.end(buf);
      }
      // 📤 Admin → Ulashish: ko'rinishlar namunasi (oxirgi faol e'lon rasmi bilan)
      const sv = req.method === "GET" && p.match(/^\/share-prev\/([1-9][A-D])\.jpg$/);
      if (sv) {
        const buf = deps.share ? await deps.share.previewImage(sv[1]).catch((e) => { console.error("📤 namuna:", e.message); return null; }) : null;
        if (!buf) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" });
        return res.end(buf);
      }
      if (req.method === "GET" && p === "/health") { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("ok"); }
      if (req.method === "GET" && p === "/api/catalog") {
        const year = new Date().getFullYear();
        return sendJson(res, 200, { ok: true, brands: catalog.get().brands, options: catalog.AD_OPTIONS, districts: deps.DIST && deps.flags && deps.flags().district ? deps.DIST.all() : null, years: { min: 1985, max: year + 1 }, logos: brandLogos(),
          fx: deps.currency ? { rate: deps.currency.rate(), on: deps.currency.enabled() } : { rate: 0, on: false },
          catsOn: deps.catsOn ? deps.catsOn() : false,
          flags: deps.flags ? deps.flags() : {}, // ⚡ tez sotish, 💳 kredit, 📅 kalendar, 🛠 xizmatlar, 🏢 kabinet
          rent: rentOn() ? { on: true, requests: !!(deps.rentRequestsOn && deps.rentRequestsOn()) } : { on: false } }, { etag: true }); // ⚡ o'zgarmagan bo'lsa 304
      }
      const pm = req.method === "GET" && p.match(/^\/api\/photo\/(\d+)\/(\d)$/);
      if (pm) return await handlePhoto(req, res, int(pm[1]), int(pm[2]), url);
      const sp = req.method === "GET" && p.match(/^\/api\/svc-photo\/(\d+)$/);
      if (sp) return await handlePhoto(req, res, 0, 0, url, int(sp[1]));
      const sm = req.method === "GET" && p.match(/^\/api\/salon-media\/(\d+)\/(img|video)$/);
      if (sm) return await handleSalonMedia(req, res, int(sm[1]), sm[2], url);
      const af = req.method === "GET" && p.match(/^\/api\/admin-file\/([A-Za-z0-9_\-%]{10,300})$/);
      if (af) return await handleAdminFile(req, res, decodeURIComponent(af[1]), url);
      const ab = req.method === "GET" && p.match(/^\/api\/admin-blob\/([a-f0-9]{24})$/);
      if (ab) return handleAdminBlob(req, res, ab[1]);

      // 📱 Android ilova: kirish (hali kalit yo'q — shuning uchun tekshiruvdan oldin)
      if (deps.appAuth && req.method === "POST" && p === "/api/app/login/start") {
        const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
        let b = {}; try { b = await readJson(req); } catch (e) {}
        const r = await deps.appAuth.start(ip, b.device); return sendJson(res, r.ok ? 200 : 429, r);
      }
      if (deps.appAuth && req.method === "GET" && p === "/api/app/login/poll") {
        const r = await deps.appAuth.poll(url.searchParams.get("nonce")); return sendJson(res, r.ok ? 200 : 400, r);
      }

      if (p.startsWith("/api/")) {
        let user = validateInitData(req.headers["x-telegram-init-data"], BOT_TOKEN);
        // 📱 Android ilova: «Authorization: Bearer <kalit>»
        const bearer = /^Bearer ([a-f0-9]{64})$/.exec(String(req.headers.authorization || ""));
        if (!user && bearer && deps.appAuth) user = await deps.appAuth.userFromToken(bearer[1]);
        if (!user) return sendJson(res, 401, { ok: false, code: "auth", error: bearer ? "Qaytadan kiring." : "Ilovani Telegram ichida, bot orqali oching." });
        if (bearer && p === "/api/app/logout") return sendJson(res, 200, await deps.appAuth.logout(bearer[1]));
        // 🛠 Texnik ishlar: oddiy foydalanuvchilar uchun ilova yopiq (admin odatdagidek ishlaydi)
        const MT = deps.maintenance;
        if (MT && MT.info().on && user.id !== ADMIN_ID) {
          MT.remember(user.id);
          return sendJson(res, 503, { ok: false, maintenance: true, error: MT.text, channelUrl: CHANNEL_URL });
        }
        for (const [method, re, handler] of routes) {
          const m = req.method === method && p.match(re);
          if (m) return await handler(req, res, user, m, url);
        }
      }
      sendJson(res, 404, { ok: false, error: "Topilmadi" });
    } catch (e) {
      if (e instanceof SyntaxError) return sendJson(res, 400, { ok: false, error: "Ma'lumot noto'g'ri yuborildi." });
      console.error("Mini App xatosi:", req.method, p, e);
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: "Serverda xatolik. Birozdan keyin qayta urinib ko'ring." });
    }
  });

  server.listen(PORT, () => {
    // ⚡ app.js / app.css'ni oldindan siqib qo'yamiz — birinchi foydalanuvchi ham kutmasin
    setTimeout(() => { for (const f of ["app.js", "app.css"]) { try { staticEntry(path.join(STATIC_DIR, f)); } catch (e) {} } }, 1500);
    console.log(`📱 Mini App serveri ishga tushdi: port ${PORT}${WEBAPP_URL ? ` (${WEBAPP_URL})` : ""}`);
  });
  return server;
}

module.exports = { startWebApp, validateInitData };
