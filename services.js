// =====================================================================
// 🛠 AVTO XIZMATLAR KATALOGI: avtoservis, diagnostika, evakuator, ehtiyot qismlar, moyka, sug'urta...
//   Admin qo'shadi yoki biznes egasi ariza yuboradi → admin tasdiqlaydi.
//   🔍 «Tekshirilgan mashina»: hamkor servis tekshirgan e'longa belgi (/tekshirildi ID Servis)
//   Admin: auto:services_dir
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
function createServices(d) {
  const { db, bot, ADMIN_ID, InlineKeyboard, isAutoOn } = d;
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const clean = (s, n) => String(s == null ? "" : s).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
  const on = () => isAutoOn("services_dir");
  const catOf = (id) => SVC_CATS.find((c) => c.id === id);
  async function ensure() {
    for (const q of [
      `CREATE TABLE IF NOT EXISTS services (id INT AUTO_INCREMENT PRIMARY KEY, cat VARCHAR(12), name VARCHAR(80), region VARCHAR(40), address VARCHAR(160), phone VARCHAR(40),
        map_url VARCHAR(300) NULL, note VARCHAR(300) NULL, partner TINYINT DEFAULT 0, status VARCHAR(10) DEFAULT 'pending', user_id BIGINT NULL, views INT DEFAULT 0, calls INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX (cat, status))`,
      "ALTER TABLE ads ADD COLUMN inspected VARCHAR(80) NULL",
    ]) await db.execute(q).catch(() => {});
  }
  function validate(b) {
    const s = { cat: catOf(b.cat) ? b.cat : null, name: clean(b.name, 80), region: clean(b.region, 40), address: clean(b.address, 160), phone: clean(b.phone, 40), note: clean(b.note, 300) };
    let map = clean(b.map_url || b.map, 300);
    if (map && !/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|yandex\.(uz|ru|com)\/maps|2gis\.(uz|ru))/i.test(map)) map = "";
    s.map_url = map || null;
    if (!s.cat) return { error: "Xizmat turini tanlang." };
    if (s.name.length < 2) return { error: "Nomini yozing." };
    if (!/\d{7,}/.test(s.phone.replace(/\D/g, ""))) return { error: "Telefon raqamini yozing." };
    if (!s.region) return { error: "Viloyatni tanlang." };
    return { s };
  }
  async function list({ cat, region } = {}) {
    const where = ["status = 'active'"], p = [];
    if (cat && catOf(cat)) { where.push("cat = ?"); p.push(cat); }
    if (region) { where.push("region = ?"); p.push(region); }
    const [rows] = await db.execute(`SELECT * FROM services WHERE ${where.join(" AND ")} ORDER BY partner DESC, calls DESC, id DESC LIMIT 100`, p).catch(() => [[]]);
    return rows.map(pub);
  }
  const pub = (r) => ({ id: r.id, cat: r.cat, name: r.name, region: r.region, address: r.address, phone: r.phone, map: r.map_url, note: r.note, partner: Number(r.partner) === 1, status: r.status, calls: Number(r.calls) || 0 });
  async function counts() {
    const [rows] = await db.execute("SELECT cat, COUNT(*) c FROM services WHERE status = 'active' GROUP BY cat").catch(() => [[]]);
    const m = {}; rows.forEach((r) => (m[r.cat] = Number(r.c))); return m;
  }
  // Biznes egasi ariza yuboradi
  async function apply(user, body) {
    if (!on()) return { ok: false, error: "Bo'lim vaqtincha o'chirilgan." };
    const v = validate(body); if (v.error) return { ok: false, error: v.error };
    const [[c]] = await db.execute("SELECT COUNT(*) c FROM services WHERE user_id = ? AND created_at >= NOW() - INTERVAL 1 DAY", [user.id]);
    if (c && c.c >= 3) return { ok: false, error: "Bugun 3 ta ariza yubordingiz — ertaga urinib ko'ring." };
    const s = v.s;
    const [ins] = await db.execute("INSERT INTO services (cat, name, region, address, phone, map_url, note, status, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)", [s.cat, s.name, s.region, s.address, s.phone, s.map_url, s.note, user.id]);
    const cat = catOf(s.cat);
    bot.api.sendMessage(ADMIN_ID, `🛠 <b>Yangi xizmat arizasi</b> #${ins.insertId}\n\n${cat.emoji} ${esc(cat.name)}\n🏷 <b>${esc(s.name)}</b>\n🚩 ${esc(s.region)}${s.address ? ", " + esc(s.address) : ""}\n📞 ${esc(s.phone)}${s.note ? "\n💬 " + esc(s.note) : ""}${s.map_url ? "\n📍 " + esc(s.map_url) : ""}\n👤 <a href="tg://user?id=${user.id}">${esc(user.first_name || "foydalanuvchi")}</a>`,
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("✅ Tasdiqlash", `svc_ok:${ins.insertId}`).text("❌ Rad etish", `svc_no:${ins.insertId}`).row().text("⭐️ Hamkor qilib tasdiqlash", `svc_pt:${ins.insertId}`) }).catch(() => {});
    return { ok: true, id: ins.insertId };
  }
  async function adminSet(id, action) {
    const [[r]] = await db.execute("SELECT * FROM services WHERE id = ?", [id]);
    if (!r) return { ok: false, error: "Topilmadi" };
    if (action === "delete" || action === "reject") await db.execute(action === "delete" ? "DELETE FROM services WHERE id = ?" : "UPDATE services SET status = 'rejected' WHERE id = ?", [id]);
    else if (action === "approve") await db.execute("UPDATE services SET status = 'active' WHERE id = ?", [id]);
    else if (action === "partner") await db.execute("UPDATE services SET status = 'active', partner = 1 - partner WHERE id = ?", [id]);
    else return { ok: false, error: "Noma'lum amal" };
    if (r.user_id && (action === "approve" || action === "reject" || (action === "partner" && r.status !== "active")))
      bot.api.sendMessage(Number(r.user_id), action === "reject" ? `😔 «${r.name}» xizmatingiz katalogga qo'shilmadi. Ma'lumotlarni tekshirib, qayta yuboring.` : `✅ «${r.name}» xizmatingiz «🛠 Avto xizmatlar» katalogiga qo'shildi! Mijozlar endi sizni bot ilovasidan topadi.`).catch(() => {});
    return { ok: true };
  }
  async function adminCreate(body) { const v = validate(body); if (v.error) return { ok: false, error: v.error }; const s = v.s;
    const [ins] = await db.execute("INSERT INTO services (cat, name, region, address, phone, map_url, note, status, partner) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)", [s.cat, s.name, s.region, s.address, s.phone, s.map_url, s.note, body.partner ? 1 : 0]);
    return { ok: true, id: ins.insertId }; }
  async function adminList() { const [rows] = await db.execute("SELECT * FROM services WHERE status IN ('pending','active') ORDER BY status = 'pending' DESC, id DESC LIMIT 300").catch(() => [[]]); return rows.map(pub); }
  async function call(id) { await db.execute("UPDATE services SET calls = calls + 1 WHERE id = ?", [id]).catch(() => {}); }
  for (const [k, act] of [["svc_ok", "approve"], ["svc_no", "reject"], ["svc_pt", "partner"]]) {
    bot.callbackQuery(new RegExp(`^${k}:(\\d+)$`), async (ctx) => {
      if (ctx.from.id !== ADMIN_ID) return ctx.answerCallbackQuery().catch(() => {});
      const r = await adminSet(Number(ctx.match[1]), act);
      await ctx.answerCallbackQuery({ text: r.ok ? "✅ Bajarildi" : r.error }).catch(() => {});
      if (r.ok) await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard().text(act === "reject" ? "❌ Rad etildi" : act === "partner" ? "⭐️ Hamkor" : "✅ Tasdiqlandi", "noop") }).catch(() => {});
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
  return { ensure, list, counts, apply, adminSet, adminCreate, adminList, call, on, CATS: SVC_CATS };
}
module.exports = { createServices, SVC_CATS };
