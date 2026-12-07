// =====================================================================
// 🎁 DO'STNI TAKLIF QILISH: N ta do'st → e'longa D kunlik bepul VIP
//   Do'st hisoblanishi uchun: havola orqali BIRINCHI MARTA botga kirgan bo'lishi, kanalga obuna bo'lishi
//   va botni bloklamagan bo'lishi kerak. Bonus olayotganda hammasi qaytadan tekshiriladi (taklif qilgan ham obuna bo'lishi shart).
//   Admin: yoqish/o'chirish (auto:referral), do'stlar soni (ref:need), VIP kunlari (ref:days)
// =====================================================================
function createReferral(d) {
  const { db, bot, ADMIN_ID, CHANNEL_ID, InlineKeyboard, isAutoOn, getSetting, setSetting } = d;
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const log = (...a) => console.error("[referal]", ...a);
  const clampInt = (v, lo, hi, def) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= lo && n <= hi ? n : def; };
  const need = () => clampInt(getSetting("ref:need"), 1, 50, 3);
  const days = () => clampInt(getSetting("ref:days"), 1, 30, 3);
  const on = () => isAutoOn("referral");
  const channelUrl = () => `https://t.me/${String(CHANNEL_ID).replace("@", "")}`;
  let botName = null;
  async function botUsername() { if (!botName) botName = d.botUsername ? await d.botUsername() : (await bot.api.getMe()).username; return botName; }
  async function link(uid) { return `https://t.me/${await botUsername()}?start=ref_${uid}`; }

  async function ensure() {
    await db.execute(`CREATE TABLE IF NOT EXISTS referrals (invitee_id BIGINT PRIMARY KEY, referrer_id BIGINT NOT NULL, status VARCHAR(10) DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, ok_at DATETIME NULL, used_at DATETIME NULL, INDEX (referrer_id, status))`).catch((e) => log("jadval:", e.message));
  }
  async function isMember(uid) {
    try { const m = await bot.api.getChatMember(CHANNEL_ID, uid); return ["creator", "administrator", "member"].includes(m.status); } catch (e) { return false; }
  }
  async function botAlive(uid) { // botni bloklamaganmi
    try { await bot.api.sendChatAction(uid, "typing"); return true; } catch (e) { return !/blocked|deactivated|not found|chat not found/i.test(e.description || e.message || ""); }
  }
  const progressBar = (n, N) => "🟩".repeat(Math.min(n, N)) + "⬜️".repeat(Math.max(N - n, 0));

  // ---- Tushuntiruv matni (bot va ilova uchun bir xil) ----
  function rulesText() {
    const N = need(), D = days();
    return `🎁 <b>${N} TA DO'STINGIZNI TAKLIF QILING — ${D} KUN BEPUL VIP!</b>\n\n` +
      `<b>VIP nima beradi?</b>\n` +
      `⭐️ E'loningiz kanalda yangi post bo'lib qayta chiqadi va tepada qadaladi\n` +
      `⭐️ Postda «VIP» belgisi — xaridorlar birinchi bo'lib ko'radi\n` +
      `⭐️ Ilovada (Telegram ichida) e'lonlar orasida yuqorida turadi\n\n` +
      `<b>Qanday ishlaydi?</b>\n` +
      `1️⃣ Pastdagi <b>«📤 Do'stlarga yuborish»</b> tugmasi bilan shaxsiy havolangizni do'stlaringizga, guruhlarga yuboring\n` +
      `2️⃣ Do'stingiz havola orqali botga kiradi va <b>kanalimizga obuna bo'ladi</b>\n` +
      `3️⃣ ${N} ta do'stingiz shartni bajargach, <b>«🎁 VIP olish»</b> tugmasi chiqadi — e'loningizni tanlaysiz va ${D} kunlik VIP darhol yoqiladi\n\n` +
      `<b>⚠️ Shartlar:</b>\n` +
      `• Do'stingiz botga <b>birinchi marta</b> sizning havolangiz orqali kirgan bo'lishi kerak\n` +
      `• Do'stingiz <b>kanalga ham, botga ham</b> obuna bo'lib turishi kerak (botni bloklamagan)\n` +
      `• Siz ham kanalga obuna bo'lishingiz kerak\n` +
      `• Bonus olinayotganda hammasi qayta tekshiriladi — chiqib ketganlar hisobdan o'chadi\n` +
      `• Soxta akkauntlar aniqlansa, bonus berilmaydi\n` +
      `• Bonusni faol (kanalda turgan) e'loningizga ishlatasiz. E'loningiz bo'lmasa — bonus saqlanib turadi`;
  }

  // ---- Holat ----
  async function info(uid) {
    const [rows] = await db.execute("SELECT status, COUNT(*) c FROM referrals WHERE referrer_id = ? GROUP BY status", [uid]).catch(() => [[]]);
    const by = {}; rows.forEach((r) => (by[r.status] = Number(r.c)));
    const ok = by.ok || 0, pending = by.pending || 0, used = by.used || 0;
    const N = need();
    const l = await link(uid);
    const share = `🚗 Mashina sotish va sotib olish uchun qulay Avto-Bozor!\n\n💸 E'lon berish — BEPUL\n🔍 Bozor narxi, arzon mashinalar, ijara\n📲 Hammasi Telegram ichida, hech narsa yuklab olinmaydi\n\n👇 Kirib ko'ring:\n${l}`;
    return { ok: true, on: on(), need: N, days: days(), done: ok, pending, used, rewards: Math.floor(ok / N), left: N - (ok % N), link: l,
      shareUrl: `https://t.me/share/url?url=${encodeURIComponent(l)}&text=${encodeURIComponent(share.replace("\n\n👇 Kirib ko'ring:\n" + l, ""))}`, rules: rulesText() };
  }
  function infoText(i) {
    const cur = i.rewards ? i.need : i.done % i.need;
    return rulesText() + `\n\n📊 <b>SIZNING NATIJANGIZ:</b>\n${progressBar(cur, i.need)}  <b>${cur}/${i.need}</b>\n` +
      `✅ Shartni bajargan do'stlar: <b>${i.done} ta</b>\n⏳ Kanalga obuna bo'lishi kutilmoqda: <b>${i.pending} ta</b>\n` +
      (i.rewards ? `🎁 Olinmagan VIP bonuslar: <b>${i.rewards} ta</b>\n` : `🎯 Bonusgacha yana: <b>${i.left} ta</b> do'st\n`) +
      `\n👇 <b>Shaxsiy havolangiz:</b>\n<code>${esc(i.link)}</code>`;
  }
  async function menuKb(i) {
    const kb = new InlineKeyboard().url("📤 Do'stlarga yuborish", i.shareUrl).row();
    if (i.rewards) kb.text(`🎁 VIP olish (${i.days} kun)`, "ref_claim").row();
    kb.text("🔄 Yangilash", "ref_menu");
    return kb;
  }
  async function showMenu(ctx, edit = false) {
    if (!on()) return ctx.reply("🎁 Do'st taklif qilish aksiyasi hozircha to'xtatilgan.");
    const i = await info(ctx.from.id);
    const opt = { parse_mode: "HTML", reply_markup: await menuKb(i), link_preview_options: { is_disabled: true } };
    if (edit) return ctx.editMessageText(infoText(i), opt).catch(() => {});
    return ctx.reply(infoText(i), opt);
  }

  // ---- /start ref_X ----
  async function onStart(ctx, payload, isNewUser) {
    if (!on() || !payload || !/^ref_\d+$/.test(payload)) return false;
    const refId = Number(payload.slice(4)), me = ctx.from.id;
    if (!isNewUser || refId === me) return false;
    const [ins] = await db.execute("INSERT IGNORE INTO referrals (invitee_id, referrer_id) VALUES (?, ?)", [me, refId]).catch(() => [{ affectedRows: 0 }]);
    if (!ins.affectedRows) return false;
    await db.execute("UPDATE users SET referred_by = ? WHERE id = ?", [refId, me]).catch(() => {});
    const member = await isMember(me);
    if (member) await qualify(me);
    else {
      await ctx.reply(`👋 <b>Xush kelibsiz!</b> Sizni do'stingiz taklif qildi.\n\nBotdan to'liq foydalanish uchun <b>kanalimizga obuna bo'ling</b> — u yerda har kuni yangi va arzon mashinalar chiqadi.`, {
        parse_mode: "HTML", reply_markup: new InlineKeyboard().url("📢 Kanalga obuna bo'lish", channelUrl()).row().text("✅ Obuna bo'ldim", "ref_chk"),
      }).catch(() => {});
      bot.api.sendMessage(refId, `👤 <b>Havolangiz orqali yangi do'stingiz botga kirdi!</b>\n⏳ U kanalga obuna bo'lgach hisobingizga qo'shiladi.`, { parse_mode: "HTML" }).catch(() => {});
    }
    return true;
  }
  // Do'st shartni bajardi → taklif qilganga xabar
  async function qualify(uid) {
    const [[r]] = await db.execute("SELECT * FROM referrals WHERE invitee_id = ?", [uid]).catch(() => [[null]]);
    if (!r || r.status !== "pending") return false;
    await db.execute("UPDATE referrals SET status = 'ok', ok_at = NOW() WHERE invitee_id = ? AND status = 'pending'", [uid]);
    await db.execute("UPDATE users SET referral_count = referral_count + 1, is_referral_counted = 1 WHERE id = ?", [r.referrer_id]).catch(() => {});
    if (!on()) return true;
    const i = await info(r.referrer_id);
    const t = i.rewards
      ? `🎉 <b>Tabriklaymiz!</b> ${i.need} ta do'stingiz shartni bajardi.\n\n🎁 Endi e'loningizga <b>${i.days} kunlik bepul VIP</b> olishingiz mumkin — pastdagi tugmani bosing.`
      : `✅ <b>Do'stingiz kanalga obuna bo'ldi!</b>\n${progressBar(i.done % i.need, i.need)}  <b>${i.done % i.need}/${i.need}</b>\nBepul VIP gacha yana <b>${i.left} ta</b> do'st qoldi.`;
    const kb = new InlineKeyboard(); if (i.rewards) kb.text(`🎁 VIP olish (${i.days} kun)`, "ref_claim"); else kb.url("📤 Yana taklif qilish", i.shareUrl);
    bot.api.sendMessage(r.referrer_id, t, { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
    return true;
  }
  // Kanalga qo'shilish hodisasi (index.js dagi chat_member)
  async function onChannelJoin(uid) { try { await qualify(uid); } catch (e) { log("join:", e.message); } }

  bot.callbackQuery("ref_chk", async (ctx) => {
    if (await isMember(ctx.from.id)) {
      await qualify(ctx.from.id);
      await ctx.answerCallbackQuery({ text: "✅ Rahmat! Obuna tasdiqlandi." }).catch(() => {});
      await ctx.editMessageText("✅ <b>Obuna tasdiqlandi!</b> Endi botning barcha imkoniyatlaridan foydalanishingiz mumkin. 👇 Pastdagi menyudan tanlang.", { parse_mode: "HTML" }).catch(() => {});
    } else await ctx.answerCallbackQuery({ text: "❗️ Hali kanalga obuna bo'lmadingiz. Avval «Kanalga obuna bo'lish» ni bosing.", show_alert: true }).catch(() => {});
  });
  bot.callbackQuery("ref_menu", async (ctx) => { await ctx.answerCallbackQuery().catch(() => {}); await showMenu(ctx, true); });

  // ---- 🎁 Bonusni olish: hammasi qayta tekshiriladi ----
  async function verify(uid) {
    if (!(await isMember(uid))) return { ok: false, error: "Bonus olish uchun avval kanalimizga obuna bo'ling." };
    const [rows] = await db.execute("SELECT invitee_id FROM referrals WHERE referrer_id = ? AND status = 'ok' ORDER BY ok_at LIMIT 200", [uid]);
    const good = [], gone = [];
    for (const r of rows) {
      const id = Number(r.invitee_id);
      if ((await isMember(id)) && (await botAlive(id))) good.push(id); else gone.push(id);
    }
    if (gone.length) await db.execute(`UPDATE referrals SET status = 'left' WHERE invitee_id IN (${gone.map(() => "?").join(",")})`, gone).catch(() => {});
    return { ok: true, good, gone };
  }
  async function claim(uid, adId) {
    if (!on()) return { ok: false, error: "Aksiya hozircha to'xtatilgan." };
    const N = need(), D = days();
    const v = await verify(uid);
    if (!v.ok) return v;
    if (v.good.length < N) return { ok: false, error: `Shartni bajargan do'stlar ${v.good.length} ta (kerak: ${N} ta).${v.gone.length ? ` ${v.gone.length} tasi kanaldan yoki botdan chiqib ketgani uchun hisobdan olindi.` : ""}` };
    const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ? AND userId = ? AND status = 'active'", [adId, uid]);
    if (!ad) return { ok: false, error: "Faol e'lon topilmadi." };
    const use = v.good.slice(0, N);
    await db.execute(`UPDATE referrals SET status = 'used', used_at = NOW() WHERE invitee_id IN (${use.map(() => "?").join(",")}) AND status = 'ok'`, use);
    await d.activatePromo(ad, "vip", D);
    bot.api.sendMessage(ADMIN_ID, `🎁 <b>Referal bonus:</b> <a href="tg://user?id=${uid}">foydalanuvchi</a> ${N} ta do'st uchun #${ad.id} e'longa ${D} kunlik VIP oldi.`, { parse_mode: "HTML" }).catch(() => {});
    return { ok: true, adId: ad.id, days: D };
  }
  bot.callbackQuery("ref_claim", async (ctx) => {
    await ctx.answerCallbackQuery({ text: "⏳ Do'stlaringiz obunasi tekshirilmoqda..." }).catch(() => {});
    const v = await verify(ctx.from.id);
    if (!v.ok) return ctx.reply("❗️ " + v.error, { reply_markup: new InlineKeyboard().url("📢 Kanalga obuna bo'lish", channelUrl()) });
    if (v.good.length < need()) return ctx.reply(`❗️ Shartni bajargan do'stlar ${v.good.length} ta (kerak: ${need()} ta).${v.gone.length ? `\n${v.gone.length} tasi kanaldan yoki botdan chiqib ketgani uchun hisobdan olindi.` : ""}`);
    const [ads] = await db.execute("SELECT id, carDetails, year FROM ads WHERE userId = ? AND status = 'active' ORDER BY id DESC LIMIT 10", [ctx.from.id]);
    if (!ads.length) return ctx.reply("📭 Sizda kanalda turgan e'lon yo'q. Avval e'lon bering — bonusingiz saqlanib turadi.");
    const kb = new InlineKeyboard();
    ads.forEach((a) => kb.text(`🚗 ${a.carDetails}${a.year ? " " + a.year : ""} (#${a.id})`, `ref_use:${a.id}`).row());
    await ctx.reply(`🎁 <b>Qaysi e'loningizga ${days()} kunlik VIP yoqamiz?</b>`, { parse_mode: "HTML", reply_markup: kb });
  });
  bot.callbackQuery(/^ref_use:(\d+)$/, async (ctx) => {
    const r = await claim(ctx.from.id, Number(ctx.match[1])).catch((e) => ({ ok: false, error: e.message }));
    await ctx.answerCallbackQuery({ text: r.ok ? "✅ VIP yoqildi!" : r.error, show_alert: !r.ok }).catch(() => {});
    if (r.ok) await ctx.editMessageText(`🎉 <b>Tayyor!</b> #${r.adId} e'loningizga <b>${r.days} kunlik VIP</b> yoqildi — kanalda yangi post bo'lib chiqdi va qadaldi.\n\nYana do'st taklif qilib, keyingi bonusni oling! 🎁`, { parse_mode: "HTML" }).catch(() => {});
  });

  // ---- Admin: /referal [son] [kun] ----
  bot.command("referal", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return;
    const [a, b] = String(ctx.match || "").trim().split(/\s+/);
    if (a) {
      const n = clampInt(a, 1, 50, null), k = b ? clampInt(b, 1, 30, null) : days();
      if (!n || !k) return ctx.reply("❗️ Masalan: /referal 3 3 — 3 ta do'st uchun 3 kunlik VIP (do'st 1–50, kun 1–30).");
      await setSetting("ref:need", String(n)); await setSetting("ref:days", String(k));
    }
    const [[s]] = await db.execute("SELECT COUNT(*) total, SUM(status='ok') ok, SUM(status='pending') pending, SUM(status='used') used, SUM(status='left') gone FROM referrals").catch(() => [[{}]]);
    await ctx.reply(`🎁 <b>Do'st taklif qilish</b> — ${on() ? "🟢 yoqilgan" : "🔴 o'chirilgan"}\n\n` +
      `👥 Kerakli do'stlar: <b>${need()} ta</b>\n⭐️ Bonus: <b>${days()} kunlik VIP</b>\n\n📊 Jami taklif: ${s.total || 0} · ✅ ${s.ok || 0} · ⏳ ${s.pending || 0} · 🎁 ishlatilgan ${s.used || 0} · 🚪 chiqib ketgan ${s.gone || 0}\n\n` +
      `<i>O'zgartirish: /referal SON KUN (masalan: /referal 5 7). Yoqish/o'chirish — admin panel, «Avto-xabarlar» → Tizim.</i>`, { parse_mode: "HTML" });
  });
  async function setConfig({ need: n, days: k }) {
    if (n != null) { const v = clampInt(n, 1, 50, null); if (!v) return { ok: false, error: "Do'stlar soni 1–50" }; await setSetting("ref:need", String(v)); }
    if (k != null) { const v = clampInt(k, 1, 30, null); if (!v) return { ok: false, error: "VIP kunlari 1–30" }; await setSetting("ref:days", String(v)); }
    return { ok: true, need: need(), days: days() };
  }
  async function stats() {
    const [[s]] = await db.execute("SELECT COUNT(*) total, SUM(status='ok') ok, SUM(status='pending') pending, SUM(status='used') used, SUM(status='left') gone FROM referrals").catch(() => [[{}]]);
    return { total: Number(s.total) || 0, ok: Number(s.ok) || 0, pending: Number(s.pending) || 0, used: Number(s.used) || 0, gone: Number(s.gone) || 0 };
  }
  return { ensure, onStart, onChannelJoin, qualify, info, infoText, showMenu, claim, verify, need, days, on, setConfig, stats, rulesText };
}
module.exports = { createReferral };
