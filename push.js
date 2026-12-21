// =====================================================================
// 🔔 PUSH-BILDIRISHNOMALAR (Android ilova, Firebase Cloud Messaging HTTP v1)
//   Qo'shimcha kutubxona kerak emas: Google OAuth kaliti crypto bilan imzolanadi.
//   Railway o'zgaruvchisi: FCM_SERVICE_ACCOUNT — Firebase'dan yuklangan service account JSON (butun matni).
//   Qanday ishlaydi: bot foydalanuvchiga shaxsiy xabar yuborganda (e'lon tasdiqlandi, narx tushdi, bron, to'lov…)
//   — shu xabar ilovasi o'rnatilgan telefonga push bo'lib ham boradi. Bot kodini alohida o'zgartirish shart emas.
//   Admin: auto:app_push
// =====================================================================
const crypto = require("crypto");

function createPush(d) {
  const { db, isAutoOn } = d;
  let sa = null;
  try { sa = process.env.FCM_SERVICE_ACCOUNT ? JSON.parse(process.env.FCM_SERVICE_ACCOUNT) : null; } catch (e) { console.error("FCM_SERVICE_ACCOUNT JSON noto'g'ri:", e.message); }
  const configured = () => !!(sa && sa.client_email && sa.private_key && sa.project_id);
  const on = () => configured() && isAutoOn("app_push");

  async function ensure() {
    await db.execute(`CREATE TABLE IF NOT EXISTS app_devices (token VARCHAR(255) PRIMARY KEY, user_id BIGINT NOT NULL, platform VARCHAR(10) DEFAULT 'android',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, last_seen TIMESTAMP NULL, INDEX (user_id))`).catch(() => {});
  }
  async function register(user, token, platform) {
    token = String(token || "").trim();
    if (!/^[A-Za-z0-9_:\-]{50,255}$/.test(token)) return { ok: false, error: "Token noto'g'ri" };
    await db.execute("INSERT INTO app_devices (token, user_id, platform, last_seen) VALUES (?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), last_seen = NOW()",
      [token, user.id, platform === "ios" ? "ios" : "android"]);
    hasDev.delete(Number(user.id));
    return { ok: true };
  }
  async function unregister(user, token) {
    await db.execute("DELETE FROM app_devices WHERE token = ? AND user_id = ?", [String(token || ""), user.id]).catch(() => {});
    hasDev.delete(Number(user.id));
    return { ok: true };
  }

  // ---------- Google OAuth (service account → access token, 55 daqiqa kesh) ----------
  let access = null, accessUntil = 0;
  const b64u = (b) => Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  async function accessToken() {
    if (access && Date.now() < accessUntil) return access;
    const now = Math.floor(Date.now() / 1000);
    const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = b64u(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
    const sig = b64u(crypto.createSign("RSA-SHA256").update(`${head}.${claim}`).sign(sa.private_key));
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${head}.${claim}.${sig}`,
    });
    const j = await r.json().catch(() => ({}));
    if (!j.access_token) throw new Error("FCM OAuth: " + (j.error_description || j.error || r.status));
    access = j.access_token; accessUntil = Date.now() + 55 * 60000;
    return access;
  }

  // Kimda ilova bor — tez tekshirish uchun kesh (har bir bot xabarida bazaga bormaslik uchun)
  const hasDev = new Map();
  async function devicesOf(uid) {
    const c = hasDev.get(uid);
    if (c && Date.now() - c.at < 10 * 60000) return c.list;
    const [rows] = await db.execute("SELECT token FROM app_devices WHERE user_id = ? ORDER BY last_seen DESC LIMIT 5", [uid]).catch(() => [[]]);
    const list = rows.map((r) => r.token);
    hasDev.set(uid, { at: Date.now(), list }); if (hasDev.size > 50000) hasDev.clear();
    return list;
  }
  const stripHtml = (s) => String(s || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

  // Bitta foydalanuvchiga push: matn HTML'dan tozalanadi; birinchi qator — sarlavha
  async function send(uid, html, data = {}) {
    if (!on()) return { ok: false, skipped: true };
    uid = Number(uid);
    if (!(uid > 0)) return { ok: false, skipped: true };
    const tokens = await devicesOf(uid);
    if (!tokens.length) return { ok: false, skipped: true };
    const lines = stripHtml(html).split("\n").map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return { ok: false, skipped: true };
    const title = lines[0].slice(0, 80), body = (lines.slice(1).join("\n") || " ").slice(0, 300);
    const strData = {}; for (const [k, v] of Object.entries(data || {})) if (v != null) strData[k] = String(v);
    const tok = await accessToken();
    let sent = 0;
    for (const t of tokens) {
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: "POST", headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
        body: JSON.stringify({ message: { token: t, notification: { title, body }, data: strData, android: { priority: "HIGH", notification: { sound: "default" } } } }),
      }).catch(() => null);
      if (r && r.ok) { sent++; continue; }
      const j = r ? await r.json().catch(() => ({})) : {};
      const code = JSON.stringify(j.error || {});
      // O'chirilgan ilova / eskirgan token — bazadan olib tashlaymiz
      if (r && (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(code))) { db.execute("DELETE FROM app_devices WHERE token = ?", [t]).catch(() => {}); hasDev.delete(uid); }
    }
    return { ok: sent > 0, sent };
  }

  // 🔁 Bot shaxsiy xabarlarini push'ga ham yuborish (grammY API transformer — bot kodi o'zgarmaydi)
  function mirrorBot(bot, skipIds = [], isActiveInTg = () => false) {
    bot.api.config.use(async (prev, method, payload, signal) => {
      const res = await prev(method, payload, signal);
      try {
        if (on() && (method === "sendMessage" || method === "sendPhoto") && payload && Number(payload.chat_id) > 0 && !skipIds.includes(Number(payload.chat_id)) && !payload.disable_notification) {
          const text = method === "sendPhoto" ? payload.caption : payload.text;
          if (text && !isActiveInTg(payload.chat_id)) send(payload.chat_id, text, {}).catch(() => {});
        }
      } catch (e) {}
      return res;
    });
  }

  return { ensure, configured, on, register, unregister, send, mirrorBot };
}
module.exports = { createPush };
