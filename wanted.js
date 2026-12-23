// =====================================================================
// 🔎 «OLAMAN» E'LONLARI — sotib olaman, ijaraga olaman, nasiyaga olaman (talab tomoni)
//   Odam qanday mashina, qaysi muddatga, qancha byudjet bilan kerakligini yozadi → admin tasdiqlaydi →
//   kanalda kartochka-rasm bilan chiqadi (yoki kunlik jamlanmada) → mos ijara egalariga bot xabar beradi.
//   Teskarisi: yangi «Ijaraga beraman» e'loni chiqsa — mos so'rov egalariga xabar boradi.
//   7 kunda (sozlanadi) o'zi yopiladi, egasi «✅ Topdim» bilan oldinroq yopadi.
//   Admin (Imkoniyatlar → 🔎 So'rov):
//     wanted         — bo'lim yoqilgan/o'chirilgan
//     wanted_post    — har so'rov kanalga alohida post (kartochka bilan)
//     wanted_digest  — kanalga kunlik jamlanma (20:00)
//     wanted_match   — mos ijara/nasiya egalari ↔ so'rov egalariga xabar
//     wanted_buy     — «Sotib olaman» turi (narx chegarasi, korobka, probeg)
//     wanted_nasiya  — «Nasiyaga olaman» turi (boshlang'ich to'lov, oylik to'lov, muddat)
//   Sozlamalar (bot_settings): wanted:days (7), wanted:daily (1 ta/kun)
// =====================================================================
const KIND = {
  rent: { name: "Ijaraga olaman", tag: "#ijaraga_olaman", head: "IJARAGA OLAMAN", l1: "IJARAGA", l2: "OLAMAN", e: "🔎", start: "want_add", c1: "#0f3577", c2: "#1667d9", ac: "#1667d9", offer: "Ijaraga beraman", owner: "ijara egasiga" },
  nasiya: { name: "Nasiyaga olaman", tag: "#nasiyaga_olaman", head: "NASIYAGA OLAMAN", l1: "NASIYAGA", l2: "OLAMAN", e: "💳", start: "want_nas", c1: "#0b3b2e", c2: "#0e8a5f", ac: "#0a8754", offer: "Nasiyaga beraman", owner: "sotuvchiga" },
  buy: { name: "Sotib olaman", tag: "#sotib_olaman", head: "SOTIB OLAMAN", l1: "SOTIB", l2: "OLAMAN", e: "🛒", start: "want_buy", c1: "#2a1a5e", c2: "#6a3df0", ac: "#6a3df0", offer: "Sotaman", owner: "sotuvchiga" },
};
const ALL_UZ = "Butun O'zbekiston"; // faqat «Sotib olaman»: boshqa viloyatdan ham olaveradi
const TRANS = { A: "Avtomat", M: "Mexanika" };
const EXTRA_BUY = { cash: "Naqd to'layman", barter: "Barter ham bor" };
const MAX_UZS = 2e9; // INT ustunga sig'adigan chegara
const OWNER_DAILY = 3; // bitta sotuvchiga kuniga ko'pi bilan shuncha «xaridor bor» xabari
const MONTHS = [3, 6, 12, 18, 24, 36, 48, 60];
const EXTRA = { job: "Rasmiy ish joyim bor", guarantor: "Kafil bor", passport: "Pasport bor" };
const TERMS = { day: "Kunlik (1–3 kun)", week: "Haftalik", month: "Oylik", long: "Uzoq muddat" };
const PURPOSES = { personal: "Shaxsiy", taxi: "Taksi", cargo: "Yuk tashish", other: "Boshqa" };
const PER = { day: "kun", month: "oy" };
const FUELS = ["Benzin", "Metan", "Propan", "Benzin + metan", "Benzin + propan", "Elektr", "Gibrid", "Dizel", "Farqi yo'q"];

