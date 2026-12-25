// =====================================================================
// 📤 ULASHISH: sotuvchini e'lonini guruhlarga yuborishga undash
//   1) E'lon kanalga chiqqanda — «Guruhlarga yuborish» tugmali xabar        (shr_msg,    ko'rinish 1A / 1B / 1C)
//   2) Guruhda ko'rinishi: matn + havola yoki rasmli e'lon (inline rejim)     (ko'rinish 2A / 2B)
//      Shaxsiy havola (startapp=sh_ID): undan kirgan har bir odam bir marta sanaladi (shr_link)
//   3) Ertasiga bitta eslatma, haqiqiy raqamlar bilan                        (shr_remind, ko'rinish 3A / 3B)
//   6) Oynaga QR qog'oz (A4 PDF): QR dan kirganlar alohida sanaladi             (shr_poster, ko'rinish A / C birga)
//   4) Havoladan N kishi kirsa — bepul UP                                    (shr_reward, ko'rinish 4A / 4B)
// Sozlamalar (bot_settings): share:v1..v5, share:need, share:ups, share:max, share:hour, share:gap
//   5) E'lon UP qilinganda ham — natija va «Guruhlarga yuborish»               (shr_onup,   ko'rinish 5A / 5B), share:gap kunda bir marta
// =====================================================================
const sharp = require("sharp");
const POSTER = require("./poster"); // 🖨 oynaga QR qog'oz
const VARIANTS = {
  1: { title: "E'lon chiqqandagi xabar", key: "shr_msg", list: { A: "Faqat matn", B: "Rasm va 3 qadam", C: "Rasm va mukofot" } },
  2: { title: "Guruhda ko'rinishi", key: "shr_link", list: { A: "Matn va havola", B: "Rasmli e'lon va tugma" } },
  3: { title: "Ertasiga eslatma", key: "shr_remind", list: { A: "Faqat matn", B: "Raqamli kartochka" } },
  4: { title: "Bepul UP mukofoti", key: "shr_reward", list: { A: "Faqat botda xabar", B: "Botda xabar va ilovada hisob" } },
  // multi — sotuvchiga bir nechta ko'rinish birga taklif qilinadi (kamida bittasi yoqilgan turadi)
  6: { title: "Oynaga QR qog'oz", key: "shr_poster", multi: true, list: POSTER.VARIANTS },
  // 🎴 Kartalar (social.js). fixed — ko'rinish mashinalar soniga qarab o'zi tanlanadi
  7: { title: "«Qaysi birini olay?»", key: "shr_compare", fixed: true, list: { A: "2 ta mashina yonma-yon", B: "3 ta mashina ro'yxati" } },
  8: { title: "«Yangi mashina muborak!»", key: "shr_greet", multi: true, list: { A: "Qizil lenta", B: "Guvohnoma", C: "Yo'l belgisi «Oq yo'l!»" } },
  9: { title: "«Mashinam qancha turadi?»", key: "shr_value", list: { A: "Narx va oraliq", B: "Avtomobil raqami uslubida" } },
  5: { title: "UP qilingandagi xabar", key: "shr_onup", list: { A: "Faqat matn", B: "Raqamli kartochka" } },
};
const NUMS = { // sozlama: [boshlang'ich, eng kam, eng ko'p, nomi, birligi]
  need: [20, 1, 1000, "Nechta odam kirsa", "kishi"],
  ups: [1, 1, 10, "Nechta bepul UP beriladi", "ta"],
  max: [1, 1, 50, "Bitta e'longa ko'pi bilan necha marta", "marta"],
  hour: [19, 9, 21, "Eslatma soati", ":00"],
  gap: [3, 1, 30, "Bitta e'longa necha kunda bir marta", "kun"],
};
const FEATURES = [
  { key: "shr_msg", group: "ulash", btn: "E'lon chiqqanda «guruhlarga yuboring»", title: "📤 E'lon kanalga chiqqanda sotuvchiga «Guruhlarga yuborish» tugmali xabar boradi. O'chirilsa — oddiy «Tabriklaymiz» xabari", when: "e'lon kanalga chiqqanda" },
  { key: "shr_link", group: "ulash", btn: "Havoladan kirganlarni sanash", title: "🔗 Sotuvchi ulashgan havoladan necha kishi kirgani sanaladi (bir odam bir marta, egasi va admin sanalmaydi). O'chirilsa — mukofot ham ishlamaydi", when: "havola ochilganda" },
  { key: "shr_remind", group: "ulash", btn: "Ertasiga bitta eslatma", title: "👀 E'lon natijasi va «yana guruhga yuboring» eslatmasi, har e'longa faqat bir marta. Sotuvchi «Boshqa eslatmang» deb o'chira oladi", when: "ertasiga, belgilangan soatda" },
  { key: "shr_reward", group: "ulash", btn: "Mukofot: bepul UP", title: "🎁 Havoladan belgilangan son odam kirsa — sotuvchiga bepul UP. Sonlar: admin panel → Ulashish", when: "maqsadga yetganda" },
  { key: "shr_onup", group: "ulash", btn: "UP qilinganda ham «guruhlarga yuboring»", title: "🚀 E'lon UP qilinganda ham natija va «Guruhlarga yuborish» tugmasi boradi. Har kuni UP qiladiganga har safar emas, belgilangan kunda bir marta; orada — oddiy xabar", when: "e'lon tepaga ko'tarilganda" },
  { key: "shr_views", group: "ulash", btn: "Ilovadagi ko'rishlar sonini ko'rsatish", title: "👁 UP va ertasiga eslatma xabarida «ilovada N kishi ko'rdi» chiqsinmi. Ilovada odam ko'payganda yoqing (3 tadan kam bo'lsa baribir chiqmaydi)", when: "UP va eslatmada" },
  { key: "shr_poster", group: "ulash", btn: "Oynaga QR qog'oz (A4)", title: "🖨 Sotuvchi e'lonidan tayyor A4 varaq oladi: SOTILADI, narx, telefon va QR kod. Mashina oynasiga yopishtiradi, o'tkinchi skanerlasa — e'lon ochiladi", when: "sotuvchi so'raganda" },
  { key: "shr_qrtip", group: "ulash", btn: "E'lon chiqqanda QR qog'oz haqida eslatma", title: "🖨 Yangi e'lon kanalga chiqqandagi xabarga «Mashina oynasiga QR qog'oz yopishtiring» qatori qo'shiladi. O'chirilsa — faqat tugmaning o'zi qoladi", when: "e'lon kanalga chiqqanda" },
  { key: "shr_compare", group: "ulash", btn: "«Qaysi birini olay?» (ovoz berish)", title: "🤔 Xaridor saqlaganlaridan 2–3 tasini belgilab, guruhiga solishtirma rasm va ovoz berish yuboradi", when: "ilovada «Saqlangan»" },
  { key: "shr_greet", group: "ulash", btn: "«Yangi mashina muborak!» kartasi", title: "🎉 Mashina olgan odamga chiroyli tabrik kartasi: ism, mashina va rasm. O'zi yoki do'sti yasaydi", when: "ilovada «Xizmatlar», botda /muborak" },
  { key: "shr_value", group: "ulash", btn: "Baholash kartasi", title: "🧮 Narx aniqlangach natijani rasm qilib do'stlarga yuborish. O'xshash e'lonlar kam bo'lsa — karta chiqmaydi", when: "mashina baholanganda" },
];

