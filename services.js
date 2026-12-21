// =====================================================================
// 🛠 AVTO XIZMATLAR KATALOGI: avtoservis, diagnostika, evakuator, ehtiyot qismlar, moyka, sug'urta...
//   Admin qo'shadi yoki biznes egasi ariza yuboradi → admin tasdiqlaydi.
//   🔍 «Tekshirilgan mashina»: hamkor servis tekshirgan e'longa belgi (/tekshirildi ID Servis)
//   Admin: auto:services_dir
//
// 🏪 XIZMAT EGASI KABINETI (1-bosqich): ochiq/yopiq, jonli navbat, narxlar (paketlar), profil, rasm, statistika.
//   Admin: auto:svc_cabinet
// 💳 RO'YXATDAN O'TISH NARXI — faqat admin hal qiladi (bot_settings):
//   svc:mode      free | paid        — umumiy rejim (sukut: free)
//   svc:trial     kun                — pullik rejimda yangi xizmatga bepul sinov davri (sukut: 30)
//   svc:price:<tur> so'm/oy (0=bepul) — har tur uchun oylik narx
//   svc:disc      "3:10,6:15,12:25"  — uzoq muddatga chegirma (oy:foiz)
//   Bitta xizmatga alohida: fee_mode = auto | free | custom (+ fee_custom), muddatni qo'lda uzaytirish.
//   Aksiya kodlari: service_codes (N oy bepul yoki −N%).
//   Muddat tugasa ma'lumot o'chmaydi — xizmat faqat mijozlarga ko'rinmay qoladi.
// =====================================================================
const SVC_CATS = [
  { id: "service", name: "Avtoservis", emoji: "🔧" },
  { id: "diag", name: "Diagnostika", emoji: "🔍" },
  { id: "tow", name: "Evakuator", emoji: "🚛" },
  { id: "parts", name: "Ehtiyot qismlar", emoji: "⚙️" },
  { id: "body", name: "Kuzov va bo'yoq", emoji: "🎨" },
  { id: "tires", name: "Shina va disk", emoji: "🛞" },
  { id: "wash", name: "Avtomoyka", emoji: "🧽" },
  { id: "gas", name: "Gaz (metan/propan) o'rnatish", emoji: "⛽" },
  { id: "insure", name: "Sug'urta", emoji: "🛡" },
  { id: "docs", name: "Hujjat va rasmiylashtirish", emoji: "📄" },
];
// Pullik rejim yoqilganda qo'llanadigan boshlang'ich narxlar (admin o'zgartiradi)
const DEF_PRICE = { service: 80000, diag: 50000, tow: 0, parts: 100000, body: 60000, tires: 40000, wash: 50000, gas: 50000, insure: 50000, docs: 30000 };
const MAX_ITEMS = 40;