function createWanted(d) {
  const { db, bot, ADMIN_ID, InlineKeyboard, isAutoOn, CHANNEL_ID } = d;
  const getSetting = d.getSetting || (() => undefined);
  const setSetting = d.setSetting || (async () => {});
  const sharp = d.sharp || require("sharp");
  const appLink = d.appLink || ((p) => `https://t.me/${d.botUsername || "arzonida_bot"}?startapp=${p}`);
  const invite = d.inviteLink || (() => "");
  const hashTag = d.hashTag || ((v) => { const t = String(v || "").replace(/[^\p{L}\p{N}_]+/gu, "_").replace(/^_+|_+$/g, ""); return t && !/^\d+$/.test(t) ? `#${t}` : ""; });
  const phoneFmt = d.phoneFmt || ((v) => "+" + String(v || "").replace(/\D/g, ""));
  const regions = d.regions || (() => []);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const clean = (s, n) => String(s == null ? "" : s).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
  const toInt = (v, def = 0) => { const n = parseInt(String(v ?? "").replace(/[^\d-]/g, ""), 10); return Number.isFinite(n) ? n : def; };
  const sp = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const on = () => isAutoOn("wanted");
  const nasOn = () => on() && isAutoOn("wanted_nasiya");
  const buyOn = () => on() && isAutoOn("wanted_buy");
  const kindOn = (k) => (k === "nasiya" ? nasOn() : k === "buy" ? buyOn() : on());
  const kindsOn = () => ["buy", "rent", "nasiya"].filter(kindOn);
  const KD = (w) => KIND[w && w.kind] || KIND.rent;
  const rate = () => (d.CUR ? d.CUR.rate() : 12800);
  const toUsd = (n, cur) => (cur === "USD" ? Number(n) : Number(n) / rate());
  const days = () => { const n = toInt(getSetting("wanted:days"), 7); return n >= 1 && n <= 60 ? n : 7; };
  const daily = () => { const n = toInt(getSetting("wanted:daily"), 1); return n >= 1 && n <= 10 ? n : 1; };

  async function ensure() {
    await db.execute(`CREATE TABLE IF NOT EXISTS wanted (
      id INT AUTO_INCREMENT PRIMARY KEY, kind VARCHAR(12) NOT NULL DEFAULT 'rent', user_id BIGINT NOT NULL,
      models VARCHAR(160) NOT NULL DEFAULT '', any_model TINYINT NOT NULL DEFAULT 0, year_from SMALLINT NULL, year_to SMALLINT NULL,
      fuel VARCHAR(40) NULL, term VARCHAR(10) NULL, purpose VARCHAR(10) NULL, budget INT NOT NULL DEFAULT 0, budget_per VARCHAR(6) NULL,
      license VARCHAR(16) NULL, exp TINYINT NOT NULL DEFAULT 0, about VARCHAR(300) NULL, region VARCHAR(40) NOT NULL, district VARCHAR(60) NULL,
      phone VARCHAR(20) NOT NULL, status VARCHAR(10) NOT NULL DEFAULT 'pending', reject_reason VARCHAR(200) NULL,
      down INT NOT NULL DEFAULT 0, monthly INT NOT NULL DEFAULT 0, months TINYINT NOT NULL DEFAULT 0, cur VARCHAR(3) NOT NULL DEFAULT 'UZS', extra VARCHAR(60) NULL,
      trans VARCHAR(2) NULL, km_max INT NOT NULL DEFAULT 0,
      channel_msg_id BIGINT NULL, matches INT NOT NULL DEFAULT 0, views INT NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, approved_at DATETIME NULL, expires_at DATETIME NULL, closed_at DATETIME NULL,
      INDEX (status, region), INDEX (user_id)) CHARACTER SET utf8mb4`);
    // Eski jadvalga (faqat ijara bilan yaratilgan bo'lsa) nasiya ustunlari
    for (const col of ["down INT NOT NULL DEFAULT 0", "monthly INT NOT NULL DEFAULT 0", "months TINYINT NOT NULL DEFAULT 0", "cur VARCHAR(3) NOT NULL DEFAULT 'UZS'", "extra VARCHAR(60) NULL", "trans VARCHAR(2) NULL", "km_max INT NOT NULL DEFAULT 0"])
      await db.execute(`ALTER TABLE wanted ADD COLUMN ${col}`).catch(() => {});
    await db.execute(`CREATE TABLE IF NOT EXISTS wanted_hits (wanted_id INT NOT NULL, ad_id INT NOT NULL, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (wanted_id, ad_id)) CHARACTER SET utf8mb4`);
  }

  // ---------- Tekshirish ----------
  function validate(b, force = false) {
    b = b || {};
    const kind = KIND[b.kind] ? b.kind : "rent";
    if (!force && kind !== "rent" && !kindOn(kind)) return { error: `«${KIND[kind].name}» hozircha yopiq.` };
    const any = !!b.any;
    const models = (Array.isArray(b.models) ? b.models : String(b.models || "").split(/[,;\n]|\byoki\b/i)).map((m) => clean(m, 40)).filter(Boolean).slice(0, 3);
    if (!any && !models.length) return { error: "Qanday mashina kerakligini yozing (yoki «Farqi yo'q» ni tanlang)." };
    const yNow = new Date().getFullYear() + 1;
    let yf = toInt(b.yearFrom, 0) || null, yt = toInt(b.yearTo, 0) || null;
    if (yf && (yf < 1980 || yf > yNow)) return { error: "Yil noto'g'ri." };
    if (yt && (yt < 1980 || yt > yNow)) return { error: "Yil noto'g'ri." };
    if (yf && yt && yf > yt) [yf, yt] = [yt, yf];
    const fuel = FUELS.includes(b.fuel) ? b.fuel : null;
    const term = kind === "rent" ? (TERMS[b.term] ? b.term : null) : null;
    if (kind === "rent" && !term) return { error: "Qancha muddatga kerakligini tanlang." };
    // 💳 Nasiya: boshlang'ich to'lov, oyiga qancha to'lay oladi, necha oyga
    const cur = b.cur === "USD" || (kind === "buy" && b.cur !== "UZS") ? "USD" : "UZS";
    const money = (v) => { if (v == null || String(v).trim() === "") return 0; const raw = String(v).toLowerCase(); let n = parseFloat(raw.replace(/\s/g, "").replace(",", ".").replace(/[^\d.]/g, "")); if (!(n > 0)) return 0;
      if (/mln|млн/.test(raw)) n *= 1e6; else if (/ming|минг|k\b/.test(raw)) n *= 1e3; else if (cur === "UZS" && n < 1000) n *= 1e6; return cur === "UZS" ? Math.round(n / 1000) * 1000 : Math.round(n); };
    let down = 0, monthly = 0, months = 0, extra = null;
    if (kind === "nasiya") {
      down = money(b.down); monthly = money(b.monthly); months = MONTHS.includes(toInt(b.months, 0)) ? toInt(b.months, 0) : 0;
      if (!months) return { error: "Necha oyga nasiya kerakligini tanlang." };
      const lim = cur === "USD" ? [0, 500000] : [0, MAX_UZS];
      if (down > lim[1] || monthly > lim[1]) return { error: "Summa noto'g'ri." };
      if (monthly && cur === "UZS" && monthly < 100000) return { error: "Oylik to'lov juda kam ko'rinadi (so'mda yozing)." };
      extra = (Array.isArray(b.extra) ? b.extra : String(b.extra || "").split(",")).map((x) => String(x).trim()).filter((x) => EXTRA[x]).join(",") || null;
    }
    const purpose = PURPOSES[b.purpose] ? b.purpose : null;
    let budget = 0; const per = PER[b.budgetPer] ? b.budgetPer : term === "day" || term === "week" ? "day" : "month";
    if (kind === "rent" && b.budget != null && String(b.budget).trim() !== "") {
      const raw = String(b.budget).toLowerCase(); let n = parseFloat(raw.replace(/\s/g, "").replace(",", ".").replace(/[^\d.]/g, ""));
      if (/mln|млн/.test(raw)) n *= 1e6; else if (/ming|минг|k\b/.test(raw)) n *= 1e3;
      if (n > 0 && n < 1000) n *= 1000; // «250» → 250 ming so'm
      budget = n > 0 ? Math.round(n / 1000) * 1000 : 0;
      if (budget && (budget < 20000 || budget > 200000000)) return { error: "Byudjet noto'g'ri (so'mda yozing, masalan 250 000)." };
    }
    // 🛒 Sotib olaman: narx chegarasi ($ yoki so'm), korobka, eng ko'p probeg
    let trans = null, kmMax = 0, bcur = cur;
    if (kind === "buy") {
      if (b.budget != null && String(b.budget).trim() !== "") {
        const pr = d.CUR ? d.CUR.parse(b.budget, cur) : { usd: toInt(b.budget), currency: "USD" };
        if (pr.error) return { error: pr.error };
        bcur = pr.currency; budget = bcur === "UZS" ? pr.uzs : pr.usd;
        if (budget > MAX_UZS) return { error: "Bu summani dollarda yozing." };
      }
      if (any && !budget) return { error: "«Farqi yo'q» tanlansa, narx chegarasini yozing — aks holda hamma mashina mos kelib qoladi." };
      trans = TRANS[b.trans] ? b.trans : null;
      kmMax = toInt(b.kmMax, 0); if (kmMax > 0 && kmMax < 1000) kmMax *= 1000; // «100» → 100 ming km
      if (kmMax < 0 || kmMax > 2000000) return { error: "Probeg noto'g'ri." };
      extra = (Array.isArray(b.extra) ? b.extra : String(b.extra || "").split(",")).map((x) => String(x).trim()).filter((x) => EXTRA_BUY[x]).join(",") || null;
    }
    const license = kind !== "rent" ? null : clean(b.license, 16).toUpperCase().replace(/[^A-ZА-Я, +]/g, "") || null;
    const exp = Math.min(Math.max(toInt(b.exp, 0), 0), 60);
    const about = clean(b.about, 300) || null;
    const region = regions().includes(b.region) || (kind === "buy" && b.region === ALL_UZ) ? b.region : null;
    if (!region) return { error: "Viloyatni tanlang." };
    const district = clean(b.district, 60) || null;
    const ph = String(b.phone || "").replace(/\D/g, ""); const phone = ph.length === 9 ? "998" + ph : ph;
    if (!/^998\d{9}$/.test(phone)) return { error: "Telefon raqam noto'g'ri (+998 XX XXX XX XX)." };
    return { w: { kind, any_model: any ? 1 : 0, models: any ? "" : models.join(", "), year_from: yf, year_to: yt, fuel, term, purpose: kind === "rent" ? purpose : null, budget, budget_per: budget && kind === "rent" ? per : null, license, exp: kind === "rent" ? exp : 0, about, region, district, phone, down, monthly, months, cur: bcur, extra, trans, km_max: kmMax } };
  }

  // ---------- Matn bo'laklari ----------
  const modelsOf = (w) => (Number(w.any_model) ? [] : String(w.models || "").split(",").map((s) => s.trim()).filter(Boolean));
  // «Chevrolet Cobalt, Chevrolet Gentra» → «Chevrolet Cobalt yoki Gentra» (bir xil marka takrorlanmaydi)
  const carLine = (w) => {
    if (Number(w.any_model)) return "Istalgan mashina";
    let prev = "";
    return modelsOf(w).map((m, i) => { const b = m.split(" ")[0]; const out = i && b === prev && m.includes(" ") ? m.slice(b.length + 1) : m; prev = b; return out; }).join(" yoki ");
  };
  const yearsTxt = (w) => (w.year_from && w.year_to ? `${w.year_from}–${w.year_to}` : w.year_from ? `${w.year_from} dan` : w.year_to ? `${w.year_to} gacha` : "Farqi yo'q");
  const budgetTxt = (w) => (Number(w.budget) ? `${sp(w.budget)} so'm / ${PER[w.budget_per] || "kun"}` : "Kelishiladi");
  const isBuy = (w) => w.kind === "buy";
  const buyTxt = (w, short) => (Number(w.budget) ? `${moneyTxt(w.budget, w.cur, short)} gacha` : "Kelishiladi");
  const kmTxt = (w) => (Number(w.km_max) ? `${sp(w.km_max)} km gacha` : "Farqi yo'q");
  const shortBudget = (w) => { const n = Number(w.budget); if (!n) return "Kelishiladi"; const t = n >= 1e6 ? `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0).replace(".", ",")} mln` : `${Math.round(n / 1000)} ming`; return `${t}/${PER[w.budget_per] || "kun"}`; };
  const moneyTxt = (n, cur, short) => { n = Number(n) || 0; if (cur === "USD") return `${sp(n)} $`; if (short && n >= 1e9) return `${(n / 1e9).toFixed(2).replace(/\.?0+$/, "").replace(".", ",")} mlrd so'm`; if (short && n >= 1e6) return `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0).replace(".", ",")} mln so'm`; return `${sp(n)} so'm`; };
  const isNas = (w) => w.kind === "nasiya";
  const downTxt = (w) => (Number(w.down) ? moneyTxt(w.down, w.cur, true) : "Boshlang'ichsiz");
  const monthlyTxt = (w) => (Number(w.monthly) ? `${moneyTxt(w.monthly, w.cur, true)} / oy` : "Kelishiladi");
  const extraTxt = (w) => String(w.extra || "").split(",").map((x) => EXTRA[x] || EXTRA_BUY[x]).filter(Boolean).join(" · ");
  const driverTxt = (w) => [w.license ? `${w.license} toifa` : "", Number(w.exp) ? `${w.exp} yil staj` : ""].filter(Boolean).join(" · ");
  const aboutMe = (w) => (w.kind === "rent" || !w.kind ? driverTxt(w) : extraTxt(w));
  // E'lon shartlari — kanal posti, admin xabari va egasiga boradigan xabarda bir xil
  function rowsOf(w) {
    const base = [`📅 Yili: ${yearsTxt(w)}`, w.fuel ? `⛽ Yoqilg'i: ${w.fuel}` : ""];
    const own = isBuy(w) ? [`💰 Narxi: ${buyTxt(w, true)}`, w.trans ? `⚙️ Korobka: ${TRANS[w.trans]}` : "", Number(w.km_max) ? `🛣 Probeg: ${kmTxt(w)}` : ""]
      : isNas(w) ? [`💵 Boshlang'ich to'lov: ${downTxt(w)}`, `🗓 Oyiga: ${monthlyTxt(w)}`, `⏳ Muddat: ${w.months} oy`]
      : [`⏳ Muddat: ${TERMS[w.term] || "—"}`, `💰 Byudjet: ${budgetTxt(w)}`, w.purpose ? `🎯 Maqsad: ${PURPOSES[w.purpose]}` : ""];
    return base.concat(own).filter(Boolean);
  }
  const placeTxt = (w) => [w.region, w.district].filter(Boolean).join(", ");

  function caption(w) {
    const closed = w.status === "closed", expired = w.status === "expired";
    const K = KD(w), rent = K === KIND.rent;
    let c = closed ? `✅ <b>TOPILDI</b> · e'lon yopildi\n` : expired ? `⌛ <b>MUDDATI TUGADI</b>\n` : `${K.e} <b>${K.head}</b> · 🟢 Faol e'lon\n`;
    c += `<b>${esc(carLine(w))}</b>\n<blockquote>${rowsOf(w).map(esc).join("\n")}</blockquote>`;
    const drv = aboutMe(w);
    if (drv || w.about) c += `<blockquote expandable>${rent ? "🧑‍✈️" : "👤"} <b>O'zim haqimda:</b>${drv ? `\n${rent ? "🪪" : "✅"} ${esc(drv)}` : ""}${w.about ? `\n💬 ${esc(w.about)}` : ""}</blockquote>`;
    c += `📍 ${esc(placeTxt(w))}\n`;
    if (!closed && !expired) c += `📞 <code>${esc(phoneFmt(w.phone))}</code>\n`;
    const tags = [KIND[w.kind || "rent"].tag, ...modelsOf(w).slice(0, 2).map(hashTag), w.region === ALL_UZ ? "" : hashTag(w.region)].filter(Boolean).join(" ");
    c += `${tags}\n🆔 ID: S${w.id}\n\n⚠️ <i>${isBuy(w) ? "Sotuvchi va xaridor: oldindan pul o'tkazmang, hujjatni birga tekshiring!" : isNas(w) ? "Mashinani ko'rmasdan pul o'tkazmang. Nasiya shartnomasini notarius orqali tuzing!" : "Oldindan to'lov qilmang. Ijara shartnomasini tuzing!"}</i>`;
    const inv = invite(); if (inv) c += `\n👉 <a href="${inv}">Kanalga obuna bo'lish</a>`;
    return c;
  }
  const channelKb = (w) => new InlineKeyboard()
    .url(isBuy(w || {}) ? "🏷 Mashinam bor — sotaman" : isNas(w || {}) ? "💳 Nasiyaga beraman — e'lon berish" : "🔑 Mashinam bor — ijaraga beraman", appLink("new")).row()
    .url("🔎 Men ham «olaman» e'loni beraman", appLink(KD(w).start));

  // ---------- 🖼 Kanal kartochkasi (1200×1200, hozirgi e'lon kartochkalari uslubida) ----------
  async function cardJpeg(w) {
    let U = null; try { U = require("./postcard2").util; } catch (e) {}
    const F = U ? U.F : "Inter, Onest, DejaVu Sans, Arial, sans-serif";
    const e = (s) => esc(s);
    const fit = (s, maxW, size, min) => { if (U) return U.fit(s, maxW, size, min); let sz = size; while (sz > min && String(s).length * sz * 0.6 > maxW) sz--; return { t: String(s), sz }; };
    const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-family="${F}" font-size="${o.size || 28}" font-weight="${o.w || 400}" fill="${o.fill || "#0f1a2b"}" text-anchor="${o.a || "start"}"${o.ls ? ` letter-spacing="${o.ls}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}>${e(s)}</text>`;
    const car = carLine(w), m = fit(car, 1040, 76, 40);
    const cells = isBuy(w)
      ? [["year", "Yili", yearsTxt(w)], ["money", "Narxi, gacha", Number(w.budget) ? moneyTxt(w.budget, w.cur, true).replace(" so'm", "") : "Kelishiladi"], ["gear", "Korobka", w.trans ? TRANS[w.trans] : "Farqi yo'q"], ["km", "Probeg, gacha", Number(w.km_max) ? `${sp(w.km_max / 1000)} ming` : "Farqi yo'q"]]
      : isNas(w)
      ? [["year", "Yili", yearsTxt(w)], ["money", "Boshlang'ich", Number(w.down) ? moneyTxt(w.down, w.cur, true).replace(" so'm", "") : "Yo'q"], ["money", "Oyiga", Number(w.monthly) ? moneyTxt(w.monthly, w.cur, true).replace(" so'm", "") : "Kelishiladi"], ["term", "Muddat", `${w.months} oy`]]
      : [["year", "Yili", yearsTxt(w)], ["fuel", "Yoqilg'i", w.fuel || "Farqi yo'q"], ["term", "Muddat", (TERMS[w.term] || "—").replace(/ \(.*\)$/, "")], ["money", "Byudjet", shortBudget(w)]];
    const K = KIND[w.kind] || KIND.rent, sub = K !== KIND.rent ? extraTxt(w) : (w.purpose ? `Maqsad: ${PURPOSES[w.purpose]}${driverTxt(w) ? " · " + driverTxt(w) : ""}` : driverTxt(w));
    const ac = K.ac;
    const ICON = {
      gear: `<circle cx="6" cy="6" r="2" fill="${ac}"/><circle cx="12" cy="6" r="2" fill="${ac}"/><circle cx="18" cy="6" r="2" fill="${ac}"/><circle cx="6" cy="18" r="2" fill="${ac}"/><circle cx="12" cy="18" r="2" fill="${ac}"/><path d="M6 6v12M12 6v12M18 6v6H6" fill="none" stroke="${ac}" stroke-width="2"/>`,
      km: `<path d="M4 16a8 8 0 1 1 16 0" fill="none" stroke="${ac}" stroke-width="2" stroke-linecap="round"/><path d="M12 16l4-5" stroke="${ac}" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="16" r="1.8" fill="${ac}"/>`,
      year: `<rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="${ac}" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" stroke="${ac}" stroke-width="2" stroke-linecap="round"/>`,
      fuel: `<rect x="4" y="4" width="10" height="17" rx="2" fill="none" stroke="${ac}" stroke-width="2"/><path d="M4 10h10M14 9l4 3v6a1.5 1.5 0 0 0 3 0V8l-3-3" fill="none" stroke="${ac}" stroke-width="2" stroke-linejoin="round"/>`,
      term: `<circle cx="12" cy="12" r="9" fill="none" stroke="${ac}" stroke-width="2"/><path d="M12 7v5l3 2" fill="none" stroke="${ac}" stroke-width="2" stroke-linecap="round"/>`,
      money: `<rect x="2" y="6" width="20" height="12" rx="3" fill="none" stroke="${ac}" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="${ac}" stroke-width="2"/>`,
    };
    const cw = 250, cg = 13, cx0 = 600 - (cw * 4 + cg * 3) / 2;
    const cellSvg = cells.map(([ic, k, v], i) => {
      const x = cx0 + i * (cw + cg), vf = fit(v, cw - 36, 38, 22);
      return `<rect x="${x}" y="760" width="${cw}" height="190" rx="28" fill="#f3f6fb"/>
        <g transform="translate(${x + 24},${790}) scale(2)">${ICON[ic]}</g>
        ${T(x + 24, 880, k, { size: 26, w: 600, fill: "#5a687d" })}${T(x + 24, 926, vf.t, { size: vf.sz, w: 800, fill: "#0f1a2b" })}`;
    }).join("");
    const logo = U ? U.logo(70, 64, 76, true) : "";
    const brand = U ? U.brandText(166, 116, 46, true) : T(70, 116, "AvtoBozor", { size: 46, w: 800, fill: "#fff" });
    const plate = U && U.plate ? U.plate(70, 1010, w.region, 1.25) : "";
    const pw = plate && U.plateW ? U.plateW(w.region) * 1.25 : 0;
    const placeRest = plate ? (w.district || "") : placeTxt(w);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">
      <defs><linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${K.c1}"/><stop offset="1" stop-color="${K.c2}"/></linearGradient>
      <radialGradient id="gl" cx="0.85" cy="0.2" r="0.6"><stop offset="0" stop-color="#ffffff" stop-opacity=".16"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>
      <rect width="1200" height="1200" fill="url(#bg)"/><rect width="1200" height="1200" fill="url(#gl)"/>
      <g transform="translate(730,330) scale(1.6)" opacity=".1" fill="#fff"><path d="M18 92 C18 78 30 72 48 70 L92 66 C108 50 128 40 160 38 L206 38 C232 38 250 50 268 66 L300 70 C318 72 326 80 326 92 L326 104 C326 108 322 110 318 110 L26 110 C20 110 18 106 18 100 Z"/><circle cx="78" cy="110" r="22"/><circle cx="262" cy="110" r="22"/></g>
      ${logo}${brand}
      <rect x="${1130 - 300}" y="66" width="300" height="64" rx="32" fill="#ffffff" fill-opacity=".16"/>
      ${T(1130 - 150, 109, "OLAMAN E'LONI", { size: 28, w: 800, fill: "#fff", a: "middle", ls: 2 })}
      <g transform="translate(70,236) scale(4.2)"><circle cx="9" cy="9" r="6" fill="none" stroke="#f5c242" stroke-width="2.4"/><path d="M13.5 13.5 L21 21" stroke="#f5c242" stroke-width="2.6" stroke-linecap="round"/></g>
      ${T(186, 330, K.l1, { size: isNas(w) ? 112 : 120, w: 800, fill: "#fff", ls: -2 })}
      ${T(70, 470, "OLAMAN", { size: 150, w: 800, fill: "#fff", ls: -3 })}
      ${T(70, 590, m.t, { size: m.sz, w: 800, fill: "#f5c242" })}
      ${sub ? T(70, 660, fit(sub, 1060, 34, 24).t, { size: fit(sub, 1060, 34, 24).sz, w: 600, fill: "#cfe0ff" }) : ""}
      <rect x="40" y="720" width="1120" height="440" rx="44" fill="#fff"/>
      ${cellSvg}
      ${plate}
      ${placeRest ? T(plate ? 70 + pw + 28 : 70, 1078, placeRest, { size: 40, w: 700, fill: "#0f1a2b" }) : ""}
      ${T(1130, 1078, `S${w.id || ""}`, { size: 34, w: 700, fill: "#8a95a7", a: "end" })}
    </svg>`;
    return sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer();
  }

  // ---------- Ariza ----------
  async function apply(user, body) {
    if (!kindOn(body && body.kind)) return { ok: false, error: "Bo'lim vaqtincha o'chirilgan." };
    const v = validate(body); if (v.error) return { ok: false, error: v.error };
    const [[c]] = await db.execute("SELECT COUNT(*) c FROM wanted WHERE user_id = ? AND created_at >= NOW() - INTERVAL 1 DAY", [user.id]);
    if (c && c.c >= daily()) return { ok: false, error: `Kuniga ${daily()} ta «olaman» e'loni berish mumkin — ertaga urinib ko'ring.` };
    const w = v.w;
    const [ins] = await db.execute("INSERT INTO wanted (kind, user_id, models, any_model, year_from, year_to, fuel, term, purpose, budget, budget_per, license, exp, about, region, district, phone, down, monthly, months, cur, extra, trans, km_max) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [w.kind, user.id, w.models, w.any_model, w.year_from, w.year_to, w.fuel, w.term, w.purpose, w.budget, w.budget_per, w.license, w.exp, w.about, w.region, w.district, w.phone, w.down, w.monthly, w.months, w.cur, w.extra, w.trans, w.km_max]);
    const id = ins.insertId;
    await adminNotice(id, user).catch(() => {});
    return { ok: true, id };
  }
  const adminKb = (id) => new InlineKeyboard().text("✅ Tasdiqlash", `wn_ok:${id}`).text("❌ Rad etish", `wn_no:${id}`);
  async function adminNotice(id, user) {
    const w = await getRow(id); if (!w) return;
    const html = `🔎 <b>Yangi «olaman» e'loni</b> · S${id}\n\n${caption({ ...w, status: "active" }).split("\n\n⚠️")[0]}\n\n👤 <a href="tg://user?id=${w.user_id}">${esc((user && user.first_name) || "foydalanuvchi")}</a>`;
    try { await bot.api.sendMessage(ADMIN_ID, html, { parse_mode: "HTML", reply_markup: adminKb(id), link_preview_options: { is_disabled: true } }); }
    catch (e) {
      console.error(`🔎 So'rov S${id}: adminga xabar ketmadi:`, e.description || e.message);
      await bot.api.sendMessage(ADMIN_ID, html.replace(/<[^>]+>/g, "").slice(0, 4000), { reply_markup: adminKb(id) }).catch(() => {});
    }
  }
  async function getRow(id) { const [[r]] = await db.execute("SELECT * FROM wanted WHERE id = ?", [id]); return r || null; }
  const notify = (uid, html, kb) => bot.api.sendMessage(uid, html, { parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...(kb ? { reply_markup: kb } : {}) }).catch(() => {});
  const ownerKb = (id) => new InlineKeyboard().text("✅ Topdim — yopish", `wn_cl:${id}`).row().url("📋 Olaman e'lonlarim", appLink("want_mine"));
  const postLink = (msgId) => { const ch = String(CHANNEL_ID || ""); return ch.startsWith("@") ? `https://t.me/${ch.slice(1)}/${msgId}` : `https://t.me/c/${ch.replace(/^-100/, "")}/${msgId}`; };

  async function approve(id) {
    const w = await getRow(id);
    if (!w || w.status !== "pending") return { ok: false, error: "Allaqachon ko'rib chiqilgan." };
    await db.execute("UPDATE wanted SET status = 'active', approved_at = NOW(), expires_at = NOW() + INTERVAL ? DAY WHERE id = ?", [days(), id]);
    const row = await getRow(id);
    let msgId = null;
    if (isAutoOn("wanted_post") && CHANNEL_ID) {
      try {
        const img = await cardJpeg(row);
        const m = await bot.api.sendPhoto(CHANNEL_ID, new (d.InputFile)(img, `sorov-${id}.jpg`), { caption: caption(row), parse_mode: "HTML", reply_markup: channelKb(row) });
        msgId = m.message_id;
      } catch (e) {
        console.error(`🔎 So'rov S${id}: kanalga rasm bilan ketmadi, matn bilan urinamiz:`, e.description || e.message);
        try { const m = await bot.api.sendMessage(CHANNEL_ID, caption(row), { parse_mode: "HTML", reply_markup: channelKb(row), link_preview_options: { is_disabled: true } }); msgId = m.message_id; } catch (e2) { console.error("🔎 kanalga matn ham ketmadi:", e2.description || e2.message); }
      }
      if (msgId) await db.execute("UPDATE wanted SET channel_msg_id = ? WHERE id = ?", [msgId, id]);
    }
    const found = isAutoOn("wanted_match") ? await matchForWanted(row).catch(() => 0) : 0;
    notify(row.user_id, `✅ <b>«Olaman» e'loningiz kanalga chiqdi!</b>\n\n🔎 ${esc(carLine(row))} · ${esc(row.region)}\n${msgId ? `📢 Kanalda: ${postLink(msgId)}\n` : ""}${found ? `🔑 <b>${found} ta mos ${KD(row).owner}</b> xabar yuborildi — sizga qo'ng'iroq qilishadi.\n` : ""}\nYangi mos «${KD(row).offer}» e'loni chiqsa, darhol xabar beramiz. E'lon ${days()} kundan keyin o'zi yopiladi. Mashina topsangiz — pastdagi tugmani bosing.`, ownerKb(id));
    return { ok: true, msgId, matched: found };
  }
  async function reject(id, reason) {
    const w = await getRow(id);
    if (!w || w.status !== "pending") return { ok: false, error: "Allaqachon ko'rib chiqilgan." };
    await db.execute("UPDATE wanted SET status = 'rejected', reject_reason = ? WHERE id = ?", [clean(reason, 200) || null, id]);
    notify(w.user_id, `❌ «Olaman» e'loningiz (S${id}) qabul qilinmadi.${reason ? `\nSabab: ${esc(reason)}` : ""}\n\nMa'lumotni to'g'rilab qayta yuborishingiz mumkin.`);
    return { ok: true };
  }
  async function refreshPost(w) {
    if (!w.channel_msg_id || !CHANNEL_ID) return;
    const markup = w.status === "active" ? channelKb(w) : new InlineKeyboard().url("🔎 «Olaman» e'loni berish", appLink(KD(w).start));
    await bot.api.editMessageCaption(CHANNEL_ID, Number(w.channel_msg_id), { caption: caption(w), parse_mode: "HTML", reply_markup: markup })
      .catch(() => bot.api.editMessageText(CHANNEL_ID, Number(w.channel_msg_id), caption(w), { parse_mode: "HTML", reply_markup: markup, link_preview_options: { is_disabled: true } }).catch(() => {}));
  }
  async function close(id, user, admin = false) {
    const w = await getRow(id);
    if (!w || (!admin && Number(w.user_id) !== Number(user.id))) return { ok: false, error: "Topilmadi." };
    if (!["active", "pending"].includes(w.status)) return { ok: true, already: true };
    await db.execute("UPDATE wanted SET status = 'closed', closed_at = NOW() WHERE id = ?", [id]);
    await refreshPost({ ...w, status: "closed" });
    return { ok: true };
  }

  // ---------- 🔑 Moslashtirish ----------
  const parseNas = (ad) => { if (!ad || !ad.nasiya_json) return null; if (typeof ad.nasiya_json === "object") return ad.nasiya_json; try { return JSON.parse(ad.nasiya_json); } catch (e) { return null; } };
  // E'lon qaysi «olaman» turlariga mos keladi: nasiya e'lonida naqd narx ham bo'lsa — «Sotib olaman» ga ham
  const adKinds = (ad) => (!ad ? [] : ad.deal_type === "rent" ? ["rent"] : ad.nasiya_json ? (Number(ad.price_is_cash) === 0 ? ["nasiya"] : ["nasiya", "buy"]) : ["buy"]);
  const transOf = (t) => { t = String(t || "").toLowerCase(); return !t ? null : /mex|mech|меха/.test(t) ? "M" : /avto|auto|авто|robot|variator|cvt/.test(t) ? "A" : null; };
  function adMatches(w, ad) {
    if (!ad || ad.status !== "active" || !adKinds(ad).includes(w.kind || "rent")) return false;
    if (w.region !== ALL_UZ && String(ad.region || "") !== String(w.region || "")) return false;
    if (isBuy(w)) { // 🛒 narx 5% gacha oshsa ham bo'ladi (kelishiladi)
      const price = toInt(ad.price, 0), km = /^salon$/i.test(String(ad.probeg || "").trim()) ? 0 : toInt(String(ad.probeg || "").replace(/\D/g, ""), 0);
      if (Number(w.budget) && (!price || price > toUsd(w.budget, w.cur) * 1.05)) return false;
      if (w.trans && transOf(ad.transmission) && transOf(ad.transmission) !== w.trans) return false;
      if (Number(w.km_max) && km > Number(w.km_max)) return false;
      if (Number(w.any_model) && ad.category && ad.category !== "car") return false;
    }
    if (ad.rent_status === "busy") return false;
    if (isNas(w)) { // 💳 boshlang'ich va oylik to'lov — so'rovdagidan 15% dan ortiq bo'lmasin (valyuta bir xil bo'lsa)
      const n = parseNas(ad);
      if (n && (n.cur || "UZS") === (w.cur || "UZS")) {
        if (Number(w.down) && Number(n.down) > Number(w.down) * 1.15) return false;
        if (Number(w.monthly) && Number(n.monthly) > Number(w.monthly) * 1.15) return false;
      }
    }
    const y = toInt(ad.year, 0);
    if (y && w.year_from && y < Number(w.year_from)) return false;
    if (y && w.year_to && y > Number(w.year_to)) return false;
    if (Number(w.any_model)) return true;
    const car = String(ad.carDetails || "").toLowerCase();
    // «Chevrolet Cobalt» → e'londa «cobalt» bo'lsa yetadi; faqat «Chevrolet» (istalgan model) → marka bo'yicha
    return modelsOf(w).some((m) => {
      const k = m.toLowerCase().trim(); if (k.length < 2) return false;
      if (car.includes(k)) return true;
      const rest = k.split(/\s+/).slice(1).join(" ");
      return rest.length >= 2 && car.includes(rest);
    });
  }
  async function hit(wid, adId) {
    const [r] = await db.execute("INSERT IGNORE INTO wanted_hits (wanted_id, ad_id) VALUES (?, ?)", [wid, adId]);
    return r && r.affectedRows > 0;
  }
  const AD_COLS = "id, userId, carDetails, year, region, deal_type, status, rent_status, nasiya_json, price, price_is_cash, probeg, transmission, category";
  // Bitta sotuvchini xabarlar bilan bezovta qilmaslik: kuniga OWNER_DAILY tadan oshmaydi
  const ownerSent = new Map(); let ownerDay = "";
  function ownerOk(uid) {
    const day = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
    if (day !== ownerDay) { ownerDay = day; ownerSent.clear(); }
    const n = ownerSent.get(String(uid)) || 0; if (n >= OWNER_DAILY) return false;
    ownerSent.set(String(uid), n + 1); return true;
  }
  // E'lon tasdiqlandi → mos «beraman / sotaman» egalariga
  async function matchForWanted(w) {
    const cond = { rent: "deal_type = 'rent'", nasiya: "nasiya_json IS NOT NULL AND deal_type <> 'rent'", buy: "deal_type <> 'rent'" }[w.kind || "rent"];
    const all = w.region === ALL_UZ;
    const [ads] = await db.execute(`SELECT ${AD_COLS} FROM ads WHERE ${cond} AND status = 'active'${all ? "" : " AND region = ?"} ORDER BY id DESC LIMIT ${isBuy(w) ? 1000 : 200}`, all ? [] : [w.region]);
    const owners = new Map();
    for (const ad of ads) if (adMatches(w, ad) && !owners.has(String(ad.userId)) && Number(ad.userId) !== Number(w.user_id)) owners.set(String(ad.userId), ad);
    let n = 0;
    for (const ad of owners.values()) {
      if (n >= (isBuy(w) ? 15 : 30)) break;
      if (!ownerOk(ad.userId)) continue;
      if (!(await hit(w.id, ad.id))) continue;
      n++;
      const me = aboutMe(w), info = rowsOf(w).map(esc).join("\n") + (me ? `\n${w.kind === "rent" ? "🪪" : "✅"} ${esc(me)}` : "");
      notify(ad.userId, `🔎 <b>${isBuy(w) ? "Mashinangizga xaridor bor!" : isNas(w) ? "Nasiya mashinangizga xaridor bor!" : "Mashinangizga mijoz bor!"}</b>\n\nKimdir <b>${esc(carLine(w))}</b> ni ${isBuy(w) ? "sotib" : isNas(w) ? "nasiyaga" : "ijaraga"} olmoqchi — sizning <b>${esc(ad.carDetails)}</b> (ID ${ad.id}) e'loningizga mos keladi.\n\n${info}${w.about ? `\n💬 ${esc(w.about)}` : ""}\n📍 ${esc(placeTxt(w))}\n📞 <code>${esc(phoneFmt(w.phone))}</code>\n\n<i>Qo'ng'iroq qilib kelishib oling.</i>`);
    }
    if (n) await db.execute("UPDATE wanted SET matches = matches + ? WHERE id = ?", [n, w.id]).catch(() => {});
    return n;
  }
  const kindIn = (ks) => `kind IN (${ks.map(() => "?").join(", ")})`;
  const liveFor = (ks, region, limit) => db.execute(`SELECT * FROM wanted WHERE status = 'active' AND ${kindIn(ks)} AND region IN (?, ?) AND (expires_at IS NULL OR expires_at > NOW()) ORDER BY id DESC LIMIT ${limit}`, [...ks, region, ALL_UZ]);
  // Yangi «Sotaman», «Ijaraga beraman» yoki «Nasiyaga beraman» e'loni kanalga chiqdi → mos so'rov egalariga
  async function onAd(ad) {
    const ks = adKinds(ad).filter(kindOn);
    if (!ks.length || !isAutoOn("wanted_match")) return 0;
    const [rows] = await liveFor(ks, ad.region, 300);
    const told = new Set(); // bitta odamga bitta e'lon haqida bir marta
    let n = 0;
    for (const w of rows) {
      if (Number(w.user_id) === Number(ad.userId) || !adMatches(w, { ...ad, status: "active" })) continue;
      if (told.has(String(w.user_id)) || !(await hit(w.id, ad.id))) continue;
      told.add(String(w.user_id)); n++;
      await db.execute("UPDATE wanted SET matches = matches + 1 WHERE id = ?", [w.id]).catch(() => {});
      notify(w.user_id, `${isBuy(w) ? "🛒 <b>Siz izlagan mashina sotuvga chiqdi!</b>" : isNas(w) ? "💳 <b>Siz izlagan mashina nasiyaga chiqdi!</b>" : "🔑 <b>Siz izlagan mashina ijaraga chiqdi!</b>"}\n\n<b>${esc(ad.carDetails)}${ad.year ? ", " + esc(ad.year) : ""}</b>${isBuy(w) && ad.price ? ` · ${sp(toInt(ad.price))} $` : ""} · ${esc(ad.region)}\nE'loningiz: ${esc(carLine(w))} (S${w.id})`, new InlineKeyboard().url("👀 E'lonni ko'rish", appLink("ad_" + ad.id)).row().text("✅ Topdim — e'lonni yopish", `wn_cl:${w.id}`));
    }
    return n;
  }

  // ---------- Ilova uchun ----------
  function view(w, me) {
    return { id: w.id, kind: w.kind, car: carLine(w), models: modelsOf(w), any: !!Number(w.any_model), years: yearsTxt(w), yearFrom: w.year_from, yearTo: w.year_to, fuel: w.fuel, term: w.term, termText: TERMS[w.term] || "", purpose: w.purpose, purposeText: PURPOSES[w.purpose] || "",
      budget: Number(w.budget) || 0, budgetText: isBuy(w) ? buyTxt(w, true) : budgetTxt(w), trans: w.trans || "", transText: TRANS[w.trans] || "", kmMax: Number(w.km_max) || 0, kmText: Number(w.km_max) ? kmTxt(w) : "", down: Number(w.down) || 0, downText: downTxt(w), monthly: Number(w.monthly) || 0, monthlyText: monthlyTxt(w), months: Number(w.months) || 0, cur: w.cur || "UZS", extraText: extraTxt(w), driver: driverTxt(w), about: w.about || "", region: w.region, district: w.district, place: placeTxt(w), phone: w.status === "active" || me ? w.phone : null,
      status: w.status, mine: !!me, matches: Number(w.matches) || 0, createdAt: w.created_at, expiresAt: w.expires_at, rejectReason: me ? w.reject_reason || null : null, postUrl: w.channel_msg_id ? postLink(w.channel_msg_id) : null };
  }
  async function list(user, q = {}) {
    if (!on()) return { ok: true, on: false, items: [], mine: [] };
    const region = regions().includes(q.region) ? q.region : null, kind = KIND[q.kind] ? q.kind : null;
    const ks = kind ? [kind].filter(kindOn) : kindsOn();
    const where = `${region ? " AND region IN (?, ?)" : ""} AND ${kindIn(ks.length ? ks : ["rent"])}`;
    const [rows] = await db.execute(`SELECT * FROM wanted WHERE status = 'active' AND (expires_at IS NULL OR expires_at > NOW())${where} ORDER BY id DESC LIMIT 60`, [...(region ? [region, ALL_UZ] : []), ...(ks.length ? ks : ["rent"])]);
    const [mine] = user ? await db.execute("SELECT * FROM wanted WHERE user_id = ? ORDER BY id DESC LIMIT 20", [user.id]) : [[]];
    return { ok: true, on: true, items: rows.map((w) => view(w, user && Number(w.user_id) === Number(user.id))), mine: mine.map((w) => view(w, true)), terms: TERMS, purposes: PURPOSES, fuels: FUELS, months: MONTHS, extras: EXTRA, nasiya: nasOn(), buy: buyOn(), kinds: kindsOn(), days: days() };
  }
  async function summary(q = {}) {
    const kind = KIND[q.kind] ? q.kind : "rent";
    if (!kindOn(kind)) return { ok: true, on: false, count: 0 };
    const region = regions().includes(q.region) ? q.region : null;
    const [[r]] = await db.execute(`SELECT COUNT(*) c FROM wanted WHERE status = 'active' AND kind = ? AND (expires_at IS NULL OR expires_at > NOW())${region ? " AND region IN (?, ?)" : ""}`, region ? [kind, region, ALL_UZ] : [kind]);
    return { ok: true, on: true, count: Number(r && r.c) || 0 };
  }
  // Ijara egasi: o'z e'loniga mos so'rovlar soni (ilovada «Sizga mos 3 ta so'rov»)
  async function forAd(ad) {
    const ks = adKinds(ad).filter(kindOn);
    if (!ks.length) return [];
    const [rows] = await liveFor(ks, ad.region, 200);
    return rows.filter((w) => Number(w.user_id) !== Number(ad.userId) && adMatches(w, { ...ad, status: "active" })).slice(0, 10).map((w) => view(w, false));
  }

  // ---------- 🖥 Ilovadagi Moderatsiya ----------
  async function pending() {
    const [rows] = await db.execute("SELECT * FROM wanted WHERE status = 'pending' ORDER BY id LIMIT 30");
    return rows.map((w) => ({ ...view(w, true), userId: Number(w.user_id), kindName: KD(w).name, emoji: KD(w).e, rows: rowsOf(w), aboutMe: aboutMe(w), modelsText: modelsOf(w).join(", ") }));
  }
  async function pendingCount() { const [[r]] = await db.execute("SELECT COUNT(*) c FROM wanted WHERE status = 'pending'"); return Number(r && r.c) || 0; }
  // ✏️ Admin tasdiqlashdan oldin tuzatadi: faqat yuborilgan maydonlar o'zgaradi, qolgani e'londagidek
  async function adminEdit(id, f = {}) {
    const w = await getRow(id);
    if (!w || w.status !== "pending") return { ok: false, error: "Allaqachon ko'rib chiqilgan." };
    const has = (k) => Object.prototype.hasOwnProperty.call(f, k), rawBudget = Number(w.budget) ? String(w.budget) : "";
    const b = { kind: w.kind, any: !!Number(w.any_model), models: modelsOf(w), yearFrom: w.year_from, yearTo: w.year_to, fuel: w.fuel, term: w.term, purpose: w.purpose, budget: rawBudget, budgetPer: w.budget_per, cur: w.cur,
      license: w.license, exp: w.exp, about: w.about, region: w.region, district: w.district, phone: w.phone, down: Number(w.down) || "", monthly: Number(w.monthly) || "", months: w.months, extra: w.extra, trans: w.trans, kmMax: w.km_max };
    for (const k of ["yearFrom", "yearTo", "budget", "about", "region", "phone", "down", "monthly"]) if (has(k)) b[k] = f[k];
    if (has("region") && f.region !== w.region) b.district = "";
    if (has("models")) { const t = String(f.models || "").trim(); b.any = !t; b.models = t; }
    const v = validate(b, true); if (v.error) return { ok: false, error: v.error };
    const keys = ["models", "any_model", "year_from", "year_to", "budget", "budget_per", "cur", "about", "region", "district", "phone", "down", "monthly"];
    await db.execute(`UPDATE wanted SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`, [...keys.map((k) => v.w[k] ?? null), id]);
    return { ok: true };
  }

  // ---------- Bot: tugmalar va buyruqlar ----------
  bot.callbackQuery(/^wn_(ok|no):(\d+)$/, async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return ctx.answerCallbackQuery().catch(() => {});
    const id = Number(ctx.match[2]), ok = ctx.match[1] === "ok";
    const r = ok ? await approve(id) : await reject(id, "");
    await ctx.answerCallbackQuery({ text: r.ok ? (ok ? `✅ Tasdiqlandi${r.matched ? ` · ${r.matched} ta egaga xabar` : ""}` : "❌ Rad etildi") : r.error, show_alert: !r.ok }).catch(() => {});
    await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard().text(r.ok ? (ok ? "✅ Tasdiqlandi" : "❌ Rad etildi") : "ℹ️ " + r.error, "noop") }).catch(() => {});
  });
  bot.callbackQuery(/^wn_cl:(\d+)$/, async (ctx) => {
    const r = await close(Number(ctx.match[1]), ctx.from, ctx.from.id === ADMIN_ID);
    await ctx.answerCallbackQuery({ text: r.ok ? "✅ E'lon yopildi. Omad!" : r.error }).catch(() => {});
    if (r.ok) await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard().text("✅ E'lon yopilgan", "noop") }).catch(() => {});
  });
  bot.command(["sorovlar"], async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return;
    const [rows] = await db.execute("SELECT id FROM wanted WHERE status = 'pending' ORDER BY id LIMIT 10");
    if (!rows.length) return ctx.reply("🔎 Kutayotgan «olaman» e'lonlari yo'q.").catch(() => {});
    for (const r of rows) await adminNotice(r.id, null);
  });

  // ---------- ⏱ Muddat va kunlik jamlanma ----------
  async function tick() {
    try {
      const [ex] = await db.execute("SELECT * FROM wanted WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= NOW() LIMIT 50");
      for (const w of ex) {
        await db.execute("UPDATE wanted SET status = 'expired' WHERE id = ?", [w.id]);
        await refreshPost({ ...w, status: "expired" });
        notify(w.user_id, `⌛ «Olaman» e'loningiz (S${w.id} · ${esc(carLine(w))}) muddati tugadi.\n\nHali ham kerak bo'lsa — yangisini qoldiring.`, new InlineKeyboard().url("🔎 Qayta e'lon berish", appLink(KD(w).start)));
      }
      if (on() && isAutoOn("wanted_digest") && CHANNEL_ID) {
        const now = new Date(Date.now() + 5 * 3600e3); // Toshkent vaqti
        const day = now.toISOString().slice(0, 10);
        if (now.getUTCHours() >= 20 && getSetting("wanted:digest_day") !== day) {
          await setSetting("wanted:digest_day", day);
          const [rows] = await db.execute("SELECT * FROM wanted WHERE status = 'active' AND approved_at >= NOW() - INTERVAL 1 DAY ORDER BY region, id LIMIT 20");
          if (rows.length) {
            const lines = rows.map((w, i) => `${i + 1}. ${isBuy(w) ? "🛒" : isNas(w) ? "💳" : "🔑"} <b>${esc(carLine(w))}</b> · ${esc(w.region)}\n    ${isBuy(w) ? `💰 ${esc(buyTxt(w, true))} · 📅 ${esc(yearsTxt(w))}` : isNas(w) ? `💵 ${esc(downTxt(w))} · 🗓 ${esc(monthlyTxt(w))} · ${w.months} oy` : `⏳ ${esc((TERMS[w.term] || "").replace(/ \(.*\)$/, ""))} · 💰 ${esc(shortBudget(w))}`} · 📞 <code>${esc(phoneFmt(w.phone))}</code>`);
            const html = `🔎 <b>Bugun mashina olmoqchilar</b> · ${rows.length} ta e'lon\n\n🛒 — sotib oladi, 🔑 — ijaraga, 💳 — nasiyaga\n\n${lines.join("\n")}\n\nMashinangiz bo'lsa — qo'ng'iroq qiling yoki e'lon bering.\n#sotib_olaman #ijaraga_olaman #nasiyaga_olaman`;
            await bot.api.sendMessage(CHANNEL_ID, html, { parse_mode: "HTML", reply_markup: channelKb(), link_preview_options: { is_disabled: true } }).catch((e) => console.error("🔎 jamlanma:", e.description || e.message));
          }
        }
      }
    } catch (e) { console.error("🔎 wanted tick:", e.message); }
  }
  setInterval(tick, 20 * 60 * 1000).unref();

  const onRentAd = onAd; // eski nom
  return { ensure, on, nasOn, buyOn, kindsOn, pending, pendingCount, adminEdit, validate, apply, approve, reject, close, list, summary, forAd, onAd, onRentAd, matchForWanted, adMatches, caption, cardJpeg, view, tick, TERMS, PURPOSES, FUELS };
}

module.exports = { createWanted, TERMS, PURPOSES, FUELS, KIND, MONTHS, EXTRA, EXTRA_BUY, TRANS, ALL_UZ };
