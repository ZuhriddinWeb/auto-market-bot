// =====================================================================
// 🔑 IJARA: avtomobil, yuk mashinasi va maxsus texnika ijarasi
//   ads.deal_type = 'rent', ads.rent_json — shartlar (JSON), ads.rent_status — 'free' | 'busy', ads.rent_from — bo'sh bo'ladigan sana
//   ads.price (dollarda) — 1 kunlik narx ekvivalenti (saralash va filtr uchun), ads.price_uzs — asosiy narx (so'mda kiritilgan bo'lsa)
// Admin paneldan: rent (asosiy), rent_requests (ijaraga so'rov), rent_digest (kanalda «bo'sh mashinalar»), rent_remind (egasiga eslatma)
// =====================================================================
const PERIODS = { day: ["kun", "Kunlik"], hour: ["soat", "Soatlik"], shift: ["smena", "Smena (8 soat)"], trip: ["reys", "Reys"], week: ["hafta", "Haftalik"], month: ["oy", "Oylik"] };
const PER_DAY = { day: 1, hour: 8, shift: 1, trip: 1, week: 1 / 7, month: 1 / 30 };
const DRIVER = { no: "Haydovchisiz", yes: "Haydovchi bilan", both: "Haydovchili yoki haydovchisiz" };
const AREA = { city: "Faqat shahar ichida", region: "Viloyat ichida", uz: "O'zbekiston bo'ylab" };
const FUEL = { full: "To'la bak beriladi — to'la qaytariladi", included: "Yoqilg'i narxga kiradi", renter: "Yoqilg'i ijarachidan" };
const DELIVERY = { no: "", free: "Manzilga bepul yetkazib beriladi", paid: "Manzilga yetkazib berish (pullik)" };
const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const sp = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function parseRent(ad) {
  if (!ad || !ad.rent_json) return null;
  if (typeof ad.rent_json === "object") return ad.rent_json;
  try { return JSON.parse(ad.rent_json); } catch (e) { return null; }
}
const isRent = (ad) => !!ad && ad.deal_type === "rent";
function mainPeriod(r) { return r && r.prices ? Object.keys(PERIODS).find((k) => r.prices[k] > 0) || null : null; }

