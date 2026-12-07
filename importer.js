// =====================================================================
// 📥 IMPORT: boshqa kanaldagi e'lonni botga FORWARD qiling — bot o'qib, tayyor e'lon kartasini ko'rsatadi.
//   • Matn lotin va kirill yozuvda o'qiladi (model, yil, probeg, kraska, rang, yoqilg'i, karobka, narx, tel, viloyat)
//   • Albom (bir nechta rasm) bitta e'lon sifatida yig'iladi
//   • Tekshiruv: kanalda takrori bormi, raqam bloklanganmi, narx bozordan juda uzoqmi, nima o'qilmadi
//   • Admin ✅ bosadi → e'lon kanalga odatdagidek chiqadi (⏱ navbat yoqilgan bo'lsa — navbat bilan)
//   • Egasi botda yo'q — e'lon N kundan keyin kanaldan o'zi o'chadi (admin paneldan: 0 = o'chmaydi)
// =====================================================================
const CYR = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "'", ы: "i", ь: "", э: "e", ю: "yu", я: "ya", ў: "o'", қ: "q", ғ: "g'", ҳ: "h" };
function latin(s) {
  return String(s || "").replace(/[а-яёўқғҳ]/gi, (ch) => {
    const low = ch.toLowerCase(), t = CYR[low];
    if (t == null) return ch;
    return ch === low ? t : t.charAt(0).toUpperCase() + t.slice(1);
  }).replace(/[ʻʼ`‘’]/g, "'");
}
const REGION_KEYS = [
  [/toshkent\s*(vil|obl)|tashkent\s*(vil|obl)|chirchiq|angren|olmaliq|yangiyo'?l|bekobod|ohangaron|bo'?ka|zangiota|qibray|parkent|piskent|nurafshon|keles/, "Toshkent vil."],
  [/toshkent|tashkent|ташкент/, "Toshkent sh."],
  [/farg'?ona|fargona|fergana|qo'?qon|kokand|marg'?ilon|quvasoy|rishton|bog'?dod|oltiariq|beshariq|uchko'?prik/, "Farg'ona"],
  [/namangan|chust|kosonsoy|mingbuloq|pop\b|to'?raqo'?rg'?on|uchqo'?rg'?on|chortoq|yangiqo'?rg'?on/, "Namangan"],
  [/andijon|andijan|asaka|xonobod|shahrixon|asaka|qo'?rg'?ontepa|marhamat|baliqchi/, "Andijon"],
  [/samarqand|samarkand|kattaqo'?rg'?on|urgut|ishtixon|jomboy|pastdarg'?om/, "Samarqand"],
  [/buxoro|bukhara|buhara|g'?ijduvon|kogon|vobkent|qorako'?l/, "Buxoro"],
  [/navoiy|navoi|zarafshon|uchquduq|karmana/, "Navoiy"],
  [/xorazm|horazm|xorezm|urganch|urgench|xiva|khiva|xonqa|shovot/, "Xorazm"],
  [/qashqadaryo|kashkadarya|qarshi|karshi|shahrisabz|kitob|g'?uzor|koson|muborak/, "Qashqadaryo"],
  [/surxondaryo|surkhandarya|termiz|termez|denov|sherobod|sho'?rchi/, "Surxondaryo"],
  [/jizzax|jizzakh|jizax|zomin|g'?allaorol|do'?stlik/, "Jizzax"],
  [/sirdaryo|syrdarya|guliston|yangiyer|shirin|boyovut/, "Sirdaryo"],
  [/qoraqalpog'?iston|karakalpak|nukus|beruniy|to'?rtko'?l|xo'?jayli|chimboy/, "Qoraqalpog'iston"],
];
const num = (s) => { const d = String(s || "").replace(/[^\d]/g, ""); return d ? parseInt(d, 10) : 0; };
// "4,600" "10 000" "4.6" "176,000" → son
function readNumber(s) {
  const m = /(\d{1,3}(?:[ ,. ]\d{3})+|\d+(?:[.,]\d+)?)/.exec(String(s || ""));
  if (!m) return 0;
  const raw = m[1];
  if (/^\d{1,3}([ ,. ]\d{3})+$/.test(raw)) return num(raw);
  return parseFloat(raw.replace(",", ".")) || 0;
}
const cap = (s) => { s = String(s || "").trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };

// Matndan e'lon maydonlari. matchModel(text) → { brandId, modelId, name } | null (katalogdan)
function parseAd(text, matchModel, now = new Date()) {
  const src = String(text || "");
  const out = { model: null, year: null, probeg: null, paint: null, color: null, fuel: null, trans: null, price: null, phone: null, region: null, bargain: false, currency: null };
  const lines = src.split(/\r?\n/).map((raw) => {
    const emoji = (raw.match(/^[^\p{L}\p{N}#+]+/u) || [""])[0];
    const clean = raw.slice(emoji.length).trim();
    return { raw, emoji, clean, lat: latin(clean), low: latin(clean).toLowerCase() };
  }).filter((l) => l.clean && !/https?:\/\/|t\.me\/|telegram\.me|joinchat/i.test(l.clean) && !/javobgar emas|ko'?rmasdan|zaklad|zakalat/i.test(l.low));
  const all = lines.map((l) => l.low).join("\n");
  const valueOf = (l) => { const m = /^[^:：]{1,30}[:：]\s*(.+)$/.exec(l.lat); return m ? m[1].trim() : l.lat.trim(); };

  // ☎️ Telefon (avval +998 bilan yozilganlari)
  const phoneRe = /(?:\+?\s*998)[\s\-().]*(\d{2})[\s\-().]*(\d{3})[\s\-.]*(\d{2})[\s\-.]*(\d{2})/;
  let pm = phoneRe.exec(src);
  if (!pm) pm = /(?:^|[^\d])(\d{2})[\s\-]?(\d{3})[\s\-]?(\d{2})[\s\-]?(\d{2})(?!\d)/.exec(lines.filter((l) => /tel|тел|☎|📞|📱|aloqa|nomer/i.test(l.raw)).map((l) => l.clean).join(" "));
  if (pm) out.phone = `998${pm[1]}${pm[2]}${pm[3]}${pm[4]}`;
  const phoneDigits = out.phone ? out.phone.slice(3) : "";

  for (const l of lines) {
    const low = l.low, val = valueOf(l);
    const digitsOnly = l.clean.replace(/\D/g, "");
    const isPhoneLine = phoneDigits && digitsOnly.includes(phoneDigits);
    // 💰 Narx
    if (!out.price && !isPhoneLine && (/\$|narx|нарх|цена|dollar|долл|(?:^|\s)u\.e\b|у\.е/i.test(l.raw) || /narx|tsena|dollar/.test(low))) {
      let v = readNumber(val);
      if (/ming|минг|тыс|k\b/.test(low) && v > 0 && v < 1000) v *= 1000;
      // 💱 So'mda yozilgan («127 mln», «127 000 000 so'm») — createImporter kurs bo'yicha dollarga aylantiradi
      if ((/so'?m|сум|sum\b|mln|млн/.test(low) && !/\$/.test(l.raw)) || (!/\$/.test(l.raw) && v >= 5000000)) { out.currency = "som"; out.priceRaw = l.lat; }
      else if (v >= 100) out.price = Math.round(v);
      if (/kami bor|kamida bor|torg|торг|kelishamiz|kelishiladi|келиш/.test(low)) out.bargain = true;
      continue;
    }
    // 📅 Yil
    if (!out.year && /yil|god|год|year/.test(low)) { const m = /((?:19|20)\d{2})/.exec(l.clean); if (m) { out.year = +m[1]; continue; } }
    // 👣 Probeg
    if (!out.probeg && (/probe[gk]|пробег|yurgan|km|км/.test(low) || /👣|🛣|UP!/.test(l.raw)) && !isPhoneLine) {
      if (/salon|0\s*km|yangi\b/.test(low) && readNumber(val) === 0) { out.probeg = "Salon"; continue; }
      let v = readNumber(val);
      if (/ming|минг|тыс|k\b/.test(low) && v < 1000) v *= 1000;
      else if (v > 0 && v < 1000) v *= 1000; // "172 km" — kanallarda odatda ming km
      if (v > 0 && v < 2000000) { out.probeg = String(Math.round(v)); continue; }
    }
    // 💎 Kraska
    if (!out.paint && /kraska|краска|bo'?yoq|pokras|окрас/.test(low)) {
      if (/toza|чист|chist|yo'?q|bez|йук|ёк/.test(low)) out.paint = "Toza";
      else if (/petno|пятн|pyatn|dog'/.test(low)) out.paint = "Petno";
      else out.paint = "Bor";
      continue;
    }
    // 🎨 Rang
    if (!out.color && (/rang|rangi|цвет|tsvet|color/.test(low) || /🎨/.test(l.raw))) { out.color = cap(valueOf(l).replace(/^(rangi|rang|tsvet)\s*/i, "")).slice(0, 40); continue; }
  }
  // ⛽ Yoqilg'i
  const hasB = /benzin|бензин|benz/.test(all), hasM = /metan|метан/.test(all), hasP = /propan|пропан/.test(all);
  if (/dizel|дизел|diesel/.test(all)) out.fuel = "Dizel";
  else if (/elektr|электр|electro/.test(all) && !/elektr ?oyna|elektron/.test(all)) out.fuel = "Elektr";
  else if (/gibrid|гибрид|hybrid/.test(all)) out.fuel = "Gibrid";
  else if (hasM) out.fuel = "Benzin+Metan";
  else if (hasP) out.fuel = "Benzin+Propan";
  else if (hasB) out.fuel = "Benzin";
  // ⚙️ Karobka
  if (/avtomat|автомат|akpp|акпп|automatic/.test(all)) out.trans = "Avtomat";
  else if (/mexanika|mehanika|механика|mkpp|мкпп|manual/.test(all)) out.trans = "Mexanika";
  else if (/variator|вариатор|cvt/.test(all)) out.trans = "Variator";
  else if (/robot|робот/.test(all)) out.trans = "Robot";
  // 🚩 Viloyat — avval belgili qatorlar (🚩 📍 🏠 #), keyin butun matn
  const regLines = lines.filter((l) => /🚩|📍|🏠|🏡|manzil|hudud|viloyat|shahar|#/.test(l.raw + l.low)).map((l) => l.low).join("\n");
  for (const hay of [regLines, all]) {
    if (out.region) break;
    for (const [re, name] of REGION_KEYS) if (re.test(hay)) { out.region = name; break; }
  }
  // 🚗 Model: hashtag, «model:» qatori, keyin birinchi qatorlar
  const cands = [];
  for (const m of src.matchAll(/#([^\s#]+)([^\n#]*)/g)) cands.push(latin(m[1] + m[2]));
  for (const l of lines) if (/model|модел|marka|марка|avto:|mashina:|moshina/.test(l.low)) cands.push(valueOf(l).replace(/#/g, ""));
  lines.slice(0, 3).forEach((l) => cands.push(l.lat.replace(/#/g, "")));
  for (const c of cands) {
    const words = c.replace(/sotiladi|сотилади|sotaman|срочно|srochno|продается|prodaetsya/gi, " ").trim();
    const hit = words && matchModel(words);
    if (hit && hit.modelId) { out.model = hit; break; }
  }
  // 📅 Yil (zaxira): qatorlar ichidan 1980–(joriy+1) oralig'idagi yil — telefon/narx qatorlari emas
  if (!out.year) {
    const maxY = now.getFullYear() + 1;
    for (const l of lines) {
      if (phoneDigits && l.clean.replace(/\D/g, "").includes(phoneDigits)) continue;
      if (/\$|narx|probeg|km|км/.test(l.low + l.raw)) continue;
      const m = /(?:^|[^\d])((?:19[89]|20[0-4])\d)(?!\d)/.exec(l.clean);
      if (m && +m[1] <= maxY) { out.year = +m[1]; break; }
    }
  }
  return out;
}

// Nima yetishmaydi / nimani tekshirish kerak
function checkFields(p, photos, now = new Date()) {
  const missing = [], soft = [];
  if (!p.model) missing.push("model");
  if (!p.year || p.year < 1980 || p.year > now.getFullYear() + 1) missing.push("yil");
  if (!p.price || p.price < 300 || p.price > 500000) missing.push(p.currency === "som" ? "narx (so'mda yozilgan)" : "narx");
  if (!p.phone || !/^998\d{9}$/.test(p.phone)) missing.push("telefon");
  if (!p.region) missing.push("viloyat");
  if (!photos.length) missing.push("rasm");
  if (!p.probeg) soft.push("probeg");
  if (!p.trans) soft.push("karobka");
  if (!p.paint) soft.push("kraska");
  if (!p.fuel) soft.push("yoqilg'i");
  if (!p.color) soft.push("rang");
  return { missing, soft, ok: missing.length === 0 };
}

const FIELDS = {
  model: { t: "🚗 Model", ask: "Model nomini yozing (masalan: <code>Nexia 3</code> yoki <code>Chevrolet Cobalt</code>)" },
  year: { t: "📅 Yil", ask: "Yilini yozing (masalan: <code>2019</code>)" },
  price: { t: "💰 Narx", ask: "Narxini yozing: dollarda (masalan: <code>9500</code>) yoki so'mda (masalan: <code>127 mln</code>)" },
  probeg: { t: "👣 Probeg", ask: "Probegni km da yozing (masalan: <code>85000</code>) yoki <code>Salon</code>" },
  phone: { t: "☎️ Tel", ask: "Telefon raqamini yozing (masalan: <code>+998901234567</code>)" },
  color: { t: "🎨 Rang", ask: "Rangini yozing (masalan: <code>Oq</code>)" },
  region: { t: "🚩 Viloyat" },
  trans: { t: "⚙️ Karobka" },
  paint: { t: "💎 Kraska" },
  fuel: { t: "⛽ Yoqilg'i" },
  photos: { t: "📸 Rasm qo'shish", ask: "Rasm(lar)ni yuboring — qo'shiladi. Tugatgach «✅ Tayyor» ni bosing." },
};

function createImporter(d) {
  const { db, bot, ADMIN_ID, CHANNEL_ID, catalog, market, kanal, InlineKeyboard, escapeHtml: esc, formatNum, isAutoOn, getSetting, setSetting } = d;
  const log = (...a) => console.error("[import]", ...a);
  const drafts = new Map(); // id -> draft
  let seq = 0, editing = null; // { id, field }
  const albums = new Map(); // media_group_id -> { msgs, timer }

  const matchModel = (s) => {
    const hit = catalog.matchCarDetails(s);
    if (!hit || !hit.modelId) return null;
    const m = catalog.modelById(hit.modelId);
    return m ? { brandId: m.brandId, modelId: m.id, name: catalog.carName(m.brandName, m.name), category: m.category || "car" } : null;
  };
  // 💱 so'mdagi narxni kurs bo'yicha o'qish (index.js dagi parseAdPrice bilan bir xil qoida)
  function fixSom(p) {
    if (p.currency !== "som" || !d.parsePrice || !p.priceRaw) return;
    const r = d.parsePrice(p.priceRaw, "UZS");
    if (!r.error && r.uzs) { p.price = Number(r.value); p.price_uzs = r.uzs; p.currency = null; }
  }
  const CATS = catalog.CATEGORIES || { car: { emoji: "🚗", name: "Yengil avtomobil" } };
  // Tanlov ro'yxatlari — botdagi e'lon berish bilan bir xil (admin paneldagi «Katalog → variantlar» dan; o'zgarsa shu yerda ham o'zgaradi)
  // value: maydonga yoziladigan qiymat, label: tugmadagi yozuv. type: true — «✍️ Yozib kiritish» ham bo'ladi
  const fmtK = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  function optionsFor(field) {
    const O = catalog.AD_OPTIONS || {};
    const vals = (arr) => (arr || []).map((v) => ({ value: v, label: v }));
    if (field === "region") return { list: vals(O.regions), cols: 2 };
    if (field === "trans") return { list: vals(O.transmissions), cols: 2 };
    if (field === "paint") return { list: vals(O.paints), cols: 3 };
    if (field === "fuel") return { list: vals(O.fuels), cols: 2 };
    if (field === "color") return { list: vals(O.colors), cols: 3, type: true };
    if (field === "year") { const y = new Date().getFullYear() + 1, list = []; for (let i = y; i >= 2000; i--) list.push({ value: i, label: String(i) }); list.push({ value: "old", label: "2000 dan oldin ✍️" }); return { list, cols: 4, type: true }; }
    if (field === "probeg") {
      const list = vals(O.probegs);
      [5000, 10000, 20000, 30000, 50000, 70000, 100000, 120000, 150000, 200000, 250000, 300000].forEach((n) => list.push({ value: String(n), label: fmtK(n) + " km" }));
      return { list, cols: 3, type: true, note: "Taxminiy qiymatni tanlang yoki aniq raqamni yozing" };
    }
    return null;
  }
  const days = () => { const n = parseInt(getSetting("import:days"), 10); return Number.isFinite(n) && n >= 0 ? n : 7; };

  async function init() {
    for (const s of ["ALTER TABLE ads ADD COLUMN import_src VARCHAR(120) NULL", "ALTER TABLE ads ADD COLUMN import_key VARCHAR(80) NULL", "ALTER TABLE ads ADD COLUMN expires_at DATETIME NULL"])
      await db.execute(s).catch(() => {});
  }

  function originOf(msg) {
    const o = msg.forward_origin || {};
    if (o.type === "channel" && o.chat) return { name: o.chat.title || o.chat.username || "Kanal", key: `${o.chat.id}:${o.message_id}`, link: o.chat.username ? `https://t.me/${o.chat.username}/${o.message_id}` : null };
    if (msg.forward_from_chat) return { name: msg.forward_from_chat.title || "Kanal", key: `${msg.forward_from_chat.id}:${msg.forward_from_message_id}`, link: null };
    const n = (o.sender_user && o.sender_user.first_name) || o.sender_user_name || (o.chat && o.chat.title) || "Forward";
    return { name: n, key: null, link: null };
  }

  // Kanalda takrori: shu manba posti allaqachon olinganmi, shu raqam + model faolmi
  async function duplicates(dr) {
    const out = [];
    try {
      if (dr.src.key) {
        const [[r]] = await db.execute("SELECT id, status FROM ads WHERE import_key = ? ORDER BY id DESC LIMIT 1", [dr.src.key]);
        if (r) out.push({ level: "bad", text: `bu post avval olingan (#${r.id}, ${r.status})` });
      }
      if (dr.p.phone) {
        const [rows] = await db.execute("SELECT id, model_id, carDetails, price FROM ads WHERE phone = ? AND status IN ('pending','queued','active') ORDER BY id DESC LIMIT 5", [dr.p.phone]);
        const same = rows.find((r) => dr.p.model && Number(r.model_id) === Number(dr.p.model.modelId));
        if (same) out.push({ level: "bad", text: `kanalda bor: #${same.id} ${same.carDetails} — ${formatNum(same.price)}$` });
        else if (rows.length) out.push({ level: "warn", text: `bu raqamdan ${rows.length} ta boshqa e'lon bor` });
      }
    } catch (e) { log("takror:", e.message); }
    return out;
  }
  function adOf(dr) {
    const p = dr.p;
    return { id: 0, userId: ADMIN_ID, carDetails: p.model ? p.model.name : "", model_id: p.model ? p.model.modelId : null, brand_id: p.model ? p.model.brandId : null,
      year: p.year ? String(p.year) : "", price: p.price ? String(p.price) : "", probeg: p.probeg || "", transmission: p.trans || "", phone: p.phone || "", region: p.region || "", photoId: dr.photos.join(",") };
  }
  async function cardText(dr) {
    const p = dr.p, chk = checkFields(p, dr.photos);
    const v = (x, empty = "❓ topilmadi") => (x ? esc(String(x)) : `<i>${empty}</i>`);
    let t = `📥 <b>Import</b> · ${esc(dr.src.name)}${dr.src.link ? ` · <a href="${dr.src.link}">manba</a>` : ""}\n\n`;
    const cat = p.model && CATS[p.model.category] ? p.model.category : "car";
    t += `${CATS[cat].emoji} <b>${p.model ? esc(p.model.name) : "<i>❓ model topilmadi</i>"}</b>${cat !== "car" ? ` · ${CATS[cat].name}` : ""}\n`;
    t += `📅 Yili: ${v(p.year)}\n👣 Probeg: ${p.probeg ? (p.probeg === "Salon" ? "Salon" : formatNum(p.probeg) + " km") : "<i>—</i>"}\n`;
    t += `💎 Kraska: ${v(p.paint, "—")} · 🎨 ${v(p.color, "—")}\n⚙️ ${v(p.trans, "karobka —")} · ⛽ ${v(p.fuel, "—")}\n`;
    t += `💰 Narxi: ${p.price ? `<b>${p.price_uzs ? `${formatNum(p.price_uzs)} so'm</b> (≈ ${formatNum(p.price)}$)` : `${formatNum(p.price)}$</b>`}${p.bargain ? " (kelishiladi)" : ""}` : "<i>❓ topilmadi</i>"}\n`;
    t += `☎️ ${p.phone ? "+" + p.phone : "<i>❓ telefon topilmadi</i>"}\n🚩 ${v(p.region)}\n📸 ${dr.photos.length} ta rasm\n`;
    const warns = [...(await duplicates(dr))];
    if (p.model && p.price && p.year) { try { warns.push(...(await kanal.adWarnings(adOf(dr))).filter((w) => !/rasm takrori|akkauntda/.test(w.text))); } catch (e) {} }
    if (chk.missing.length) t += `\n⛔️ <b>Yetishmaydi:</b> ${chk.missing.join(", ")} — «✏️ Tuzatish» bilan kiriting.`;
    const ws = warns.filter((w) => w.level !== "ok");
    if (ws.length) t += `\n⚠️ <b>Diqqat:</b>\n${ws.map((w) => `${w.level === "bad" ? "🔴" : "🟠"} ${esc(w.text)}`).join("\n")}`;
    const okc = warns.find((w) => w.level === "ok"); if (okc) t += `\n🟢 ${esc(okc.text)}`;
    if (chk.ok && !ws.length) t += `\n✅ <b>Hammasi o'qildi.</b> Tekshirib, «Joylash» ni bosing.`;
    if (days()) t += `\n<i>⏳ ${days()} kundan keyin kanaldan o'zi o'chadi.</i>`;
    return { text: t.slice(0, 1020), ok: chk.ok };
  }
  function cardKb(dr, ok) {
    const kb = new InlineKeyboard();
    if (ok) kb.text("✅ Kanalga joylash", `im_ok:${dr.id}`);
    kb.text("✏️ Tuzatish", `im_ed:${dr.id}`).row().text("❌ Bekor qilish", `im_no:${dr.id}`);
    return kb;
  }
  async function showCard(dr, editMsg = true) {
    const c = await cardText(dr);
    const kb = cardKb(dr, c.ok);
    if (editMsg && dr.msgId) {
      const ok = dr.photos.length && dr.cardPhoto === dr.photos[0]
        ? await bot.api.editMessageCaption(ADMIN_ID, dr.msgId, { caption: c.text, parse_mode: "HTML", reply_markup: kb }).then(() => true).catch(() => false)
        : false;
      if (ok) return;
      await bot.api.deleteMessage(ADMIN_ID, dr.msgId).catch(() => {});
    }
    const m = dr.photos.length
      ? await bot.api.sendPhoto(ADMIN_ID, dr.photos[0], { caption: c.text, parse_mode: "HTML", reply_markup: kb })
      : await bot.api.sendMessage(ADMIN_ID, c.text, { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } });
    dr.msgId = m.message_id; dr.cardPhoto = dr.photos[0] || null;
  }
  async function newDraft(msgs) {
    const first = msgs.find((m) => m.caption || m.text) || msgs[0];
    const text = first.caption || first.text || "";
    const photos = msgs.filter((m) => m.photo).map((m) => m.photo[m.photo.length - 1].file_id).slice(0, 10);
    const video = (msgs.find((m) => m.video) || {}).video;
    const parsed = parseAd(text, matchModel); fixSom(parsed);
    const dr = { id: ++seq, p: parsed, brandGuess: guessBrand(text), photos, videoId: video ? video.file_id : null, src: originOf(first), at: Date.now() };
    drafts.set(dr.id, dr);
    for (const [k, v] of drafts) if (Date.now() - v.at > 24 * 3600e3) drafts.delete(k);
    await showCard(dr, false);
    return dr;
  }

  // Admin forward qilgan xabarlar (index.js da barcha suhbatlardan keyin ulanadi)
  async function mw(ctx, next) {
    const msg = ctx.message;
    if (!msg || !ctx.from || ctx.from.id !== ADMIN_ID || ctx.chat.type !== "private") return next();
    // ✏️ Tuzatish: admin yozgan qiymat
    if (editing && !msg.forward_origin && !msg.forward_date) {
      const dr = drafts.get(editing.id);
      if (!dr) { editing = null; return next(); }
      if (editing.field === "photos" && msg.photo) { dr.photos.push(msg.photo[msg.photo.length - 1].file_id); dr.photos = dr.photos.slice(0, 10); return; }
      if (msg.text && !msg.text.startsWith("/")) { await applyEdit(ctx, dr, editing.field, msg.text.trim()); return; }
      return next();
    }
    if (!(msg.forward_origin || msg.forward_date) || !(msg.photo || msg.text || msg.caption || msg.video)) return next();
    if (!isAutoOn("import") || (d.adminBusy && d.adminBusy())) return next();
    if (msg.media_group_id) {
      const g = albums.get(msg.media_group_id) || { msgs: [] };
      g.msgs.push(msg); clearTimeout(g.timer);
      g.timer = setTimeout(() => { albums.delete(msg.media_group_id); newDraft(g.msgs).catch((e) => log("albom:", e.message)); }, 1500);
      albums.set(msg.media_group_id, g);
      return;
    }
    try { await newDraft([msg]); } catch (e) { log(e.message); await ctx.reply("❗️ Import qilib bo'lmadi: " + e.message); }
  }
  async function applyEdit(ctx, dr, field, val) {
    const p = dr.p;
    if (field === "model") {
      const m = matchModel(latin(val));
      if (!m) { const b = guessBrand(val); editing = null; return ctx.reply("❗️ Bunday model katalogda topilmadi — ro'yxatdan tanlang:", { reply_markup: b ? modelsKb(dr, b) : brandsKb(dr) }); }
      p.model = m;
    }
    else if (field === "year") { const y = parseInt(val, 10); if (!(y >= 1980 && y <= new Date().getFullYear() + 1)) return ctx.reply("❗️ Yil 1980 dan hozirgacha bo'lsin."); p.year = y; }
    else if (field === "price") {
      if (d.parsePrice) {
        // 💱 dollarda yoki so'mda: «9500», «127 mln», «127 000 000 so'm»
        const r = d.parsePrice(val, p.price_uzs ? "UZS" : "USD");
        if (r.error) return ctx.reply(r.error.replace(/<[^>]*>/g, ""));
        p.price = Number(r.value); p.price_uzs = r.uzs || null; p.currency = null;
      } else { let v = readNumber(val); if (/ming|k\b/i.test(val) && v < 1000) v *= 1000; if (!(v >= 300 && v <= 500000)) return ctx.reply("❗️ Narxni dollarda yozing (300 dan 500 000 gacha)."); p.price = Math.round(v); p.currency = null; }
    }
    else if (field === "probeg") { if (/salon/i.test(val)) p.probeg = "Salon"; else { let v = readNumber(val); if (v > 0 && v < 1000) v *= 1000; if (!v) return ctx.reply("❗️ Probegni raqamda yozing."); p.probeg = String(Math.round(v)); } }
    else if (field === "phone") { const dg = val.replace(/\D/g, ""); const ph = dg.length === 9 ? "998" + dg : dg; if (!/^998\d{9}$/.test(ph)) return ctx.reply("❗️ Raqam +998 XX XXX XX XX ko'rinishida bo'lsin."); p.phone = ph; }
    else if (field === "color") p.color = cap(val).slice(0, 40);
    editing = null;
    await showCard(dr);
  }

  // ===== Tugmalar =====
  const own = (ctx) => ctx.from && ctx.from.id === ADMIN_ID;
  bot.callbackQuery(/^im_ed:(\d+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const dr = drafts.get(Number(ctx.match[1]));
    if (!dr) return ctx.answerCallbackQuery({ text: "Qoralama eskirgan — qayta forward qiling", show_alert: true }).catch(() => {});
    await ctx.answerCallbackQuery().catch(() => {});
    const kb = new InlineKeyboard();
    Object.entries(FIELDS).forEach(([k, f], i) => { kb.text(f.t, `im_f:${dr.id}:${k}`); if (i % 3 === 2) kb.row(); });
    kb.row().text("🔙 Kartaga qaytish", `im_back:${dr.id}`);
    await ctx.editMessageReplyMarkup({ reply_markup: kb }).catch(() => {});
  });
  bot.callbackQuery(/^im_back:(\d+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const dr = drafts.get(Number(ctx.match[1])); editing = null;
    await ctx.answerCallbackQuery().catch(() => {});
    if (dr) await showCard(dr);
  });
  // 🚗 Model — o'zimizning katalogdan: avval marka, keyin model
  function guessBrand(text) {
    const n = catalog.norm(latin(text));
    if (!n) return null;
    let best = null;
    for (const b of catalog.get().brands) { const k = catalog.norm(b.name); if (k.length >= 3 && n.includes(k) && (!best || k.length > catalog.norm(best.name).length)) best = b; }
    return best ? best.id : null;
  }
  function brandsKb(dr) {
    const kb = new InlineKeyboard();
    catalog.get().brands.forEach((b, i) => { kb.text(b.name, `im_b:${dr.id}:${b.id}:0`); if (i % 3 === 2) kb.row(); });
    kb.row().text("✍️ Nomini yozish", `im_mt:${dr.id}`).text("🔙 Orqaga", `im_ed:${dr.id}`);
    return kb;
  }
  const PER = 24;
  function modelsKb(dr, brandId, page = 0) {
    const b = catalog.brandById(brandId), kb = new InlineKeyboard();
    if (!b) return brandsKb(dr);
    const list = b.models.slice(page * PER, page * PER + PER);
    list.forEach((m, i) => { kb.text(m.name, `im_m:${dr.id}:${m.id}`); if (i % 3 === 2) kb.row(); });
    kb.row();
    if (page > 0) kb.text("⬅️", `im_b:${dr.id}:${b.id}:${page - 1}`);
    if ((page + 1) * PER < b.models.length) kb.text("➡️", `im_b:${dr.id}:${b.id}:${page + 1}`);
    kb.row().text("🔙 Boshqa marka", `im_bl:${dr.id}`).text("✍️ Nomini yozish", `im_mt:${dr.id}`);
    return kb;
  }
  bot.callbackQuery(/^im_bl:(\d+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const dr = drafts.get(Number(ctx.match[1]));
    await ctx.answerCallbackQuery().catch(() => {});
    if (dr) await ctx.editMessageReplyMarkup({ reply_markup: brandsKb(dr) }).catch(() => {});
  });
  bot.callbackQuery(/^im_b:(\d+):(\d+):(\d+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const dr = drafts.get(Number(ctx.match[1]));
    if (!dr) return ctx.answerCallbackQuery({ text: "Qoralama eskirgan — qayta forward qiling", show_alert: true }).catch(() => {});
    const b = catalog.brandById(ctx.match[2]);
    await ctx.answerCallbackQuery({ text: b ? b.name : "" }).catch(() => {});
    await ctx.editMessageReplyMarkup({ reply_markup: modelsKb(dr, Number(ctx.match[2]), Number(ctx.match[3])) }).catch(() => {});
  });
  bot.callbackQuery(/^im_m:(\d+):(\d+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const dr = drafts.get(Number(ctx.match[1])), m = catalog.modelById(ctx.match[2]);
    if (!dr || !m) return ctx.answerCallbackQuery({ text: "Topilmadi", show_alert: true }).catch(() => {});
    dr.p.model = { brandId: m.brandId, modelId: m.id, name: catalog.carName(m.brandName, m.name), category: m.category || "car" };
    editing = null;
    await ctx.answerCallbackQuery({ text: "✅ " + dr.p.model.name }).catch(() => {});
    // Karta xabari bo'lmasa (masalan, «topilmadi» javobidan tanlangan) — kartani yangilash
    if (ctx.callbackQuery.message && ctx.callbackQuery.message.message_id !== dr.msgId) await ctx.deleteMessage().catch(() => {});
    await showCard(dr);
  });
  bot.callbackQuery(/^im_mt:(\d+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const dr = drafts.get(Number(ctx.match[1]));
    if (!dr) return ctx.answerCallbackQuery({ text: "Qoralama eskirgan", show_alert: true }).catch(() => {});
    editing = { id: dr.id, field: "model" };
    await ctx.answerCallbackQuery().catch(() => {});
    await ctx.reply(`✏️ ${FIELDS.model.ask}`, { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("🔙 Bekor", `im_back:${dr.id}`) });
  });

  bot.callbackQuery(/^im_f:(\d+):(\w+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const dr = drafts.get(Number(ctx.match[1])), f = FIELDS[ctx.match[2]];
    if (!dr || !f) return ctx.answerCallbackQuery({ text: "Qoralama eskirgan", show_alert: true }).catch(() => {});
    await ctx.answerCallbackQuery().catch(() => {});
    if (ctx.match[2] === "model") {
      const bId = (dr.p.model && dr.p.model.brandId) || dr.brandGuess;
      return ctx.editMessageReplyMarkup({ reply_markup: bId ? modelsKb(dr, bId) : brandsKb(dr) }).catch(() => {});
    }
    const op = optionsFor(ctx.match[2]);
    if (op && op.list.length) {
      const kb = new InlineKeyboard(), cur = String(dr.p[ctx.match[2]] == null ? "" : dr.p[ctx.match[2]]);
      op.list.forEach((o, i) => { kb.text((String(o.value) === cur ? "✅ " : "") + o.label, `im_v:${dr.id}:${ctx.match[2]}:${i}`); if (i % op.cols === op.cols - 1) kb.row(); });
      kb.row();
      if (op.type) kb.text("✍️ Yozib kiritish", `im_tp:${dr.id}:${ctx.match[2]}`);
      kb.text("🔙 Orqaga", `im_ed:${dr.id}`);
      return ctx.editMessageReplyMarkup({ reply_markup: kb }).catch(() => {});
    }
    editing = { id: dr.id, field: ctx.match[2] };
    const kb = new InlineKeyboard();
    if (ctx.match[2] === "photos") kb.text("✅ Tayyor", `im_back:${dr.id}`);
    else kb.text("🔙 Bekor", `im_back:${dr.id}`);
    await ctx.reply(`✏️ ${f.ask}`, { parse_mode: "HTML", reply_markup: kb });
  });
  bot.callbackQuery(/^im_v:(\d+):(\w+):(\d+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const dr = drafts.get(Number(ctx.match[1])), field = ctx.match[2], op = optionsFor(field);
    const o = op && op.list[Number(ctx.match[3])];
    if (!dr || !o) return ctx.answerCallbackQuery({ text: "Ro'yxat o'zgargan — qayta oching" }).catch(() => {});
    if (o.value === "old") { editing = { id: dr.id, field }; await ctx.answerCallbackQuery().catch(() => {}); return ctx.reply(`✏️ ${FIELDS[field].ask}`, { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("🔙 Bekor", `im_back:${dr.id}`) }); }
    dr.p[field] = o.value;
    await ctx.answerCallbackQuery({ text: "✅ " + o.label }).catch(() => {});
    await showCard(dr);
  });
  // ✍️ Ro'yxatda yo'q qiymatni yozib kiritish (yil, probeg, rang)
  bot.callbackQuery(/^im_tp:(\d+):(\w+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const dr = drafts.get(Number(ctx.match[1])), f = FIELDS[ctx.match[2]];
    if (!dr || !f) return ctx.answerCallbackQuery({ text: "Qoralama eskirgan", show_alert: true }).catch(() => {});
    editing = { id: dr.id, field: ctx.match[2] };
    await ctx.answerCallbackQuery().catch(() => {});
    await ctx.reply(`✏️ ${f.ask}`, { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("🔙 Bekor", `im_back:${dr.id}`) });
  });
  bot.callbackQuery(/^im_no:(\d+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    drafts.delete(Number(ctx.match[1])); editing = null;
    await ctx.answerCallbackQuery({ text: "Bekor qilindi" }).catch(() => {});
    await ctx.deleteMessage().catch(() => {});
  });
  bot.callbackQuery(/^im_ok:(\d+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    const dr = drafts.get(Number(ctx.match[1]));
    if (!dr) return ctx.answerCallbackQuery({ text: "Qoralama eskirgan — qayta forward qiling", show_alert: true }).catch(() => {});
    const chk = checkFields(dr.p, dr.photos);
    if (!chk.ok) return ctx.answerCallbackQuery({ text: "Yetishmaydi: " + chk.missing.join(", "), show_alert: true }).catch(() => {});
    if (dr.busy) return ctx.answerCallbackQuery().catch(() => {});
    dr.busy = true;
    await ctx.answerCallbackQuery({ text: "⏳ Joylanmoqda..." }).catch(() => {});
    const r = await publish(dr).catch((e) => ({ ok: false, error: e.message }));
    dr.busy = false;
    if (!r.ok) return ctx.reply("❗️ Joylab bo'lmadi: " + r.error);
    drafts.delete(dr.id); editing = null;
    const txt = r.queued ? `⏱ Navbatga qo'yildi (#${r.id}) — taxminan <b>${r.eta}</b> da chiqadi.` : `✅ Kanalga joylandi (#${r.id}).`;
    await bot.api.editMessageReplyMarkup(ADMIN_ID, dr.msgId, { reply_markup: new InlineKeyboard() }).catch(() => {});
    await ctx.reply(txt, { parse_mode: "HTML", reply_to_message_id: dr.msgId });
  });

  // Bazaga yozib, kanalga chiqarish (⏱ navbat yoqilgan bo'lsa — navbatga)
  async function publish(dr) {
    const p = dr.p;
    const [res] = await db.execute(
      `INSERT INTO ads (userId, carDetails, brand_id, model_id, year, probeg, paint, color, transmission, fuel, price, phone, region, photoId, history, barter, nasiya, videoId, source, import_src, import_key, expires_at, status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'pending')`,
      [ADMIN_ID, p.model.name, p.model.brandId, p.model.modelId, String(p.year), p.probeg || "Ko'rsatilmagan", p.paint || "Ko'rsatilmagan", p.color || "Ko'rsatilmagan",
        p.trans || "Ko'rsatilmagan", p.fuel || "Ko'rsatilmagan", String(p.price), p.phone, p.region, dr.photos.join(","), "Ko'rsatilmagan", "Yo'q", "Yo'q", dr.videoId || null,
        "import", String(dr.src.name).slice(0, 120), dr.src.key, days() ? new Date(Date.now() + days() * 86400e3) : null]);
    const id = res.insertId;
    // 💱 so'mdagi narx va 🚚 toifa (modeldan)
    await db.execute("UPDATE ads SET price_uzs = ?, category = ? WHERE id = ?", [p.price_uzs || null, (p.model && p.model.category) || "car", id]).catch(() => {});
    if (await kanal.shouldQueue()) {
      const q = await kanal.queueAd({ id });
      if (q) return { ok: true, id, queued: true, eta: q.eta };
    }
    const r = await d.publishApprovedAd(id);
    if (!r.ok) { await db.execute("UPDATE ads SET status = 'rejected' WHERE id = ? AND status = 'pending'", [id]).catch(() => {}); return { ok: false, error: r.error }; }
    return { ok: true, id };
  }

  // ⏳ Muddati tugaganlarni kanaldan olib tashlash
  async function expireTick() {
    try {
      const [rows] = await db.execute("SELECT id, channelMsgId, secondChannelMsgId FROM ads WHERE source = 'import' AND status = 'active' AND expires_at IS NOT NULL AND expires_at < NOW() LIMIT 20");
      for (const r of rows) {
        if (r.channelMsgId) await bot.api.deleteMessage(CHANNEL_ID, Number(r.channelMsgId)).catch((e) => log(`#${r.id} o'chmadi:`, e.description || e.message));
        if (r.secondChannelMsgId && process.env.SECOND_CHANNEL_ID) await bot.api.deleteMessage(process.env.SECOND_CHANNEL_ID, Number(r.secondChannelMsgId)).catch(() => {});
        await db.execute("UPDATE ads SET status = 'expired' WHERE id = ?", [r.id]);
      }
      if (rows.length) log(`${rows.length} ta import e'lon muddati tugadi`);
    } catch (e) { log("muddat:", e.message); }
  }
  async function stats() {
    const [rows] = await db.execute("SELECT import_src AS src, COUNT(*) AS c, SUM(created_at >= CURDATE()) AS today, SUM(status = 'active') AS active FROM ads WHERE source = 'import' AND created_at >= NOW() - INTERVAL 30 DAY GROUP BY import_src ORDER BY c DESC LIMIT 15");
    return rows.map((r) => ({ src: r.src, total: Number(r.c), today: Number(r.today) || 0, active: Number(r.active) || 0 }));
  }
  async function setDays(n) { n = parseInt(n, 10); if (![0, 3, 5, 7, 10, 14, 30].includes(n)) return false; await setSetting("import:days", String(n)); return true; }
  async function view() {
    const st = await stats();
    let t = `📥 <b>IMPORT — boshqa kanallardan e'lon</b> (${isAutoOn("import") ? "yoqilgan" : "o'chiq"})\n\n` +
      `<b>Qanday ishlaydi:</b> boshqa kanaldagi e'lonni shu botga <b>forward</b> qiling (albom bo'lsa — hammasini birga). Bot o'qib, tayyor kartani ko'rsatadi — tekshirib «✅ Kanalga joylash» ni bosasiz.\n\n` +
      `⏳ Kanalda turish muddati: <b>${days() ? days() + " kun" : "cheksiz"}</b> (egasi botda yo'q — o'zi o'chadi)\n\n`;
    t += st.length ? "<b>Oxirgi 30 kun:</b>\n" + st.map((s) => `• ${esc(s.src || "—")}: ${s.total} ta (bugun ${s.today}, faol ${s.active})`).join("\n") : "<i>Hali import qilinmagan.</i>";
    const kb = new InlineKeyboard();
    [3, 5, 7, 10, 14, 0].forEach((n) => kb.text(`${n === days() ? "✅ " : ""}${n ? n + " kun" : "Cheksiz"}`, `im_days:${n}`));
    kb.row().text(isAutoOn("import") ? "⛔️ O'chirish" : "✅ Yoqish", "ap_t:import").row().text("🔙 Orqaga", "admin_back");
    return { text: t, kb };
  }
  bot.command("import", async (ctx) => { if (!own(ctx)) return; const v = await view(); await ctx.reply(v.text, { parse_mode: "HTML", reply_markup: v.kb }); });
  bot.callbackQuery(/^im_days:(\d+)$/, async (ctx) => {
    if (!own(ctx)) return ctx.answerCallbackQuery().catch(() => {});
    await setDays(ctx.match[1]);
    await ctx.answerCallbackQuery({ text: "⏳ Saqlandi" }).catch(() => {});
    const v = await view(); await ctx.editMessageText(v.text, { parse_mode: "HTML", reply_markup: v.kb }).catch(() => {});
  });

  function start() { init(); setInterval(() => expireTick().catch(() => {}), 30 * 60e3).unref(); }
  return { mw, start, stats, days, setDays, view, expireTick, _t: { parseAd: (t) => parseAd(t, matchModel), drafts, publish, newDraft } };
}

module.exports = { createImporter, parseAd, checkFields, latin, readNumber };
