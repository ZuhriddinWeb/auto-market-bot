// =====================================================================
// 🎉 «SOTILDI» TABRIK POSTI — RASM VA MATN KO'RINISHLARI
//   Rasm (sold:img):  0 — rasmsiz (eski, faqat matn)
//                     t «Bayram»  — yashil fon, konfetti, ramkali rasm, katta «SOTILDI!»
//                     s «Muhr»    — to'liq rasm, qizil dumaloq muhr, pastda narx va kun
//                     h «Hisobot» — oq karta: rasm + 3 ta raqam (kun, ko'rish, narx) + vaqt chizig'i
//   Matn (sold:cap):  0 — eski matn
//                     A «Qisqa»   — 3 qator + chaqiriq
//                     B «Natija»  — oyning nechanchi sotuvi, haftalik statistika
//                     C «Kalit»   — «kalit topshirildi» + 3 qadamda e'lon berish + tugmalar
// o: { title, year, price, days, region, nth, month, week, created, sold, channel, bot }  (ko'rishlar soni ishlatilmaydi)
// =====================================================================
const { util: U } = require("./postcard2");
const { esc, T, fit, tw, logo, brandText, C, F } = U;
const W = 1200, H = 900;
const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

const IC = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  clock: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7v5l3.5 2.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  pin: '<path d="M12 22s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="10" r="2.5" fill="currentColor"/>',
  key: '<circle cx="8" cy="15" r="5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M11.5 11.5L20 3M16 7l3 3M18.5 4.5l2 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
};
const tw2 = (s, size) => String(s).length * size * 0.56; // qalin matn kengligi (chip/pill uchun aniqroq)
// Doira bo'ylab matn (librsvg textPath'ni chizmaydi — har harf alohida buriladi)
function arcText(text, r, size, color, bottom) {
  const chars = [...String(text)], step = (size * 0.72) / r, total = step * (chars.length - 1);
  return chars.map((ch, i) => {
    const a = bottom ? Math.PI / 2 + total / 2 - i * step : -Math.PI / 2 - total / 2 + i * step;
    const x = (r * Math.cos(a)).toFixed(1), y = (r * Math.sin(a)).toFixed(1), rot = (a * 180 / Math.PI + (bottom ? -90 : 90)).toFixed(1);
    return `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" font-family="${F}" font-size="${size}" font-weight="800" fill="${color}" text-anchor="middle" dominant-baseline="central">${esc(ch)}</text>`;
  }).join("");
}
const ic = (k, x, y, size, color) => `<g transform="translate(${x},${y}) scale(${size / 24})">${IC[k].replace(/currentColor/g, color)}</g>`;
const daysLabel = (d) => d == null || d > 7 ? null : d <= 0 ? "bugunoq" : `${d} kunda`;
const fmtDate = (d) => { try { const x = new Date(d); if (isNaN(x)) return ""; return `${String(x.getDate()).padStart(2, "0")}.${String(x.getMonth() + 1).padStart(2, "0")}`; } catch (e) { return ""; } };
const fmtNum = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// Chip: belgi + matn
function chip(x, y, k, text, o = {}) {
  const size = o.size || 30, h = o.h || 64, w = tw2(text, size) + (k ? 90 : 48);
  return { w, s: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${o.bg || "#fff"}"${o.bgOp ? ` fill-opacity="${o.bgOp}"` : ""}${o.stroke ? ` stroke="${o.stroke}" stroke-opacity="${o.strokeOp || 1}" stroke-width="2"` : ""}/>` +
    (k ? ic(k, x + 22, y + (h - 32) / 2, 32, o.icon || o.fg || C.ink) : "") + T(x + (k ? 66 : 24), y + h / 2 + size * 0.36, text, { size, w: 700, fill: o.fg || C.ink }) };
}
function chipsRow(items, y, o, maxW, x0 = 0, center = false) {
  const built = []; let w = 0;
  for (const [k, t] of items) { if (!t) continue; const c = chip(0, 0, k, t, o); if (w + c.w + (built.length ? 16 : 0) > maxW) break; built.push([k, t, c.w]); w += c.w + (built.length > 1 ? 16 : 0); }
  let x = center ? x0 + (maxW - w) / 2 : x0, s = "";
  for (const [k, t, cw] of built) { s += chip(x, y, k, t, o).s; x += cw + 16; }
  return s;
}
const confetti = () => {
  // barqaror (tasodifiy emas) konfetti — har safar bir xil chiqadi
  const cols = ["#f5c242", "#ffffff", "#7ee2a8", "#ff8a65", "#8ec5ff"], out = [];
  for (let i = 0; i < 46; i++) {
    const x = (i * 263) % W, y = (i * 151 + (i % 5) * 37) % 330 + (i % 2 ? 0 : 560), r = (i * 47) % 180, c = cols[i % cols.length];
    if (x > 330 && x < 870 && y > 120 && y < 820) continue;
    out.push(i % 3 === 0 ? `<circle cx="${x}" cy="${y}" r="${6 + (i % 4) * 2}" fill="${c}" opacity="0.85"/>` : `<rect x="${x}" y="${y}" width="${10 + (i % 3) * 6}" height="${22 + (i % 4) * 4}" rx="3" fill="${c}" opacity="0.85" transform="rotate(${r} ${x} ${y})"/>`);
  }
  return out.join("");
};