// 🔴 «Doimiy band»: muddatsiz band — o'zi bo'shamaydi, haftalik eslatma ham kelmaydi (egasi o'zi «Bo'sh» qiladi)
const PERM = "2099-12-31";
const ymd0 = (v) => { if (!v) return null; const t = new Date(v); return isNaN(t) ? null : t.toISOString().slice(0, 10); };
// (vaqt mintaqasidan qat'i nazar: 2099-yilgi sana = doimiy)
const isPerm = (ad) => { if (!ad || ad.rent_status !== "busy" || !ad.rent_from) return false; const t = new Date(ad.rent_from); return String(ad.rent_from).startsWith("2099") || (!isNaN(t) && t.getUTCFullYear() >= 2099); };
// 📵 Band paytida raqam yashiriladi (admin o'chirib qo'yishi mumkin: «rent_hide_phone»)
const hidePhone = (ad, on = true) => on && !!ad && ad.deal_type === "rent" && ad.rent_status === "busy";
function createRent({ CUR, hidePhoneOn = () => true }) {
  const money = (n, cur, short = true) => (cur === "USD" ? `${sp(n)}$` : CUR.fmtUzs(n, short));
  // Foydalanuvchi kiritgan shartlarni tekshirib, toza ob'ektga aylantirish
  function normalize(input, cat = "car") {
    const i = input || {};
    const cur = i.cur === "USD" ? "USD" : "UZS";
    const prices = {};
    for (const k of Object.keys(PERIODS)) {
      let v = i.prices && i.prices[k];
      if (v == null || v === "") continue;
      v = String(v).toLowerCase();
      let n = parseFloat(v.replace(/\s/g, "").replace(",", ".").replace(/[^\d.]/g, ""));
      if (/mln|млн/.test(v)) n *= 1e6; else if (/ming|минг|k\b/.test(v)) n *= 1e3;
      if (cur === "UZS" && n > 0 && n < 1000) n *= 1000; // «350» → 350 ming so'm
      n = Math.round(n);
      if (!(n > 0)) continue;
      const usd = cur === "USD" ? n : n / CUR.rate();
      if (usd < 1 || usd > 100000) return { error: `${PERIODS[k][1]} narx noto'g'ri.` };
      prices[k] = cur === "UZS" ? Math.round(n / 1000) * 1000 : n;
    }
    if (!Object.keys(prices).length) return { error: "Kamida bitta ijara narxini kiriting (kunlik, oylik...)." };
    const r = { cur, prices };
    r.driver = DRIVER[i.driver] ? i.driver : (cat === "car" ? "no" : "yes");
    const dep = parseFloat(String(i.deposit == null ? "" : i.deposit).replace(/\s/g, "").replace(/[^\d.]/g, ""));
    r.deposit = dep > 0 ? Math.round(cur === "UZS" && dep < 1000 ? dep * 1e6 : dep) : 0; // «2» → 2 mln so'm
    const md = parseInt(i.minDays, 10); r.minDays = md > 0 && md < 366 ? md : 0;
    r.area = AREA[i.area] ? i.area : "";
    const req = i.req || {};
    r.req = { license: !!req.license, exp: Math.min(Math.max(parseInt(req.exp, 10) || 0, 0), 30), age: Math.min(Math.max(parseInt(req.age, 10) || 0, 0), 70), passport: !!req.passport };
    r.fuel = FUEL[i.fuel] ? i.fuel : "";
    const km = parseInt(String(i.km || "").replace(/\D/g, ""), 10); r.km = km > 0 ? km : 0;
    const kx = parseFloat(String(i.kmExtra || "").replace(/\s/g, "").replace(/[^\d.]/g, "")); r.kmExtra = r.km && kx > 0 ? Math.round(kx) : 0;
    r.insurance = !!i.insurance;
    r.delivery = DELIVERY[i.delivery] !== undefined && i.delivery ? i.delivery : "no";
    r.loader = cat === "truck" ? !!i.loader : false;
    r.operator = cat === "special" ? !!i.operator : false;
    return { rent: r };
  }
  // ads.price (dollarda, 1 kunlik ekvivalent) va ads.price_uzs (asosiy narx, so'mda bo'lsa)
  function priceFields(r) {
    const k = mainPeriod(r);
    const v = r.prices[k], f = PER_DAY[k] || 1;
    const usdDay = Math.max(1, Math.round((r.cur === "USD" ? v : v / CUR.rate()) * f));
    return { price: String(usdDay), price_uzs: r.cur === "UZS" ? v : null };
  }
  // Qisqa: «600 ming so'm/kun»
  function short(ad) {
    const r = parseRent(ad); const k = mainPeriod(r);
    if (!k) return "";
    return `${money(r.prices[k], r.cur)}/${PERIODS[k][0]}`;
  }
  function priceLines(r) { return Object.keys(PERIODS).filter((k) => r.prices[k] > 0).map((k) => `${money(r.prices[k], r.cur, false)} / ${PERIODS[k][0]}`); }
  function reqText(r) {
    const q = r.req || {}, out = [];
    if (q.license) out.push(q.exp ? `prava, kamida ${q.exp} yil staj` : "prava (haydovchilik guvohnomasi)");
    else if (q.exp) out.push(`kamida ${q.exp} yil staj`);
    if (q.age) out.push(`${q.age} yoshdan`);
    if (q.passport) out.push("pasport");
    return out.join(" · ");
  }
  // Shartlar ro'yxati (kanal, ilova, bot uchun bir xil)
  function conditions(r) {
    const out = [];
    const rq = reqText(r); if (rq) out.push(["🪪", "Talab: " + rq]);
    if (r.fuel) out.push(["⛽", FUEL[r.fuel]]);
    if (r.km) out.push(["🛣", `Kuniga ${sp(r.km)} km gacha${r.kmExtra ? `, ortig'i ${money(r.kmExtra, r.cur, false)}/km` : ""}`]);
    else out.push(["🛣", "Masofa cheklanmagan"]);
    if (r.insurance) out.push(["🛡", "Sug'urta bor"]);
    if (r.delivery && r.delivery !== "no") out.push(["🚚", DELIVERY[r.delivery]]);
    if (r.loader) out.push(["💪", "Yuklovchi bilan"]);
    if (r.operator) out.push(["👷", "Operator bilan"]);
    return out;
  }
  const dateLabel = (d) => { const t = new Date(d); return isNaN(t) ? "" : `${t.getDate()}-${UZ_MONTHS[t.getMonth()]}`; };
  function statusText(ad) {
    if (ad.rent_status === "busy") {
      if (isPerm(ad)) return "🔴 Band (doimiy)";
      if (ad.rent_from && new Date(ad.rent_from) > new Date()) return `🔴 Band · ${dateLabel(ad.rent_from)}dan bo'sh`;
      return "🔴 Band";
    }
    return "🟢 Hozir bo'sh";
  }
  // Kanal posti (barcha ko'rinishlarda bir xil — ijara uchun maxsus)
  function caption(ad, o) {
    const r = parseRent(ad) || { prices: {}, cur: "UZS" };
    const cat = o.cat || "car";
    let c = o.head || "";
    // Band bo'lsa — «IJARAGA BERILDI» (sotilgandagi «SOTILDI» kabi); bo'sh bo'lsa — «IJARAGA BERILADI · 🟢 Hozir bo'sh»
    if (ad.rent_status === "busy") {
      const back = !isPerm(ad) && ad.rent_from && new Date(ad.rent_from) > new Date() ? ` · 📅 ${dateLabel(ad.rent_from)}dan bo'sh` : "";
      c += `🔑 <b>IJARAGA BERILDI</b> · 🔴 Band${back}\n`;
    } else c += `🔑 <b>IJARAGA BERILADI</b> · ${statusText(ad)}\n`;
    if (cat !== "car") c += `${o.catEmoji} <b>${esc(o.catName).toUpperCase()}</b>\n`;
    c += `<b>${esc(ad.carDetails)}${ad.year ? `, ${esc(ad.year)}` : ""}</b>\n`;
    const top = priceLines(r).map((l) => `💰 ${l}`);
    const dep = `🔒 Zalog: ${r.deposit ? money(r.deposit, r.cur) : "zalogsiz"}${r.minDays ? ` · 📅 Eng kam: ${r.minDays} kun` : ""}`;
    const drv = `🧑‍✈️ ${DRIVER[r.driver] || "Haydovchisiz"}${r.area ? ` · 🗺 ${AREA[r.area]}` : ""}`;
    c += `<blockquote>${[...top, dep, drv].map(esc).join("\n")}</blockquote>`;
    const specs = [o.mileage && o.mileage !== "—" ? `${cat === "special" ? "⏱" : "🛣"} ${o.mileage}` : "", o.capacity ? `🏋️ ${o.capacity}` : "", ad.transmission && ad.transmission !== "Ko'rsatilmagan" ? `⚙️ ${ad.transmission}` : "", ad.fuel && ad.fuel !== "Ko'rsatilmagan" ? `⛽ ${ad.fuel}` : "", ad.color && ad.color !== "Ko'rsatilmagan" ? `🎨 ${ad.color}` : ""].filter(Boolean);
    if (specs.length) c += esc(specs.join(" · ")) + "\n";
    const cond = conditions(r);
    if (cond.length) c += `<blockquote expandable>📋 <b>Shartlar:</b>\n${cond.map(([e, t]) => `${e} ${esc(t)}`).join("\n")}</blockquote>`;
    if (hidePhone(ad, hidePhoneOn())) c += `📵 <i>Mashina band — raqam bo'shaganda ko'rinadi${isPerm(ad) ? "" : ". Keyingi sanaga «Ijaraga so'rov» yuboring"}</i>\n`;
    else c += `📞 <code>${esc(o.phone)}</code>\n`;
    c += `${["#ijara", o.catTag, o.modelTag, o.regionTag].filter(Boolean).join(" ")}\n`;
    if (ad.id) c += `🆔 ID: ${ad.id}\n`;
    c += `\n⚠️ <i>Mashinani ko'rmasdan oldindan to'lov qilmang. Ijara shartnomasini tuzing!</i>\n👉 <a href="${o.invite}">Kanalga obuna bo'lish</a>`;
    return c;
  }
  // Admin/moderatsiya va bot uchun oddiy matn
  function plain(ad) {
    const r = parseRent(ad); if (!r) return "";
    const lines = [`🔑 <b>Ijara:</b> ${priceLines(r).map(esc).join(" · ")}`, `🔒 Zalog: ${r.deposit ? money(r.deposit, r.cur) : "zalogsiz"}${r.minDays ? ` · eng kam ${r.minDays} kun` : ""}`, `🧑‍✈️ ${DRIVER[r.driver]}${r.area ? ` · ${AREA[r.area]}` : ""}`];
    conditions(r).forEach(([e, t]) => lines.push(`${e} ${esc(t)}`));
    return lines.join("\n");
  }
  // Ilova uchun (ad sahifasi, karta)
  function view(ad) {
    const r = parseRent(ad); if (!r) return null;
    return { cur: r.cur, prices: r.prices, main: mainPeriod(r), short: short(ad), lines: priceLines(r), driver: r.driver, driverText: DRIVER[r.driver], deposit: r.deposit, depositText: r.deposit ? money(r.deposit, r.cur) : "zalogsiz", minDays: r.minDays, area: r.area, areaText: AREA[r.area] || "", conditions: conditions(r).map(([e, t]) => e + " " + t), status: ad.rent_status || "free", statusText: statusText(ad), from: isPerm(ad) ? null : ad.rent_from || null, perm: isPerm(ad), raw: r };
  }
  return { normalize, priceFields, short, priceLines, conditions, caption, plain, view, statusText, parse: parseRent, mainPeriod, money };
}

module.exports = { createRent, PERM, isPerm, hidePhone, PERIODS, PER_DAY, DRIVER, AREA, FUEL, DELIVERY, isRent, parseRent, mainPeriod };

// =====================================================================
// 🔑 IJARA XIZMATLARI: holat (bo'sh/band), ijaraga so'rov, eslatma, kanalda kunlik ro'yxat, bozor narxi
// =====================================================================
function createRentService(d) {
  const { db, bot, ADMIN_ID, CHANNEL_ID, InlineKeyboard, isAutoOn, getSetting, setSetting, RENT } = d;
  const esc2 = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const log = (...a) => console.error("[ijara]", ...a);
  const tz = (t) => new Date(t.getTime() + 5 * 3600 * 1000); // Toshkent
  const dayStr = (t) => tz(t).toISOString().slice(0, 10);
  const userLink = (u) => (u.username ? `@${esc2(String(u.username).replace(/^@/, ""))}` : `<a href="tg://user?id=${u.id}">${esc2(u.first_name || "Foydalanuvchi")}</a>`);
  async function getAd(id) { const [[a]] = await db.execute("SELECT * FROM ads WHERE id = ?", [id]); return a || null; }
  async function getUser(id) { try { const [[u]] = await db.execute("SELECT id, first_name, username FROM users WHERE id = ?", [id]); return u || { id }; } catch (e) { return { id }; } }
  const ymd = (v) => { if (!v) return null; const t = new Date(v); return isNaN(t) ? null : t.toISOString().slice(0, 10); };

  // ---- 🟢/🔴 holat ----
  async function setStatus(adId, userId, status, from = null) {
    const ad = await getAd(adId);
    if (!ad || ad.deal_type !== "rent") return { ok: false, error: "Ijara e'loni topilmadi" };
    if (userId !== ADMIN_ID && Number(ad.userId) !== Number(userId)) return { ok: false, error: "Bu e'lon sizniki emas" };
    const st = status === "busy" || status === "perm" ? "busy" : "free";
    const f = status === "perm" ? PERM : st === "busy" ? ymd(from) : null;
    await db.execute("UPDATE ads SET rent_status = ?, rent_from = ?, rent_remind_at = NOW() WHERE id = ?", [st, f, adId]);
    ad.rent_status = st; ad.rent_from = f;
    if (ad.status === "active" && ad.channelMsgId) await d.refreshPost(ad).catch((e) => log("post:", e.message));
    return { ok: true, status: st, from: f === PERM ? null : f, perm: f === PERM, text: RENT.statusText(ad) };
  }
  const statusKb = (id) => new InlineKeyboard().text("🟢 Bo'sh", `rs:free:${id}`).text("🔴 Band", `rs:busy:${id}`).row().text("🔴 1 haftaga band", `rs:b7:${id}`).text("🔴 1 oyga band", `rs:b30:${id}`).row().text("🔴 Doimiy band (o'zim bo'shataman)", `rs:perm:${id}`);
  bot.callbackQuery(/^rs:(free|busy|b7|b30|perm):(\d+)$/, async (ctx) => {
    const [, k, id] = ctx.match;
    const from = k === "b7" ? new Date(Date.now() + 7 * 864e5) : k === "b30" ? new Date(Date.now() + 30 * 864e5) : null;
    const r = await setStatus(Number(id), ctx.from.id, k === "free" ? "free" : k === "perm" ? "perm" : "busy", from).catch((e) => ({ ok: false, error: e.message }));
    await ctx.answerCallbackQuery({ text: r.ok ? `Saqlandi: ${r.text}` : r.error, show_alert: !r.ok }).catch(() => {});
    if (r.ok) await ctx.editMessageText(`✅ E'lon #${id} holati: <b>${r.text}</b>\n<i>Kanaldagi post ham yangilandi.</i>`, { parse_mode: "HTML", reply_markup: statusKb(id) }).catch(() => {});
  });

  // ---- 📩 Ijaraga so'rov ----
  async function createRequest({ adId, user, startDate, days, phone, note }) {
    if (!isAutoOn("rent_requests")) return { ok: false, error: "So'rovlar vaqtincha o'chirilgan" };
    const ad = await getAd(adId);
    if (!ad || ad.deal_type !== "rent" || ad.status !== "active") return { ok: false, error: "E'lon faol emas" };
    if (Number(ad.userId) === Number(user.id)) return { ok: false, error: "Bu o'zingizning e'loningiz" };
    if (isPerm(ad)) return { ok: false, error: "Mashina hozircha doimiy band — egasi bo'shatganda kanalda «🟢 Bo'sh» bo'ladi" };
    const r = RENT.parse(ad) || {};
    const n = Math.max(1, Math.min(365, parseInt(days, 10) || 1));
    if (r.minDays && n < r.minDays) return { ok: false, error: `Eng kam muddat — ${r.minDays} kun` };
    const sd = ymd(startDate) || ymd(new Date());
    if (calOn()) { // 📅 tanlangan kunlar band bo'lmasin
      const busy = await busyDays(adId, sd, n);
      const want = rangeDays(sd, n).filter((x) => busy.includes(x));
      if (want.length) return { ok: false, error: `Bu kunlar band: ${want.slice(0, 5).map((x) => x.slice(5).split("-").reverse().join(".")).join(", ")}${want.length > 5 ? "..." : ""}. Boshqa sanani tanlang.` };
    }
    const [[dup]] = await db.execute("SELECT COUNT(*) c FROM rent_requests WHERE ad_id = ? AND user_id = ? AND created_at >= NOW() - INTERVAL 1 DAY", [adId, user.id]);
    if (dup && dup.c >= 2) return { ok: false, error: "Bu e'longa bugun so'rov yuborgansiz — egasining javobini kuting" };
    const tel = String(phone || "").replace(/[^\d+]/g, "").slice(0, 16);
    const txtNote = String(note || "").slice(0, 300);
    const [ins] = await db.execute("INSERT INTO rent_requests (ad_id, user_id, owner_id, start_date, days, note, status) VALUES (?, ?, ?, ?, ?, ?, 'pending')", [adId, user.id, ad.userId, sd, n, [tel, txtNote].filter(Boolean).join(" | ") || null]);
    const calc = calcCost(ad, n);
    const kb = new InlineKeyboard().text("✅ Roziman", `rr_ok:${ins.insertId}`).text("❌ Rad etish", `rr_no:${ins.insertId}`).row().text("🔴 Mashina band", `rr_busy:${ins.insertId}`);
    const t = `🔑 <b>Yangi ijara so'rovi!</b>\n\n🚘 ${esc2(ad.carDetails)}${ad.year ? `, ${esc2(ad.year)}` : ""} (#${ad.id})\n📅 <b>${esc2(sd)}</b> dan, <b>${n} kun</b>\n` +
      (calc ? `💰 Hisob: ${esc2(calc.text)}\n` : "") + (txtNote ? `💬 ${esc2(txtNote)}\n` : "") +
      `\n👤 So'rovchi: ${esc2(user.first_name || "")}\n\n<i>«Roziman» bossangiz — ikkalangizga bir-biringizning raqami yuboriladi.</i>`;
    try { await bot.api.sendMessage(Number(ad.userId), t, { parse_mode: "HTML", reply_markup: kb }); }
    catch (e) { await db.execute("UPDATE rent_requests SET status = 'failed' WHERE id = ?", [ins.insertId]).catch(() => {}); return { ok: false, error: "Egasiga yetkazib bo'lmadi — e'londagi raqamga qo'ng'iroq qiling" }; }
    return { ok: true, id: ins.insertId };
  }
  bot.callbackQuery(/^rr_(ok|no|busy):(\d+)$/, async (ctx) => {
    const [, act, id] = ctx.match;
    const [[q]] = await db.execute("SELECT * FROM rent_requests WHERE id = ?", [id]);
    if (!q || Number(q.owner_id) !== ctx.from.id) return ctx.answerCallbackQuery({ text: "So'rov topilmadi" }).catch(() => {});
    if (q.status !== "pending") return ctx.answerCallbackQuery({ text: "Bu so'rovga javob berilgan" }).catch(() => {});
    const ad = await getAd(q.ad_id);
    const renter = await getUser(q.user_id), owner = await getUser(q.owner_id);
    const car = `${esc2(ad ? ad.carDetails : "")}${ad && ad.year ? `, ${esc2(ad.year)}` : ""}`;
    const st = act === "ok" ? "accepted" : "declined";
    await db.execute("UPDATE rent_requests SET status = ? WHERE id = ?", [st, id]);
    await ctx.answerCallbackQuery({ text: act === "ok" ? "✅ Raqamlar almashildi" : "So'rov rad etildi" }).catch(() => {});
    const [tel, ...rest] = String(q.note || "").split(" | ");
    const renterPhone = /^\+?\d{7,}$/.test(tel || "") ? tel : "";
    if (act === "ok") {
      if (calOn() && ad) { for (const day of rangeDays(q.start_date, Number(q.days) || 1)) await db.execute("INSERT IGNORE INTO rent_days (ad_id, day, src) VALUES (?, ?, 'request')", [ad.id, day]).catch(() => {}); await syncToday(ad).catch(() => {}); }
      await ctx.editMessageText(`${ctx.callbackQuery.message.text ? esc2(ctx.callbackQuery.message.text.split("\n\n«")[0]) : ""}\n\n✅ <b>Rozi bo'ldingiz.</b> Ijarachi: ${userLink(renter)}${renterPhone ? ` · 📞 <code>${esc2(renterPhone)}</code>` : ""}\n⚠️ <i>Shartnoma tuzing, hujjatlarni tekshiring.</i>`, { parse_mode: "HTML" }).catch(() => {});
      await bot.api.sendMessage(Number(q.user_id), `✅ <b>Ijara so'rovingiz qabul qilindi!</b>\n\n🚘 ${car}\n📅 ${esc2(ymd(q.start_date))} dan, ${q.days} kun\n\n👤 Egasi: ${userLink(owner)}\n📞 <code>${esc2(ad ? ad.phone : "")}</code>\n\n⚠️ <i>Mashinani ko'rmasdan oldindan to'lov qilmang. Ijara shartnomasini tuzing!</i>`, { parse_mode: "HTML" }).catch(() => {});
    } else {
      await ctx.editMessageText(`❌ So'rov rad etildi (#${q.ad_id}).`).catch(() => {});
      await bot.api.sendMessage(Number(q.user_id), `😔 <b>Afsus, ${car} bu sanalarga berilmaydi.</b>\nBoshqa ijara e'lonlarini ko'ring: bozorda «🔑 Ijara».`, { parse_mode: "HTML" }).catch(() => {});
      if (act === "busy" && ad) await setStatus(ad.id, ctx.from.id, "busy", null).catch(() => {});
    }
    void rest;
  });

  // ---- 🧮 Kalkulyator: n kunlik eng arzon hisob ----
  function calcCost(ad, n) {
    const r = RENT.parse(ad); if (!r || !r.prices) return null;
    const p = r.prices, opts = [];
    if (p.day) opts.push(p.day * n);
    if (p.week) opts.push(Math.ceil(n / 7) * p.week, Math.floor(n / 7) * p.week + (n % 7) * (p.day || p.week / 7));
    if (p.month) opts.push(Math.ceil(n / 30) * p.month, Math.floor(n / 30) * p.month + (n % 30) * (p.day || p.month / 30));
    if (p.shift && !p.day) opts.push(p.shift * n);
    const best = opts.filter((x) => x > 0);
    if (!best.length) return null;
    const total = Math.round(Math.min(...best));
    return { total, deposit: r.deposit || 0, cur: r.cur, text: `${n} kunga: ${RENT.money(total, r.cur, false)}${r.deposit ? ` + zalog ${RENT.money(r.deposit, r.cur)}` : ""}` };
  }

  // ---- 📊 Ijara bozor narxi (shu model, 1 kunlik, dollarda) ----
  async function market(ad) {
    if (!ad || !ad.model_id) return null;
    const [rows] = await db.execute("SELECT price FROM ads WHERE deal_type = 'rent' AND model_id = ? AND status IN ('active','sold') AND created_at >= NOW() - INTERVAL 180 DAY AND id <> ? LIMIT 200", [ad.model_id, ad.id || 0]);
    const v = rows.map((r) => Number(r.price)).filter((x) => x > 0).sort((a, b) => a - b);
    if (v.length < 3) return null;
    const med = v[Math.floor(v.length / 2)];
    return { median: med, count: v.length, diff: Math.round(((Number(ad.price) - med) / med) * 100) };
  }
  // Moderatsiya uchun ogohlantirish: ijara narxi juda past (firibgarlik belgisi)
  const FLOOR = { car: 8, truck: 15, special: 25 }; // 1 kun, $
  async function warnings(ad) {
    if (!ad || ad.deal_type !== "rent") return [];
    const out = [], usd = Number(ad.price) || 0;
    if (usd > 0 && usd < (FLOOR[ad.category || "car"] || 8)) out.push(`ijara narxi juda past (~${Math.round(usd)}$/kun) — tekshiring`);
    const m = await market(ad).catch(() => null);
    if (m && m.diff < -45) out.push(`ijara narxi bozordan ${-m.diff}% past — tekshiring`);
    return out;
  }

  // ---- 🔔 Eslatma: haftada bir «hali bo'shmi?» ----
  async function remindTick() {
    if (!isAutoOn("rent_remind")) return 0;
    const [rows] = await db.execute("SELECT id, userId, carDetails, year, rent_status, rent_from FROM ads WHERE deal_type = 'rent' AND status = 'active' AND (rent_remind_at IS NULL OR rent_remind_at < NOW() - INTERVAL 7 DAY) AND created_at < NOW() - INTERVAL 6 DAY AND NOT (COALESCE(rent_status,'free') = 'busy' AND rent_from >= '2099-01-01') LIMIT 30"); // doimiy band — eslatma yo'q
    let n = 0;
    for (const a of rows) {
      await db.execute("UPDATE ads SET rent_remind_at = NOW() WHERE id = ?", [a.id]).catch(() => {});
      try {
        await bot.api.sendMessage(Number(a.userId), `🔑 <b>${esc2(a.carDetails)}${a.year ? `, ${esc2(a.year)}` : ""}</b> (#${a.id})\n\nMashinangiz hozir bo'shmi? Hozirgi holat: <b>${RENT.statusText(a)}</b>\n<i>To'g'ri holat — ko'proq so'rov va kamroq bekor qo'ng'iroq.</i>`, { parse_mode: "HTML", reply_markup: statusKb(a.id) });
        n++;
      } catch (e) {}
    }
    return n;
  }
  // Muddati o'tgan «band» → avtomatik «bo'sh»
  async function autoFree() {
    const [rows] = await db.execute("SELECT * FROM ads WHERE deal_type = 'rent' AND status = 'active' AND rent_status = 'busy' AND rent_from IS NOT NULL AND rent_from <= CURDATE() LIMIT 20");
    for (const a of rows) {
      await db.execute("UPDATE ads SET rent_status = 'free', rent_from = NULL WHERE id = ?", [a.id]).catch(() => {});
      a.rent_status = "free"; a.rent_from = null;
      if (a.channelMsgId) await d.refreshPost(a).catch(() => {});
    }
    return rows.length;
  }

  // ---- 📣 Kanalda: «Bugun ijaraga bo'sh mashinalar» (kuniga 2 marta) ----
  async function buildDigest() {
    const [rows] = await db.execute("SELECT * FROM ads WHERE deal_type = 'rent' AND status = 'active' AND COALESCE(rent_status, 'free') = 'free' AND channelMsgId IS NOT NULL ORDER BY id DESC LIMIT 40");
    if (!rows.length) return null;
    const ch = String(CHANNEL_ID).replace("@", "");
    const groups = { car: [], truck: [], special: [] };
    rows.forEach((a) => (groups[a.category] || groups.car).push(a));
    const head = { car: "🚗 Yengil", truck: "🚚 Yuk mashinalari", special: "🚜 Maxsus texnika" };
    let t = `🔑 <b>Bugun ijaraga bo'sh mashinalar</b>\n<i>${rows.length} ta e'lon · narx — asosiy muddat uchun</i>\n`;
    for (const k of ["car", "truck", "special"]) {
      const g = groups[k].slice(0, 12); if (!g.length) continue;
      t += `\n<b>${head[k]}</b>\n` + g.map((a) => `• <a href="https://t.me/${ch}/${a.channelMsgId}">${esc2(a.carDetails)}${a.year ? ` ${esc2(a.year)}` : ""}</a> — ${esc2(RENT.short(a))}${a.region ? ` · ${esc2(a.region)}` : ""}`).join("\n") + "\n";
    }
    t += `\n⚠️ <i>Oldindan to'lov qilmang, shartnoma tuzing.</i>\n#ijara`;
    const kb = new InlineKeyboard().url("🔑 Barcha ijara e'lonlari", d.miniAppLink("rent")).row().url("➕ Ijaraga berish", d.sellUrl());
    return { text: t, kb };
  }
  async function postDigest(chatId = CHANNEL_ID) {
    const p = await buildDigest();
    if (!p) return { ok: false, error: "Hozir bo'sh ijara e'loni yo'q" };
    await bot.api.sendMessage(chatId, p.text, { parse_mode: "HTML", reply_markup: p.kb, link_preview_options: { is_disabled: true } });
    return { ok: true };
  }
  const SLOTS = [[9, 0], [18, 30]];
  let ticking = false;
  async function tick(now = new Date()) {
    if (ticking) return; ticking = true;
    try {
      const t = tz(now), h = t.getUTCHours(), mi = t.getUTCMinutes(), day = dayStr(now);
      for (const [sh, sm] of SLOTS) {
        if (h !== sh || mi < sm || mi >= sm + 30) continue;
        const k = `rent:digest:${sh}`;
        if (getSetting(k) === day) continue;
        await setSetting(k, day);
        if (isAutoOn("rent") && isAutoOn("rent_digest")) { const r = await postDigest().catch((e) => ({ ok: false, error: e.message })); if (!r.ok) log("digest:", r.error); }
      }
      if (h === 11 && mi < 10 && getSetting("rent:remind:day") !== day) { await setSetting("rent:remind:day", day); await remindTick(); }
      if (mi % 30 === 0) { await autoFree(); await calTick(); }
    } catch (e) { log("taymer:", e.message); }
    finally { ticking = false; }
  }
  function start() { setInterval(() => tick().catch(() => {}), 60 * 1000).unref(); }

  // ---- 📅 Ijara kalendari: band kunlar (rent_days) ----
  async function ensureCal() {
    await db.execute("CREATE TABLE IF NOT EXISTS rent_days (ad_id BIGINT NOT NULL, day DATE NOT NULL, src VARCHAR(8) DEFAULT 'owner', PRIMARY KEY (ad_id, day))").catch((e) => log("kalendar:", e.message));
  }
  const calOn = () => isAutoOn("rent") && isAutoOn("rent_calendar");
  async function busyDays(adId, from = new Date(), n = 92) {
    const f = ymd(from), t = ymd(new Date(new Date(from).getTime() + n * 864e5));
    const [rows] = await db.execute("SELECT day FROM rent_days WHERE ad_id = ? AND day BETWEEN ? AND ? ORDER BY day", [adId, f, t]).catch(() => [[]]);
    return rows.map((r) => ymd(r.day));
  }
  const rangeDays = (start, n) => Array.from({ length: n }, (_, i) => ymd(new Date(new Date(start).getTime() + i * 864e5)));
  async function setDays(adId, userId, days, busy) {
    const ad = await getAd(adId);
    if (!ad || ad.deal_type !== "rent") return { ok: false, error: "Ijara e'loni topilmadi" };
    if (userId !== ADMIN_ID && Number(ad.userId) !== Number(userId)) return { ok: false, error: "Bu e'lon sizniki emas" };
    const today = ymd(new Date());
    const list = [...new Set((days || []).map(ymd).filter((x) => x && x >= today))].slice(0, 120);
    for (const day of list) {
      if (busy) await db.execute("INSERT IGNORE INTO rent_days (ad_id, day, src) VALUES (?, ?, 'owner')", [adId, day]);
      else await db.execute("DELETE FROM rent_days WHERE ad_id = ? AND day = ?", [adId, day]);
    }
    await syncToday(ad);
    return { ok: true, days: await busyDays(adId) };
  }
  // Bugun band bo'lsa — holat «🔴 Band» (keyingi bo'sh kungacha), aks holda «🟢 Bo'sh»
  async function syncToday(ad) {
    if (!calOn()) return;
    if (isPerm(ad)) return; // 🔴 doimiy band — kalendar holatni o'zgartirmaydi
    const days = await busyDays(ad.id);
    const today = ymd(new Date());
    let st = "free", from = null;
    if (days[0] === today) { st = "busy"; let t = new Date(today); while (days.includes(ymd(t))) t = new Date(t.getTime() + 864e5); from = ymd(t); }
    if ((ad.rent_status || "free") !== st || ymd(ad.rent_from) !== from) {
      await db.execute("UPDATE ads SET rent_status = ?, rent_from = ? WHERE id = ?", [st, from, ad.id]).catch(() => {});
      ad.rent_status = st; ad.rent_from = from;
      if (ad.status === "active" && ad.channelMsgId) await d.refreshPost(ad).catch(() => {});
    }
  }
  async function calTick() {
    if (!calOn()) return;
    const [rows] = await db.execute("SELECT DISTINCT a.* FROM ads a JOIN rent_days r ON r.ad_id = a.id WHERE a.deal_type = 'rent' AND a.status = 'active' AND r.day >= CURDATE() - INTERVAL 1 DAY LIMIT 100").catch(() => [[]]);
    for (const a of rows) await syncToday(a).catch(() => {});
  }

  return { ensureCal, busyDays, setDays, syncToday, calTick, rangeDays, calOn, setStatus, statusKb, createRequest, calcCost, market, warnings, remindTick, autoFree, buildDigest, postDigest, tick, start, SLOTS };
}
module.exports.createRentService = createRentService;
