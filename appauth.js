// =====================================================================
// 📱 ANDROID ILOVA: «Telegram orqali kirish»
//   Ilova bazaga to'g'ridan-to'g'ri ulanmaydi — shu server API'si orqali ishlaydi (bot va Mini App bilan bitta baza).
//   1) Ilova: POST /api/app/login/start → { nonce, url: t.me/<bot>?start=al_<nonce> }
//   2) Foydalanuvchi botda «✅ Kirish» ni bosadi → bir martalik kalit (token) yaratiladi
//   3) Ilova: GET /api/app/login/poll?nonce=… → { token } (faqat bir marta beriladi)
//   4) Keyingi so'rovlar: «Authorization: Bearer <token>» — server uni Telegram initData kabi foydalanuvchiga aylantiradi
//   Bazada kalitning o'zi emas, SHA-256 izi saqlanadi. «Chiqish» — kalit bekor qilinadi.
// =====================================================================
const crypto = require("crypto");

function createAppAuth(d) {
  const { db, bot, InlineKeyboard } = d;
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
  const botName = () => (typeof d.botUsername === "function" ? d.botUsername() : d.botUsername) || "";
  const LOGIN_TTL_MIN = 10;

  async function ensure() {
    for (const q of [
      `CREATE TABLE IF NOT EXISTS app_logins (nonce CHAR(32) PRIMARY KEY, user_id BIGINT NULL, token CHAR(64) NULL, device VARCHAR(80) NULL,
        status VARCHAR(8) DEFAULT 'wait', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
      `CREATE TABLE IF NOT EXISTS app_tokens (hash CHAR(64) PRIMARY KEY, user_id BIGINT NOT NULL, device VARCHAR(80) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, last_used TIMESTAMP NULL, revoked TINYINT DEFAULT 0, INDEX (user_id))`,
    ]) await db.execute(q).catch(() => {});
  }

  // 1) Kirishni boshlash (ilova chaqiradi, hali tizimga kirilmagan)
  const startHits = new Map(); // IP → [vaqtlar] — ko'p so'rovdan himoya
  async function start(ip, device) {
    const now = Date.now(), hits = (startHits.get(ip) || []).filter((t) => now - t < 10 * 60000);
    if (hits.length >= 20) return { ok: false, error: "Juda ko'p urinish. 10 daqiqadan keyin qayta urinib ko'ring." };
    hits.push(now); startHits.set(ip, hits); if (startHits.size > 5000) startHits.clear();
    const nonce = crypto.randomBytes(16).toString("hex");
    await db.execute("INSERT INTO app_logins (nonce, device) VALUES (?, ?)", [nonce, String(device || "").replace(/[<>]/g, "").slice(0, 80) || null]);
    const name = botName();
    return { ok: true, nonce, url: `https://t.me/${name}?start=al_${nonce}`, tg: `tg://resolve?domain=${name}&start=al_${nonce}`, ttl: LOGIN_TTL_MIN * 60 };
  }
  async function getLogin(nonce) {
    if (!/^[a-f0-9]{32}$/.test(String(nonce || ""))) return null;
    const [[r]] = await db.execute(`SELECT *, created_at > NOW() - INTERVAL ${LOGIN_TTL_MIN} MINUTE fresh FROM app_logins WHERE nonce = ?`, [nonce]).catch(() => [[null]]);
    return r || null;
  }
  // 2) Botda: /start al_<nonce>
  async function onStart(ctx, nonce) {
    const r = await getLogin(nonce);
    if (!r || !Number(r.fresh) || r.status !== "wait") return ctx.reply("⌛️ Bu kirish havolasi eskirgan. Ilovada «Telegram orqali kirish» ni qayta bosing.");
    await ctx.reply(`📱 <b>Avto Bozor ilovasiga kirish</b>\n\n${esc(ctx.from.first_name || "")}, ilovaga shu Telegram hisobingiz bilan kirasizmi?${r.device ? `\n\n📲 Qurilma: ${esc(r.device)}` : ""}\n\n<i>Agar buni siz so'ramagan bo'lsangiz — «❌ Yo'q» ni bosing.</i>`,
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("✅ Kirish", `al_ok:${nonce}`).text("❌ Yo'q", `al_no:${nonce}`) });
  }
  bot.callbackQuery(/^al_(ok|no):([a-f0-9]{32})$/, async (ctx) => {
    const ok = ctx.match[1] === "ok", nonce = ctx.match[2];
    const r = await getLogin(nonce);
    if (!r || !Number(r.fresh) || r.status !== "wait") {
      await ctx.answerCallbackQuery({ text: "Havola eskirgan — ilovada qayta bosing" }).catch(() => {});
      return ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard().text("⌛️ Eskirgan", "noop") }).catch(() => {});
    }
    if (!ok) {
      await db.execute("UPDATE app_logins SET status = 'no' WHERE nonce = ?", [nonce]);
      await ctx.answerCallbackQuery({ text: "Bekor qilindi" }).catch(() => {});
      return ctx.editMessageText("❌ Ilovaga kirish bekor qilindi.").catch(() => {});
    }
    const id = ctx.from.id;
    await db.execute("INSERT IGNORE INTO users (id, first_name, username) VALUES (?, ?, ?)", [id, ctx.from.first_name || "", ctx.from.username ? `@${ctx.from.username}` : ""]).catch(() => {});
    const token = crypto.randomBytes(32).toString("hex");
    await db.execute("INSERT INTO app_tokens (hash, user_id, device) VALUES (?, ?, ?)", [sha(token), id, r.device]);
    await db.execute("UPDATE app_logins SET status = 'ok', user_id = ?, token = ? WHERE nonce = ? AND status = 'wait'", [id, token, nonce]);
    await ctx.answerCallbackQuery({ text: "✅ Tayyor" }).catch(() => {});
    await ctx.editMessageText("✅ <b>Tayyor!</b> Endi ilovaga qayting — o'zi kiradi.\n\n<i>Ilovadan chiqish: «Mening» → «Ilovadan chiqish».</i>", { parse_mode: "HTML" }).catch(() => {});
  });
  // 3) Ilova kalitni oladi (bir marta)
  async function poll(nonce) {
    const r = await getLogin(nonce);
    if (!r) return { ok: false, error: "Topilmadi" };
    if (r.status === "ok" && r.token) {
      const [u] = await db.execute("UPDATE app_logins SET status = 'used', token = NULL WHERE nonce = ? AND status = 'ok'", [nonce]);
      if (!u.affectedRows) return { ok: false, error: "Allaqachon ishlatilgan" };
      return { ok: true, token: r.token };
    }
    if (r.status === "no") return { ok: false, status: "no", error: "Botda bekor qilindi." };
    if (r.status === "used") return { ok: false, status: "used", error: "Allaqachon ishlatilgan" };
    if (!Number(r.fresh)) return { ok: false, status: "expired", error: "Vaqt tugadi — qayta urinib ko'ring." };
    return { ok: true, wait: true };
  }
  // 4) Har bir so'rovda: kalit → foydalanuvchi (1 daqiqalik kesh)
  const cache = new Map();
  async function userFromToken(token) {
    if (!/^[a-f0-9]{64}$/.test(String(token || ""))) return null;
    const h = sha(token), c = cache.get(h);
    if (c && Date.now() - c.at < 60000) return c.user;
    const [[r]] = await db.execute("SELECT t.user_id, t.revoked, t.last_used, u.first_name, u.username FROM app_tokens t LEFT JOIN users u ON u.id = t.user_id WHERE t.hash = ?", [h]).catch(() => [[null]]);
    const user = r && !Number(r.revoked) ? { id: Number(r.user_id), first_name: r.first_name || "", username: String(r.username || "").replace(/^@/, "") || undefined, via: "app" } : null;
    cache.set(h, { at: Date.now(), user }); if (cache.size > 20000) cache.clear();
    if (user && (!r.last_used || Date.now() - new Date(r.last_used).getTime() > 3600000)) db.execute("UPDATE app_tokens SET last_used = NOW() WHERE hash = ?", [h]).catch(() => {});
    return user;
  }
  async function logout(token) {
    if (!/^[a-f0-9]{64}$/.test(String(token || ""))) return { ok: true };
    const h = sha(token);
    await db.execute("UPDATE app_tokens SET revoked = 1 WHERE hash = ?", [h]).catch(() => {});
    cache.delete(h);
    return { ok: true };
  }
  // Eski kirish urinishlarini tozalash
  setInterval(() => { db.execute("DELETE FROM app_logins WHERE created_at < NOW() - INTERVAL 1 DAY").catch(() => {}); }, 6 * 3600000).unref();
  return { ensure, start, onStart, poll, userFromToken, logout };
}
module.exports = { createAppAuth };
