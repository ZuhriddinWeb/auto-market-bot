// =====================================================================
// 🎴 KARTALAR — odamlar do'stlari bilan ulashadigan rasmlar
//   c  «Qaysi birini olay?»      — 2–3 ta e'lon solishtirmasi, guruhda ovoz berish      (shr_compare)
//   g  «Yangi mashina muborak!»  — tabrik kartasi: lenta / guvohnoma / yo'l belgisi     (shr_greet)
//   v  «Mashinam qancha turadi?» — baholash natijasi                                    (shr_value)
// Karta bir marta chiziladi, file_id bazada (share_cards) turadi. Guruhga inline rejimda «k<ID>» bilan yuboriladi.
// Inline rejim yoqilmagan bo'lsa — karta odamning botdagi chatiga keladi, u o'zi yo'naltiradi (forward).
// =====================================================================
const sharp = require("sharp");
const S = 1080;
const DAILY = 30; // bir odam kuniga ko'pi bilan shuncha karta yasaydi
const START = { c: "cmp_", g: "gr_", v: "ev_" };

function createSocial(d) {
  const { db, bot, ADMIN_ID, InlineKeyboard, InputFile, isAutoOn } = d;
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const clean = (s, n) => String(s == null ? "" : s).replace(/[<>&\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const log = (...a) => console.error("🎴 karta:", ...a);
  const KEY = { c: "shr_compare", g: "shr_greet", v: "shr_value" };
  const on = (k) => isAutoOn(KEY[k]);
  const money = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " $";
  const shortCar = (s) => String(s || "").replace(/^Chevrolet\s+/i, "");

  async function ensure() {
    await db.execute("CREATE TABLE IF NOT EXISTS share_cards (id INT AUTO_INCREMENT PRIMARY KEY, user_id BIGINT NOT NULL, kind CHAR(1) NOT NULL, data TEXT NOT NULL, file_id VARCHAR(255) NOT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX (user_id, created_at)) CHARACTER SET utf8mb4");
    await db.execute("CREATE TABLE IF NOT EXISTS share_card_hits (card_id INT NOT NULL, user_id BIGINT NOT NULL, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (card_id, user_id), INDEX (at))");
    await db.execute("CREATE TABLE IF NOT EXISTS share_votes (card_id INT NOT NULL, user_id BIGINT NOT NULL, choice TINYINT NOT NULL, PRIMARY KEY (card_id, user_id))");
  }

  // ---------- 🖼 Chizish ----------
  const U = () => require("./postcard2").util;
  const text = (x, y, s, maxW, size, min, o = {}) => { const f = U().fit(s, maxW, size, min, 800); return U().T(x, y, f.t, { w: 800, ...o, size: f.sz, ls: o.ls === undefined ? -f.sz * 0.02 : o.ls }); };
  const wrap = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><rect width="${S}" height="${S}" fill="${bg}"/>${body}</svg>`;
  const foot = (dark, y = 984, ink) => `${U().logo(56, y, 56, dark)}${U().T(130, y + 40, "AvtoBozor", { size: 32, w: 700, fill: ink || (dark ? "#fff" : "#0f1a2b") })}${U().T(S - 56, y + 40, "@" + d.botName, { size: 32, w: 700, fill: ink || (dark ? "#fff" : "#0f1a2b"), a: "end" })}`;
  async function pic(fileId, w, h) { const b = await sharp(await d.photo(fileId)).rotate().resize(w, h, { fit: "cover" }).jpeg({ quality: 90 }).toBuffer(); return "data:image/jpeg;base64," + b.toString("base64"); }
  let clipN = 0;
  const img = (uri, x, y, w, h, r) => { const id = "c" + ++clipN; return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath><image href="${uri}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`; };
  const jpg = (svg) => sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
  const km = (ad) => Number(String(ad.probeg || "").replace(/\D/g, "")) || 0;

  async function drawCompare(ads) {
    const { T } = U(), title = "Qaysi birini olay?", ph = (ad, w, h) => pic(String(ad.photoId || "").split(",")[0], w, h);
    if (ads.length === 2) {
      const [a, b] = ads, clean1 = (x) => /toza/i.test(x.paint || ""), good = (x, y) => ({ km: km(x) && km(y) && km(x) < km(y) * 0.95, paint: clean1(x) && !clean1(y) && !!y.paint });
      let s = text(S / 2, 116, title, 960, 82, 60, { a: "middle" });
      for (const [i, ad] of ads.entries()) {
        const x = 40 + i * 512, w = 488, g = good(ad, i ? a : b), c = i ? "#d92d20" : "#1667d9";
        s += `<rect x="${x}" y="164" width="${w}" height="780" rx="36" fill="#fff"/>${img(await ph(ad, w, 300), x, 164, w, 330, 36)}<rect x="${x}" y="464" width="${w}" height="40" fill="#fff"/><circle cx="${x + 60}" cy="226" r="40" fill="${c}"/>${T(x + 60, 243, String(i + 1), { size: 48, w: 800, fill: "#fff", a: "middle" })}`;
        s += text(x + 28, 536, `${shortCar(ad.carDetails)}${ad.year ? ", " + ad.year : ""}`, w - 56, 42, 26) + text(x + 28, 612, d.price(ad), w - 56, 70, 34);
        [["Probeg", d.mileage(ad), g.km], ["Korobka", ad.transmission], ["Kraska", ad.paint, g.paint], ["Joyi", ad.region]].forEach(([k, v, ok], j) => {
          const y = 646 + j * 72, f = U().fit(v || "—", 300, 32, 19, 700);
          s += `<rect x="${x + 28}" y="${y}" width="${w - 56}" height="2" fill="#e6eaf0"/>${T(x + 28, y + 48, k, { size: 31, w: 400, fill: "#4a596f" })}${T(x + w - 28, y + 48, f.t, { size: f.sz, w: 700, fill: ok ? "#0a8754" : "#0f1a2b", a: "end" })}`;
          if (ok) { const tw = U().tw(f.t, f.sz, 700); if (tw < 250) s += `<path d="M${x + w - 28 - tw - 34} ${y + 37}l8 9 16-19" fill="none" stroke="#0a8754" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`; }
        });
      }
      return jpg(wrap(s + foot(false, 976), "#f3f5f9"));
    }
    let s = text(56, 122, title, 960, 82, 60, { fill: "#fff" });
    for (const [i, ad] of ads.entries()) {
      const y = 170 + i * 262; s += `<rect x="40" y="${y}" width="1000" height="238" rx="32" fill="#fff"/>${T(92, y + 150, String(i + 1), { size: 92, w: 800, fill: "#1667d9", a: "middle" })}${img(await ph(ad, 272, 198), 146, y + 20, 272, 198, 20)}`;
      s += text(446, y + 84, `${shortCar(ad.carDetails)}${ad.year ? ", " + ad.year : ""}`, 560, 44, 28) + text(446, y + 152, d.price(ad), 560, 60, 32, { fill: "#1667d9" }) + text(446, y + 200, [d.mileage(ad), ad.transmission, ad.region].filter((x) => x && x !== "—").join(" · "), 560, 29, 20, { w: 400, fill: "#4a596f", ls: 0 });
    }
    return jpg(wrap(s + foot(true, 986), "#0d2d69"));
  }

  async function drawGreet(k, o) {
    const { T } = U(), car = `${shortCar(o.car)}${o.year ? ", " + o.year : ""}`;
    if (k === "A") {
      const p = await pic(o.photo, 1080, 700);
      return jpg(wrap(`${img(p, 0, 0, 1080, 700, 0)}<rect y="644" width="1080" height="436" fill="#c81e2b"/><rect y="644" width="1080" height="54" fill="#e02a38"/><rect y="644" width="1080" height="8" fill="#ff6a70"/>
        <g transform="translate(0,478)"><path d="M884 194C820 70 700 90 712 168 722 246 820 250 884 194Z" fill="#e02a38"/><path d="M884 194C948 70 1068 90 1056 168 1046 246 948 250 884 194Z" fill="#e02a38"/><path d="M884 194C834 128 756 126 758 170 762 214 826 220 884 194Z" fill="#a3141f"/><path d="M884 194C934 128 1012 126 1010 170 1006 214 942 220 884 194Z" fill="#a3141f"/><rect x="848" y="154" width="72" height="80" rx="20" fill="#ff4c56"/></g>
        ${text(56, 832, "Muborak bo'lsin!", 968, 106, 70, { fill: "#fff" })}${text(56, 906, `${o.name}ning yangi mashinasi · ${car}`, 968, 42, 24, { fill: "#fff", w: 600, ls: 0 })}${foot(true)}`, "#101820"));
    }
    if (k === "B") {
      const p = await pic(o.photo, 872, 420), g = "#1c5b46";
      return jpg(wrap(`<rect x="46" y="46" width="988" height="988" fill="none" stroke="${g}" stroke-width="5"/><rect x="64" y="64" width="952" height="952" fill="none" stroke="${g}" stroke-width="2"/>
        ${T(S / 2, 132, "Yangi egasiga guvohnoma", { size: 32, w: 700, fill: g, a: "middle" })}${text(S / 2, 230, "Muborak bo'lsin!", 880, 98, 70, { fill: g, a: "middle" })}${img(p, 104, 276, 872, 420, 0)}
        ${text(S / 2, 790, `${o.name}, oq yo'l!`, 872, 68, 34, { a: "middle" })}${text(S / 2, 850, `${o.car}${o.year ? ", " + o.year : ""} · ${o.date}`, 872, 37, 22, { a: "middle", w: 400, fill: "#4b5a50", ls: 0 })}
        ${U().logo(104, 926, 52, false)}${T(172, 963, "AvtoBozor", { size: 30, w: 700 })}${T(976, 963, "@" + d.botName, { size: 30, w: 700, a: "end" })}`, "#f7f1e1"));
    }
    return jpg(wrap(`<rect x="210" y="680" width="44" height="260" fill="#8894a3"/><rect x="826" y="680" width="44" height="260" fill="#8894a3"/><rect y="910" width="1080" height="170" fill="#3a4654"/><path d="M0 993H1080" stroke="#fff" stroke-width="10" stroke-dasharray="34 22"/>
      <rect x="52" y="56" width="976" height="656" rx="62" fill="#1157b8"/><rect x="66" y="70" width="948" height="628" rx="50" fill="#1157b8" stroke="#fff" stroke-width="14"/>
      ${text(126, 178, `${o.name}ning yangi mashinasi`, 828, 52, 30, { fill: "#fff", ls: 0 })}${text(120, 366, "Oq yo'l!", 840, 196, 120, { fill: "#fff" })}<rect x="126" y="436" width="828" height="6" fill="#fff"/>
      ${text(126, 520, o.car, o.year ? 660 : 828, 56, 30, { fill: "#fff", ls: 0 })}${o.year ? T(954, 520, String(o.year), { size: 56, w: 800, fill: "#fff", a: "end" }) : ""}${text(126, 604, "Muborak bo'lsin, eson-omon minsin", 828, 46, 40, { w: 600, fill: "#fff", ls: 0 })}
      <g transform="translate(230,752) scale(2.0667)"><path d="M18 74C10 74 10 60 16 54L52 46 84 22Q92 16 106 16H176Q190 16 200 24L230 46 276 52Q288 56 286 74Z" fill="#fff"/><path d="M66 46L90 27Q95 23 104 23H134V46ZM142 23H174Q184 23 191 29L212 46H142Z" fill="#26384d"/><rect x="274" y="55" width="12" height="7" rx="2" fill="#ffc83d"/><g fill="#14202e"><circle cx="70" cy="76" r="19"/><circle cx="232" cy="76" r="19"/></g><g fill="#c3ccd6"><circle cx="70" cy="76" r="10"/><circle cx="232" cy="76" r="10"/></g></g>
      ${T(S / 2, 1050, `AvtoBozor · @${d.botName}`, { size: 32, w: 700, fill: "#fff", a: "middle" })}`, "#8fc1ea"));
  }

  async function drawValue(k, o) {
    const { T } = U(), car = `${o.car}${o.year ? ", " + o.year : ""}`, n = `${o.count} ta o'xshash e'lon asosida`;
    if (k === "A") {
      const p = Math.max(0.06, Math.min(0.94, (o.median - o.min) / Math.max(1, o.max - o.min))), x = 64 + 952 * p;
      return jpg(wrap(`<defs><linearGradient id="b" x1="0" y1="0" x2=".4" y2="1"><stop stop-color="#0d2d69"/><stop offset="1" stop-color="#1667d9"/></linearGradient><linearGradient id="s"><stop stop-color="#1fb866"/><stop offset=".5" stop-color="#ffc83d"/><stop offset="1" stop-color="#f0563f"/></linearGradient></defs><rect width="1080" height="1080" fill="url(#b)"/>
        ${T(64, 118, "Mening mashinam bozorda", { size: 42, w: 600, fill: "#c3d9ff" })}${text(64, 206, car, 952, 78, 40, { fill: "#fff" })}${text(60, 500, money(o.median), 960, 218, 120, { fill: "#ffc83d" })}
        <rect x="64" y="600" width="952" height="26" rx="13" fill="url(#s)"/><circle cx="${x}" cy="613" r="24" fill="#fff" stroke="#0d2d69" stroke-width="12"/>${T(64, 690, money(o.min), { size: 36, w: 600, fill: "#dbe8ff" })}${T(1016, 690, money(o.max), { size: 36, w: 600, fill: "#dbe8ff", a: "end" })}
        ${T(64, 790, n, { size: 34, w: 400, fill: "#c3d9ff" })}${T(64, 860, "Seniki-chi?", { size: 58, w: 800, fill: "#fff" })}${foot(true)}`, "#0d2d69"));
    }
    return jpg(wrap(`${T(64, 118, "Mening mashinam", { size: 46, w: 700, fill: "#4a596f" })}${text(64, 210, car, 952, 78, 40)}
      <rect x="71" y="319" width="938" height="316" rx="42" fill="#fff" stroke="#0f1a2b" stroke-width="14"/><rect x="262" y="326" width="10" height="302" fill="#0f1a2b"/>
      <g transform="translate(103,400)" fill="#0f1a2b"><path d="M10 92L28 44Q34 28 52 28H80Q98 28 104 44L122 92V132Q122 138 116 138H102Q96 138 96 132V122H36V132Q36 138 30 138H16Q10 138 10 132Z"/><path d="M36 78L46 50Q48 44 56 44H76Q84 44 86 50L96 78Z" fill="#fff"/><circle cx="34" cy="102" r="9" fill="#fff"/><circle cx="98" cy="102" r="9" fill="#fff"/></g>
      ${text(582, 528, money(o.median), 580, 148, 90, { a: "middle" })}<g transform="translate(894,412)"><rect width="84" height="18" fill="#0099b5"/><rect y="18" width="84" height="18" fill="#fff" stroke="#d5dce5"/><rect y="36" width="84" height="18" fill="#1eb53a"/>${T(42, 100, "UZ", { size: 36, w: 800, a: "middle" })}</g>
      ${T(64, 738, "Bozordagi taxminiy narxi,", { size: 38, w: 600, fill: "#4a596f" })}${T(64, 788, n, { size: 38, w: 600, fill: "#4a596f" })}${T(64, 880, "Seniki qancha turadi?", { size: 58, w: 800 })}${foot(false)}`, "#eef1f5"));
  }

  // ---------- Karta yaratish ----------
  async function limited(uid) { if (Number(uid) === ADMIN_ID) return false; const [[r]] = await db.execute("SELECT COUNT(*) c FROM share_cards WHERE user_id = ? AND created_at >= NOW() - INTERVAL 1 DAY", [uid]); return Number(r && r.c) >= DAILY; }
  async function save(uid, kind, data, buf) {
    const file = await d.store(buf);
    const [r] = await db.execute("INSERT INTO share_cards (user_id, kind, data, file_id) VALUES (?, ?, ?, ?)", [uid, kind, JSON.stringify(data), file]);
    return { ok: true, id: r.insertId, buf, card: { id: r.insertId, user_id: uid, kind, data: JSON.stringify(data), file_id: file } };
  }
  const guard = async (uid, kind) => (!on(kind) ? { ok: false, error: "Bu imkoniyat hozircha yopiq." } : (await limited(uid)) ? { ok: false, error: "Bugun juda ko'p karta yasadingiz. Ertaga davom eting." } : null);

  async function makeCompare(uid, ids) {
    const g = await guard(uid, "c"); if (g) return g;
    ids = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter((x) => Number.isInteger(x) && x > 0))];
    if (ids.length < 2 || ids.length > 3) return { ok: false, error: "2 yoki 3 ta mashinani belgilang." };
    const [rows] = await db.execute(`SELECT * FROM ads WHERE status = 'active' AND id IN (${ids.map(() => "?").join(",")})`, ids);
    const ads = ids.map((i) => rows.find((r) => Number(r.id) === i)).filter(Boolean);
    if (ads.length !== ids.length) return { ok: false, error: "Belgilanganlardan biri sotilgan yoki o'chirilgan. Ro'yxatni yangilang." };
    return save(uid, "c", { ads: ids, names: ads.map((a) => `${shortCar(a.carDetails)}, ${d.price(a)}`.slice(0, 40)) }, await drawCompare(ads));
  }
  async function makeGreet(uid, { name, car, year, photo, v }) {
    const g = await guard(uid, "g"); if (g) return g;
    const o = { name: clean(name, 24), car: clean(car, 40), year: /^(19|20)\d{2}$/.test(String(year || "")) ? Number(year) : null, photo: photo || null, date: new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10).split("-").reverse().join(".") };
    if (o.name.length < 2) return { ok: false, error: "Ismini yozing." };
    if (o.car.length < 2) return { ok: false, error: "Mashina nomini yozing." };
    const list = d.styles(8); if (!list.includes(v)) return { ok: false, error: "Ko'rinishni tanlang." };
    if (v !== "C" && !o.photo) return { ok: false, error: "Bu ko'rinish uchun mashina rasmi kerak." };
    return save(uid, "g", { name: o.name, car: o.car, year: o.year, v }, await drawGreet(v, o));
  }
  // Narx serverda qayta hisoblanadi: ilovadan kelgan songa ishonilmaydi
  async function makeValue(uid, { modelId, year, transmission }) {
    const g = await guard(uid, "v"); if (g) return g;
    const m = d.model(modelId); if (!m || !Number(year)) return { ok: false, error: "Mashinani ro'yxatdan tanlab baholang." };
    const e = await d.estimate({ modelId: m.id, model: m.name, year: Number(year), transmission: /^(Avtomat|Mexanika)$/.test(transmission || "") ? transmission : "" });
    if (!e.ok || !e.confident) return { ok: false, error: "O'xshash e'lonlar kam. Noto'g'ri narx tarqalmasligi uchun karta yasalmaydi." };
    const o = { car: m.title, year: Number(year), median: e.median, min: e.minPrice, max: e.maxPrice, count: e.count };
    return save(uid, "v", o, await drawValue(d.style(9), o));
  }

  // ---------- Yuborish ----------
  function caption(c) {
    const o = JSON.parse(c.data);
    if (c.kind === "c") return "🤔 <b>Qaysi birini olay?</b>\nMaslahat bering, ovozingizni tugmada belgilang 👇";
    if (c.kind === "g") return `🎉 <b>${esc(o.name)}, yangi ${esc(shortCar(o.car))} muborak bo'lsin!</b>\nOq yo'l, eson-omon mining!`;
    return `💰 <b>${esc(o.car)}, ${o.year}</b> bozorda taxminan <b>${money(o.median)}</b> turadi.\nSeniki-chi? 👇`;
  }
  const VOTE_NONE = "🔍 Boshqasini qidir";
  function publicKb(c, votes) {
    const kb = new InlineKeyboard(), url = d.appLink(START[c.kind] + c.id);
    if (c.kind === "c") {
      const o = JSON.parse(c.data), n = (i) => (votes && votes[i] ? ` · ${votes[i]}` : "");
      o.names.forEach((t, i) => kb.text(`${i + 1}. ${t}${n(i + 1)}`, `cv:${c.id}:${i + 1}`).row());
      return kb.text(VOTE_NONE + n(0), `cv:${c.id}:0`).row().url("📱 E'lonlarni ko'rish", url);
    }
    return kb.url(c.kind === "g" ? "🎁 Men ham karta yasayman" : "🧮 Mashinamni baholash", url);
  }
  // Botdagi chatga: inline bo'lsa «Do'stlarga yuborish» tugmasi bilan, bo'lmasa — yo'naltirish uchun tayyor holda
  async function toChat(uid, c) {
    const inl = await d.inlineReady();
    if (inl) await bot.api.sendPhoto(uid, c.file_id, { caption: "✅ <b>Karta tayyor.</b> Do'stlaringizga yoki guruhga yuboring 👇", parse_mode: "HTML", reply_markup: d.webappUrl ? new InlineKeyboard().webApp("📤 Do'stlarga yuborish", `${d.webappUrl}/#/send/${c.id}`) : new InlineKeyboard().add({ text: "📤 Do'stlarga yuborish", switch_inline_query_chosen_chat: { query: "k" + c.id, allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true } }) });
    else {
      await bot.api.sendPhoto(uid, c.file_id, { caption: caption(c), parse_mode: "HTML", reply_markup: publicKb(c, null) });
      await bot.api.sendMessage(uid, "👆 Shu xabarni guruhga yoki do'stingizga <b>yo'naltiring</b> (forward).", { parse_mode: "HTML" }).catch(() => {});
    }
    return { ok: true, inline: inl };
  }
  async function own(id, uid) { const [[c]] = await db.execute("SELECT * FROM share_cards WHERE id = ? AND user_id = ?", [id, uid]); return c || null; }
  async function cardToChat(id, uid) {
    const c = await own(id, uid); if (!c) return { ok: false, error: "Karta topilmadi." };
    try { return await toChat(uid, c); } catch (e) { return { ok: false, error: /blocked|initiate|chat not found/i.test(e.description || "") ? "Bot sizga yoza olmayapti. Avval botda /start bosing." : "Yuborib bo'lmadi, qayta urinib ko'ring." }; }
  }
  async function inlineResult(id, uid) {
    const c = await own(id, uid); if (!c) return null;
    return { type: "photo", id: `k${c.id}`, photo_file_id: c.file_id, title: { c: "Qaysi birini olay?", g: "Yangi mashina muborak!", v: "Mashinam qancha turadi?" }[c.kind], caption: caption(c), parse_mode: "HTML", reply_markup: publicKb(c, c.kind === "c" ? await tally(c.id) : null) };
  }

  // ---------- Ovoz berish ----------
  async function tally(id) { const [r] = await db.execute("SELECT choice, COUNT(*) c FROM share_votes WHERE card_id = ? GROUP BY choice", [id]); const o = {}; r.forEach((x) => (o[Number(x.choice)] = Number(x.c))); return o; }
  async function getCmp(id) { const [[c]] = await db.execute("SELECT * FROM share_cards WHERE id = ? AND kind = 'c'", [id]); return c || null; }
  async function vote(id, uid, choice) {
    const c = await getCmp(id); if (!c) return { ok: false, error: "So'rov topilmadi" };
    const names = JSON.parse(c.data).names; if (!Number.isInteger(choice) || choice < 0 || choice > names.length) return { ok: false, error: "Noto'g'ri tanlov" };
    const [r] = await db.execute("INSERT INTO share_votes (card_id, user_id, choice) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE choice = VALUES(choice)", [id, uid, choice]);
    const votes = await tally(id), total = Object.values(votes).reduce((a, b) => a + b, 0);
    // So'ragan odamga natija: 3, 10 va 30-ovozda
    if (r && r.affectedRows === 1 && [3, 10, 30].includes(total) && Number(c.user_id) !== Number(uid)) {
      const line = (t, i) => `${t}: <b>${Math.round(((votes[i] || 0) / total) * 100)}%</b>`;
      bot.api.sendMessage(c.user_id, `🗳 <b>«Qaysi birini olay?»</b> — ${total} kishi ovoz berdi\n\n${names.map((t, i) => line(`${i + 1}. ${esc(t)}`, i + 1)).join("\n")}\n${line("Boshqasini qidir", 0)}`, { parse_mode: "HTML", reply_markup: new InlineKeyboard().url("📱 E'lonlarni ko'rish", d.appLink("cmp_" + id)) }).catch(() => {});
    }
    return { ok: true, votes, total, card: c, changed: !!(r && r.affectedRows) };
  }
  async function onVote(ctx) {
    const m = /^cv:(\d{1,10}):(\d)$/.exec(ctx.callbackQuery.data || ""); if (!m) return ctx.answerCallbackQuery().catch(() => {});
    try {
      const r = await vote(Number(m[1]), ctx.from.id, Number(m[2]));
      await ctx.answerCallbackQuery({ text: r.ok ? "✅ Ovozingiz qabul qilindi" : r.error }).catch(() => {});
      if (r.ok && r.changed) await ctx.editMessageReplyMarkup({ reply_markup: publicKb(r.card, r.votes) }).catch(() => {});
    } catch (e) { log("ovoz:", e.message); await ctx.answerCallbackQuery({ text: "Xatolik, qayta urinib ko'ring" }).catch(() => {}); }
  }
  async function cmpInfo(id, uid) {
    const c = await getCmp(id); if (!c) return null;
    const o = JSON.parse(c.data), [[me]] = await db.execute("SELECT choice FROM share_votes WHERE card_id = ? AND user_id = ?", [id, uid]);
    return { ids: o.ads, names: o.names, votes: await tally(id), mine: me ? Number(me.choice) : null, owner: Number(c.user_id) === Number(uid) };
  }
  // Kartadagi tugmadan ilovaga kirganlar (startapp=cmp_/gr_/ev_)
  async function hit(id, uid) {
    if (Number(uid) === ADMIN_ID) return; const [[c]] = await db.execute("SELECT user_id FROM share_cards WHERE id = ?", [id]);
    if (c && Number(c.user_id) !== Number(uid)) await db.execute("INSERT IGNORE INTO share_card_hits (card_id, user_id) VALUES (?, ?)", [id, uid]);
  }

  // ---------- Bot ----------
  const busy = new Set();
  async function run(ctx, fn) {
    if (busy.has(ctx.from.id)) return; busy.add(ctx.from.id);
    try { const r = await fn(); if (!r.ok) return await ctx.reply("❗️ " + r.error).catch(() => {}); await toChat(ctx.from.id, r.card); }
    catch (e) { log(e.description || e.message); await ctx.reply("❗️ Karta yasab bo'lmadi, qayta urinib ko'ring.").catch(() => {}); } finally { busy.delete(ctx.from.id); }
  }
  bot.callbackQuery(/^cv:\d+:\d$/, onVote); // yo'naltirilgan (forward) nusxalar uchun; inline xabarlar index.js boshida ushlanadi
  // Botda baholash natijasi ostidagi tugma
  bot.callbackQuery(/^vcard:(\d+):(\d{4}):([AM-])$/, async (ctx) => {
    await ctx.answerCallbackQuery({ text: "⏳ Karta tayyorlanmoqda..." }).catch(() => {});
    await run(ctx, () => makeValue(ctx.from.id, { modelId: Number(ctx.match[1]), year: Number(ctx.match[2]), transmission: { A: "Avtomat", M: "Mexanika" }[ctx.match[3]] || "" }));
  });
  function valueKb(modelId, year, trans) { return on("v") && Number(modelId) ? new InlineKeyboard().text("📤 Do'stlarga ko'rsatish", `vcard:${modelId}:${year}:${trans === "Avtomat" ? "A" : trans === "Mexanika" ? "M" : "-"}`) : null; }
  // /muborak Akmal, Cobalt 2024 — rasmsiz «Oq yo'l!» kartasi
  bot.command("muborak", async (ctx) => {
    if (ctx.chat && ctx.chat.type !== "private") return;
    if (!on("g")) return ctx.reply("🎉 Bu imkoniyat hozircha yopiq.");
    const t = String(ctx.match || "").trim(), m = /^([^,]{2,})[,\n]\s*(.+?)(?:[,\s]+((?:19|20)\d{2}))?$/.exec(t);
    if (!m || !d.styles(8).includes("C")) return ctx.reply("🎉 <b>Yangi mashina muborak!</b>\n\nTabrik kartasini ilovada yasang: ism, mashina va rasm.\n\nTez yo'li, shunday yozing:\n<code>/muborak Akmal, Cobalt 2024</code>", { parse_mode: "HTML", reply_markup: new InlineKeyboard().url("🎁 Karta yasash", d.appLink("muborak")) });
    await run(ctx, () => makeGreet(ctx.from.id, { name: m[1], car: m[2], year: m[3], v: "C" }));
  });

  async function stats() {
    const [a] = await db.execute("SELECT kind, COUNT(*) c FROM share_cards WHERE created_at >= NOW() - INTERVAL 30 DAY GROUP BY kind");
    const [b] = await db.execute("SELECT c.kind, COUNT(*) c FROM share_card_hits h JOIN share_cards c ON c.id = h.card_id WHERE h.at >= NOW() - INTERVAL 30 DAY GROUP BY c.kind");
    const g = (l, k) => Number((l.find((x) => x.kind === k) || {}).c) || 0;
    return ["c", "g", "v"].reduce((o, k) => ((o[k] = { made: g(a, k), came: g(b, k) }), o), {});
  }
  // Admin namunasi: haqiqiy e'lonlar bilan, raqamlar misol
  async function sampleImage(n, k, ads) {
    if (n === 7) { const l = ads.slice(0, k === "A" ? 2 : 3); return l.length < (k === "A" ? 2 : 3) ? null : drawCompare(l); }
    const a = ads[0], car = a.carDetails, year = Number(a.year) || null;
    if (n === 8) return drawGreet(k, { name: "Akmal", car, year, photo: String(a.photoId).split(",")[0], date: "24.12.2026" });
    const p = Number(a.price) || 9800; return drawValue(k, { car, year, median: Math.round(p / 100) * 100, min: Math.round((p * 0.94) / 100) * 100, max: Math.round((p * 1.08) / 100) * 100, count: 86 });
  }
  const sampleCaption = (n) => (n === 7 ? { html: "🤔 <b>Qaysi birini olay?</b>\nMaslahat bering, ovozingizni tugmada belgilang 👇", btns: ["1. Birinchi mashina · 4", "2. Ikkinchi mashina · 2", VOTE_NONE + " · 1", "📱 E'lonlarni ko'rish"] }
    : n === 8 ? { html: "🎉 <b>Akmal, yangi mashina muborak bo'lsin!</b>\nOq yo'l, eson-omon mining!", btns: ["🎁 Men ham karta yasayman"] } : { html: "💰 Mashinam bozorda taxminan shuncha turadi.\nSeniki-chi? 👇", btns: ["🧮 Mashinamni baholash"] });
  return { ensure, on, makeCompare, makeGreet, makeValue, cardToChat, inlineResult, onVote, vote, cmpInfo, hit, valueKb, stats, sampleImage, sampleCaption };
}
module.exports = { createSocial };
