// =====================================================================
// 📅 XIZMATLAR: TANLASH → JAMI SUMMA → BRON / SO'ROV (2-bosqich)
//   Mijoz kerakli xizmatlarni belgilaydi, mashina turini tanlaydi — jami summa server tomonda hisoblanadi.
//   Tur bo'yicha uch xil oqim:
//     slot — kun va soat tanlab joy band qilish (servis, diagnostika, kuzov, shina, moyka, gaz)
//     now  — 🆘 hozir chaqirish (evakuator): qayerdan → qayerga
//     ask  — «Bormi?» / so'rov qoldirish (ehtiyot qismlar, sug'urta, hujjat)
//   Egasi botda «✅ Qabul / ❌ Rad / 🕐 Boshqa vaqt» bosadi; mijozga tasdiq va 1 soat oldin eslatma boradi.
//   Pul joyida to'lanadi (oldindan to'lov — Payme/Click ulangach).
//   Admin: auto:svc_booking (bron va so'rovlar), auto:svc_cartype (mashina turi bo'yicha narx)
// =====================================================================
const CARS = [
  { id: "car", name: "Yengil" },
  { id: "suv", name: "Krossover" },
  { id: "van", name: "Minivan" },
  { id: "truck", name: "Yuk" },
];
const KIND = { service: "slot", diag: "slot", body: "slot", tires: "slot", wash: "slot", gas: "slot", tow: "now", parts: "ask", insure: "ask", docs: "ask" };
const TZ_MIN = 5 * 60; // O'zbekiston vaqti (UTC+5, yozgi vaqt yo'q)
const DAY_NAMES = ["", "Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];

function createSvcBook(d) {
  const { db, bot, ADMIN_ID, InlineKeyboard, isAutoOn } = d;
  const appLink = d.appLink || (() => null);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const clean = (s, n) => String(s == null ? "" : s).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
  const toInt = (v, def = 0) => { const n = parseInt(String(v ?? "").replace(/[^\d-]/g, ""), 10); return Number.isFinite(n) ? n : def; };
  const spaced = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const on = () => isAutoOn("services_dir") && isAutoOn("svc_booking");
  const carsOn = () => isAutoOn("services_dir") && isAutoOn("svc_cartype");
  const kindOf = (cat) => KIND[cat] || "ask";
  const carName = (id) => (CARS.find((c) => c.id === id) || {}).name || "";

  // ---------- ⏰ Vaqt (Toshkent) ----------
  const nowLocal = () => new Date(Date.now() + TZ_MIN * 60000); // UTC getter'lari bilan o'qiladi
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (t) => `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  const toMin = (hm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || "")); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const toHM = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const dayValid = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) && !isNaN(Date.parse(s + "T00:00:00Z"));
  const weekday = (day) => { const w = new Date(day + "T00:00:00Z").getUTCDay(); return w === 0 ? 7 : w; }; // 1=Du … 7=Ya
  const utcOf = (day, hm) => Date.parse(day + "T00:00:00Z") + (toMin(hm) - TZ_MIN) * 60000;
  const dayLabel = (day) => { const [y, m, dd] = day.split("-"); return `${DAY_NAMES[weekday(day)]}, ${dd}.${m}`; };

  // ---------- ⚙️ Egasining bron sozlamalari ----------
  function cfgOf(r) {
    const days = String(r.book_days || "1,2,3,4,5,6").split(",").map(Number).filter((x) => x >= 1 && x <= 7);
    const lunch = /^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(String(r.book_lunch || ""));
    return {
      on: r.book_on == null ? true : Number(r.book_on) === 1,
      days: days.length ? days : [1, 2, 3, 4, 5, 6],
      from: toMin(r.book_from) != null ? r.book_from : "09:00",
      to: toMin(r.book_to) != null ? r.book_to : "19:00",
      step: [15, 20, 30, 45, 60, 90, 120].includes(Number(r.book_step)) ? Number(r.book_step) : 30,
      cap: Math.max(1, Math.min(20, toInt(r.book_cap, 1))),
      lunch: lunch ? `${lunch[1]}-${lunch[2]}` : "",
      ahead: Math.max(1, Math.min(30, toInt(r.book_ahead, 7))),
    };
  }
  async function ensure() {
    for (const q of [
      "ALTER TABLE service_items ADD COLUMN prices VARCHAR(160) NULL",
      "ALTER TABLE service_items ADD COLUMN dur SMALLINT DEFAULT 0",
      "ALTER TABLE services ADD COLUMN book_on TINYINT DEFAULT 1",
      "ALTER TABLE services ADD COLUMN book_days VARCHAR(20) NULL",
      "ALTER TABLE services ADD COLUMN book_from CHAR(5) NULL",
      "ALTER TABLE services ADD COLUMN book_to CHAR(5) NULL",
      "ALTER TABLE services ADD COLUMN book_step SMALLINT NULL",
      "ALTER TABLE services ADD COLUMN book_cap SMALLINT NULL",
      "ALTER TABLE services ADD COLUMN book_lunch VARCHAR(12) NULL",
      "ALTER TABLE services ADD COLUMN book_ahead SMALLINT NULL",
      `CREATE TABLE IF NOT EXISTS service_bookings (id INT AUTO_INCREMENT PRIMARY KEY, service_id INT NOT NULL, user_id BIGINT NOT NULL, user_name VARCHAR(80) NULL,
        phone VARCHAR(40), kind VARCHAR(5), day CHAR(10) NULL, time CHAR(5) NULL, dur SMALLINT DEFAULT 30, car VARCHAR(6) NULL, items TEXT NULL,
        total INT DEFAULT 0, total_from TINYINT DEFAULT 0, note VARCHAR(300) NULL, addr_from VARCHAR(160) NULL, addr_to VARCHAR(160) NULL,
        status VARCHAR(8) DEFAULT 'pending', alt_time CHAR(5) NULL, alt_day CHAR(10) NULL, reply VARCHAR(200) NULL, reminded TINYINT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX (service_id, day), INDEX (user_id))`,
    ]) await db.execute(q).catch(() => {});
  }

  // ---------- 💰 Narx: mashina turi bo'yicha ----------
  function parsePrices(s) {
    if (!s) return null;
    let o; try { o = typeof s === "string" ? JSON.parse(s) : s; } catch (e) { return null; }
    const out = {}; let any = false;
    for (const c of CARS) { const v = toInt(o && o[c.id], 0); if (v > 0) { out[c.id] = Math.min(1000000000, v); any = true; } }
    return any ? out : null;
  }
  const priceFor = (it, car) => { const P = carsOn() ? parsePrices(it.prices) : null; return P && car && P[car] ? P[car] : Number(it.price) || 0; };
  // Jami summa (server hisoblaydi — mijoz yuborgan narxga ishonilmaydi)
  function totalOf(items, car) {
    let total = 0, from = false, unknown = false, dur = 0;
    for (const it of items) { const p = priceFor(it, car); if (!p) unknown = true; total += p; if (Number(it.price_from) === 1) from = true; dur += Number(it.dur) || 0; }
    return { total, from: from || unknown, unknown, dur };
  }

  // ---------- 🕐 Bo'sh vaqtlar ----------
  async function busyOf(sid, day) {
    const [rows] = await db.execute("SELECT time, dur, alt_time, alt_day, status, day FROM service_bookings WHERE service_id = ? AND (day = ? OR alt_day = ?) AND status IN ('pending','ok','alt')", [sid, day, day]).catch(() => [[]]);
    return rows.map((b) => (b.status === "alt" && b.alt_day === day ? { t: toMin(b.alt_time), dur: Number(b.dur) || 30 } : b.day === day && b.status !== "alt" ? { t: toMin(b.time), dur: Number(b.dur) || 30 } : null)).filter((x) => x && x.t != null);
  }
  async function slots(r, day, dur) {
    const c = cfgOf(r);
    if (!dayValid(day)) return { error: "Kun noto'g'ri." };
    const today = ymd(nowLocal());
    const maxDay = ymd(new Date(nowLocal().getTime() + c.ahead * 86400000));
    if (day < today || day > maxDay) return { error: "Bu kunga bron qilib bo'lmaydi." };
    if (!c.days.includes(weekday(day))) return { closed: true, list: [] };
    dur = Math.max(c.step, Math.min(600, dur || c.step));
    const from = toMin(c.from), to = toMin(c.to);
    const [l1, l2] = c.lunch ? c.lunch.split("-").map(toMin) : [null, null];
    const nowMin = day === today ? nowLocal().getUTCHours() * 60 + nowLocal().getUTCMinutes() + 15 : -1;
    const busy = await busyOf(r.id, day);
    const list = [];
    for (let t = from; t + dur <= to; t += c.step) {
      if (l1 != null && t < l2 && t + dur > l1) continue;
      if (t < nowMin) continue;
      const n = busy.filter((b) => t < b.t + b.dur && b.t < t + dur).length;
      list.push({ t: toHM(t), free: n < c.cap });
    }
    return { list, dur };
  }
  // Kunlar ro'yxati (bugundan «ahead» kungacha)
  function daysOf(r) {
    const c = cfgOf(r), out = [], base = nowLocal();
    for (let i = 0; i <= c.ahead; i++) { const day = ymd(new Date(base.getTime() + i * 86400000)); out.push({ day, wd: DAY_NAMES[weekday(day)], d: Number(day.slice(8)), open: c.days.includes(weekday(day)) }); }
    return out;
  }

  async function getService(id) { const [[r]] = await db.execute("SELECT * FROM services WHERE id = ?", [id]).catch(() => [[null]]); return r || null; }
  // Xizmat sahifasi uchun: bron qilish mumkinmi va qanday
  function bookInfo(r) {
    if (!on()) return null;
    const c = cfgOf(r);
    if (!r.user_id || !c.on) return null; // egasi biriktirilmagan yoki bron o'chiq — faqat qo'ng'iroq
    return { kind: kindOf(r.cat), step: c.step, hours: `${c.from}–${c.to}` };
  }
  async function slotsApi(id, day, itemIds, user) {
    const r = await getService(id); if (!r) return { ok: false, error: "Topilmadi" };
    const S = d.services; if (!S || !S.visible(r)) return { ok: false, error: "Xizmat hozir mavjud emas." };
    if (!bookInfo(r)) return { ok: false, error: "Bu xizmatda onlayn bron yo'q — qo'ng'iroq qiling." };
    const items = await pickItems(id, itemIds);
    const dur = items.reduce((a, x) => a + (Number(x.dur) || 0), 0);
    const days = daysOf(r);
    day = dayValid(day) ? day : (days.find((x) => x.open) || days[0]).day;
    const s = await slots(r, day, dur);
    if (s.error) return { ok: false, error: s.error };
    const [[last]] = await db.execute("SELECT phone FROM service_bookings WHERE user_id = ? ORDER BY id DESC LIMIT 1", [user.id]).catch(() => [[null]]);
    return { ok: true, day, days, closed: !!s.closed, slots: s.list, dur: s.dur || cfgOf(r).step, lastPhone: last ? last.phone : null };
  }
  async function pickItems(sid, ids) {
    ids = (Array.isArray(ids) ? ids : String(ids || "").split(",")).map((x) => toInt(x, 0)).filter((x) => x > 0).slice(0, 40);
    if (!ids.length) return [];
    const [rows] = await db.execute(`SELECT * FROM service_items WHERE service_id = ? AND hidden = 0 AND id IN (${ids.map(() => "?").join(",")}) ORDER BY sort, id`, [sid, ...ids]).catch(() => [[]]);
    return rows;
  }

  // ---------- 📝 Bron / so'rov yuborish ----------
  async function book(id, user, b) {
    if (!on()) return { ok: false, error: "Bron vaqtincha o'chirilgan." };
    const r = await getService(id); if (!r) return { ok: false, error: "Topilmadi" };
    const S = d.services; if (!S || !S.visible(r)) return { ok: false, error: "Xizmat hozir mavjud emas." };
    const info = bookInfo(r); if (!info) return { ok: false, error: "Bu xizmatda onlayn bron yo'q — qo'ng'iroq qiling." };
    if (Number(r.user_id) === Number(user.id)) return { ok: false, error: "O'z xizmatingizga bron qilib bo'lmaydi." };
    const phone = clean(b.phone, 40);
    if (!/\d{9,}/.test(phone.replace(/\D/g, ""))) return { ok: false, error: "Telefon raqamingizni yozing." };
    const [[cnt]] = await db.execute("SELECT SUM(service_id = ? AND status IN ('pending','alt')) s, SUM(created_at > NOW() - INTERVAL 1 DAY) d FROM service_bookings WHERE user_id = ?", [id, user.id]);
    if (Number(cnt.s) >= 2) return { ok: false, error: "Bu xizmatga yuborgan so'rovingiz javob kutmoqda." };
    if (Number(cnt.d) >= 10) return { ok: false, error: "Bugun juda ko'p so'rov yubordingiz — ertaga urinib ko'ring." };
    const car = CARS.some((c) => c.id === b.car) ? b.car : null;
    const items = await pickItems(id, b.items);
    const T = totalOf(items, car);
    const note = clean(b.note, 300) || null;
    let day = null, time = null, dur = Math.max(cfgOf(r).step, T.dur || 0), addrFrom = null, addrTo = null;
    if (info.kind === "slot") {
      if (!items.length) return { ok: false, error: "Kamida bitta xizmatni tanlang." };
      day = String(b.day || ""); time = String(b.time || "");
      const s = await slots(r, day, T.dur);
      if (s.error) return { ok: false, error: s.error };
      const sl = (s.list || []).find((x) => x.t === time);
      if (!sl) return { ok: false, error: "Bu vaqt mavjud emas — boshqa vaqtni tanlang." };
      if (!sl.free) return { ok: false, error: "Bu vaqt hozirgina band bo'ldi — boshqa vaqtni tanlang." };
      dur = s.dur;
    } else if (info.kind === "now") {
      addrFrom = clean(b.addrFrom, 160); addrTo = clean(b.addrTo, 160) || null;
      if (addrFrom.length < 3) return { ok: false, error: "Qayerda turganingizni yozing." };
    } else if (!items.length && !note) return { ok: false, error: "Nima kerakligini tanlang yoki yozing." };
    const itemsJson = JSON.stringify(items.map((x) => ({ n: x.name, p: priceFor(x, car), f: Number(x.price_from) === 1 ? 1 : 0 })));
    const [ins] = await db.execute(`INSERT INTO service_bookings (service_id, user_id, user_name, phone, kind, day, time, dur, car, items, total, total_from, note, addr_from, addr_to, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [id, user.id, clean(user.first_name, 80) || null, phone, info.kind, day, time, dur, car, itemsJson, T.total, T.from ? 1 : 0, note, addrFrom, addrTo]);
    await notifyOwner(r, await getBooking(ins.insertId));
    return { ok: true, id: ins.insertId, total: T.total, from: T.from, kind: info.kind };
  }
  async function getBooking(id) { const [[x]] = await db.execute("SELECT * FROM service_bookings WHERE id = ?", [id]).catch(() => [[null]]); return x || null; }
  const itemsOf = (x) => { try { return JSON.parse(x.items || "[]") || []; } catch (e) { return []; } };
  function summary(x, withPhone) {
    const items = itemsOf(x), lines = [];
    if (x.kind === "slot") lines.push(`📅 <b>${dayLabel(x.day)} · ${x.time}</b>${x.dur ? ` (~${x.dur} daq)` : ""}`);
    if (x.kind === "now") lines.push(`📍 ${esc(x.addr_from)}${x.addr_to ? ` → ${esc(x.addr_to)}` : ""}`);
    if (x.car) lines.push(`🚗 ${carName(x.car)}`);
    items.forEach((i) => lines.push(`• ${esc(i.n)} — ${i.p ? spaced(i.p) + (i.f ? " dan" : "") : "kelishiladi"}`));
    if (items.length) lines.push(`💰 <b>Jami: ${x.total_from ? "~" : ""}${spaced(x.total)} so'm</b>${x.total_from ? " (taxminan)" : ""}`);
    if (x.note) lines.push(`💬 ${esc(x.note)}`);
    if (withPhone) lines.push(`👤 ${esc(x.user_name || "Mijoz")} · 📞 ${esc(x.phone)}`);
    return lines.join("\n");
  }
  const TITLE = { slot: "📅 Yangi bron", now: "🆘 Hozir chaqirish", ask: "❓ Yangi so'rov" };
  async function notifyOwner(r, x) {
    const kb = new InlineKeyboard();
    if (x.kind === "slot") kb.text("✅ Qabul", `bk_ok:${x.id}`).text("❌ Rad", `bk_no:${x.id}`);
    else if (x.kind === "now") kb.text("✅ Boraman", `bk_ok:${x.id}`).text("❌ Band", `bk_no:${x.id}`);
    else kb.text("✅ Bor / qilamiz", `bk_ok:${x.id}`).text("❌ Yo'q", `bk_no:${x.id}`);
    const link = appLink(`svcb_${r.id}`);
    if (link) kb.row().url(x.kind === "slot" ? "🕐 Boshqa vaqt / jadval" : "📋 Barcha so'rovlar", link);
    await bot.api.sendMessage(Number(r.user_id), `${TITLE[x.kind]} · <b>${esc(r.name)}</b> #${x.id}\n\n${summary(x, true)}`, { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  }
  const notifyUser = (x, text, kb) => bot.api.sendMessage(Number(x.user_id), text, { parse_mode: "HTML", ...(kb ? { reply_markup: kb } : {}) }).catch(() => {});

  // ---------- ✅ Egasining qarori ----------
  async function decide(bid, actorId, act, extra = {}) {
    const x = await getBooking(bid); if (!x) return { ok: false, error: "Topilmadi" };
    const r = await getService(x.service_id); if (!r) return { ok: false, error: "Xizmat topilmadi" };
    if (Number(r.user_id) !== Number(actorId) && Number(actorId) !== ADMIN_ID) return { ok: false, error: "Ruxsat yo'q" };
    const head = `<b>${esc(r.name)}</b>`, tel = `📞 ${esc(r.phone)}`;
    if (act === "ok") {
      if (!["pending", "alt"].includes(x.status)) return { ok: false, error: "Allaqachon ko'rib chiqilgan" };
      await db.execute("UPDATE service_bookings SET status = 'ok', reply = ? WHERE id = ?", [clean(extra.reply, 200) || null, bid]);
      const msg = x.kind === "slot" ? `✅ <b>Broningiz tasdiqlandi!</b>\n\n${head}\n${summary(x)}\n\n📍 ${esc(r.address || r.region)}\n${tel}\n\nBir soat oldin eslatamiz.`
        : x.kind === "now" ? `✅ <b>Evakuator yo'lga chiqdi!</b>\n\n${head}\n${tel}\n\nHaydovchi siz bilan bog'lanadi.`
        : `✅ <b>${head}: «Bor / qilamiz»</b>\n\n${summary(x)}\n\n${tel} — qo'ng'iroq qilib kelishing.`;
      notifyUser(x, msg + (extra.reply ? `\n💬 ${esc(extra.reply)}` : ""));
    } else if (act === "no") {
      if (!["pending", "alt"].includes(x.status)) return { ok: false, error: "Allaqachon ko'rib chiqilgan" };
      await db.execute("UPDATE service_bookings SET status = 'no', reply = ? WHERE id = ?", [clean(extra.reply, 200) || null, bid]);
      notifyUser(x, `😔 ${head}: ${x.kind === "slot" ? "bu vaqtga qabul qila olmaydi" : x.kind === "now" ? "hozir band" : "afsuski, yo'q"}.${extra.reply ? `\n💬 ${esc(extra.reply)}` : ""}\n\nBoshqa vaqt yoki boshqa xizmatni ilovada tanlang.`);
    } else if (act === "alt") {
      if (x.kind !== "slot" || !["pending", "alt"].includes(x.status)) return { ok: false, error: "Bu so'rovga boshqa vaqt taklif qilib bo'lmaydi" };
      const day = dayValid(extra.day) ? extra.day : x.day, time = String(extra.time || "");
      const s = await slots(r, day, Number(x.dur) || 30);
      const sl = (s.list || []).find((y) => y.t === time);
      if (!sl || !sl.free) return { ok: false, error: "Bu vaqt bo'sh emas" };
      await db.execute("UPDATE service_bookings SET status = 'alt', alt_day = ?, alt_time = ? WHERE id = ?", [day, time, bid]);
      notifyUser(x, `🕐 ${head} boshqa vaqt taklif qilyapti:\n\n<s>${dayLabel(x.day)} · ${x.time}</s> → <b>${dayLabel(day)} · ${time}</b>\n\nRozimisiz?`,
        new InlineKeyboard().text("✅ Roziman", `bk_ya:${bid}`).text("❌ Yo'q", `bk_yn:${bid}`));
    } else if (act === "done" || act === "noshow") {
      if (x.status !== "ok") return { ok: false, error: "Faqat tasdiqlangan bron" };
      await db.execute("UPDATE service_bookings SET status = ? WHERE id = ?", [act, bid]);
    } else return { ok: false, error: "Noma'lum amal" };
    return { ok: true };
  }
  // Mijoz: bekor qilish / boshqa vaqtga rozilik
  async function userAction(bid, user, act) {
    const x = await getBooking(bid);
    if (!x || Number(x.user_id) !== Number(user.id)) return { ok: false, error: "Topilmadi" };
    const r = await getService(x.service_id);
    if (act === "cancel") {
      if (!["pending", "ok", "alt"].includes(x.status)) return { ok: false, error: "Bekor qilib bo'lmaydi" };
      await db.execute("UPDATE service_bookings SET status = 'cancel' WHERE id = ?", [bid]);
      if (r && r.user_id) bot.api.sendMessage(Number(r.user_id), `🚫 Mijoz bekor qildi · <b>${esc(r.name)}</b> #${bid}\n\n${summary(x, true)}`, { parse_mode: "HTML" }).catch(() => {});
      return { ok: true };
    }
    if (act === "accept_alt" || act === "decline_alt") {
      if (x.status !== "alt") return { ok: false, error: "Taklif eskirgan" };
      if (act === "decline_alt") {
        await db.execute("UPDATE service_bookings SET status = 'cancel' WHERE id = ?", [bid]);
        if (r && r.user_id) bot.api.sendMessage(Number(r.user_id), `❌ Mijoz taklif qilingan vaqtga rozi bo'lmadi · #${bid}`).catch(() => {});
        return { ok: true };
      }
      await db.execute("UPDATE service_bookings SET status = 'ok', day = alt_day, time = alt_time WHERE id = ?", [bid]);
      const n = await getBooking(bid);
      if (r && r.user_id) bot.api.sendMessage(Number(r.user_id), `✅ Mijoz rozi bo'ldi · <b>${esc(r.name)}</b> #${bid}\n\n${summary(n, true)}`, { parse_mode: "HTML" }).catch(() => {});
      notifyUser(n, `✅ <b>Broningiz tasdiqlandi!</b>\n\n<b>${esc(r ? r.name : "")}</b>\n${summary(n)}\n${r ? `📞 ${esc(r.phone)}` : ""}\n\nBir soat oldin eslatamiz.`);
      return { ok: true };
    }
    return { ok: false, error: "Noma'lum amal" };
  }
  const pubBooking = (x, svc) => ({
    id: x.id, kind: x.kind, day: x.day, time: x.time, dur: Number(x.dur) || 0, car: x.car, items: itemsOf(x), total: Number(x.total) || 0, from: Number(x.total_from) === 1,
    note: x.note || "", addrFrom: x.addr_from || "", addrTo: x.addr_to || "", status: x.status, altDay: x.alt_day, altTime: x.alt_time, reply: x.reply || "",
    created: x.created_at ? new Date(x.created_at).toISOString() : null, name: x.user_name || "", phone: x.phone || "",
    ...(svc ? { service: { id: svc.id, name: svc.name, phone: svc.phone, address: svc.address, cat: svc.cat } } : {}),
  });
  async function mine(user) {
    const [rows] = await db.execute("SELECT b.*, s.name s_name, s.phone s_phone, s.address s_address, s.cat s_cat FROM service_bookings b JOIN services s ON s.id = b.service_id WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 30", [user.id]).catch(() => [[]]);
    return rows.map((x) => { const o = pubBooking(x, { id: x.service_id, name: x.s_name, phone: x.s_phone, address: x.s_address, cat: x.s_cat }); delete o.phone; return o; });
  }
  // ---------- 🏪 Egasi: jadval va sozlamalar ----------
  async function ownerView(sid, user, day) {
    const r = await getService(sid);
    if (!r || (Number(r.user_id) !== Number(user.id) && Number(user.id) !== ADMIN_ID)) return { ok: false, error: "Topilmadi" };
    const c = cfgOf(r), kind = kindOf(r.cat);
    const days = daysOf(r);
    let list;
    if (kind === "slot") {
      day = dayValid(day) ? day : days[0].day;
      const [rows] = await db.execute("SELECT * FROM service_bookings WHERE service_id = ? AND ((day = ? AND status <> 'alt') OR (status = 'alt' AND alt_day = ?) OR (day = ? AND status = 'alt')) AND status NOT IN ('cancel','expired') ORDER BY time", [sid, day, day, day]).catch(() => [[]]);
      list = rows;
    } else {
      const [rows] = await db.execute("SELECT * FROM service_bookings WHERE service_id = ? AND created_at > NOW() - INTERVAL 14 DAY ORDER BY status = 'pending' DESC, id DESC LIMIT 60", [sid]).catch(() => [[]]);
      list = rows;
    }
    const [[pend]] = await db.execute("SELECT COUNT(*) c FROM service_bookings WHERE service_id = ? AND status = 'pending'", [sid]).catch(() => [[{ c: 0 }]]);
    const counts = {};
    if (kind === "slot") {
      const [cr] = await db.execute("SELECT day, COUNT(*) c FROM service_bookings WHERE service_id = ? AND status IN ('pending','ok','alt') AND day >= ? GROUP BY day", [sid, days[0].day]).catch(() => [[]]);
      cr.forEach((x) => (counts[x.day] = Number(x.c)));
    }
    const free = kind === "slot" ? await slots(r, day, c.step).catch(() => ({ list: [] })) : null;
    return { ok: true, on: on(), kind, cfg: c, day, days: days.map((x) => ({ ...x, n: counts[x.day] || 0 })), items: list.map((x) => pubBooking(x)), pending: Number(pend.c) || 0, free: free && free.list ? free.list.filter((x) => x.free).map((x) => x.t) : [] };
  }
  async function ownerAction(sid, user, b) {
    const r = await getService(sid);
    if (!r || (Number(r.user_id) !== Number(user.id) && Number(user.id) !== ADMIN_ID)) return { ok: false, error: "Topilmadi" };
    if (b.action === "book_cfg") {
      const days = (Array.isArray(b.days) ? b.days : []).map(Number).filter((x) => x >= 1 && x <= 7);
      const from = toMin(b.from) != null ? b.from : "09:00", to = toMin(b.to) != null ? b.to : "19:00";
      if (toMin(to) <= toMin(from)) return { ok: false, error: "Ish tugash vaqti boshlanishidan keyin bo'lsin." };
      const lunch = /^\d{2}:\d{2}-\d{2}:\d{2}$/.test(String(b.lunch || "")) ? b.lunch : null;
      await db.execute("UPDATE services SET book_on = ?, book_days = ?, book_from = ?, book_to = ?, book_step = ?, book_cap = ?, book_lunch = ?, book_ahead = ? WHERE id = ?",
        [b.on ? 1 : 0, (days.length ? days : [1, 2, 3, 4, 5, 6]).join(","), from, to, [15, 20, 30, 45, 60, 90, 120].includes(Number(b.step)) ? Number(b.step) : 30,
          Math.max(1, Math.min(20, toInt(b.cap, 1))), lunch, Math.max(1, Math.min(30, toInt(b.ahead, 7))), sid]);
      return { ok: true };
    }
    if (b.action === "bk") {
      const x = await getBooking(toInt(b.bid)); if (!x || x.service_id !== sid) return { ok: false, error: "Topilmadi" };
      return decide(x.id, user.id, b.do, { day: b.day, time: b.time, reply: b.reply });
    }
    return { ok: false, error: "Noma'lum amal" };
  }

  // ---------- 🔘 Bot tugmalari ----------
  for (const [k, act] of [["bk_ok", "ok"], ["bk_no", "no"]]) {
    bot.callbackQuery(new RegExp(`^${k}:(\\d+)$`), async (ctx) => {
      const res = await decide(Number(ctx.match[1]), ctx.from.id, act);
      await ctx.answerCallbackQuery({ text: res.ok ? "✅ Mijozga xabar yuborildi" : res.error }).catch(() => {});
      if (res.ok) await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard().text(act === "ok" ? "✅ Qabul qilindi" : "❌ Rad etildi", "noop") }).catch(() => {});
    });
  }
  for (const [k, act] of [["bk_ya", "accept_alt"], ["bk_yn", "decline_alt"]]) {
    bot.callbackQuery(new RegExp(`^${k}:(\\d+)$`), async (ctx) => {
      const res = await userAction(Number(ctx.match[1]), ctx.from, act);
      await ctx.answerCallbackQuery({ text: res.ok ? "✅" : res.error }).catch(() => {});
      if (res.ok) await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard().text(act === "accept_alt" ? "✅ Rozi bo'ldingiz" : "❌ Rad etdingiz", "noop") }).catch(() => {});
    });
  }

  // ---------- ⏰ Eslatma (1 soat oldin) va javobsiz qolgan so'rovlar ----------
  async function tick() {
    if (!on()) return;
    const now = Date.now();
    const [rows] = await db.execute("SELECT b.*, s.name s_name, s.phone s_phone, s.address s_address, s.user_id s_owner FROM service_bookings b JOIN services s ON s.id = b.service_id WHERE b.status IN ('ok','pending','alt') AND b.created_at > NOW() - INTERVAL 40 DAY").catch(() => [[]]);
    for (const x of rows) {
      if (x.kind === "slot") {
        const at = utcOf(x.day, x.time);
        if (x.status === "ok" && !Number(x.reminded) && at - now <= 60 * 60000 && at > now) {
          await db.execute("UPDATE service_bookings SET reminded = 1 WHERE id = ?", [x.id]).catch(() => {});
          notifyUser(x, `⏰ <b>Eslatma:</b> bugun soat <b>${x.time}</b> da — <b>${esc(x.s_name)}</b>\n📍 ${esc(x.s_address || "")}\n📞 ${esc(x.s_phone)}`);
        }
        const altAt = x.status === "alt" && x.alt_day ? utcOf(x.alt_day, x.alt_time) : at;
        if ((x.status === "pending" || x.status === "alt") && altAt < now) {
          await db.execute("UPDATE service_bookings SET status = 'expired' WHERE id = ?", [x.id]).catch(() => {});
          notifyUser(x, `⌛️ <b>${esc(x.s_name)}</b> so'rovingizga vaqtida javob bermadi. Boshqa xizmatni tanlab ko'ring yoki 📞 ${esc(x.s_phone)} ga qo'ng'iroq qiling.`);
        }
      } else if (x.status === "pending" && now - new Date(x.created_at).getTime() > (x.kind === "now" ? 30 : 24 * 60) * 60000) {
        await db.execute("UPDATE service_bookings SET status = 'expired' WHERE id = ?", [x.id]).catch(() => {});
        notifyUser(x, `⌛️ <b>${esc(x.s_name)}</b> javob bermadi. ${x.kind === "now" ? "Boshqa evakuatorni tanlang" : "Boshqa joyni tanlab ko'ring"} yoki 📞 ${esc(x.s_phone)} ga qo'ng'iroq qiling.`);
      }
    }
  }
  setInterval(() => tick().catch(() => {}), 5 * 60 * 1000).unref();

  return { ensure, on, carsOn, CARS, KIND, kindOf, cfgOf, bookInfo, parsePrices, priceFor, totalOf, slots, slotsApi, daysOf, book, decide, userAction, mine, ownerView, ownerAction, tick,
    _t: { ymd, toMin, toHM, weekday, utcOf, nowLocal } };
}
module.exports = { createSvcBook, CARS, KIND };