// ---------------- t «BAYRAM» ----------------
const party = {
  slot: { left: 300, top: 150, width: 600, height: 400, round: 26 },
  bg() {
    return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0fa968"/><stop offset="1" stop-color="#05653f"/></linearGradient>
      <radialGradient id="r" cx="0.5" cy="0.38" r="0.6"><stop offset="0" stop-color="#fff" stop-opacity="0.22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#00140a" flood-opacity="0.45"/></filter></defs>
      <rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="${H}" fill="url(#r)"/>${confetti()}
      <rect x="${this.slot.left - 14}" y="${this.slot.top - 14}" width="${this.slot.width + 28}" height="${this.slot.height + 28}" rx="36" fill="#fff" filter="url(#sh)"/></svg>`;
  },
  svg(o) {
    const sl = this.slot;
    let s = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">`;
    s += logo(40, 34, 52, true) + brandText(104, 73, 32, true);
    // muhr-belgi rasm burchagida
    s += `<g transform="translate(${sl.left + sl.width - 6},${sl.top + 6})"><circle r="62" fill="#f5c242" stroke="#fff" stroke-width="8"/>${ic("check", -34, -34, 68, "#05653f")}</g>`;
    s += T(W / 2, 668, "SOTILDI!", { size: 104, w: 800, fill: "#fff", a: "middle", ls: 4 });
    const t = fit(o.year ? `${o.title} · ${o.year}` : o.title, W - 160, 44, 30, 700);
    s += T(W / 2, 730, t.t, { size: t.sz, w: 700, fill: "#fff", a: "middle", op: 0.95 });
    const d = daysLabel(o.days);
    s += chipsRow([["money", o.price], ["clock", d], ["pin", o.region]], 770, { bg: "#fff", fg: "#05653f", size: 30, h: 64 }, W - 120, 60, true);
    return s + "</svg>";
  },
};