function createShare(d) {
  const { db, bot, ADMIN_ID, InlineKeyboard, InputFile, isAutoOn, getSetting, setSetting } = d;
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const log = (...a) => console.error("📤 ulashish:", ...a);
  const plain = (s) => String(s == null ? "" : s).replace(/<[^>]*>/g, "");
  const num = (k) => { const [def, lo, hi] = NUMS[k], n = parseInt(getSetting("share:" + k), 10); return Number.isFinite(n) && n >= lo && n <= hi ? n : def; };
  const linkOn = () => isAutoOn("shr_link");
  const rewardOn = () => linkOn() && isAutoOn("shr_reward");
  // multi bo'limda — yoqilgan harflar («AC»)
  const vm = (n) => { const all = Object.keys(VARIANTS[n].list), x = String(getSetting(n === 6 ? "share:poster" : "share:v" + n) || ""), on = all.filter((k) => x.includes(k)); return on.length ? on : all; };
  const v = (n) => { if (VARIANTS[n].multi) return vm(n).join(""); const x = getSetting("share:v" + n); return VARIANTS[n].list[x] ? x : "B"; };
  const store = async (buf) => { // rasmni Telegram'ga yuklab file_id olish: xabar darrov o'chiriladi, file_id qoladi
    const chat = d.storeChat || ADMIN_ID, m = await bot.api.sendPhoto(chat, new InputFile(buf, "karta.jpg"), { disable_notification: true });
    bot.api.deleteMessage(chat, m.message_id).catch(() => {}); return m.photo[m.photo.length - 1].file_id;
  };
  const social = require("./social").createSocial({ db, bot, ADMIN_ID, InlineKeyboard, InputFile, isAutoOn, appLink: d.appLink, botName: d.botName || "arzonida_bot", photo: d.photo, store, mileage: d.mileage,
    price: (ad) => plain((d.priceShort || d.price)(ad)), webappUrl: d.webappUrl, inlineReady: () => inlineReady(), styles: (n) => vm(n), style: (n) => v(n), model: d.model, estimate: d.estimate });
  const isRent = (ad) => ad.deal_type === "rent";
  const doing = (ad) => (isRent(ad) ? "Mashinamni ijaraga beraman" : ad.nasiya_json ? "Mashinamni nasiyaga ham sotaman" : "Mashinamni sotyapman");
  const priceOf = (ad) => plain(d.price(ad));
  const nameOf = (ad) => `${ad.carDetails}${ad.year ? ", " + ad.year : ""}`;
  const appUrl = (ad) => d.appLink((linkOn() ? "sh_" : "ad_") + ad.id);

  async function ensure() {
    await db.execute(`CREATE TABLE IF NOT EXISTS ad_share (ad_id INT PRIMARY KEY, sent_at DATETIME NULL, remind_at DATETIME NULL, rewarded INT NOT NULL DEFAULT 0,
      card_file VARCHAR(255) NULL, card_key VARCHAR(120) NULL, INDEX (sent_at))`);
    await db.execute("ALTER TABLE ad_share ADD COLUMN up_at DATETIME NULL").catch(() => {});
    await db.execute("CREATE TABLE IF NOT EXISTS ad_share_hits (ad_id INT NOT NULL, user_id BIGINT NOT NULL, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (ad_id, user_id), INDEX (at))");
    await db.execute("ALTER TABLE ad_share ADD COLUMN posters INT NOT NULL DEFAULT 0").catch(() => {});
    await db.execute("CREATE TABLE IF NOT EXISTS ad_qr_hits (ad_id INT NOT NULL, user_id BIGINT NOT NULL, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (ad_id, user_id), INDEX (at))");
    await social.ensure();
    await db.execute("CREATE TABLE IF NOT EXISTS ad_share_mute (user_id BIGINT PRIMARY KEY)");
  }

  // ---------- Inline rejim (BotFather → /setinline) yoqilganmi ----------
  let inlineState = null, inlineAt = 0;
  async function inlineReady(fresh) {
    if (inlineState !== null && !fresh && Date.now() - inlineAt < 10 * 60 * 1000) return inlineState;
    try { inlineState = !!(await bot.api.getMe()).supports_inline_queries; inlineAt = Date.now(); } catch (e) { if (inlineState === null) return false; }
    return inlineState;
  }
  function shareText(ad) { return `🚗 ${doing(ad)}: ${nameOf(ad)}, ${priceOf(ad)}, ${ad.region}. Tanishlaringizga ham ayting 🙏`; }
  const shareUrl = (ad) => `https://t.me/share/url?url=${encodeURIComponent(appUrl(ad))}&text=${encodeURIComponent(shareText(ad))}`;
  async function addShareBtn(kb, ad, text = "📤 Guruhlarga yuborish") {
    // Ilova sahifasi Telegram'ning tayyor «kimga yuborasiz» oynasini ochadi: chatni tanlaydi — xabar ketadi, rasmni bosish shart emas
    if (v(2) === "B" && d.webappUrl && (await inlineReady())) return kb.webApp(text, `${d.webappUrl}/#/share/${ad.id}`);
    if (v(2) === "B" && (await inlineReady())) return kb.add({ text, switch_inline_query_chosen_chat: { query: "e" + ad.id, allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true } });
    return kb.url(text, shareUrl(ad));
  }

  // ---------- Hisob ----------
  async function visits(ids) {
    const m = new Map(); if (!ids.length) return m;
    const q = ids.map(() => "?").join(",");
    const [a] = await db.execute(`SELECT ad_id, COUNT(*) c FROM ad_share_hits WHERE ad_id IN (${q}) GROUP BY ad_id`, ids);
    const [b] = await db.execute(`SELECT ad_id, rewarded FROM ad_share WHERE ad_id IN (${q})`, ids);
    ids.forEach((id) => m.set(Number(id), { n: 0, rewarded: 0 }));
    a.forEach((r) => (m.get(Number(r.ad_id)).n = Number(r.c)));
    b.forEach((r) => (m.get(Number(r.ad_id)).rewarded = Number(r.rewarded) || 0));
    return m;
  }
  function progress(x) {
    const need = num("need"), max = num("max"), done = x.rewarded >= max;
    return { need, max, done, cur: done ? need : Math.max(0, Math.min(need, x.n - x.rewarded * need)) };
  }
  // Ilova uchun: har bir faol e'lon — necha kishi kirgan, mukofotgacha qancha qoldi
  async function forAds(ids) {
    const out = new Map(); if (!isAutoOn("shr_msg") && !linkOn() && !posterOn()) return out;
    const m = await visits(ids).catch(() => new Map()), qr = posterOn() ? await qrCounts(ids).catch(() => new Map()) : null;
    for (const id of ids) {
      const x = m.get(Number(id)) || { n: 0, rewarded: 0 }, p = progress(x);
      out.set(Number(id), { n: linkOn() ? x.n : null, reward: rewardOn() && v(4) === "B" ? { need: p.need, cur: p.cur, done: p.done, ups: num("ups"), got: x.rewarded } : null, poster: posterOn(), qr: qr ? qr.get(Number(id)) || 0 : null });
    }
    return out;
  }
  // Havoladan kimdir kirdi (startapp=sh_ID)
  async function hit(adId, userId) {
    if (!linkOn() || !adId || !userId || Number(userId) === ADMIN_ID) return false;
    const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ?", [adId]);
    if (!ad || ad.status !== "active" || Number(ad.userId) === Number(userId)) return false;
    const [r] = await db.execute("INSERT IGNORE INTO ad_share_hits (ad_id, user_id) VALUES (?, ?)", [ad.id, userId]);
    if (!r || !r.affectedRows) return false;
    await db.execute("INSERT IGNORE INTO ad_share (ad_id) VALUES (?)", [ad.id]);
    if (rewardOn() && Number(ad.userId) !== ADMIN_ID) await reward(ad);
    return true;
  }
  // ---------- 🖨 Oynaga QR qog'oz ----------
  const posterOn = () => isAutoOn("shr_poster");
  async function qrCounts(ids) {
    const m = new Map(); if (!ids.length) return m;
    const [r] = await db.execute(`SELECT ad_id, COUNT(*) c FROM ad_qr_hits WHERE ad_id IN (${ids.map(() => "?").join(",")}) GROUP BY ad_id`, ids);
    r.forEach((x) => m.set(Number(x.ad_id), Number(x.c))); return m;
  }
  // QR skanerlandi (startapp=qr_ID): alohida sanaladi, bepul UP hisobiga kirmaydi
  async function qrHit(adId, userId) {
    if (!adId || !userId || Number(userId) === ADMIN_ID) return false;
    const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ?", [adId]);
    if (!ad || Number(ad.userId) === Number(userId)) return false;
    const [r] = await db.execute("INSERT IGNORE INTO ad_qr_hits (ad_id, user_id) VALUES (?, ?)", [ad.id, userId]);
    return !!(r && r.affectedRows);
  }
  function posterData(ad) {
    const p = String(ad.phone || "").replace(/\D/g, ""), nine = p.length === 12 && p.startsWith("998") ? p.slice(3) : p;
    const phone = nine.length === 9 ? `${nine.slice(0, 2)} ${nine.slice(2, 5)} ${nine.slice(5, 7)} ${nine.slice(7)}` : "+" + p;
    const spec = [ad.year ? `${ad.year}-yil` : "", d.mileage(ad), ad.transmission].filter((x) => x && x !== "—").join(" · ");
    return { word: isRent(ad) ? "IJARAGA BERILADI" : ad.nasiya_json ? "NASIYAGA SOTILADI" : "SOTILADI", car: ad.carDetails, spec, price: d.priceShort ? plain(d.priceShort(ad)) : priceOf(ad), phone, url: d.appLink("qr_" + ad.id), bot: "@" + (d.botName || "arzonida_bot") };
  }
  // Ilova uchun: yoqilgan ko'rinishlarning kichik rasmlari
  async function posterPreviews(ad) {
    const out = []; for (const k of vm(6)) out.push({ k, name: POSTER.VARIANTS[k], img: "data:image/jpeg;base64," + (await POSTER.jpeg(k, posterData(ad), 640)).toString("base64") });
    return out;
  }
  const pdfName = (ad, k) => `${String(ad.carDetails).normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "elon"}-${ad.id}${k ? "-" + POSTER.VARIANTS[k].replace(/'/g, "").replace(/[^A-Za-z0-9]+/g, "-") : ""}.pdf`;
  const posterErr = (e) => { log("qog'oz:", e.description || e.message); return { ok: false, error: /blocked|initiate|chat not found/i.test(e.description || "") ? "Bot sizga yoza olmayapti. Avval botda /start bosing." : "Fayl tayyorlab bo'lmadi, qayta urinib ko'ring." }; };
  // Botda: yoqilgan barcha dizaynlar birdaniga tayyor PDF bo'lib keladi — tanlash bosqichi yo'q, sotuvchi yoqqanini yuklab chiqaradi
  async function sendPosters(chat, ad) {
    const ks = vm(6); if (ks.length === 1) return sendPoster(chat, ad, ks[0]);
    try {
      const o = posterData(ad), files = [];
      for (const k of ks) files.push({ k, pdf: await POSTER.pdf(k, o), th: await POSTER.jpeg(k, o, 320) }); // navbat bilan: xotira kam ketadi
      const cap = `🖨 <b>Oynaga QR qog'oz tayyor</b> (A4, ${ks.length} xil dizayn)\n\n1. Yoqqan faylni bosib oching va yuklab oling.\n2. Printerdan yoki kopiya markazida chiqaring: A4, «Yotiq» (landscape).\n3. Oynaga ichkaridan, yozuvini tashqariga qaratib yopishtiring.\n4. Telefoningizda bir marta skanerlab ko'ring.\n\n<i>Narxni o'zgartirsangiz, qog'ozni qaytadan oling. QR eskirmaydi: doim hozirgi e'lonni ochadi.</i>`;
      const extra = (i) => (i === files.length - 1 ? { caption: cap, parse_mode: "HTML" } : {});
      try {
        await bot.api.sendMediaGroup(chat, files.map((f, i) => ({ type: "document", media: new InputFile(f.pdf, pdfName(ad, f.k)), thumbnail: new InputFile(f.th, "t.jpg"), ...extra(i) })));
      } catch (e) {
        if (e.error_code !== 400 || /chat not found/i.test(e.description || "")) throw e; // to'plam qabul qilinmasa — bittalab
        log("qog'oz to'plam:", e.description);
        for (let i = 0; i < files.length; i++) await bot.api.sendDocument(chat, new InputFile(files[i].pdf, pdfName(ad, files[i].k)), extra(i));
      }
      await db.execute("INSERT INTO ad_share (ad_id, posters) VALUES (?, 1) ON DUPLICATE KEY UPDATE posters = posters + 1", [ad.id]).catch(() => {});
      return { ok: true, n: files.length };
    } catch (e) { return posterErr(e); }
  }
  async function sendPoster(chat, ad, k, sample) {
    if (!POSTER.VARIANTS[k] || (!sample && !vm(6).includes(k))) return { ok: false, error: "Bu ko'rinish hozir yopiq" };
    try {
      const file = await POSTER.pdf(k, posterData(ad));
      await bot.api.sendDocument(chat, new InputFile(file, pdfName(ad)), { parse_mode: "HTML",
        caption: `🖨 <b>Oynaga qog'oz tayyor</b> (A4, «${POSTER.VARIANTS[k]}»)\n\n1. Faylni printerdan yoki kopiya markazida chiqaring. «Yotiq» (landscape), A4.\n2. Oynaga ichkaridan, yozuvini tashqariga qaratib yopishtiring.\n3. O'zingiz telefoningizda bir marta skanerlab ko'ring.\n\n<i>Narxni o'zgartirsangiz, qog'ozni qaytadan oling. QR eskirmaydi: doim hozirgi e'lonni ochadi.</i>` });
      if (!sample) await db.execute("INSERT INTO ad_share (ad_id, posters) VALUES (?, 1) ON DUPLICATE KEY UPDATE posters = posters + 1", [ad.id]).catch(() => {});
      return { ok: true };
    } catch (e) { return posterErr(e); }
  }
  async function reward(ad) {
    const x = (await visits([Number(ad.id)])).get(Number(ad.id)), want = Math.min(Math.floor(x.n / num("need")), num("max"));
    if (want <= x.rewarded) return;
    // Bir vaqtda ikki kishi kirsa ham mukofot bir marta berilsin
    const [u] = await db.execute("UPDATE ad_share SET rewarded = ? WHERE ad_id = ? AND rewarded = ?", [want, ad.id, x.rewarded]);
    if (!u || !u.affectedRows) return;
    const ups = num("ups") * (want - x.rewarded);
    await db.execute("UPDATE users SET free_ups = free_ups + ? WHERE id = ?", [ups, ad.userId]);
    const m = rewardMsg(ad, x.n, ups);
    await bot.api.sendMessage(ad.userId, m.html, { parse_mode: "HTML", reply_markup: m.kb }).catch(() => {});
    if (d.log) d.log(`🎁 Ulashish mukofoti: #${ad.id} ${ad.carDetails} — havoladan ${x.n} kishi, egasiga ${ups} ta bepul UP`);
  }

  // ---------- 🖼 Rasmlar ----------
  const W = 1200;
  async function image(kind, ad, o = {}) {
    if (kind === "social") { const l = await sampleAds(); return l.length ? social.sampleImage(o.n, o.k, l) : null; }
    if (kind === "poster") return POSTER.jpeg(o.k, posterData(ad), 900);
    const U = require("./postcard2").util, { T, fit } = U, PH = 800;
    const strip = { steps: 270, goal: 210, stats: 270, card: 0 }[kind], H = PH + strip;
    const photo = await sharp(await d.photo(String(ad.photoId || "").split(",")[0])).rotate().resize(W, PH, { fit: "cover" }).toBuffer();
    const nm = fit(nameOf(ad), 1100, 74, 40), pr = fit(`${priceOf(ad)} · ${ad.region}`, 1100, 54, 32);
    const tag = { steps: "Kanalda", goal: "Kanalda", stats: "E'lon natijasi" }[kind];
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color="#06101e" stop-opacity="0"/><stop offset="1" stop-color="#06101e" stop-opacity=".9"/></linearGradient></defs>
      <rect width="${W}" height="${PH}" fill="url(#g)"/>${T(50, PH - 118, nm.t, { size: nm.sz, w: 800, fill: "#fff" })}${T(50, PH - 44, pr.t, { size: pr.sz, w: 700, fill: "#ffc83d" })}`;
    if (tag) { const w = tag.length * 24 + (kind === "stats" ? 64 : 110); s += `<rect x="46" y="46" width="${w}" height="78" rx="39" fill="#12a150"/>${kind === "stats" ? "" : `<path d="M76 86l12 13 24-27" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`}${T(kind === "stats" ? 46 + w / 2 : 128, 99, tag, { size: 40, w: 700, fill: "#fff", a: kind === "stats" ? "middle" : "start" })}`; }
    else s += `<rect x="40" y="40" width="352" height="96" rx="26" fill="#06101e" fill-opacity=".55"/>${U.logo(56, 54, 68, true)}${U.brandText(140, 104, 46, true)}`;
    if (kind === "steps") {
      s += `<rect y="${PH}" width="${W}" height="${strip}" fill="#16283b"/>`;
      [["E'lon berildi"], ["Kanalga chiqdi"], ["Guruhlarga", "yuborish"]].forEach((t, i) => {
        const x = 200 + i * 400, y = PH + 78, last = i === 2;
        if (i < 2) s += `<path d="M${x + 66} ${y}H${x + 334}" stroke="${i ? "#ffc83d" : "#12a150"}" stroke-width="6"${i ? ' stroke-dasharray="14 14"' : ""}/>`;
        s += last ? `<circle cx="${x}" cy="${y}" r="45" fill="none" stroke="#ffc83d" stroke-width="7" stroke-dasharray="17 11"/>${T(x, y + 17, "3", { size: 50, w: 800, fill: "#ffc83d", a: "middle" })}`
          : `<circle cx="${x}" cy="${y}" r="47" fill="#12a150"/><path d="M${x - 20} ${y + 1}l14 15 27-31" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
        t.forEach((l, k) => (s += T(x, y + 106 + k * 48, l, { size: 41, w: 700, fill: last ? "#ffd257" : "#8fe0b0", a: "middle" })));
      });
    } else if (kind === "goal") {
      const w = 1100, f = Math.max(o.cur ? 34 : 0, Math.round((w * o.cur) / o.need));
      s += `<rect y="${PH}" width="${W}" height="${strip}" fill="#14305c"/>${T(50, PH + 84, `${o.ups > 1 ? o.ups + " ta bepul" : "Bepul"} UP`, { size: 50, w: 800, fill: "#fff" })}${T(1150, PH + 84, `${o.cur} / ${o.need} kishi`, { size: 50, w: 800, fill: "#ffc83d", a: "end" })}
        <rect x="50" y="${PH + 122}" width="${w}" height="38" rx="19" fill="#0b1e3d"/><rect x="50" y="${PH + 122}" width="${f}" height="38" rx="19" fill="#ffc83d"/>`;
    } else if (kind === "stats") {
      s += `<rect y="${PH}" width="${W}" height="${strip}" fill="#14305c"/>`;
      const cells = [...(o.views ? [[o.views, "ilovada", "ko'rdi"]] : []), ...(o.n ? [[o.n, "sizning", "havolangizdan", 1]] : []), ...(o.contacts ? [[o.contacts, "raqamni", "ochdi"]] : [])]; // 0 lar chiqmaydi
      cells.forEach(([n, a, b, y], i) => { const x = (W / cells.length) * (i + 0.5); s += T(x, PH + 112, String(n), { size: 92, w: 800, fill: y ? "#ffc83d" : "#fff", a: "middle" }) + T(x, PH + 172, a, { size: 40, w: 600, fill: "#b9cbe6", a: "middle" }) + T(x, PH + 220, b, { size: 40, w: 600, fill: "#b9cbe6", a: "middle" }); });
    }
    s += "</svg>";
    return sharp({ create: { width: W, height: H, channels: 3, background: "#06101e" } }).composite([{ input: photo, top: 0, left: 0 }, { input: Buffer.from(s), top: 0, left: 0 }]).jpeg({ quality: 86 }).toBuffer();
  }

  // ---------- Xabarlar: rasm (yoki null) + matn. Yuborish, namuna va admin paneldagi ko'rinish — bittasi ----------
  function published(ad, k) {
    const end = `${posterOn() && isAutoOn("shr_qrtip") ? "\n\n🖨 <b>Mashina oynasiga QR qog'oz yopishtiring:</b> ko'chada ko'rgan odam skanerlab, e'loningizni ochadi." : ""}\n\n<i>${isRent(ad) ? "Mashina band bo'lsa" : "Mashina sotilsa"} — «📂 Mening e'lonlarim» bo'limida belgilab qo'ying.</i>`;
    if (k === "C" && !rewardOn()) k = "B";
    if (k === "A") return { img: null, html: `🎉 <b>${esc(ad.carDetails)}</b> e'loningiz kanalga chiqdi!\n\n✅ E'lon berildi\n✅ Kanalga joylandi\n⬜️ <b>Guruhlarga yuborilmadi</b>\n\n${isRent(ad) ? "Mijoz" : "Xaridor"} tanishlar orasidan ham chiqishi mumkin. Hozir 3 ta guruhga yuboring: mahalla, ish, qarindoshlar 👇` + end };
    if (k === "C") return { img: "goal", o: { cur: 0, need: num("need"), ups: num("ups") }, html: `<b>Guruhlarga yuboring, ${num("ups")} ta bepul UP oling!</b>\n\nHavolangizdan ${num("need")} kishi kirsa, e'loningizni kanalda bepul yana tepaga chiqarasiz. O'zingiz a'zo bo'lgan guruhlarga yuboring 👇` + end };
    return { img: "steps", html: `🎉 <b>Kanalga chiqdi, oxirgi qadam qoldi!</b>\n\nTanishlaringiz ham ko'rsin: mahalla, ish va qarindoshlar guruhiga yuboring 👇` + end };
  }
  // Ilovadagi ko'rishlar soni faqat «shr_views» yoqilganda chiqadi (hali ilovada odam kam)
  function statImg(st, n) {
    const o = { views: isAutoOn("shr_views") && st.views >= 3 ? st.views : null, contacts: st.contacts || null, n: n || null };
    return o.views || o.contacts || o.n ? { img: "stats", o } : { img: "card" }; // ko'rsatadigan raqam yo'q — mashina rasmi, narxi
  }
  function reminder(ad, k, st) {
    const n = linkOn() ? st.n : null, views = isAutoOn("shr_views") && st.views >= 3;
    const body = n ? `<b>Siz yuborgan havoladan ${n} kishi kirdi 👏</b>\n\nYana bitta guruhga yuborsangiz, ko'proq odam ko'radi 👇`
      : `${n === 0 ? "Havolangizdan hali hech kim kirmadi. " : ""}${num("hour") >= 17 ? "Kechqurun guruhlarda odam ko'p bo'ladi, hozir yuborib ko'ring" : "Guruhlaringizga yuborib ko'ring, ko'proq odam ko'radi"} 👇`;
    if (k === "B") return { ...statImg(st, n), html: n ? body : `👀 <b>${esc(ad.carDetails)}</b> e'loningiz kanalda turibdi.\n\n${body}` };
    return { img: null, html: `👀 <b>${esc(ad.carDetails)}</b> ${views ? `e'loningizni ilovada <b>${st.views} kishi</b> ko'rdi.` : "e'loningiz kanalda turibdi."}${st.contacts ? ` Raqamingizni <b>${st.contacts} kishi</b> ochdi.` : ""}\n\n${body}` };
  }
  function upped(ad, k, st) {
    const n = linkOn() ? st.n : null;
    const html = `🚀 <b>${esc(ad.carDetails)}</b> kanalda yana tepaga chiqdi!\n\n${n ? `Shu paytgacha siz yuborgan havoladan <b>${n} kishi</b> kirgan 👏 ` : ""}Hozir guruhlarga ham yuborsangiz, kanaldan tashqaridagilar ham ko'radi 👇`;
    return k === "B" ? { ...statImg(st, n), html } : { img: null, html };
  }
  const rewardMsg = (ad, n, ups) => ({ img: null, html: `🎁 <b>Tabriklaymiz, ${ups} ta bepul UP oldingiz!</b>\n\n<b>${esc(ad.carDetails)}</b> havolangizdan ${n} kishi kirdi. E'loningizni kanalda yana tepaga chiqarishingiz mumkin 👇`,
    kb: new InlineKeyboard().text("🚀 Hozir ko'tarish", `shr_up:${ad.id}`).row().text("🕖 Keyinroq", "shr_later") });
  async function deliver(chat, ad, m, kb) {
    const opt = { parse_mode: "HTML", reply_markup: kb };
    if (m.img) {
      let buf = null;
      try { buf = await image(m.img, ad, m.o); } catch (e) { log("rasm:", e.message); }
      if (buf) return bot.api.sendPhoto(chat, new InputFile(buf, "elon.jpg"), { caption: m.html, ...opt });
    }
    return bot.api.sendMessage(chat, m.html, { ...opt, link_preview_options: { is_disabled: true } });
  }
  async function pubKb(ad, msgId) { const kb = await addShareBtn(new InlineKeyboard(), ad); if (posterOn()) kb.row().text("🖨 Oynaga QR qog'oz", `qrp:${ad.id}`); if (msgId) kb.row().url("👀 E'lonimni ko'rish", d.postLink(msgId)); return kb; }
  async function remKb(ad) { return (await addShareBtn(new InlineKeyboard(), ad)).row().text("🔕 Boshqa eslatmang", "shr_mute"); }

  // E'lon kanalga chiqdi. true — xabar yuborildi (index.js eski «Tabriklaymiz» xabarini yubormaydi)
  async function onPublished(ad, msgId) {
    if (!isAutoOn("shr_msg")) return false;
    try {
      await deliver(ad.userId, ad, published(ad, v(1)), await pubKb(ad, msgId));
      await db.execute("INSERT INTO ad_share (ad_id, sent_at) VALUES (?, NOW()) ON DUPLICATE KEY UPDATE sent_at = COALESCE(sent_at, NOW())", [ad.id]).catch((e) => log(e.message));
      if (v(2) === "B" && (await inlineReady())) cardFile(ad).catch(() => {}); // guruhga yuborilganda darrov tayyor tursin
      return true;
    } catch (e) { if (/blocked|deactivated|chat not found/i.test(e.description || e.message || "")) return true; log(e.description || e.message); return false; }
  }

  // E'lon UP qilindi. false — hozir yuborilmadi (o'chiq yoki yaqinda borgan), chaqirgan joy oddiy xabarini yuboradi
  async function onUp(ad, msgId) {
    if (!isAutoOn("shr_onup") || ad.source === "import") return false;
    try {
      // Ko'p e'lonli sotuvchiga kuniga bitta; yangi chiqqan e'longa xabar borgan bo'lsa — shu kuni takrorlanmaydi
      const [[b]] = await db.execute("SELECT COUNT(*) c FROM ad_share s JOIN ads a ON a.id = s.ad_id WHERE a.userId = ? AND s.up_at >= NOW() - INTERVAL 20 HOUR", [ad.userId]);
      if (b && Number(b.c)) return false;
      await db.execute("INSERT IGNORE INTO ad_share (ad_id) VALUES (?)", [ad.id]);
      const [u] = await db.execute("UPDATE ad_share SET up_at = NOW() WHERE ad_id = ? AND (up_at IS NULL OR up_at <= NOW() - INTERVAL ? HOUR) AND (sent_at IS NULL OR sent_at <= NOW() - INTERVAL 20 HOUR)", [ad.id, num("gap") * 24 - 4]);
      if (!u || !u.affectedRows) return false;
      const x = (await visits([Number(ad.id)])).get(Number(ad.id));
      await deliver(ad.userId, ad, upped(ad, v(5), { views: Number(ad.views) || 0, contacts: Number(ad.contacts) || 0, n: x.n }), await pubKb(ad, msgId));
      return true;
    } catch (e) { if (/blocked|deactivated|chat not found/i.test(e.description || e.message || "")) return true;
      log("UP:", e.description || e.message); await db.execute("UPDATE ad_share SET up_at = NULL WHERE ad_id = ?", [ad.id]).catch(() => {}); return false; } // yuborilmadi — keyingi UP da qayta urinadi
  }

  // Oraliqdagi oddiy UP xabari ostiga ham ulashish tugmasi (shr_onup o'chiq bo'lsa — tugmasiz, avvalgidek)
  async function upKb(ad, msgId) {
    if (!isAutoOn("shr_onup") || ad.source === "import") return undefined;
    try { const kb = await addShareBtn(new InlineKeyboard(), ad); if (msgId) kb.row().url("👀 E'lonimni ko'rish", d.postLink(msgId)); return kb; } catch (e) { log("UP tugma:", e.message); return undefined; }
  }

  // ---------- 2B: guruhga rasmli e'lon (inline) ----------
  // Rasm Telegram'ga bir marta yuklanadi (log kanaliga jimgina yuborib, darrov o'chiriladi), keyin file_id ishlatiladi
  const making = new Map();
  async function cardFile(ad) {
    const key = `${nameOf(ad)}|${priceOf(ad)}|${ad.region}|${String(ad.photoId || "").slice(0, 24)}`.slice(0, 120);
    const [[r]] = await db.execute("SELECT card_file, card_key FROM ad_share WHERE ad_id = ?", [ad.id]);
    if (r && r.card_file && r.card_key === key) return r.card_file;
    if (making.has(ad.id)) return making.get(ad.id);
    const job = (async () => {
      const f = await store(await image("card", ad));
      await db.execute("INSERT INTO ad_share (ad_id, card_file, card_key) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE card_file = VALUES(card_file), card_key = VALUES(card_key)", [ad.id, f, key]);
      return f;
    })().finally(() => making.delete(ad.id));
    making.set(ad.id, job);
    return job;
  }
  function groupCaption(ad) {
    const spec = [d.mileage(ad), ad.transmission, ad.fuel].filter((x) => x && x !== "—").join(" · ");
    return `🚗 <b>${doing(ad)}</b>\n${esc(nameOf(ad))}\n💰 <b>${esc(priceOf(ad))}</b> · 📍 ${esc(ad.region)}${spec ? "\n" + esc(spec) : ""}\n\nTanishlaringizga ham ayting 🙏`;
  }
  const HINT = { text: "👇 Yuborish uchun rasmni bosing", start_parameter: "ulashish" }; // natijalar tepasidagi yozuv
  async function adResult(ad, card) {
    const first = String(ad.photoId || "").split(",")[0]; if (!first) return null;
    let file = first;
    if (card) file = await Promise.race([cardFile(ad), new Promise((r) => setTimeout(() => r(first), 7000))]).catch((e) => { log("inline rasm:", e.description || e.message); return first; });
    return { type: "photo", id: `ad${ad.id}`, photo_file_id: file, title: nameOf(ad), description: `${priceOf(ad)} · ${ad.region}`, caption: groupCaption(ad), parse_mode: "HTML",
      reply_markup: new InlineKeyboard().url("📱 Batafsil va barcha rasmlar", appUrl(ad)) };
  }
  // Ilova uchun tayyor xabar (WebApp.shareMessage). Bo'lmasa — msgId null, ilova inline yoki havola bilan yuboradi
  async function prepare(uid, { ad, card }) {
    let x = null, out = { ok: true, msgId: null, inline: null, url: null };
    if (card) { x = await social.inlineResult(card, uid); if (!x) return { ok: false, error: "Karta topilmadi." }; out.inline = "k" + card; }
    else {
      const [[a]] = await db.execute("SELECT * FROM ads WHERE id = ? AND status = 'active'", [ad]);
      if (!a || (Number(a.userId) !== Number(uid) && Number(uid) !== ADMIN_ID)) return { ok: false, error: "E'lon faol emas yoki sizga tegishli emas." };
      out = { ...out, title: nameOf(a), price: priceOf(a), url: shareUrl(a) };
      if (v(2) !== "B") return out;
      x = await adResult(a, true); out.inline = "e" + a.id;
    }
    if (!(await inlineReady())) { out.inline = null; }
    if (x) try { const r = await bot.api.raw.savePreparedInlineMessage({ user_id: uid, result: x, allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true }); out.msgId = r.id; }
    catch (e) { log("tayyor xabar:", e.description || e.message); }
    return out;
  }
  async function onInline(ctx) {
    const q = String(ctx.inlineQuery.query || "").trim(), m = /^e(\d{1,10})$/.exec(q);
    const none = () => ctx.answerInlineQuery([], { cache_time: 5, is_personal: true }).catch(() => {});
    try {
      const sk = /^k(\d{1,10})$/.exec(q); // 🎴 karta
      if (sk) { const x = await social.inlineResult(Number(sk[1]), ctx.from.id); return x ? await ctx.answerInlineQuery([x], { cache_time: 1, is_personal: true, button: HINT }) : none(); }
      // «e123» — bitta e'lon; bo'sh — foydalanuvchining o'z faol e'lonlari
      const [ads] = m ? await db.execute("SELECT * FROM ads WHERE id = ? AND status = 'active'", [Number(m[1])])
        : q ? [[]] : await db.execute("SELECT * FROM ads WHERE userId = ? AND status = 'active' ORDER BY id DESC LIMIT 10", [ctx.from.id]);
      const res = [];
      for (const ad of ads) {
        const x = await adResult(ad, !!m); if (x) res.push(x);
      }
      if (!res.length) return none();
      await ctx.answerInlineQuery(res, { cache_time: 5, is_personal: true, button: HINT });
    } catch (e) { log("inline:", e.description || e.message); await none(); }
  }

  // ---------- 3: ertasiga eslatma ----------
  let ticking = false;
  async function tick(now = new Date()) {
    const h = new Date(now.getTime() + 5 * 3600e3).getUTCHours();
    if (ticking || !isAutoOn("shr_remind") || (h !== num("hour") && h !== num("hour") + 1) || (d.paused && d.paused())) return 0;
    ticking = true; let sent = 0;
    try {
      const [rows] = await db.execute(`SELECT a.* FROM ad_share s JOIN ads a ON a.id = s.ad_id WHERE s.remind_at IS NULL AND s.sent_at <= NOW() - INTERVAL 20 HOUR AND s.sent_at > NOW() - INTERVAL 3 DAY
        AND a.status = 'active' AND a.userId NOT IN (SELECT user_id FROM ad_share_mute) ORDER BY s.sent_at DESC LIMIT 100`);
      const told = new Set();
      for (const ad of rows) {
        const [u] = await db.execute("UPDATE ad_share SET remind_at = NOW() WHERE ad_id = ? AND remind_at IS NULL", [ad.id]);
        if (!u || !u.affectedRows || told.has(String(ad.userId))) continue; // ko'p e'lonli sotuvchiga kuniga bitta
        told.add(String(ad.userId));
        const x = (await visits([Number(ad.id)])).get(Number(ad.id));
        await deliver(ad.userId, ad, reminder(ad, v(3), { views: Number(ad.views) || 0, contacts: Number(ad.contacts) || 0, n: x.n }), await remKb(ad)).then(() => sent++).catch(() => {});
        await new Promise((r) => setTimeout(r, 80));
      }
    } catch (e) { log("eslatma:", e.message); } finally { ticking = false; }
    return sent;
  }

  // ---------- Tugmalar ----------
  const busy = new Set();
  const one = async (id) => { const [[ad]] = await db.execute("SELECT * FROM ads WHERE id = ?", [id]); return ad; };
  bot.callbackQuery(/^shr_up:(\d+)$/, async (ctx) => {
    if (busy.has(ctx.from.id)) return ctx.answerCallbackQuery().catch(() => {});
    busy.add(ctx.from.id);
    try {
      const r = await d.useFreeUp({ adId: Number(ctx.match[1]), userId: ctx.from.id }).catch((e) => ({ ok: false, error: e.message }));
      await ctx.answerCallbackQuery({ text: r.ok ? "🚀 Ko'tarildi!" : plain(r.error).slice(0, 190), show_alert: !r.ok }).catch(() => {});
      if (r.ok) await ctx.editMessageText(`🚀 <b>E'loningiz kanalda tepaga chiqdi!</b>\n\nQolgan bepul UP: ${r.freeUpsLeft} ta.`, { parse_mode: "HTML", reply_markup: (await addShareBtn(new InlineKeyboard(), { ...(await one(Number(ctx.match[1]))) })).row().url("👀 E'lonimni ko'rish", d.postLink(r.channelMsgId)) }).catch(() => {});
    } finally { busy.delete(ctx.from.id); }
  });
  bot.callbackQuery("shr_later", async (ctx) => {
    await ctx.answerCallbackQuery({ text: "Saqlab qo'ydik. «📂 Mening e'lonlarim» bo'limida e'lonni ochib «Bepul UP» ni bosasiz.", show_alert: true }).catch(() => {});
  });
  bot.callbackQuery("shr_mute", async (ctx) => {
    await db.execute("INSERT IGNORE INTO ad_share_mute (user_id) VALUES (?)", [ctx.from.id]).catch(() => {});
    await ctx.answerCallbackQuery({ text: "🔕 Boshqa eslatmaymiz" }).catch(() => {});
    if (ctx.from.id !== ADMIN_ID) await ctx.editMessageReplyMarkup({ reply_markup: await addShareBtnById(ctx) }).catch(() => {});
  });
  // «Boshqa eslatmang» olib tashlanadi, ulashish tugmasi qoladi
  async function addShareBtnById(ctx) {
    const rows = ((ctx.callbackQuery.message || {}).reply_markup || {}).inline_keyboard || [];
    return { inline_keyboard: rows.map((r) => r.filter((b) => b.callback_data !== "shr_mute")).filter((r) => r.length) };
  }

  // 🖨 qog'oz: barcha dizaynlar tayyor PDF bo'lib keladi (eski xabarlardagi «qrp:ID:X» tugmalari ham ishlaydi)
  bot.callbackQuery(/^qrp:(\d+)(?::([A-Z]))?$/, async (ctx) => {
    const ad = await one(Number(ctx.match[1])), k = ctx.match[2];
    if (!posterOn()) return ctx.answerCallbackQuery({ text: "Bu imkoniyat hozircha yopiq" }).catch(() => {});
    if (!ad || ad.status !== "active" || (Number(ad.userId) !== ctx.from.id && ctx.from.id !== ADMIN_ID)) return ctx.answerCallbackQuery({ text: "E'lon faol emas yoki sizga tegishli emas", show_alert: true }).catch(() => {});
    if (busy.has(ctx.from.id)) return ctx.answerCallbackQuery({ text: "⏳ Tayyorlanmoqda..." }).catch(() => {});
    busy.add(ctx.from.id); await ctx.answerCallbackQuery({ text: "⏳ Tayyorlanmoqda..." }).catch(() => {});
    try {
      await bot.api.sendChatAction(ctx.from.id, "upload_document").catch(() => {});
      const r = k ? await sendPoster(ctx.from.id, ad, k) : await sendPosters(ctx.from.id, ad);
      if (!r.ok) await ctx.reply("❗️ " + r.error).catch(() => {});
    } catch (e) { log("qog'oz:", e.description || e.message); await ctx.reply("❗️ Tayyorlab bo'lmadi, qayta urinib ko'ring.").catch(() => {}); } finally { busy.delete(ctx.from.id); }
  });

  // ---------- 🖥 Admin ----------
  const DEMO = { views: 109, contacts: 3, n: 14 };
  async function sampleAd() {
    const [[ad]] = await db.execute("SELECT * FROM ads WHERE status = 'active' AND photoId IS NOT NULL AND photoId <> '' ORDER BY id DESC LIMIT 1");
    return ad || null;
  }
  async function sampleAds() { const [r] = await db.execute("SELECT * FROM ads WHERE status = 'active' AND photoId IS NOT NULL AND photoId <> '' AND deal_type <> 'rent' ORDER BY id DESC LIMIT 3"); return r; }
  function sampleMsg(ad, n, k) {
    if (n >= 7) return { img: "social", o: { n, k }, ...social.sampleCaption(n) };
    if (n === 1) return { ...published(ad, k), btns: ["📤 Guruhlarga yuborish", ...(posterOn() ? ["🖨 Oynaga QR qog'oz"] : []), "👀 E'lonimni ko'rish"] };
    if (n === 2) return k === "B" ? { img: "card", html: groupCaption(ad), btns: ["📱 Batafsil va barcha rasmlar"] } : { img: null, html: `${esc(shareText(ad))}\n\n<u>${esc(appUrl(ad))}</u>`, btns: [] };
    if (n === 3) return { ...reminder(ad, k, DEMO), btns: ["📤 Guruhlarga yuborish", "🔕 Boshqa eslatmang"] };
    if (n === 6) return { img: "poster", o: { k }, html: { A: "Yo'l belgisiga o'xshaydi, telefon — davlat raqami shaklida.", B: "Uzoqdan eng yaxshi ko'zga tashlanadi.", D: "Narx yorliqda. Bo'yoq kamroq ketadi.", C: "Oddiy printerda chiqadi, bo'yoq eng kam ketadi." }[k], btns: [], file: true };
    if (n === 5) return { ...upped(ad, k, DEMO), btns: ["📤 Guruhlarga yuborish", ...(posterOn() ? ["🖨 Oynaga QR qog'oz"] : []), "👀 E'lonimni ko'rish"] };
    return { ...rewardMsg(ad, num("need"), num("ups")), btns: ["🚀 Hozir ko'tarish", "🕖 Keyinroq"], app: k === "B" };
  }
  async function stats() {
    const [[a]] = await db.execute("SELECT COUNT(*) sent, COALESCE(SUM(rewarded), 0) rewards FROM ad_share WHERE sent_at >= NOW() - INTERVAL 30 DAY");
    const [[b]] = await db.execute("SELECT COUNT(*) visits, COUNT(DISTINCT ad_id) ads FROM ad_share_hits WHERE at >= NOW() - INTERVAL 30 DAY");
    // Ulashish foydasi: havolasidan odam kirgan va kirmagan e'lonlarning o'rtacha ko'rishi
    const [c] = await db.execute(`SELECT (h.ad_id IS NOT NULL) shared, COUNT(*) c, AVG(a.views) views, AVG(a.contacts) contacts FROM ad_share s JOIN ads a ON a.id = s.ad_id
      LEFT JOIN (SELECT DISTINCT ad_id FROM ad_share_hits) h ON h.ad_id = s.ad_id WHERE s.sent_at BETWEEN NOW() - INTERVAL 30 DAY AND NOW() - INTERVAL 1 DAY GROUP BY shared`);
    const g = (f) => { const r = c.find((x) => !!Number(x.shared) === f); return r ? { c: Number(r.c), views: Math.round(Number(r.views) || 0), contacts: Math.round((Number(r.contacts) || 0) * 10) / 10 } : { c: 0, views: 0, contacts: 0 }; };
    const [[p]] = await db.execute("SELECT (SELECT COALESCE(SUM(posters), 0) FROM ad_share) posters, (SELECT COUNT(*) FROM ad_qr_hits WHERE at >= NOW() - INTERVAL 30 DAY) scans");
    return { cards: await social.stats().catch(() => null), posters: Number(p.posters) || 0, scans: Number(p.scans) || 0, sent: Number(a.sent) || 0, rewards: Number(a.rewards) || 0, visits: Number(b.visits) || 0, ads: Number(b.ads) || 0, shared: g(true), other: g(false) };
  }
  async function adminInfo() {
    const ad = await sampleAd();
    return { ok: true, views: isAutoOn("shr_views"), qrtip: isAutoOn("shr_qrtip"), inline: await inlineReady(true), adId: ad ? ad.id : null, stats: await stats().catch(() => null),
      nums: Object.keys(NUMS).map((k) => ({ key: k, val: num(k), min: NUMS[k][1], max: NUMS[k][2], label: NUMS[k][3], unit: NUMS[k][4] })),
      parts: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => { const V = VARIANTS[n], f = FEATURES.find((x) => x.key === V.key); return { n, title: V.title, key: V.key, on: isAutoOn(V.key), multi: !!V.multi, fixed: !!V.fixed, sub: plain(f.title).replace(/^\S+\s/, ""), cur: v(n),
        list: Object.keys(V.list).map((k) => { const m = ad ? sampleMsg(ad, n, k) : null; return { k, name: V.list[k], img: m && m.img ? `/share-prev/${n}${k}.jpg?a=${ad.id}&t=${num("need")}-${num("ups")}-${isAutoOn("shr_views") ? 1 : 0}` : null, html: m ? m.html : "", btns: m ? m.btns : [], app: !!(m && m.app) }; }) }; }) };
  }
  // Admin paneldagi namuna rasmi (xotirada qisqa muddat saqlanadi)
  const prevCache = new Map();
  async function previewImage(code) {
    const m = /^([1-9])([A-D])$/.exec(code); if (!m || !VARIANTS[m[1]].list[m[2]]) return null;
    const ad = await sampleAd(); if (!ad) return null;
    const s = sampleMsg(ad, Number(m[1]), m[2]); if (!s.img) return null;
    const key = `${isAutoOn("shr_views") ? "v" : ""}${s.img}${(s.o && s.o.n) || ""}${(s.o && s.o.k) || ""}|${ad.id}|${priceOf(ad)}|${num("need")}|${num("ups")}`;
    if (prevCache.has(key)) return prevCache.get(key);
    const buf = await image(s.img, ad, s.o); if (!buf) return null; if (prevCache.size > 14) prevCache.clear(); prevCache.set(key, buf); return buf;
  }
  async function setVariant(n, k) { if (!VARIANTS[n] || !VARIANTS[n].list[k]) return { ok: false, error: "Noma'lum ko'rinish" };
    if (VARIANTS[n].multi) { // yoqilgan bo'lsa — olib tashlanadi, bo'lmasa — qo'shiladi
      const on = vm(n), next = on.includes(k) ? on.filter((x) => x !== k) : Object.keys(VARIANTS[n].list).filter((x) => on.includes(x) || x === k);
      if (!next.length) return { ok: false, error: "Kamida bitta ko'rinish qolishi kerak. Butunlay yopish uchun bo'limni o'chiring." };
      await setSetting(n === 6 ? "share:poster" : "share:v" + n, next.join("")); return { ok: true, cur: next.join("") };
    }
    await setSetting("share:v" + n, k); return { ok: true, cur: k }; }
  async function setNum(k, val) {
    if (!Object.prototype.hasOwnProperty.call(NUMS, k)) return { ok: false, error: "Noma'lum sozlama" };
    const n = Number(String(val == null ? "" : val).trim()), [, lo, hi, label] = NUMS[k];
    if (!Number.isInteger(n) || n < lo || n > hi) return { ok: false, error: `${label}: ${lo} dan ${hi} gacha butun son yozing` };
    await setSetting("share:" + k, String(n)); return { ok: true, val: n };
  }
  // Namunani adminning o'ziga haqiqiy xabar qilib yuborish
  async function sendSample(n, k) {
    if (!VARIANTS[n] || !VARIANTS[n].list[k]) return { ok: false, error: "Noma'lum ko'rinish" };
    const ad = await sampleAd(); if (!ad) return { ok: false, error: "Namuna uchun faol e'lon yo'q" };
    if (n === 6) return sendPoster(ADMIN_ID, ad, k, true);
    const s = sampleMsg(ad, n, k), kb = n >= 7 ? undefined : n === 1 || n === 5 ? await pubKb(ad, ad.channelMsgId) : n === 2 ? new InlineKeyboard().url("📱 Batafsil va barcha rasmlar", d.appLink("ad_" + ad.id)) : n === 3 ? await remKb(ad)
      : new InlineKeyboard().text("🚀 Hozir ko'tarish", "noop").row().text("🕖 Keyinroq", "shr_later");
    try { await deliver(ADMIN_ID, ad, s, n === 2 && k === "A" ? undefined : kb); return { ok: true }; } catch (e) { return { ok: false, error: e.description || e.message }; }
  }
  // Botdagi sahifa: ⏰ Avto-xabarlar → 📤 Ulashish
  function botView(kb) {
    let t = `\n<b>Ko'rinishi</b> (👁 — namuna sizga yuboriladi):\n`;
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const V = VARIANTS[n], c = v(n); if (V.fixed) { t += `${n}. ${V.title}\n`; kb.text(`${n}. ${V.title}`, "noop").text("👁", `shr_p:${n}`).row(); continue; }
      t += V.multi ? `${n}. ${V.title}: <b>${vm(n).map((k) => V.list[k]).join(" + ")}</b>\n` : `${n}. ${V.title}: <b>${n}${c}</b> — ${V.list[c]}\n`;
      Object.keys(V.list).forEach((k) => kb.text(`${c.includes(k) ? "✅ " : ""}${n}${k}`, `shr_v:${n}${k}`)); kb.text("👁", `shr_p:${n}`).row();
    }
    t += "\n<b>Sonlar:</b>\n";
    for (const k of Object.keys(NUMS)) {
      const step = k === "need" ? 5 : 1; t += `• ${NUMS[k][3]}: <b>${num(k)}${k === "hour" ? "" : " "}${NUMS[k][4]}</b>\n`;
      kb.text(`− ${step}`, `shr_n:${k}:-${step}`).text(`${{ need: "Odam", ups: "UP", max: "Marta", hour: "Soat", gap: "UP oralig'i" }[k]}: ${num(k)}`, "noop").text(`+ ${step}`, `shr_n:${k}:${step}`).row();
    }
    return t + `<i>Aniq son yozish: /ulashish 25 (25 kishi) yoki /ulashish 25 2 (25 kishi, 2 ta UP).</i>\n` + (v(2) === "B" && inlineState === false ? "\n⚠️ <b>2B uchun inline rejim yoqilmagan.</b> @BotFather → /setinline → botni tanlang → istalgan matn yozing (masalan: E'lon). Yoqilguncha 2A ishlaydi.\n" : "");
  }
  const adminOnly = (f) => async (ctx) => { if (ctx.from.id !== ADMIN_ID) return ctx.answerCallbackQuery().catch(() => {}); return f(ctx); };
  bot.callbackQuery(/^shr_v:([1-9])([A-D])$/, adminOnly(async (ctx) => {
    const r = await setVariant(Number(ctx.match[1]), ctx.match[2]); await ctx.answerCallbackQuery({ text: r.ok ? "✅ Saqlandi" : r.error, show_alert: !r.ok }).catch(() => {}); await d.refreshAdmin(ctx);
  }));
  bot.callbackQuery(/^shr_p:([1-9])$/, adminOnly(async (ctx) => {
    await ctx.answerCallbackQuery({ text: "⏳ Namunalar yuborilmoqda..." }).catch(() => {});
    const n = Number(ctx.match[1]);
    for (const k of Object.keys(VARIANTS[n].list)) {
      if (n === 4 && k === "B") { await ctx.reply("👆 <b>4A</b> — faqat shu xabar. <b>4B</b> — bunga qo'shimcha: ilovada «Mening e'lonlarim»da «14 / 20» hisobi ko'rinadi.", { parse_mode: "HTML" }).catch(() => {}); continue; }
      if (n !== 4) await ctx.reply(`👇 <b>${n}${k}</b> — ${VARIANTS[n].list[k]}`, { parse_mode: "HTML" }).catch(() => {});
      const r = await sendSample(n, k); if (!r.ok) { await ctx.reply("❗️ " + r.error).catch(() => {}); break; }
    }
  }));
  bot.callbackQuery(/^shr_n:(need|ups|max|hour|gap):(-?\d+)$/, adminOnly(async (ctx) => {
    const k = ctx.match[1], cur = num(k), step = Number(ctx.match[2]), [, lo, hi] = NUMS[k];
    const n = Math.max(lo, Math.min(hi, cur === 1 && step === 5 ? 5 : cur + step)); if (n !== cur) await setNum(k, n);
    await ctx.answerCallbackQuery({ text: n === cur ? `Chegara: ${lo}–${hi}` : `✅ ${n}` }).catch(() => {}); if (n !== cur) await d.refreshAdmin(ctx);
  }));
  bot.command("ulashish", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return;
    const [a, b] = String(ctx.match || "").trim().split(/\s+/);
    if (a) { let r = await setNum("need", a); if (r.ok && b) r = await setNum("ups", b); if (!r.ok) return ctx.reply("❗️ " + r.error); }
    const s = await stats().catch(() => null);
    await ctx.reply(`📤 <b>Ulashish</b>\n\n🎁 Havoladan <b>${num("need")} kishi</b> kirsa — <b>${num("ups")} ta</b> bepul UP (bitta e'longa ko'pi bilan ${num("max")} marta)${rewardOn() ? "" : " · ⛔️ o'chiq"}\n` +
      (s ? `\n📊 <b>30 kun:</b> ${s.sent} ta xabar · ${s.ads} ta e'lon havolasidan ${s.visits} kishi kirdi · ${s.rewards} marta mukofot\n` : "") + "\n<i>Boshqa sozlamalar: admin panel → 📤 Ulashish</i>", { parse_mode: "HTML" });
  });
  return { social, ensure, onPublished, onUp, upKb, prepare, onInline, hit, qrHit, posterOn, posterPreviews, sendPoster, sendPosters, tick, forAds, inlineReady, shareUrl, adminInfo, previewImage, setVariant, setNum, sendSample, botView, linkOn, rewardOn, v, num, on: () => isAutoOn("shr_msg") || linkOn(), image };
}
module.exports = { createShare, FEATURES, VARIANTS, NUMS };
