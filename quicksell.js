// =====================================================================
// ⚡ TEZ SOTISH: sotuvchi e'lonini avtosalonlarga yuboradi → salonlar narx taklif qiladi →
//   sotuvchi eng yaxshisini tanlaydi → raqamlar almashadi. So'rov 48 soat ochiq turadi.
//   Admin: auto:quick_sell (yoqish/o'chirish)
// =====================================================================
function createQuickSell(d) {
  const { db, bot, ADMIN_ID, InlineKeyboard, isAutoOn } = d;
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sp = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const log = (...a) => console.error("[tez-sotish]", ...a);
  const HOURS = 48;
  const on = () => isAutoOn("quick_sell");

  async function ensure() {
    for (const q of [
      `CREATE TABLE IF NOT EXISTS quick_sales (id INT AUTO_INCREMENT PRIMARY KEY, ad_id BIGINT, user_id BIGINT, status VARCHAR(10) DEFAULT 'open', sent INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, expires_at DATETIME, INDEX (ad_id), INDEX (user_id))`,
      `CREATE TABLE IF NOT EXISTS quick_offers (id INT AUTO_INCREMENT PRIMARY KEY, qs_id INT, dealer_id BIGINT, price INT, price_uzs BIGINT NULL, note VARCHAR(200) NULL,
        status VARCHAR(10) DEFAULT 'new', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY uq (qs_id, dealer_id))`,
    ]) await db.execute(q).catch((e) => log(e.message));
  }
  async function dealers(exceptId) {
    const [rows] = await db.execute("SELECT id, dealer_name, dealer_phone FROM users WHERE is_dealer = 1 AND COALESCE(dealer_paused, 0) <> 1 AND id <> ?", [exceptId]).catch(() => [[]]);
    return rows;
  }
  const priceLabel = (o) => (o.price_uzs ? `${sp(o.price_uzs)} so'm (≈ ${sp(o.price)}$)` : `${sp(o.price)}$`);

  // ---- Sotuvchi: so'rov ochish ----
  async function start(userId, adId) {
    if (!on()) return { ok: false, error: "Tez sotish xizmati vaqtincha o'chirilgan." };
    const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ? AND userId = ? AND status = 'active'", [adId, userId]);
    if (!ad) return { ok: false, error: "Faol e'lon topilmadi." };
    if (ad.deal_type === "rent") return { ok: false, error: "Tez sotish faqat sotuv e'lonlari uchun." };
    const [[open]] = await db.execute("SELECT id FROM quick_sales WHERE ad_id = ? AND status = 'open' AND expires_at > NOW()", [adId]);
    if (open) return { ok: true, id: open.id, already: true };
    const [[cnt]] = await db.execute("SELECT COUNT(*) c FROM quick_sales WHERE user_id = ? AND created_at >= NOW() - INTERVAL 7 DAY", [userId]);
    if (cnt && cnt.c >= 3) return { ok: false, error: "Haftasiga 3 martadan ko'p so'rov yuborib bo'lmaydi." };
    const list = await dealers(userId);
    if (!list.length) return { ok: false, error: "Hozircha faol avtosalon yo'q. Keyinroq urinib ko'ring." };
    const [ins] = await db.execute("INSERT INTO quick_sales (ad_id, user_id, status, expires_at) VALUES (?, ?, 'open', NOW() + INTERVAL 48 HOUR)", [adId, userId]);
    const qsId = ins.insertId;
    let market = null; try { market = d.marketOf ? await d.marketOf(ad) : null; } catch (e) {}
    const text = `⚡ <b>TEZ SOTISH — avtosalonlar uchun taklif</b>\n\n🚗 <b>${esc(ad.carDetails)}${ad.year ? ", " + esc(ad.year) : ""}</b>\n` +
      `🛣 ${esc(ad.probeg || "—")} km · ⚙️ ${esc(ad.transmission || "—")} · 🎨 ${esc(ad.color || "—")} · 🚩 ${esc(ad.region || "—")}\n` +
      `💰 Sotuvchi so'ragan narx: <b>${esc(d.priceTxt(ad))}</b>\n` + (market ? `📊 Bozor narxi: ~<b>${sp(market)}$</b>\n` : "") +
      `\n⏳ Taklif berish uchun ${HOURS} soat bor. Sotuvchi eng yaxshi taklifni tanlaydi — tanlansangiz, uning raqami sizga yuboriladi.`;
    const kb = new InlineKeyboard().url("💰 Narx taklif qilish", d.miniAppLink(`qs_${qsId}`)).row().url("👁 E'lonni ko'rish", d.miniAppLink(`ad_${adId}`));
    let sent = 0;
    for (const dl of list) {
      try {
        const ph = String(ad.photoId || "").split(",")[0];
        if (ph) await bot.api.sendPhoto(Number(dl.id), ph, { caption: text, parse_mode: "HTML", reply_markup: kb });
        else await bot.api.sendMessage(Number(dl.id), text, { parse_mode: "HTML", reply_markup: kb });
        sent++;
      } catch (e) {}
      await new Promise((r) => setTimeout(r, 60));
    }
    await db.execute("UPDATE quick_sales SET sent = ? WHERE id = ?", [sent, qsId]).catch(() => {});
    bot.api.sendMessage(ADMIN_ID, `⚡ <b>Tez sotish so'rovi:</b> #${adId} ${esc(ad.carDetails)} — ${sent} ta salonga yuborildi.`, { parse_mode: "HTML" }).catch(() => {});
    return { ok: true, id: qsId, sent };
  }

  // ---- Salon: narx taklif qilish ----
  async function offer(dealerId, qsId, raw, currency, note) {
    if (!on()) return { ok: false, error: "Xizmat vaqtincha o'chirilgan." };
    const [[u]] = await db.execute("SELECT is_dealer, dealer_paused, dealer_name FROM users WHERE id = ?", [dealerId]);
    if (!u || Number(u.is_dealer) !== 1 || Number(u.dealer_paused) === 1) return { ok: false, error: "Taklif berish faqat tasdiqlangan avtosalonlar uchun." };
    const [[q]] = await db.execute("SELECT * FROM quick_sales WHERE id = ?", [qsId]);
    if (!q || q.status !== "open" || new Date(q.expires_at) < new Date()) return { ok: false, error: "Bu so'rov yopilgan." };
    if (Number(q.user_id) === dealerId) return { ok: false, error: "Bu o'zingizning e'loningiz." };
    const p = d.parsePrice(String(raw || ""), currency === "UZS" ? "UZS" : "USD");
    if (!p || p.error) return { ok: false, error: (p && p.error ? String(p.error).replace(/<[^>]+>/g, "") : "Narxni to'g'ri yozing.") };
    const usd = Number(p.value);
    await db.execute("INSERT INTO quick_offers (qs_id, dealer_id, price, price_uzs, note, status) VALUES (?, ?, ?, ?, ?, 'new') ON DUPLICATE KEY UPDATE price = VALUES(price), price_uzs = VALUES(price_uzs), note = VALUES(note), created_at = NOW()",
      [qsId, dealerId, usd, p.uzs || null, String(note || "").slice(0, 200) || null]);
    const [[o]] = await db.execute("SELECT * FROM quick_offers WHERE qs_id = ? AND dealer_id = ?", [qsId, dealerId]);
    const [[ad]] = await db.execute("SELECT id, carDetails, year, price, price_uzs FROM ads WHERE id = ?", [q.ad_id]);
    const kb = new InlineKeyboard().text("✅ Shu taklifni tanlash", `qs_acc:${o.id}`).row().url("📋 Barcha takliflar", d.miniAppLink(`qsm_${q.ad_id}`));
    bot.api.sendMessage(Number(q.user_id), `⚡ <b>Yangi taklif!</b>\n\n🏢 <b>${esc(u.dealer_name || "Avtosalon")}</b> sizning <b>${esc(ad ? ad.carDetails : "")}</b> mashinangiz uchun:\n💰 <b>${priceLabel(o)}</b>` +
      (o.note ? `\n💬 ${esc(o.note)}` : "") + `\n\n<i>Siz so'ragan: ${esc(ad ? d.priceTxt(ad) : "")}. Boshqa takliflarni ham kuting yoki hozir tanlang.</i>`, { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
    return { ok: true, offerId: o.id };
  }

  // ---- Sotuvchi: taklifni tanlash → raqamlar almashadi ----
  async function accept(userId, offerId) {
    const [[o]] = await db.execute("SELECT o.*, q.user_id, q.ad_id, q.status AS qstatus FROM quick_offers o JOIN quick_sales q ON q.id = o.qs_id WHERE o.id = ?", [offerId]);
    if (!o || Number(o.user_id) !== userId) return { ok: false, error: "Taklif topilmadi." };
    if (o.qstatus !== "open") return { ok: false, error: "Bu so'rov bo'yicha taklif allaqachon tanlangan." };
    await db.execute("UPDATE quick_sales SET status = 'done' WHERE id = ?", [o.qs_id]);
    await db.execute("UPDATE quick_offers SET status = IF(id = ?, 'won', 'lost') WHERE qs_id = ?", [offerId, o.qs_id]);
    const [[dl]] = await db.execute("SELECT id, dealer_name, dealer_phone, username FROM users WHERE id = ?", [o.dealer_id]);
    const [[ad]] = await db.execute("SELECT id, carDetails, year, phone FROM ads WHERE id = ?", [o.ad_id]);
    const car = `${esc(ad.carDetails)}${ad.year ? ", " + esc(ad.year) : ""}`;
    await bot.api.sendMessage(Number(o.dealer_id), `🎉 <b>Taklifingiz tanlandi!</b>\n\n🚗 ${car} (#${ad.id})\n💰 ${priceLabel(o)}\n\n📞 Sotuvchi: <code>+${esc(ad.phone)}</code> — <a href="tg://user?id=${userId}">yozish</a>\n<i>Mashinani ko'rib, hujjatlarni tekshirib kelishing.</i>`, { parse_mode: "HTML" }).catch(() => {});
    const [losers] = await db.execute("SELECT dealer_id FROM quick_offers WHERE qs_id = ? AND status = 'lost'", [o.qs_id]);
    for (const l of losers) bot.api.sendMessage(Number(l.dealer_id), `ℹ️ ${car} bo'yicha sotuvchi boshqa taklifni tanladi. Rahmat!`).catch(() => {});
    bot.api.sendMessage(ADMIN_ID, `⚡ <b>Tez sotish:</b> #${ad.id} ${car} — ${esc(dl ? dl.dealer_name : "")} taklifi tanlandi (${priceLabel(o)}).`, { parse_mode: "HTML" }).catch(() => {});
    return { ok: true, dealer: { name: dl ? dl.dealer_name : "", phone: dl ? dl.dealer_phone : "", username: dl ? dl.username : "" }, price: priceLabel(o) };
  }
  bot.callbackQuery(/^qs_acc:(\d+)$/, async (ctx) => {
    const r = await accept(ctx.from.id, Number(ctx.match[1])).catch((e) => ({ ok: false, error: e.message }));
    await ctx.answerCallbackQuery({ text: r.ok ? "✅ Tanlandi!" : r.error, show_alert: !r.ok }).catch(() => {});
    if (r.ok) await ctx.reply(`✅ <b>${esc(r.dealer.name)}</b> taklifi tanlandi: <b>${esc(r.price)}</b>\n📞 Salon raqami: <code>${esc(r.dealer.phone || "")}</code>${r.dealer.username ? " · " + esc(r.dealer.username) : ""}\n\nSalon siz bilan bog'lanadi. ⚠️ <i>Pulni mashina va hujjatlar topshirilganda oling.</i>`, { parse_mode: "HTML" }).catch(() => {});
  });

  // ---- Ma'lumot (ilova uchun) ----
  async function forSeller(userId, adId) {
    const [[q]] = await db.execute("SELECT * FROM quick_sales WHERE ad_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1", [adId, userId]);
    if (!q) return { ok: true, on: on(), request: null };
    const [offers] = await db.execute("SELECT o.id, o.price, o.price_uzs, o.note, o.status, o.created_at, u.dealer_name FROM quick_offers o LEFT JOIN users u ON u.id = o.dealer_id WHERE o.qs_id = ? ORDER BY o.price DESC", [q.id]);
    const open = q.status === "open" && new Date(q.expires_at) > new Date();
    return { ok: true, on: on(), request: { id: q.id, status: open ? "open" : q.status === "done" ? "done" : "expired", sent: q.sent, expiresAt: q.expires_at },
      offers: offers.map((o) => ({ id: o.id, dealer: o.dealer_name || "Avtosalon", price: Number(o.price), priceUzs: o.price_uzs ? Number(o.price_uzs) : null, label: priceLabel(o), note: o.note || "", status: o.status })) };
  }
  async function forDealer(dealerId, qsId) {
    const [[q]] = await db.execute("SELECT * FROM quick_sales WHERE id = ?", [qsId]);
    if (!q) return { ok: false, error: "So'rov topilmadi." };
    const [[mine]] = await db.execute("SELECT * FROM quick_offers WHERE qs_id = ? AND dealer_id = ?", [qsId, dealerId]);
    const [[c]] = await db.execute("SELECT COUNT(*) c FROM quick_offers WHERE qs_id = ?", [qsId]);
    const open = q.status === "open" && new Date(q.expires_at) > new Date();
    return { ok: true, adId: Number(q.ad_id), open, expiresAt: q.expires_at, offers: Number(c.c) || 0,
      mine: mine ? { price: Number(mine.price), priceUzs: mine.price_uzs ? Number(mine.price_uzs) : null, label: priceLabel(mine), note: mine.note || "", status: mine.status } : null };
  }
  // Muddati o'tgan so'rovlar: sotuvchiga natija
  async function tick() {
    const [rows] = await db.execute("SELECT q.*, a.carDetails FROM quick_sales q LEFT JOIN ads a ON a.id = q.ad_id WHERE q.status = 'open' AND q.expires_at <= NOW() LIMIT 20").catch(() => [[]]);
    for (const q of rows) {
      await db.execute("UPDATE quick_sales SET status = 'expired' WHERE id = ?", [q.id]).catch(() => {});
      const [[c]] = await db.execute("SELECT COUNT(*) c, MAX(price) mx FROM quick_offers WHERE qs_id = ?", [q.id]).catch(() => [[{ c: 0 }]]);
      bot.api.sendMessage(Number(q.user_id), c.c ? `⏳ <b>${esc(q.carDetails)}</b> bo'yicha tez sotish muddati tugadi. ${c.c} ta taklif keldi (eng yuqorisi ${sp(c.mx)}$), lekin siz tanlamadingiz. Yana so'rov yuborishingiz mumkin.` : `⏳ <b>${esc(q.carDetails)}</b> bo'yicha salonlardan taklif kelmadi. Narxni biroz tushirib, yana urinib ko'ring.`, { parse_mode: "HTML" }).catch(() => {});
    }
  }
  function startTimer() { setInterval(() => tick().catch(() => {}), 10 * 60 * 1000).unref(); }
  return { ensure, start, offer, accept, forSeller, forDealer, tick, startTimer, on, HOURS };
}
module.exports = { createQuickSell };