// ---------------- s «MUHR» ----------------
const seal = {
  slot: { left: 0, top: 0, width: W, height: H },
  bg: null,
  svg(o) {
    let s = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><defs>
      <linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05080f" stop-opacity="0"/><stop offset="0.5" stop-color="#05080f" stop-opacity="0.6"/><stop offset="1" stop-color="#05080f" stop-opacity="0.95"/></linearGradient>
      <linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05080f" stop-opacity="0.6"/><stop offset="1" stop-color="#05080f" stop-opacity="0"/></linearGradient>
      <path id="arcT" d="M -118 0 A 118 118 0 0 1 118 0"/><path id="arcB" d="M -128 0 A 128 128 0 0 0 128 0"/></defs>`;
    s += `<rect width="${W}" height="180" fill="url(#t)"/><rect y="${H - 430}" width="${W}" height="430" fill="url(#b)"/>`;
    s += logo(40, 34, 52, true) + brandText(104, 73, 32, true);
    // qizil dumaloq muhr
    const date = fmtDate(o.sold || Date.now()) + "." + new Date(o.sold || Date.now()).getFullYear();
    s += `<g transform="translate(${W - 210},${225}) rotate(-12)" opacity="0.96">
      <circle r="170" fill="#d92d20" fill-opacity="0.12" stroke="#ff3b2f" stroke-width="10"/><circle r="146" fill="none" stroke="#ff3b2f" stroke-width="3"/>
      ${arcText("ARZONIDA", 118, 28, "#ff3b2f", false)}
      ${arcText(date, 118, 28, "#ff3b2f", true)}
      <rect x="-150" y="-44" width="300" height="88" fill="#ff3b2f"/>${T(0, 22, "SOTILDI", { size: 64, w: 800, fill: "#fff", a: "middle", ls: 4 })}</g>`;
    const y0 = H - 250;
    const d = daysLabel(o.days);
    const pill = d ? `Atigi ${d} xaridor topildi` : "Xaridor topildi";
    const pw = tw2(pill, 28) + 92;
    s += `<rect x="48" y="${y0 - 76}" width="${pw}" height="58" rx="29" fill="#16a34a"/>${ic("check", 66, y0 - 63, 32, "#fff")}${T(110, y0 - 37, pill, { size: 28, w: 700, fill: "#fff" })}`;
    const t = fit(o.year ? `${o.title}, ${o.year}` : o.title, W - 96, 70, 44);
    s += T(48, y0 + 42, t.t, { size: t.sz, w: 800, fill: "#fff" });
    const pf = fit(o.price || "", 620, 96, 56);
    s += T(48, y0 + 160, pf.t, { size: pf.sz, w: 800, fill: C.gold });
    if (o.region) s += T(W - 48, y0 + 150, o.region, { size: 34, w: 600, fill: "#fff", a: "end", op: 0.85 });
    s += T(W - 48, y0 + 196, `@${o.bot || "arzonida_bot"}`, { size: 26, w: 600, fill: "#fff", a: "end", op: 0.6 });
    return s + "</svg>";
  },
};

// ---------------- h «HISOBOT» ----------------
const report = {
  slot: { left: 40, top: 40, width: W - 80, height: 470, round: 28 },
  bg() { return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="#f2f5f9"/></svg>`; },
  svg(o) {
    const sl = this.slot;
    let s = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs>
      <linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stop-color="#05080f" stop-opacity="0"/><stop offset="1" stop-color="#05080f" stop-opacity="0.75"/></linearGradient></defs>`;
    s += `<rect x="${sl.left}" y="${sl.top}" width="${sl.width}" height="${sl.height}" rx="${sl.round}" fill="url(#p)"/>`;
    // tepada chapda: «SOTILDI» yorlig'i, o'ngda: oyning nechanchi sotuvi
    s += `<rect x="70" y="70" width="248" height="62" rx="31" fill="#16a34a"/>${ic("check", 90, 85, 32, "#fff")}${T(134, 112, "SOTILDI", { size: 30, w: 800, fill: "#fff", ls: 2 })}`;
    if (o.nth) {
      const tx = `${o.month ? o.month[0].toUpperCase() + o.month.slice(1) : "Bu oy"}: ${o.nth}-sotuv`, w = tw2(tx, 28) + 52;
      s += `<rect x="${W - 70 - w}" y="70" width="${w}" height="62" rx="31" fill="#fff" fill-opacity="0.92"/>${T(W - 70 - w / 2, 111, tx, { size: 28, w: 700, fill: C.ink, a: "middle" })}`;
    }
    const t = fit(o.year ? `${o.title}, ${o.year}` : o.title, sl.width - 60, 58, 36);
    s += T(70, sl.top + sl.height - 34, t.t, { size: t.sz, w: 800, fill: "#fff" });
    // 3 ta raqam
    const d = o.days == null ? null : o.days <= 0 ? "1 kun" : `${o.days} kun`;
    // Ko'rishlar soni ataylab ko'rsatilmaydi (kanal hali kichik — kam raqam teskari taassurot beradi)
    const stats = [["clock", d && o.days <= 30 ? d : "—", "sotilish vaqti"], ["money", o.price || "—", "narx"], ["pin", o.region || "—", "hudud"]];
    const cw = (W - 80 - 32) / 3, cy = 540;
    stats.forEach(([k, v, l], i) => {
      const x = 40 + i * (cw + 16);
      const vf = fit(v, cw - 48, 54, 32);
      s += `<rect x="${x}" y="${cy}" width="${cw}" height="168" rx="24" fill="#fff"/>${ic(k, x + 28, cy + 26, 34, C.brand)}` +
        T(x + 28, cy + 112, vf.t, { size: vf.sz, w: 800, fill: C.ink }) + T(x + 28, cy + 148, l, { size: 24, w: 600, fill: C.ink3 });
    });
    // vaqt chizig'i: joylandi → sotildi
    const ly = 760, a = fmtDate(o.created), b = fmtDate(o.sold || Date.now());
    s += `<line x1="150" x2="${W - 150}" y1="${ly}" y2="${ly}" stroke="#c9d3e0" stroke-width="6" stroke-linecap="round"/><line x1="150" x2="${W - 150}" y1="${ly}" y2="${ly}" stroke="#16a34a" stroke-width="6" stroke-linecap="round" stroke-dasharray="14 12"/>`;
    s += `<circle cx="150" cy="${ly}" r="14" fill="#fff" stroke="${C.brand}" stroke-width="6"/><circle cx="${W - 150}" cy="${ly}" r="18" fill="#16a34a"/>${ic("check", W - 164, ly - 14, 28, "#fff")}`;
    s += T(150, ly + 52, `Joylandi${a ? " · " + a : ""}`, { size: 26, w: 600, fill: C.ink2, a: "middle" }) + T(W - 150, ly + 52, `Sotildi${b ? " · " + b : ""}`, { size: 26, w: 700, fill: "#0a8754", a: "middle" });
    // pastki lenta
    s += `<rect x="0" y="${H - 62}" width="${W}" height="62" fill="${C.brand}"/>` + T(W / 2, H - 20, `Mashinangizni bepul joylang  →  @${o.bot || "arzonida_bot"}`, { size: 28, w: 700, fill: "#fff", a: "middle" });
    return s + "</svg>";
  },
};

const IMG = { t: party, s: seal, h: report };
const IMG_NAMES = { 0: "Rasmsiz (eski)", t: "🎊 Bayram", s: "🔴 Muhr", h: "📊 Hisobot" };
const CAP_NAMES = { 0: "Eski matn", A: "✂️ Qisqa", B: "📈 Natija", C: "🔑 Kalit" };

async function render(sharp, key, photo, o) {
  const L = IMG[key]; if (!L) return null;
  const sl = L.slot;
  const base = L.bg ? sharp(Buffer.from(L.bg())) : sharp({ create: { width: W, height: H, channels: 3, background: "#101722" } });
  const comps = [];
  if (photo) {
    let buf = await sharp(photo).resize(sl.width, sl.height, { fit: "cover" }).toBuffer();
    if (sl.round) buf = await sharp(buf).composite([{ input: Buffer.from(`<svg width="${sl.width}" height="${sl.height}"><rect width="${sl.width}" height="${sl.height}" rx="${sl.round}" fill="#fff"/></svg>`), blend: "dest-in" }]).png().toBuffer();
    comps.push({ input: buf, left: sl.left, top: sl.top });
  } else {
    comps.push({ input: Buffer.from(`<svg width="${sl.width}" height="${sl.height}"><rect width="${sl.width}" height="${sl.height}" rx="${sl.round || 0}" fill="#cfd8e3"/></svg>`), left: sl.left, top: sl.top });
  }
  comps.push({ input: Buffer.from(L.svg(o)), left: 0, top: 0 });
  return base.composite(comps).jpeg({ quality: 86 }).toBuffer();
}

// ---------------- Matnlar ----------------
// o: { title, year, priceHtml, days, region, nth, month, week, bot, oldText }
function caption(key, o) {
  const car = `${esc(o.title)}${o.year ? `, ${esc(o.year)}` : ""}`;
  const d = daysLabel(o.days);
  const bot = `@${o.bot || "arzonida_bot"}`;
  if (key === "A") {
    const line = [o.price ? `💰 <b>${esc(o.price)}</b>` : "", d ? `⏱ ${d}` : "", o.region ? `📍 ${esc(o.region)}` : ""].filter(Boolean).join("  ·  ");
    return `🎉 <b>SOTILDI!</b> ${car}\n${line}\n\nSotuvchini tabriklaymiz! 🤝\n🚘 Sizning mashinangiz ham tez sotilsin — <b>bepul joylang</b> 👉 ${bot}`;
  }
  if (key === "B") {
    const head = o.nth ? `✅ <b>${o.month ? o.month[0].toUpperCase() + o.month.slice(1) + " oyidagi" : "Bu oydagi"} ${o.nth}-sotuv!</b>` : "✅ <b>Yana bitta sotuv!</b>";
    const how = d ? `atigi <b>${d}</b>` : "o'z xaridorini topib,";
    const facts = [o.week ? `📊 Shu hafta kanalda <b>${o.week}</b> ta mashina sotildi` : "", o.nth ? `🗓 Bu oyda jami <b>${o.nth}</b> ta mashina sotildi` : ""].filter(Boolean);
    return `${head}\n\n🚗 <b>${car}</b> — ${how} ${o.price ? `<b>${esc(o.price)}</b> ga ` : ""}sotildi.` +
      (facts.length ? `\n<blockquote>${facts.join("\n")}</blockquote>` : "\n") +
      `\nMaklersiz, komissiyasiz — to'g'ridan-to'g'ri xaridorga.\n📲 Mashinangizni joylash: ${bot}`;
  }
  if (key === "C") {
    return `🔑 <b>Kalit yangi egasiga topshirildi!</b>\n\n<b>${car}</b> uchun xaridor ${d ? `<b>${d}</b>` : ""} topildi${o.price ? ` (${esc(o.price)})` : ""}. Tabriklaymiz! 🎉\n\n` +
      `❓ <b>Siz ham sotmoqchimisiz?</b> 3 qadam:\n1️⃣ ${bot} ga kiring\n2️⃣ Rasm va narxni yuboring\n3️⃣ E'lon kanalga chiqadi — <b>bepul</b>`;
  }
  return o.oldText || "";
}
// C matni uchun tugmalar
function buttons(key, o) {
  if (key !== "C") return null;
  const bot = o.bot || "arzonida_bot", ch = o.channel ? String(o.channel).replace(/^@/, "") : null;
  const rows = [[{ text: "➕ E'lon berish", url: `https://t.me/${bot}?start=sell` }]];
  if (ch) rows[0].push({ text: "🚗 Sotuvdagi mashinalar", url: `https://t.me/${ch}` });
  return { inline_keyboard: rows };
}

module.exports = { render, caption, buttons, IMG, IMG_NAMES, CAP_NAMES, MONTHS, W, H, daysLabel };