function createServices(d) {
  const { db, bot, ADMIN_ID, InlineKeyboard, isAutoOn } = d;
  const getSetting = d.getSetting || (() => undefined);
  const setSetting = d.setSetting || (async () => {});
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const clean = (s, n) => String(s == null ? "" : s).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
  const cleanML = (s, n) => String(s == null ? "" : s).replace(/[<>]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
  const toInt = (v, def = 0) => { const n = parseInt(String(v ?? "").replace(/[^\d-]/g, ""), 10); return Number.isFinite(n) ? n : def; };
  const spaced = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const on = () => isAutoOn("services_dir");
  const cabOn = () => on() && isAutoOn("svc_cabinet");
  const catOf = (id) => SVC_CATS.find((c) => c.id === id);
  // Xizmatning barcha turlari: asosiysi birinchi
  const catsOf = (r) => { const out = [r.cat]; String(r.cats || "").split(",").forEach((x) => { x = x.trim(); if (catOf(x) && !out.includes(x)) out.push(x); }); return out.filter(Boolean); };
  const hasCat = (r, id) => r.cat === id || String(r.cats || "").split(",").includes(id);
  const MAX_CATS = 5;
  const DIST = d.DIST || null;

  // ---------- 💳 Narx sozlamalari ----------
  const mode = () => (getSetting("svc:mode") === "paid" ? "paid" : "free");
  const trialDays = () => { const n = toInt(getSetting("svc:trial"), 30); return n >= 0 && n <= 365 ? n : 30; };
  const catPrice = (cat) => { const v = getSetting(`svc:price:${cat}`); const n = v === undefined ? DEF_PRICE[cat] ?? 50000 : toInt(v, 0); return Math.max(0, n); };
  function discounts() {
    const raw = getSetting("svc:disc"), out = { 1: 0, 3: 10, 6: 15, 12: 25 };
    if (raw !== undefined) { out[3] = 0; out[6] = 0; out[12] = 0; String(raw).split(",").forEach((p) => { const [m, pc] = p.split(":").map((x) => toInt(x, -1)); if ([3, 6, 12].includes(m) && pc >= 0 && pc <= 90) out[m] = pc; }); }
    return out;
  }
  // Shu xizmat uchun oylik narx (0 — bepul)
  function feeOf(r) {
    if (r.fee_mode === "free") return 0;
    if (r.fee_mode === "custom") return Math.max(0, toInt(r.fee_custom, 0));
    if (mode() === "free") return 0;
    return catPrice(r.cat);
  }
  const paidUntil = (r) => (r.paid_until ? new Date(r.paid_until) : null);
  // Mijozlarga ko'rinadimi: tasdiqlangan va (bepul yoki muddati tugamagan)
  function visible(r) {
    if (r.status !== "active") return false;
    if (feeOf(r) === 0) return true;
    const u = paidUntil(r);
    return !!(u && u.getTime() > Date.now());
  }
  const round1000 = (n) => Math.max(0, Math.round(n / 1000) * 1000);
  function priceOptions(fee, extraPct = 0) {
    const D = discounts();
    return [1, 3, 6, 12].map((m) => { const pct = Math.min(95, (D[m] || 0) + extraPct); return { months: m, pct, amount: round1000(fee * m * (100 - pct) / 100) }; });
  }
  function billing(r) {
    const fee = feeOf(r), u = paidUntil(r), left = u ? Math.ceil((u.getTime() - Date.now()) / 86400000) : null;
    return {
      mode: mode(), fee, feeMode: r.fee_mode || "auto", until: u ? u.toISOString() : null, daysLeft: left,
      free: fee === 0, active: visible(r), options: fee ? priceOptions(fee) : [], note: r.fee_note || "",
      card: fee && d.payCard ? { number: d.payCard(), name: d.payCardName ? d.payCardName() : "" } : null,
    };
  }

  async function ensure() {
    for (const q of [
      `CREATE TABLE IF NOT EXISTS services (id INT AUTO_INCREMENT PRIMARY KEY, cat VARCHAR(12), name VARCHAR(80), region VARCHAR(40), address VARCHAR(160), phone VARCHAR(40),
        map_url VARCHAR(300) NULL, note VARCHAR(300) NULL, partner TINYINT DEFAULT 0, status VARCHAR(10) DEFAULT 'pending', user_id BIGINT NULL, views INT DEFAULT 0, calls INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX (cat, status))`,
      "ALTER TABLE ads ADD COLUMN inspected VARCHAR(80) NULL",
      // 🏪 Kabinet
      "ALTER TABLE services ADD COLUMN district VARCHAR(60) NULL",
      // 🧩 Bitta xizmat — bir nechta tur (masalan: servis + diagnostika + shina). cat — asosiy tur (tarif shu bo'yicha)
      "ALTER TABLE services ADD COLUMN cats VARCHAR(120) NULL",
      "ALTER TABLE services ADD COLUMN hours VARCHAR(60) NULL",
      "ALTER TABLE services ADD COLUMN about VARCHAR(600) NULL",
      "ALTER TABLE services ADD COLUMN photo VARCHAR(200) NULL",
      "ALTER TABLE services ADD COLUMN is_open TINYINT DEFAULT 1",
      "ALTER TABLE services ADD COLUMN queue SMALLINT DEFAULT -1",
      "ALTER TABLE services ADD COLUMN items_at TIMESTAMP NULL",
      // 💳 Tarif
      "ALTER TABLE services ADD COLUMN paid_until DATETIME NULL",
      "ALTER TABLE services ADD COLUMN fee_mode VARCHAR(8) DEFAULT 'auto'",
      "ALTER TABLE services ADD COLUMN fee_custom INT NULL",
      "ALTER TABLE services ADD COLUMN fee_note VARCHAR(120) NULL",
      "ALTER TABLE services ADD COLUMN rem TINYINT DEFAULT 0",
      "ALTER TABLE services ADD INDEX idx_svc_user (user_id)",
      // 📍 Foydalanuvchi hududi (bosh oynadagi xizmatlar bloki uchun)
      "ALTER TABLE users ADD COLUMN svc_region VARCHAR(40) NULL",
      "ALTER TABLE users ADD COLUMN svc_district VARCHAR(60) NULL",
      `CREATE TABLE IF NOT EXISTS service_items (id INT AUTO_INCREMENT PRIMARY KEY, service_id INT NOT NULL, name VARCHAR(80), sub VARCHAR(120) NULL,
        price INT DEFAULT 0, price_from TINYINT DEFAULT 0, hidden TINYINT DEFAULT 0, sort INT DEFAULT 0, INDEX (service_id))`,
      `CREATE TABLE IF NOT EXISTS service_codes (code VARCHAR(24) PRIMARY KEY, kind VARCHAR(6), \`value\` INT, max_uses INT DEFAULT 0, used INT DEFAULT 0,
        \`until\` DATE NULL, active TINYINT DEFAULT 1, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
      `CREATE TABLE IF NOT EXISTS service_pays (id INT AUTO_INCREMENT PRIMARY KEY, service_id INT, user_id BIGINT, months INT, amount INT, code VARCHAR(24) NULL,
        status VARCHAR(8) DEFAULT 'pending', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX (service_id))`,
    ]) await db.execute(q).catch(() => {});
  }
  function validate(b) {
    const s = { cat: catOf(b.cat) ? b.cat : null, name: clean(b.name, 80), region: clean(b.region, 40), address: clean(b.address, 160), phone: clean(b.phone, 40), note: clean(b.note, 300), hours: clean(b.hours, 60) };
    let map = clean(b.map_url || b.map, 300);
    if (map && !/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|yandex\.(uz|ru|com)\/maps|2gis\.(uz|ru))/i.test(map)) map = "";
    s.map_url = map || null;
    const dist = clean(b.district, 60);
    s.district = dist && DIST && DIST.valid && DIST.valid(s.region, dist) ? dist : null;
    // Bir nechta tur: b.cats = ["service","diag",…]; asosiysi — b.cat (yo'q bo'lsa birinchisi)
    const list = (Array.isArray(b.cats) ? b.cats : String(b.cats || "").split(",")).map((x) => String(x).trim()).filter((x, i, a) => catOf(x) && a.indexOf(x) === i);
    if (!s.cat && list.length) s.cat = list[0];
    if (s.cat && !list.includes(s.cat)) list.unshift(s.cat);
    if (list.length > MAX_CATS) return { error: `Ko'pi bilan ${MAX_CATS} ta xizmat turi tanlang.` };
    s.cats = list.length > 1 ? list.join(",") : null;
    if (!s.cat) return { error: "Xizmat turini tanlang." };
    if (s.name.length < 2) return { error: "Nomini yozing." };
    if (!/\d{7,}/.test(s.phone.replace(/\D/g, ""))) return { error: "Telefon raqamini yozing." };
    if (!s.region) return { error: "Viloyatni tanlang." };
    return { s };
  }
  // Rasm havolasi webapp'da imzolanadi; bu yerda faqat «bor/yo'q» va kesh uchun qisqa belgi
  const photoTag = (r) => (r.photo ? require("crypto").createHash("sha1").update(String(r.photo)).digest("hex").slice(0, 8) : null);
  const pub = (r) => ({
    id: r.id, cat: r.cat, cats: catsOf(r), name: r.name, region: r.region, district: r.district || null, address: r.address, phone: r.phone, map: r.map_url, note: r.note,
    partner: Number(r.partner) === 1, status: r.status, calls: Number(r.calls) || 0, views: Number(r.views) || 0,
    hours: r.hours || "", about: r.about || "", open: r.is_open == null ? true : Number(r.is_open) === 1, queue: r.queue == null ? -1 : Number(r.queue),
    ph: photoTag(r), updated: r.items_at ? new Date(r.items_at).toISOString() : null, owner: r.user_id ? Number(r.user_id) : null,
  });
  async function minPrices(ids) {
    if (!ids.length) return {};
    const [rows] = await db.execute(`SELECT service_id, MIN(price) p, COUNT(*) c FROM service_items WHERE hidden = 0 AND price > 0 AND service_id IN (${ids.map(() => "?").join(",")}) GROUP BY service_id`, ids).catch(() => [[]]);
    const m = {}; rows.forEach((r) => (m[r.service_id] = Number(r.p))); return m;
  }
  async function list({ cat, region, district } = {}) {
    const where = ["status = 'active'"], p = [];
    if (cat && catOf(cat)) { where.push("(cat = ? OR FIND_IN_SET(?, cats))"); p.push(cat, cat); }
    if (region) { where.push("region = ?"); p.push(region); }
    if (region && district) { where.push("district = ?"); p.push(district); }
    const [rows] = await db.execute(`SELECT * FROM services WHERE ${where.join(" AND ")} ORDER BY partner DESC, is_open DESC, calls DESC, id DESC LIMIT 300`, p).catch(() => [[]]);
    const vis = rows.filter(visible).slice(0, 100);
    const mp = await minPrices(vis.map((r) => r.id));
    return vis.map((r) => ({ ...pub(r), minPrice: mp[r.id] || null }));
  }
  async function counts() {
    const [rows] = await db.execute("SELECT * FROM services WHERE status = 'active'").catch(() => [[]]);
    const m = {}; rows.filter(visible).forEach((r) => catsOf(r).forEach((c) => (m[c] = (m[c] || 0) + 1))); return m;
  }
  // Ro'yxatdan o'tish shartlari (ariza formasida ko'rsatiladi)
  function regInfo() {
    return { mode: mode(), trial: trialDays(), cabinet: cabOn(), prices: SVC_CATS.map((c) => ({ id: c.id, price: mode() === "paid" ? catPrice(c.id) : 0 })) };
  }
  // Biznes egasi ariza yuboradi
  async function apply(user, body) {
    if (!on()) return { ok: false, error: "Bo'lim vaqtincha o'chirilgan." };
    const v = validate(body); if (v.error) return { ok: false, error: v.error };
    const [[c]] = await db.execute("SELECT COUNT(*) c FROM services WHERE user_id = ? AND created_at >= NOW() - INTERVAL 1 DAY", [user.id]);
    if (c && c.c >= 3) return { ok: false, error: "Bugun 3 ta ariza yubordingiz — ertaga urinib ko'ring." };
    const s = v.s;
    const [ins] = await db.execute("INSERT INTO services (cat, cats, name, region, district, address, phone, map_url, note, hours, status, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)", [s.cat, s.cats, s.name, s.region, s.district, s.address, s.phone, s.map_url, s.note, s.hours || null, user.id]);
    const cat = catOf(s.cat);
    const fee = mode() === "paid" ? catPrice(s.cat) : 0;
    const catLine = (s.cats ? s.cats.split(",") : [s.cat]).map((x) => { const c = catOf(x); return `${c.emoji} ${esc(c.name)}`; }).join(", ");
    const html = `🛠 <b>Yangi xizmat arizasi</b> #${ins.insertId}\n\n${catLine}\n🏷 <b>${esc(s.name)}</b>\n🚩 ${esc(s.region)}${s.district ? ", " + esc(s.district) : ""}${s.address ? ", " + esc(s.address) : ""}\n📞 ${esc(s.phone)}${s.hours ? "\n🕘 " + esc(s.hours) : ""}${s.note ? "\n💬 " + esc(s.note) : ""}${s.map_url ? "\n📍 " + esc(s.map_url) : ""}\n👤 <a href="tg://user?id=${user.id}">${esc(user.first_name || "foydalanuvchi")}</a>\n💳 ${fee ? `Pullik: ${spaced(fee)} so'm/oy${trialDays() ? ` (${trialDays()} kun bepul sinov)` : ""}` : "Bepul"}`;
    await adminNotice(ins.insertId, html);
    return { ok: true, id: ins.insertId };
  }
  // 🔔 Adminga ariza xabari — HTML xato bersa oddiy matn bilan qayta yuboriladi, xato logga yoziladi (jim yo'qolmaydi)
  const appKb = (id) => new InlineKeyboard().text("✅ Tasdiqlash", `svc_ok:${id}`).text("❌ Rad etish", `svc_no:${id}`).row().text("⭐️ Hamkor qilib tasdiqlash", `svc_pt:${id}`).row().text("🆓 Bepul qilib tasdiqlash", `svc_fr:${id}`);
  async function adminNotice(id, html) {
    try { await bot.api.sendMessage(ADMIN_ID, html, { parse_mode: "HTML", reply_markup: appKb(id), link_preview_options: { is_disabled: true } }); return true; }
    catch (e) { console.error(`🛠 Xizmat arizasi #${id}: adminga HTML xabar ketmadi:`, e.description || e.message); }
    try {
      const plain = html.replace(/<a [^>]*>([^<]*)<\/a>/g, "$1").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
      await bot.api.sendMessage(ADMIN_ID, plain.slice(0, 4000), { reply_markup: appKb(id) }); return true;
    } catch (e) { console.error(`🛠 Xizmat arizasi #${id}: adminga oddiy xabar ham ketmadi:`, e.description || e.message); return false; }
  }
  // /arizalar — tasdiqlanmagan xizmat arizalari (xabar kelmay qolsa ham shu yerdan ko'rinadi)
  bot.command(["arizalar", "xizmat_arizalar"], async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return;
    const [rows] = await db.execute("SELECT * FROM services WHERE status = 'pending' ORDER BY id DESC LIMIT 15").catch(() => [[]]);
    if (!rows.length) return ctx.reply("🛠 Tasdiqlanmagan xizmat arizasi yo'q.");
    await ctx.reply(`🛠 Tasdiqlanmagan arizalar: ${rows.length} ta`);
    for (const r of rows) {
      const catLine = catsOf(r).map((x) => { const c = catOf(x) || { emoji: "🛠", name: x }; return `${c.emoji} ${esc(c.name)}`; }).join(", ");
      await adminNotice(r.id, `🛠 <b>Xizmat arizasi</b> #${r.id}\n\n${catLine}\n🏷 <b>${esc(r.name)}</b>\n🚩 ${esc(r.region)}${r.district ? ", " + esc(r.district) : ""}${r.address ? ", " + esc(r.address) : ""}\n📞 ${esc(r.phone)}${r.hours ? "\n🕘 " + esc(r.hours) : ""}${r.note ? "\n💬 " + esc(r.note) : ""}${r.user_id ? `\n👤 ID: ${r.user_id}` : ""}`);
    }
  });
  const notify = (uid, text) => (uid ? bot.api.sendMessage(Number(uid), text, { parse_mode: "HTML" }).catch(() => {}) : null);
  async function getRow(id) { const [[r]] = await db.execute("SELECT * FROM services WHERE id = ?", [id]); return r || null; }
  // Muddatni uzaytirish (oy). Tugagan bo'lsa — hozirdan boshlab.
  async function extend(id, months, days = 0) {
    const M = Math.max(0, Math.min(120, Math.trunc(Number(months) || 0))), D = Math.max(0, Math.min(3650, Math.trunc(Number(days) || 0)));
    await db.execute(`UPDATE services SET paid_until = DATE_ADD(DATE_ADD(GREATEST(COALESCE(paid_until, NOW()), NOW()), INTERVAL ${M} MONTH), INTERVAL ${D} DAY), rem = 0 WHERE id = ?`, [id]);
    return getRow(id);
  }
  const fmtDate = (x) => { const t = new Date(x); return `${String(t.getDate()).padStart(2, "0")}.${String(t.getMonth() + 1).padStart(2, "0")}.${t.getFullYear()}`; };
  const cabHint = "\n\n🏪 Kabinet: ilovada «Xizmatlar» → «Mening xizmatim» — narxlar, ish vaqti, ochiq/yopiq holatini o'zingiz boshqarasiz.";
  async function adminSet(id, action, b = {}) {
    const r = await getRow(id);
    if (!r) return { ok: false, error: "Topilmadi" };
    if (action === "delete") { await db.execute("DELETE FROM services WHERE id = ?", [id]); await db.execute("DELETE FROM service_items WHERE service_id = ?", [id]).catch(() => {}); }
    else if (action === "reject") await db.execute("UPDATE services SET status = 'rejected' WHERE id = ?", [id]);
    else if (action === "approve" || action === "partner" || action === "approve_free") {
      if (action === "approve_free") await db.execute("UPDATE services SET fee_mode = 'free' WHERE id = ?", [id]);
      // Pullik rejimda: tasdiqlangan kundan sinov davri boshlanadi
      if (r.status !== "active" && !r.paid_until && mode() === "paid" && action !== "approve_free") await db.execute(`UPDATE services SET paid_until = NOW() + INTERVAL ${trialDays()} DAY WHERE id = ?`, [id]);
      await db.execute(action === "partner" ? "UPDATE services SET status = 'active', partner = 1 - partner WHERE id = ?" : "UPDATE services SET status = 'active' WHERE id = ?", [id]);
    }
    else if (action === "pause") await db.execute("UPDATE services SET status = 'paused' WHERE id = ?", [id]);
    else if (action === "resume") await db.execute("UPDATE services SET status = 'active' WHERE id = ?", [id]);
    else if (action === "fee") {
      const fm = ["auto", "free", "custom"].includes(b.fee_mode) ? b.fee_mode : "auto";
      const fc = fm === "custom" ? Math.max(0, Math.min(10000000, toInt(b.fee_custom, 0))) : null;
      await db.execute("UPDATE services SET fee_mode = ?, fee_custom = ?, fee_note = ? WHERE id = ?", [fm, fc, clean(b.note, 120) || null, id]);
      const months = toInt(b.months, 0), forever = !!b.forever;
      if (months > 0 && months <= 60) await extend(id, months);
      const n = await getRow(id), f = feeOf(n);
      notify(r.user_id, `💳 <b>«${esc(r.name)}» — tarif yangilandi</b>\n\n${f === 0 ? "🆓 Xizmatingiz uchun <b>bepul</b>" + (forever || fm === "free" ? " (muddatsiz)" : "") : `Oylik narx: <b>${spaced(f)} so'm</b>`}${n.paid_until && f ? `\n📅 Amal qiladi: <b>${fmtDate(n.paid_until)}</b> gacha` : ""}${b.note ? `\n💬 ${esc(clean(b.note, 120))}` : ""}`);
      return { ok: true };
    }
    else if (action === "extend") {
      const months = toInt(b.months, 0); if (months < 1 || months > 60) return { ok: false, error: "Oy soni 1–60" };
      const n = await extend(id, months);
      notify(r.user_id, `✅ <b>«${esc(r.name)}»</b> tarifi uzaytirildi: <b>${fmtDate(n.paid_until)}</b> gacha.`);
      return { ok: true };
    }
    else if (action === "owner") {
      const uid = toInt(b.uid, 0); if (uid < 1000) return { ok: false, error: "Telegram ID noto'g'ri" };
      await db.execute("UPDATE services SET user_id = ? WHERE id = ?", [uid, id]);
      notify(uid, `🏪 Siz <b>«${esc(r.name)}»</b> xizmatining egasi sifatida belgilandingiz.${cabHint}`);
      return { ok: true };
    }
    else return { ok: false, error: "Noma'lum amal" };
    if (r.user_id && (action === "approve" || action === "approve_free" || action === "reject" || (action === "partner" && r.status !== "active"))) {
      if (action === "reject") notify(r.user_id, `😔 «${esc(r.name)}» xizmatingiz katalogga qo'shilmadi. Ma'lumotlarni tekshirib, qayta yuboring.`);
      else {
        const n = await getRow(id), f = feeOf(n);
        const tariff = f === 0 ? "\n\n🆓 Joylashtirish: <b>bepul</b>." : `\n\n💳 Tarif: <b>${spaced(f)} so'm/oy</b>.${n.paid_until ? ` Bepul davr: <b>${fmtDate(n.paid_until)}</b> gacha.` : ""}`;
        notify(r.user_id, `✅ <b>«${esc(r.name)}»</b> xizmatingiz «🛠 Avto xizmatlar» katalogiga qo'shildi! Mijozlar endi sizni bot ilovasidan topadi.${tariff}${cabOn() ? cabHint : ""}`);
      }
    }
    return { ok: true };
  }
  async function adminCreate(body) { const v = validate(body); if (v.error) return { ok: false, error: v.error }; const s = v.s;
    const [ins] = await db.execute("INSERT INTO services (cat, cats, name, region, district, address, phone, map_url, note, hours, status, partner) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)", [s.cat, s.cats, s.name, s.region, s.district, s.address, s.phone, s.map_url, s.note, s.hours || null, body.partner ? 1 : 0]);
    if (mode() === "paid") await db.execute(`UPDATE services SET paid_until = NOW() + INTERVAL ${trialDays()} DAY WHERE id = ?`, [ins.insertId]);
    return { ok: true, id: ins.insertId }; }
  async function adminList() {
    const [rows] = await db.execute("SELECT * FROM services WHERE status IN ('pending','active','paused') ORDER BY status = 'pending' DESC, id DESC LIMIT 300").catch(() => [[]]);
    return rows.map((r) => ({ ...pub(r), billing: billing(r), link: linkOf(r) }));
  }
  async function call(id) { await db.execute("UPDATE services SET calls = calls + 1 WHERE id = ?", [id]).catch(() => {}); }

  // ---------- 👁 Mijoz: xizmat sahifasi ----------
  const seen = new Map(); let seenDay = new Date().toDateString();
  async function detail(id, user) {
    const r = await getRow(id);
    const own = r && user && (Number(r.user_id) === Number(user.id) || Number(user.id) === ADMIN_ID);
    if (!r || (!visible(r) && !own)) return { ok: false, error: "Xizmat topilmadi yoki vaqtincha yopilgan." };
    if (user && !own) {
      const today = new Date().toDateString(); if (today !== seenDay) { seen.clear(); seenDay = today; }
      const k = `${id}:${user.id}`;
      if (!seen.has(k)) { seen.set(k, 1); if (seen.size > 50000) seen.clear(); db.execute("UPDATE services SET views = views + 1 WHERE id = ?", [id]).catch(() => {}); }
    }
    const [items] = await db.execute("SELECT * FROM service_items WHERE service_id = ? AND hidden = 0 ORDER BY sort, id", [id]).catch(() => [[]]);
    const bk = B();
    return { ok: true, item: { ...pub(r), items: items.map(itemPub), book: bk ? bk.bookInfo(r) : null, cars: bk && bk.carsOn() ? bk.CARS : null }, own: !!own, preview: !visible(r) };
  }
  // 🔗 Havola: t.me/<bot>?startapp=aqua-wash_s12 — nomi ko'rinadi, ochish esa raqam (s12) bo'yicha.
  //   Nom o'zgarsa ham eski havola ishlaydi (svc_12 ko'rinishidagi eski havolalar ham).
  const CYR = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya", ў: "o", қ: "q", ғ: "g", ҳ: "h" };
  function slugOf(name) {
    return String(name || "").toLowerCase().replace(/[а-яёўқғҳ]/g, (c) => CYR[c] ?? "").replace(/['ʻʼ`’‘]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "xizmat";
  }
  const linkOf = (r) => (d.appLink ? d.appLink(`${slugOf(r.name)}_s${r.id}`) : null);
  const B = () => (d.book ? d.book() : null); // 📅 svcbook.js (bron, mashina turi bo'yicha narx)
  const itemPub = (x) => { const bk = B(); return { id: x.id, name: x.name, sub: x.sub || "", price: Number(x.price) || 0, from: Number(x.price_from) === 1, hidden: Number(x.hidden) === 1,
    prices: bk && bk.carsOn() ? bk.parsePrices(x.prices) : null, dur: Number(x.dur) || 0 }; };

  // ---------- 🏪 Kabinet (egasi) ----------
  async function mine(user) {
    const [rows] = await db.execute("SELECT * FROM services WHERE user_id = ? AND status IN ('pending','active','paused') ORDER BY id DESC LIMIT 20", [user.id]).catch(() => [[]]);
    return rows.map((r) => ({ ...pub(r), billing: billing(r) }));
  }
  async function ownRow(id, user) {
    const r = await getRow(id);
    if (!r) return { error: "Topilmadi" };
    if (Number(r.user_id) !== Number(user.id) && Number(user.id) !== ADMIN_ID) return { error: "Bu xizmat sizga tegishli emas." };
    return { r };
  }
  async function cabinet(id, user) {
    if (!cabOn()) return { ok: false, error: "Kabinet vaqtincha o'chirilgan." };
    const { r, error } = await ownRow(id, user); if (error) return { ok: false, error };
    const [items] = await db.execute("SELECT * FROM service_items WHERE service_id = ? ORDER BY sort, id", [id]).catch(() => [[]]);
    const [[pay]] = await db.execute("SELECT id, months, amount, created_at FROM service_pays WHERE service_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1", [id]).catch(() => [[null]]);
    const cat = catOf(r.cat) || { name: r.cat, emoji: "🛠" };
    const bk = B();
    return { ok: true, item: { ...pub(r), catName: cat.name, catEmoji: cat.emoji, kind: bk ? bk.kindOf(r.cat) : null, link: linkOf(r), allCats: SVC_CATS }, book: bk && bk.on() ? { on: true, cars: bk.carsOn() ? bk.CARS : null } : null, items: items.map(itemPub), billing: billing(r), visible: visible(r), pendingPay: pay ? { months: pay.months, amount: Number(pay.amount) } : null };
  }
  async function cabAction(id, user, b) {
    if (!cabOn()) return { ok: false, error: "Kabinet vaqtincha o'chirilgan." };
    const { r, error } = await ownRow(id, user); if (error) return { ok: false, error };
    if (r.status === "rejected") return { ok: false, error: "Ariza rad etilgan." };
    const a = String(b.action || "");
    if (a === "open") { await db.execute("UPDATE services SET is_open = ? WHERE id = ?", [b.value ? 1 : 0, id]); return { ok: true }; }
    if (a === "queue") { const q = Math.max(-1, Math.min(99, toInt(b.value, -1))); await db.execute("UPDATE services SET queue = ? WHERE id = ?", [q, id]); return { ok: true, queue: q }; }
    if (a === "profile") {
      const v = validate({ ...pub(r), map_url: r.map_url, ...b, cat: r.cat, cats: Array.isArray(b.cats) ? b.cats : catsOf(r) }); if (v.error) return { ok: false, error: v.error };
      const s = v.s, about = cleanML(b.about, 600);
      const photo = b.photo === null ? null : typeof b.photo === "string" && /^[A-Za-z0-9_\-]{20,200}$/.test(b.photo) ? b.photo : r.photo;
      await db.execute("UPDATE services SET name = ?, region = ?, district = ?, address = ?, phone = ?, map_url = ?, note = ?, hours = ?, about = ?, photo = ?, cats = ? WHERE id = ?",
        [s.name, s.region, s.district, s.address, s.phone, s.map_url, s.note, s.hours || null, about || null, photo, s.cats, id]);
      snapAt = 0; // bosh oyna statistikasi yangilansin
      if (s.name !== r.name || s.phone !== r.phone)
        bot.api.sendMessage(ADMIN_ID, `✏️ <b>Xizmat ma'lumoti o'zgardi</b> #${id}\n${s.name !== r.name ? `🏷 ${esc(r.name)} → <b>${esc(s.name)}</b>\n` : ""}${s.phone !== r.phone ? `📞 ${esc(r.phone)} → <b>${esc(s.phone)}</b>\n` : ""}<i>Kerak bo'lsa: ilova → Admin → Avto xizmatlar</i>`, { parse_mode: "HTML" }).catch(() => {});
      return { ok: true };
    }
    if (a === "item") {
      const it = b.item || {}, name = clean(it.name, 80);
      if (name.length < 2) return { ok: false, error: "Nomini yozing." };
      let price = Math.max(0, Math.min(1000000000, toInt(it.price, 0))), sub = clean(it.sub, 120) || null;
      const bk = B(), P = bk ? bk.parsePrices(it.prices) : null, prices = P ? JSON.stringify(P) : null;
      if (P && !price) price = Math.min(...Object.values(P)); // asosiy narx — eng arzoni (ro'yxatda «…dan»)
      const dur = Math.max(0, Math.min(600, toInt(it.dur, 0)));
      if (it.id) {
        const [u] = await db.execute("UPDATE service_items SET name = ?, sub = ?, price = ?, price_from = ?, hidden = ?, prices = ?, dur = ? WHERE id = ? AND service_id = ?", [name, sub, price, it.from ? 1 : 0, it.hidden ? 1 : 0, prices, dur, toInt(it.id), id]);
        if (!u.affectedRows) return { ok: false, error: "Topilmadi" };
      } else {
        const [[c]] = await db.execute("SELECT COUNT(*) c, COALESCE(MAX(sort), 0) m FROM service_items WHERE service_id = ?", [id]);
        if (Number(c.c) >= MAX_ITEMS) return { ok: false, error: `Ko'pi bilan ${MAX_ITEMS} ta xizmat/mahsulot.` };
        await db.execute("INSERT INTO service_items (service_id, name, sub, price, price_from, hidden, sort, prices, dur) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", [id, name, sub, price, it.from ? 1 : 0, it.hidden ? 1 : 0, Number(c.m) + 1, prices, dur]);
      }
      await db.execute("UPDATE services SET items_at = NOW() WHERE id = ?", [id]);
      return { ok: true };
    }
    if (a === "item_del") { await db.execute("DELETE FROM service_items WHERE id = ? AND service_id = ?", [toInt(b.id), id]); await db.execute("UPDATE services SET items_at = NOW() WHERE id = ?", [id]); return { ok: true }; }
    if (a === "item_move") {
      const [rows] = await db.execute("SELECT id FROM service_items WHERE service_id = ? ORDER BY sort, id", [id]);
      const ids = rows.map((x) => x.id), i = ids.indexOf(toInt(b.id)), j = i + (toInt(b.dir) < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= ids.length) return { ok: true };
      [ids[i], ids[j]] = [ids[j], ids[i]];
      for (let k = 0; k < ids.length; k++) await db.execute("UPDATE service_items SET sort = ? WHERE id = ?", [k + 1, ids[k]]);
      return { ok: true };
    }
    if (a === "pct") {
      const pct = toInt(b.value, 0); if (!pct || Math.abs(pct) > 50) return { ok: false, error: "Foiz −50…+50" };
      const rnd = (v) => Math.max(0, Math.round(v * (100 + pct) / 100 / 1000) * 1000);
      const [rows] = await db.execute("SELECT id, price, prices FROM service_items WHERE service_id = ?", [id]);
      for (const x of rows) {
        let P = null; try { P = x.prices ? JSON.parse(x.prices) : null; } catch (e) {}
        if (P) for (const k of Object.keys(P)) P[k] = rnd(Number(P[k]) || 0);
        await db.execute("UPDATE service_items SET price = ?, prices = ? WHERE id = ?", [Number(x.price) > 0 ? rnd(Number(x.price)) : 0, P ? JSON.stringify(P) : null, x.id]);
      }
      await db.execute("UPDATE services SET items_at = NOW() WHERE id = ?", [id]);
      return { ok: true };
    }
    if (a === "code") return useCode(r, user, b.code);
    if (a === "pay") return payRequest(r, user, toInt(b.months, 1), b.code);
    return { ok: false, error: "Noma'lum amal" };
  }

  // ---------- 🎟 Aksiya kodlari ----------
  async function findCode(code) {
    code = clean(code, 24).toUpperCase(); if (!code) return { error: "Kodni yozing." };
    const [[c]] = await db.execute("SELECT * FROM service_codes WHERE code = ?", [code]).catch(() => [[null]]);
    if (!c || !Number(c.active)) return { error: "Bunday kod yo'q yoki o'chirilgan." };
    if (c.until && new Date(c.until).getTime() + 86400000 < Date.now()) return { error: "Kod muddati tugagan." };
    if (Number(c.max_uses) > 0 && Number(c.used) >= Number(c.max_uses)) return { error: "Kod limiti tugagan." };
    return { c };
  }
  async function useCode(r, user, code) {
    const { c, error } = await findCode(code); if (error) return { ok: false, error };
    if (c.kind === "pct") return { ok: true, pct: Number(c.value), code: c.code, options: priceOptions(feeOf(r), Number(c.value)) };
    // «N oy bepul» — darhol qo'llanadi (bitta xizmatga bitta marta)
    const [[used]] = await db.execute("SELECT id FROM service_pays WHERE service_id = ? AND code = ? AND status = 'ok' LIMIT 1", [r.id, c.code]);
    if (used) return { ok: false, error: "Bu kod shu xizmatga ishlatilgan." };
    const [u] = await db.execute("UPDATE service_codes SET used = used + 1 WHERE code = ? AND (max_uses = 0 OR used < max_uses)", [c.code]);
    if (!u.affectedRows) return { ok: false, error: "Kod limiti tugagan." };
    await db.execute("INSERT INTO service_pays (service_id, user_id, months, amount, code, status) VALUES (?, ?, ?, 0, ?, 'ok')", [r.id, user.id, Number(c.value), c.code]);
    const n = await extend(r.id, Number(c.value));
    bot.api.sendMessage(ADMIN_ID, `🎟 «${esc(r.name)}» #${r.id} — <b>${esc(c.code)}</b> kodi ishlatildi: +${c.value} oy (${fmtDate(n.paid_until)} gacha)`, { parse_mode: "HTML" }).catch(() => {});
    return { ok: true, applied: true, until: new Date(n.paid_until).toISOString(), months: Number(c.value) };
  }
  // ---------- 💳 To'lov so'rovi (admin kartaga tushganini tekshirib tasdiqlaydi) ----------
  async function payRequest(r, user, months, code) {
    const fee = feeOf(r); if (!fee) return { ok: false, error: "Xizmatingiz uchun to'lov talab qilinmaydi." };
    if (![1, 3, 6, 12].includes(months)) return { ok: false, error: "Muddatni tanlang." };
    let extra = 0, codeName = null;
    if (code) { const { c, error } = await findCode(code); if (error) return { ok: false, error }; if (c.kind === "pct") { extra = Number(c.value); codeName = c.code; } }
    const opt = priceOptions(fee, extra).find((o) => o.months === months);
    const [[dup]] = await db.execute("SELECT id FROM service_pays WHERE service_id = ? AND status = 'pending' AND created_at > NOW() - INTERVAL 1 DAY", [r.id]);
    if (dup) return { ok: false, error: "To'lovingiz admin tekshiruvida. Tez orada tasdiqlanadi." };
    const [ins] = await db.execute("INSERT INTO service_pays (service_id, user_id, months, amount, code, status) VALUES (?, ?, ?, ?, ?, 'pending')", [r.id, user.id, months, opt.amount, codeName]);
    bot.api.sendMessage(ADMIN_ID, `💳 <b>Xizmat tarifi uchun to'lov</b>\n\n🏷 «${esc(r.name)}» #${r.id}\n📅 ${months} oy · <b>${spaced(opt.amount)} so'm</b>${opt.pct ? ` (−${opt.pct}%)` : ""}${codeName ? `\n🎟 Kod: ${esc(codeName)}` : ""}\n👤 <a href="tg://user?id=${user.id}">${esc(user.first_name || "egasi")}</a>\n\nKartangizga tushganini tekshirib, tasdiqlang.`,
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text(`✅ Tushdi · +${months} oy`, `svp_ok:${ins.insertId}`).text("❌ Tushmadi", `svp_no:${ins.insertId}`) }).catch(() => {});
    return { ok: true, sent: true, amount: opt.amount };
  }
  async function payDecide(payId, okay) {
    const [[p]] = await db.execute("SELECT * FROM service_pays WHERE id = ?", [payId]);
    if (!p || p.status !== "pending") return { ok: false, error: "Allaqachon ko'rib chiqilgan" };
    await db.execute("UPDATE service_pays SET status = ? WHERE id = ?", [okay ? "ok" : "no", payId]);
    const r = await getRow(p.service_id); if (!r) return { ok: true };
    if (okay) {
      if (p.code) await db.execute("UPDATE service_codes SET used = used + 1 WHERE code = ?", [p.code]).catch(() => {});
      const n = await extend(r.id, Number(p.months));
      notify(p.user_id, `✅ <b>To'lov tasdiqlandi!</b>\n\n«${esc(r.name)}» tarifi <b>${fmtDate(n.paid_until)}</b> gacha faol. Rahmat!`);
    } else notify(p.user_id, `⚠️ «${esc(r.name)}» uchun to'lov topilmadi. Agar o'tkazgan bo'lsangiz, chekni adminga yuboring.`);
    return { ok: true };
  }
  for (const [k, okay] of [["svp_ok", true], ["svp_no", false]]) {
    bot.callbackQuery(new RegExp(`^${k}:(\\d+)$`), async (ctx) => {
      if (ctx.from.id !== ADMIN_ID) return ctx.answerCallbackQuery().catch(() => {});
      const r = await payDecide(Number(ctx.match[1]), okay);
      await ctx.answerCallbackQuery({ text: r.ok ? "✅ Bajarildi" : r.error }).catch(() => {});
      await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard().text(okay ? "✅ Tasdiqlandi" : "❌ Rad etildi", "noop") }).catch(() => {});
    });
  }

  // ---------- ⚙️ Admin: narx sozlamalari ----------
  async function adminPricing() {
    const [codes] = await db.execute("SELECT * FROM service_codes ORDER BY created_at DESC LIMIT 50").catch(() => [[]]);
    const [rows] = await db.execute("SELECT * FROM services WHERE status = 'active'").catch(() => [[]]);
    const paying = rows.filter((r) => feeOf(r) > 0), expired = paying.filter((r) => !visible(r));
    const [[pend]] = await db.execute("SELECT COUNT(*) c FROM service_pays WHERE status = 'pending'").catch(() => [[{ c: 0 }]]);
    return {
      ok: true, mode: mode(), trial: trialDays(), disc: discounts(), cabinet: cabOn(), bannerUntil: Number(getSetting("svc:banner_until")) || 0,
      cats: SVC_CATS.map((c) => ({ ...c, price: catPrice(c.id), count: rows.filter((r) => hasCat(r, c.id)).length })),
      codes: codes.map((c) => ({ code: c.code, kind: c.kind, value: Number(c.value), max: Number(c.max_uses), used: Number(c.used), until: c.until ? fmtDate(c.until) : null, active: Number(c.active) === 1 })),
      stats: { active: rows.length, paying: paying.length, expired: expired.length, free: rows.length - paying.length, pendingPays: Number(pend.c) || 0 },
    };
  }
  async function adminPricingSet(b) {
    const before = mode();
    if (b.mode === "free" || b.mode === "paid") await setSetting("svc:mode", b.mode);
    if (b.trial !== undefined) await setSetting("svc:trial", Math.max(0, Math.min(365, toInt(b.trial, 30))));
    if (b.prices && typeof b.prices === "object") for (const c of SVC_CATS) if (b.prices[c.id] !== undefined) await setSetting(`svc:price:${c.id}`, Math.max(0, Math.min(10000000, toInt(b.prices[c.id], 0))));
    if (b.bannerDays !== undefined) { const n = toInt(b.bannerDays, 0); await setSetting("svc:banner_until", n > 0 ? Date.now() + n * 86400000 : 0); }
    if (b.disc && typeof b.disc === "object") await setSetting("svc:disc", [3, 6, 12].map((m) => `${m}:${Math.max(0, Math.min(90, toInt(b.disc[m], 0)))}`).join(","));
    // Bepuldan pullikka o'tilganda: mavjud xizmatlar darhol yopilmaydi — sinov davri qadar (kamida 7 kun) bepul davom etadi
    let granted = 0;
    if (before === "free" && mode() === "paid") {
      const days = Math.max(7, trialDays());
      const [u] = await db.execute(`UPDATE services SET paid_until = NOW() + INTERVAL ${days} DAY, rem = 0 WHERE status = 'active' AND fee_mode = 'auto' AND (paid_until IS NULL OR paid_until < NOW() + INTERVAL ${days} DAY)`);
      granted = u.affectedRows || 0;
      if (b.notify !== false) {
        const [rows] = await db.execute("SELECT * FROM services WHERE status = 'active' AND fee_mode = 'auto' AND user_id IS NOT NULL");
        let i = 0;
        for (const r of rows) {
          const f = feeOf(r); if (!f) continue;
          setTimeout(() => notify(r.user_id, `📢 <b>«${esc(r.name)}»: joylashtirish tartibi o'zgardi</b>\n\nKatalogda turish endi oyiga <b>${spaced(f)} so'm</b>. Siz uchun <b>${fmtDate(r.paid_until)}</b> gacha bepul davom etadi.\n\nTo'lov: ilovada «Xizmatlar» → «Mening xizmatim» → «Tarif».`), 60 * (i++));
        }
      }
    }
    return { ok: true, granted };
  }
  async function adminCode(b) {
    const code = clean(b.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (b.action === "toggle" || b.action === "delete") {
      await db.execute(b.action === "delete" ? "DELETE FROM service_codes WHERE code = ?" : "UPDATE service_codes SET active = 1 - active WHERE code = ?", [code]);
      return { ok: true };
    }
    if (code.length < 3) return { ok: false, error: "Kod kamida 3 belgi (A-Z, 0-9)" };
    const kind = b.kind === "pct" ? "pct" : "free", value = toInt(b.value, 0);
    if (kind === "free" && (value < 1 || value > 24)) return { ok: false, error: "Bepul oy: 1–24" };
    if (kind === "pct" && (value < 1 || value > 90)) return { ok: false, error: "Chegirma: 1–90%" };
    const until = /^\d{4}-\d{2}-\d{2}$/.test(String(b.until || "")) ? b.until : null;
    await db.execute("INSERT INTO service_codes (code, kind, `value`, max_uses, `until`, active) VALUES (?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE kind = VALUES(kind), `value` = VALUES(`value`), max_uses = VALUES(max_uses), `until` = VALUES(`until`), active = 1",
      [code, kind, value, Math.max(0, toInt(b.max, 0)), until]);
    return { ok: true };
  }

  // ---------- ⏰ Eslatmalar: tugashidan 3 kun va 1 kun oldin, tugaganda ----------
  async function tick() {
    if (!on()) return;
    const [rows] = await db.execute("SELECT * FROM services WHERE status = 'active' AND paid_until IS NOT NULL AND user_id IS NOT NULL AND rem < 3").catch(() => [[]]);
    for (const r of rows) {
      if (!feeOf(r)) continue;
      const left = (new Date(r.paid_until).getTime() - Date.now()) / 86400000, rem = Number(r.rem) || 0;
      let lvl = 0, text = "";
      if (left <= 0) { lvl = 3; text = `⛔️ <b>«${esc(r.name)}» tarifi tugadi</b>\n\nXizmatingiz mijozlarga ko'rinmay qoldi. Ma'lumotlaringiz saqlangan — to'lov qilsangiz darhol qaytadi.\n\nIlovada: «Xizmatlar» → «Mening xizmatim» → «Tarif».`; }
      else if (left <= 1 && rem < 2) { lvl = 2; text = `⏰ <b>«${esc(r.name)}»</b> tarifi <b>ertaga</b> tugaydi. Uzaytirish: ilovada «Mening xizmatim» → «Tarif».`; }
      else if (left <= 3 && rem < 1) { lvl = 1; text = `⏰ <b>«${esc(r.name)}»</b> tarifi <b>3 kundan keyin</b> (${fmtDate(r.paid_until)}) tugaydi. Uzaytirish: ilovada «Mening xizmatim» → «Tarif».`; }
      if (!lvl) continue;
      await db.execute("UPDATE services SET rem = ? WHERE id = ?", [lvl, r.id]).catch(() => {});
      notify(r.user_id, text);
    }
  }
  setInterval(() => tick().catch(() => {}), 60 * 60 * 1000).unref();
  setTimeout(() => tick().catch(() => {}), 5 * 60 * 1000).unref();

  for (const [k, act] of [["svc_ok", "approve"], ["svc_no", "reject"], ["svc_pt", "partner"], ["svc_fr", "approve_free"]]) {
    bot.callbackQuery(new RegExp(`^${k}:(\\d+)$`), async (ctx) => {
      if (ctx.from.id !== ADMIN_ID) return ctx.answerCallbackQuery().catch(() => {});
      const r = await adminSet(Number(ctx.match[1]), act);
      await ctx.answerCallbackQuery({ text: r.ok ? "✅ Bajarildi" : r.error }).catch(() => {});
      if (r.ok) await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard().text(act === "reject" ? "❌ Rad etildi" : act === "partner" ? "⭐️ Hamkor" : act === "approve_free" ? "🆓 Bepul tasdiqlandi" : "✅ Tasdiqlandi", "noop") }).catch(() => {});
    });
  }
  // 🔍 «Tekshirilgan mashina»: /tekshirildi 1234 Servis nomi  (bo'sh nom — belgini olib tashlash)
  bot.command("tekshirildi", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return;
    const m = /^\s*(\d+)\s*(.*)$/.exec(String(ctx.match || ""));
    if (!m) return ctx.reply("Masalan: /tekshirildi 1234 «Avto Diagnostika» servisi\nBelgini olib tashlash: /tekshirildi 1234 -");
    const id = Number(m[1]), name = m[2].trim() === "-" ? null : clean(m[2], 80) || "Hamkor servis";
    const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ?", [id]);
    if (!ad) return ctx.reply("E'lon topilmadi.");
    await db.execute("UPDATE ads SET inspected = ? WHERE id = ?", [name, id]);
    ad.inspected = name;
    if (ad.status === "active" && ad.channelMsgId && d.refreshPost) await d.refreshPost(ad).catch(() => {});
    if (name) bot.api.sendMessage(Number(ad.userId), `🔍 <b>Mashinangiz tekshirildi!</b>\n\n#${id} e'loningizga «🔍 Tekshirilgan: ${esc(name)}» belgisi qo'yildi — xaridorlar ishonchi oshadi.`, { parse_mode: "HTML" }).catch(() => {});
    await ctx.reply(name ? `✅ #${id} e'longa «🔍 Tekshirilgan: ${name}» belgisi qo'yildi.` : `▫️ #${id} e'londan belgi olib tashlandi.`);
  });
  // ---------- 🏠 Bosh oyna: «Avto xizmatlar» qatori, banner, e'lonlar orasidagi karta ----------
  //   Hudud qayerdan olinadi (birinchisi topilgani):
  //     1) foydalanuvchi o'zi tanlagan («📍 Hududni tanlang» → users.svc_region/svc_district)
  //     2) bozordagi oxirgi filtri (ilova yuboradi)
  //     3) o'zi bergan oxirgi e'lonning viloyati/tumani
  //   Tumanda xizmat kam bo'lsa (3 tadan kam) — viloyat bo'yicha, u ham bo'lmasa — butun O'zbekiston.
  //   ⚡ Statistika 60 soniyada bir marta hisoblanadi (bosh oyna tez ochilsin).
  let snap = null, snapAt = 0, snapP = null;
  async function snapshot() {
    if (snap && Date.now() - snapAt < 60000) return snap;
    if (snapP) return snapP;
    snapP = (async () => {
      const [rows] = await db.execute("SELECT id, cat, cats, region, district, status, fee_mode, fee_custom, paid_until FROM services WHERE status = 'active'").catch(() => [[]]);
      const vis = rows.filter(visible);
      const mp = await minPrices(vis.map((r) => r.id)).catch(() => ({}));
      snap = vis.map((r) => ({ cat: r.cat, all: catsOf(r), region: r.region, district: r.district, min: mp[r.id] || 0 })); snapAt = Date.now();
      return snap;
    })().finally(() => { snapP = null; });
    return snapP;
  }
  const HOME_CATS = ["wash", "service", "tow", "parts", "tires", "diag", "body", "insure", "gas", "docs"];
  async function homeInfo(user, q = {}) {
    let region = null, district = null, source = null;
    const [[u]] = await db.execute("SELECT svc_region, svc_district FROM users WHERE id = ?", [user.id]).catch(() => [[null]]);
    if (q.ctx === "ad" && q.region) { region = clean(q.region, 40); district = clean(q.district, 60) || null; source = "ad"; }
    else if (u && u.svc_region) { region = u.svc_region; district = u.svc_district || null; source = "saved"; }
    else if (q.region) { region = clean(q.region, 40); district = clean(q.district, 60) || null; source = "filter"; }
    else {
      const [[ad]] = await db.execute("SELECT region, district FROM ads WHERE userId = ? AND region IS NOT NULL ORDER BY id DESC LIMIT 1", [user.id]).catch(() => [[null]]);
      if (ad && ad.region) { region = ad.region; district = ad.district || null; source = "myad"; }
    }
    const all = await snapshot();
    let level = "all", list = all;
    const inReg = region ? all.filter((x) => x.region === region) : [];
    const inDist = district ? inReg.filter((x) => x.district === district) : [];
    if (district && inDist.length >= 3) { level = "district"; list = inDist; }
    else if (region && inReg.length) { level = "region"; list = inReg; }
    const cats = HOME_CATS.map((id) => {
      const c = catOf(id), xs = list.filter((x) => x.all.includes(id)), mins = xs.map((x) => x.min).filter(Boolean);
      return { id, name: c.name, emoji: c.emoji, n: xs.length, min: mins.length ? Math.min(...mins) : 0 };
    });
    return { ok: true, place: { region, district, level, source, saved: !!(u && u.svc_region) }, total: list.length, cats };
  }
  async function setHome(user, b) {
    const region = clean(b.region, 40) || null;
    const district = region && b.district && DIST && DIST.valid(region, clean(b.district, 60)) ? clean(b.district, 60) : null;
    await db.execute("UPDATE users SET svc_region = ?, svc_district = ? WHERE id = ?", [region, district, user.id]).catch(() => {});
    return { ok: true };
  }
  // Rasm uchun file_id (webapp imzolangan havola orqali beradi)
  async function photoFile(id) { const [[r]] = await db.execute("SELECT photo, status FROM services WHERE id = ?", [id]).catch(() => [[null]]); return r && r.photo ? r.photo : null; }
  return { ensure, list, counts, apply, adminSet, adminCreate, adminList, call, on, cabOn, CATS: SVC_CATS,
    regInfo, homeInfo, setHome, detail, mine, cabinet, cabAction, adminPricing, adminPricingSet, adminCode, payDecide, photoFile, tick, feeOf, visible, billing, slugOf };
}
module.exports = { createServices, SVC_CATS, DEF_PRICE };
