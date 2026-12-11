// =====================================================================
// 🎉 «SOTILDI» TABRIK XABARI — yuborish, ko'rinishni tanlash, eskilarini yangilash
//   Sozlamalar: sold:img (0|t|s|h), sold:cap (0|A|B|C) — admin tanlaydi, standart: eski ko'rinish
//   ads.sold_msg_id / sold_msg_kind ('text'|'photo') / sold_look — kanaldagi tabrik xabari
//   Eski xabarlar (id saqlanmagan): admin ularni kanaldan botga forward qiladi → bot taniydi va saqlaydi
//   Matnli eski xabarga rasm: editMessageText + link_preview (rasm manzili — /sold-card/:id.jpg)
// =====================================================================
const SC = require("./soldcard");

function createSoldPost(d) {
  const { bot, db, sharp, InputFile, CHANNEL_ID, ADMIN_ID } = d;
  const S = () => d.settings; // botSettings Map
  const img = () => (SC.IMG[S().get("sold:img")] ? S().get("sold:img") : "0");
  const cap = () => (SC.CAP_NAMES[S().get("sold:cap")] && S().get("sold:cap") !== "0" ? S().get("sold:cap") : "0");
  const look = () => `${img()}${cap()}`;
  const name = () => `${SC.IMG_NAMES[img()]} + ${SC.CAP_NAMES[cap()]}`;
  const botName = () => (bot.botInfo && bot.botInfo.username) || d.botUsername || "arzonida_bot";
  const chName = () => String(CHANNEL_ID).replace(/^@/, "");
  let job = null, stop = false, progress = null;

  async function ensureSchema() {
    for (const q of [
      "ALTER TABLE ads ADD COLUMN sold_msg_id BIGINT DEFAULT NULL",
      "ALTER TABLE ads ADD COLUMN sold_msg_kind VARCHAR(8) DEFAULT NULL",
      "ALTER TABLE ads ADD COLUMN sold_look VARCHAR(8) DEFAULT NULL",
    ]) await db.execute(q).catch(() => {});
  }

  const plainPrice = (ad) => ad.sold_price ? `${d.formatNum(ad.sold_price)}$` : String(d.priceTxt(ad) || "").replace(/<[^>]+>/g, "").trim();
  const daysOf = (ad) => { try { const a = new Date(ad.created_at), b = new Date(ad.sold_at || Date.now()); const n = Math.floor((b - a) / 86400000); return isNaN(n) ? null : Math.max(0, n); } catch (e) { return null; } };

  async function dataFor(ad) {
    const soldAt = ad.sold_at ? new Date(ad.sold_at) : new Date();
    let nth = 0, week = 0;
    try {
      const [[a]] = await db.execute("SELECT COUNT(*) c FROM ads WHERE status = 'sold' AND sold_at >= ? AND sold_at <= ?", [new Date(soldAt.getFullYear(), soldAt.getMonth(), 1), soldAt]);
      const [[b]] = await db.execute("SELECT COUNT(*) c FROM ads WHERE status = 'sold' AND sold_at >= ? AND sold_at <= ?", [new Date(soldAt - 7 * 86400000), soldAt]);
      nth = Number(a.c) || 0; week = Number(b.c) || 0;
    } catch (e) {}
    return { title: ad.carDetails, year: ad.year && String(ad.carDetails || "").indexOf(String(ad.year)) < 0 ? ad.year : null, price: plainPrice(ad), days: daysOf(ad), region: ad.region || null,
      nth: nth || null, month: SC.MONTHS[soldAt.getMonth()], week: week || null, created: ad.created_at, sold: soldAt, bot: botName(), channel: chName() };
  }

  // Eski (0) matn — avvalgidek
  function oldText(ad) {
    const n = daysOf(ad);
    const daysText = n == null || n > 7 ? "o'z xaridorini topdi" : n <= 0 ? "atigi <b>bugun</b> joylanib, bugunoq o'z xaridorini topdi" : `atigi <b>${n} kunda</b> o'z xaridorini topdi`;
    const soldPriceText = ad.sold_price ? ` <b>${d.formatNum(ad.sold_price)}$ ga</b>` : "";
    return `🎉 <b>YANA BITTA MOSHINA SOTILDI!</b>\n\n🚗 <b>${ad.carDetails}</b> — ${daysText}${soldPriceText}! 🤝\n\n` +
      `Sotuvchini tabriklaymiz! Bizning botimiz orqali mashinalar <b>maklersiz, komissiyasiz va tez</b> sotilmoqda.\n\n` +
      `🚘 <b>Sizda ham sotiladigan mashina bormi?</b>\nUni bepul joylang — minglab xaridor kutmoqda! 👇\n🤖 @${botName()}`;
  }

  async function firstPhoto(ad) {
    const id = String(ad.photoId || "").split(",").filter(Boolean)[0];
    if (!id) return null;
    try { const f = await bot.api.getFile(id); return await d.downloadBuffer(`https://api.telegram.org/file/bot${process.env.BOT_TOKEN}/${f.file_path}`); }
    catch (e) { return null; }
  }
  // Rasm (buffer) — tanlangan ko'rinishda; k berilmasa joriy sozlama
  async function image(ad, k = img()) {
    if (!SC.IMG[k]) return null;
    return SC.render(sharp, k, await firstPhoto(ad), await dataFor(ad));
  }
  async function build(ad, o = {}) {
    const ik = o.img || img(), ck = o.cap || cap();
    const data = await dataFor(ad);
    const caption = ck === "0" ? oldText(ad) : SC.caption(ck, data);
    const kb = SC.buttons(ck, data);
    return { ik, ck, caption, markup: kb || undefined };
  }

  // ---- Yangi sotuv: kanalga yuborish ----
  async function send(ad) {
    const p = await build(ad);
    let msg = null, kind = "text";
    if (p.ik !== "0") {
      try {
        const buf = await image(ad, p.ik);
        if (buf) { msg = await bot.api.sendPhoto(CHANNEL_ID, new InputFile(buf, `sold-${ad.id}.jpg`), { caption: p.caption, parse_mode: "HTML", reply_to_message_id: ad.channelMsgId || undefined, reply_markup: p.markup }); kind = "photo"; }
      } catch (e) { console.error(`Sotildi rasmi (#${ad.id}):`, e.description || e.message); }
    }
    if (!msg) msg = await bot.api.sendMessage(CHANNEL_ID, p.caption, { parse_mode: "HTML", reply_to_message_id: ad.channelMsgId || undefined, reply_markup: p.markup, link_preview_options: { is_disabled: true } });
    await db.execute("UPDATE ads SET sold_msg_id = ?, sold_msg_kind = ?, sold_look = ? WHERE id = ?", [msg.message_id, kind, kind === "photo" ? look() : `0${p.ck}`, ad.id]).catch(() => {});
    return msg;
  }

  // ---- Bitta eski xabarni joriy ko'rinishga o'tkazish ----
  async function restyle(ad) {
    if (!ad.sold_msg_id) return "unknown";
    const p = await build(ad);
    const mid = Number(ad.sold_msg_id);
    if (ad.sold_msg_kind === "photo") {
      if (p.ik !== "0") {
        const buf = await image(ad, p.ik);
        if (buf) await bot.api.editMessageMedia(CHANNEL_ID, mid, { type: "photo", media: new InputFile(buf, `sold-${ad.id}.jpg`), caption: p.caption, parse_mode: "HTML" }, { reply_markup: p.markup || { inline_keyboard: [] } });
        else await bot.api.editMessageCaption(CHANNEL_ID, mid, { caption: p.caption, parse_mode: "HTML", reply_markup: p.markup || { inline_keyboard: [] } });
      } else await bot.api.editMessageCaption(CHANNEL_ID, mid, { caption: p.caption, parse_mode: "HTML", reply_markup: p.markup || { inline_keyboard: [] } }); // rasmni olib bo'lmaydi — matn yangilanadi
    } else {
      // Matnli xabar: rasm — havola oldindan ko'rinishi orqali (xabar joyida qoladi)
      const url = p.ik !== "0" && d.webappUrl ? `${d.webappUrl}/sold-card/${ad.id}.jpg?v=${p.ik}${Date.now().toString(36)}` : null;
      await bot.api.editMessageText(CHANNEL_ID, mid, p.caption, { parse_mode: "HTML", reply_markup: p.markup || { inline_keyboard: [] },
        link_preview_options: url ? { url, prefer_large_media: true, show_above_text: true } : { is_disabled: true } });
    }
    await db.execute("UPDATE ads SET sold_look = ? WHERE id = ?", [look(), ad.id]).catch(() => {});
    return "ok";
  }

  async function counts() {
    try {
      const [[r]] = await db.execute("SELECT SUM(sold_msg_id IS NOT NULL) known, SUM(sold_msg_id IS NOT NULL AND COALESCE(sold_look,'') <> ?) todo, SUM(sold_msg_id IS NULL) unknown FROM ads WHERE status = 'sold'", [look()]);
      return { known: Number(r.known) || 0, todo: Number(r.todo) || 0, unknown: Number(r.unknown) || 0 };
    } catch (e) { return { known: 0, todo: 0, unknown: 0 }; }
  }

  // ---- Ommaviy yangilash (⏹ to'xtatish bilan) ----
  async function startBulk(notify) {
    if (job) return { ok: false, error: "⏳ Hozir yangilanmoqda" };
    const [ads] = await db.execute("SELECT * FROM ads WHERE status = 'sold' AND sold_msg_id IS NOT NULL AND COALESCE(sold_look,'') <> ? ORDER BY sold_at DESC", [look()]);
    if (!ads.length) return { ok: false, error: "Yangilanadigan «Sotildi» xabari yo'q — hammasi shu ko'rinishda (yoki eski xabarlar hali botga forward qilinmagan)." };
    stop = false; progress = { done: 0, total: ads.length, failed: 0 };
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    const st = notify ? await notify(`⏳ <b>${ads.length} ta</b> «Sotildi» xabari «${name()}» ko'rinishiga o'tkazilmoqda (~${Math.max(1, Math.ceil(ads.length * 3.5 / 60))} daqiqa).`).catch(() => null) : null;
    job = (async () => {
      for (const ad of ads) {
        if (stop) break;
        for (let attempt = 0; attempt < 3; attempt++) {
          try { await restyle(ad); break; }
          catch (e) {
            const desc = e.description || e.message || "";
            if (/not modified/i.test(desc)) { await db.execute("UPDATE ads SET sold_look = ? WHERE id = ?", [look(), ad.id]).catch(() => {}); break; }
            if (e.error_code === 429 && attempt < 2) { await pause(((e.parameters && e.parameters.retry_after) || 5) * 1000 + 500); continue; }
            if (/message to edit not found|MESSAGE_ID_INVALID/i.test(desc)) await db.execute("UPDATE ads SET sold_msg_id = NULL WHERE id = ?", [ad.id]).catch(() => {});
            progress.failed++; console.error(`Sotildi xabari (#${ad.id}):`, desc); break;
          }
        }
        progress.done++;
        if (st && progress.done % 10 === 0) await bot.api.editMessageText(st.chat.id, st.message_id, `⏳ ${progress.done}/${ads.length} ta «Sotildi» xabari yangilandi...`).catch(() => {});
        await pause(3000);
      }
      await bot.api.sendMessage(ADMIN_ID, `${stop ? "⏹ <b>To'xtatildi.</b>" : "✅ <b>Tayyor!</b>"} ${progress.done - progress.failed} ta «Sotildi» xabari «${name()}» ko'rinishiga o'tkazildi.` +
        (progress.failed ? `\n⚠️ ${progress.failed} tasida bo'lmadi (kanaldan o'chirilgan bo'lishi mumkin).` : ""), { parse_mode: "HTML" }).catch(() => {});
    })().catch((e) => console.error("Sotildi yangilash:", e.message)).finally(() => { job = null; stop = false; progress = null; });
    return { ok: true, total: ads.length };
  }
  function stopBulk() { if (!job) return false; stop = true; return true; }

  // ---- Eski xabarlarni tanish: admin kanaldan forward qiladi ----
  const pending = { found: 0, miss: 0, timer: null, chat: null };
  function originOf(msg) {
    const o = msg.forward_origin;
    if (o && o.type === "channel" && o.chat) return { chat: o.chat, id: o.message_id, date: o.date };
    if (msg.forward_from_chat) return { chat: msg.forward_from_chat, id: msg.forward_from_message_id, date: msg.forward_date };
    return null;
  }
  const isOurChannel = (chat) => chat && ((chat.username && `@${chat.username}`.toLowerCase() === String(CHANNEL_ID).toLowerCase()) || String(chat.id) === String(CHANNEL_ID));
  const SOLD_RE = /YANA BITTA MOSHINA SOTILDI|SOTILDI!|sotuv!|Kalit yangi egasiga/i;
  async function matchForward(msg) {
    const org = originOf(msg); const text = msg.text || msg.caption || "";
    if (!org || !isOurChannel(org.chat) || !SOLD_RE.test(text) || /E'lon yopildi/.test(text)) return null; // e'lonning o'zi emas, tabrik xabari
    // Mashina nomi: «🚗 Nomi —» yoki «SOTILDI! Nomi, yil»
    let nm = (text.match(/🚗\s*(.+?)\s+—/) || text.match(/SOTILDI!\s*(.+?)(?:\n|$)/) || [])[1] || "";
    nm = nm.replace(/,\s*\d{4}$/, "").trim().toLowerCase();
    const [rows] = await db.execute("SELECT id, carDetails, sold_at, sold_msg_id FROM ads WHERE status = 'sold' ORDER BY sold_at DESC LIMIT 2000");
    const already = rows.find((r) => Number(r.sold_msg_id) === Number(org.id));
    if (already) return { ad: already, again: true };
    const cand = rows.filter((r) => !r.sold_msg_id && (!nm || String(r.carDetails || "").trim().toLowerCase() === nm || String(r.carDetails || "").toLowerCase().startsWith(nm)));
    if (!cand.length) return { ad: null };
    const t = Number(org.date) * 1000;
    cand.sort((a, b) => Math.abs(new Date(a.sold_at || 0) - t) - Math.abs(new Date(b.sold_at || 0) - t));
    const best = cand[0];
    // Vaqti juda uzoq bo'lsa (6 soatdan ko'p) va nom bo'yicha yagona emas — tavakkal qilmaymiz
    if (best.sold_at && Math.abs(new Date(best.sold_at) - t) > 6 * 3600e3 && cand.length > 1) return { ad: null };
    await db.execute("UPDATE ads SET sold_msg_id = ?, sold_msg_kind = ?, sold_look = NULL WHERE id = ?", [org.id, msg.photo ? "photo" : "text", best.id]);
    return { ad: best };
  }
  // grammY middleware: faqat admin, faqat o'z kanalimizdan forward qilingan «Sotildi» xabarlari
  async function mw(ctx, next) {
    const msg = ctx.message;
    if (!msg || !ctx.from || ctx.from.id !== ADMIN_ID || ctx.chat.type !== "private") return next();
    const org = originOf(msg);
    if (!org || !isOurChannel(org.chat)) return next();
    const text = msg.text || msg.caption || "";
    if (!SOLD_RE.test(text) || /E'lon yopildi/.test(text)) return next();
    let r = null;
    try { r = await matchForward(msg); } catch (e) { console.error("Sotildi forward:", e.message); }
    if (r && r.ad) pending.found++; else pending.miss++;
    pending.chat = ctx.chat.id;
    clearTimeout(pending.timer);
    pending.timer = setTimeout(async () => {
      const f = pending.found, m = pending.miss; pending.found = 0; pending.miss = 0;
      const c = await counts();
      await bot.api.sendMessage(pending.chat, `📥 <b>«Sotildi» xabarlari tanildi:</b> ${f} ta` + (m ? `\n❔ ${m} tasiga mos e'lon topilmadi` : "") +
        `\n\nHozir yangilanishi kerak: <b>${c.todo}</b> ta. Boshlash: Avto-xabarlar → 🎉 Sotildi → «🔄 Eski xabarlarni yangilash».`, { parse_mode: "HTML" }).catch(() => {});
    }, 2500);
  }

  // Mini App va /sold-card/:id.jpg uchun
  const cardCache = new Map();
  async function cardJpeg(id) {
    const k = `${id}:${look()}`;
    if (cardCache.has(k)) return cardCache.get(k);
    const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ? AND status = 'sold'", [Number(id)]);
    if (!ad || img() === "0") return null;
    const buf = await image(ad);
    cardCache.set(k, buf); if (cardCache.size > 8) cardCache.delete(cardCache.keys().next().value); // RAM tejash
    return buf;
  }
  async function info() {
    return { img: img(), cap: cap(), imgStyles: SC.IMG_NAMES, capStyles: SC.CAP_NAMES, name: name(), running: !!job, progress, ...(await counts()) };
  }
  async function set(kind, k) {
    if (kind === "img" ? !SC.IMG_NAMES[k] : !SC.CAP_NAMES[k]) return false;
    await d.setBotSetting(kind === "img" ? "sold:img" : "sold:cap", k);
    return true;
  }
  return { ensureSchema, send, restyle, build, image, oldText, startBulk, stopBulk, counts, info, set, mw, cardJpeg, img, cap, name, running: () => !!job, matchForward };
}
module.exports = { createSoldPost };
