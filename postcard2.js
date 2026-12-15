// =====================================================================
// 🖼 KANAL POSTI RASMI — YANGI KO'RINISHLAR (5, 6, 7)
//   5 «Premium»   — rasm butun kvadratni egallaydi, pastda qorong'i shaffof panel, oq matn, narx — oltin
//   6 «Bozor shkalasi» — rasm tepada, pastda 4 ta belgili katak (yil, probeg, karobka, yoqilg'i) va «arzon — bozor — qimmat» shkalasi
//   7 «Brend ramka» — ko'k fon, yumaloq burchakli rasm, katta oq narx, pastda «SOTILADI» lentasi
// Har biri: slots(n) — rasmlar joylashuvi, svg(o) — ustiga chiziladigan qatlam (1200×1200)
// o: { title, year, mileage, trans, fuel, capacity, price, oldPrice, badge: {text, tone}, region, extra, sold, ribbons, frame, channel, id, meter: {pos (-1..1), label} }
// =====================================================================
const F = "Inter, Onest, DejaVu Sans, Arial, sans-serif";
const W = 1200, H = 1200;
const C = { ink: "#0f1a2b", ink2: "#5a687d", ink3: "#8a95a7", brand: "#1667d9", brand2: "#0b4fb3", deal: "#0a8754", dealSoft: "#dcf2e7", red: "#d92d20", gold: "#f5c242", gray: "#eef1f5" };
const REGION_CODES = { "Toshkent sh.": "01", "Toshkent vil.": "10", "Sirdaryo": "20", "Jizzax": "25", "Samarqand": "30", "Farg'ona": "40", "Namangan": "50", "Andijon": "60", "Qashqadaryo": "70", "Surxondaryo": "75", "Buxoro": "80", "Navoiy": "85", "Xorazm": "90", "Qoraqalpog'iston": "95" };
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tw = (s, size, w = 800) => String(s).length * size * (w >= 700 ? 0.6 : 0.53);
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-family="${F}" font-size="${o.size || 28}" font-weight="${o.w || 400}" fill="${o.fill || C.ink}" text-anchor="${o.a || "start"}"${o.ls ? ` letter-spacing="${o.ls}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}${o.deco ? ` text-decoration="${o.deco}"` : ""}>${esc(s)}</text>`;
function fit(s, maxW, size, min, w = 800) {
  let sz = size; while (sz > min && tw(s, sz, w) > maxW) sz -= 1;
  let t = String(s); while (t.length > 4 && tw(t, sz, w) > maxW) t = t.slice(0, -2).trimEnd() + "…";
  return { t, sz };
}
// ---- Belgilar (24×24 chizmalar) ----
const ICON = {
  year: '<rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  km: '<path d="M4 16a8 8 0 1 1 16 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 16l4-5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="16" r="1.8" fill="currentColor"/>',
  trans: '<circle cx="6" cy="6" r="2" fill="currentColor"/><circle cx="12" cy="6" r="2" fill="currentColor"/><circle cx="18" cy="6" r="2" fill="currentColor"/><circle cx="6" cy="18" r="2" fill="currentColor"/><circle cx="12" cy="18" r="2" fill="currentColor"/><path d="M6 6v12M12 6v12M18 6v6H6" fill="none" stroke="currentColor" stroke-width="2"/>',
  fuel: '<rect x="4" y="4" width="10" height="17" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 10h10M14 9l4 3v6a1.5 1.5 0 0 0 3 0V8l-3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  cap: '<path d="M3 17h13V7H3zM16 10h3l2 3v4h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="7" cy="18" r="2" fill="currentColor"/><circle cx="18" cy="18" r="2" fill="currentColor"/>',
  pin: '<path d="M12 22s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.5" fill="currentColor"/>',
};
const icon = (k, x, y, size, color) => `<g transform="translate(${x},${y}) scale(${size / 24})" color="${color}" style="color:${color}">${ICON[k].replace(/currentColor/g, color)}</g>`;
function logo(x, y, s, dark) {
  const k = s / 64, b = dark ? "#fff" : C.brand, f = dark ? C.brand : "#fff";
  return `<g transform="translate(${x},${y}) scale(${k})"><rect width="64" height="64" rx="17" fill="${b}"/>
    <path d="M15 37 L20 25.5 Q21.5 22 25.5 22 L38.5 22 Q42.5 22 44 25.5 L49 37 Z" fill="${f}"/><rect x="10" y="33" width="44" height="13" rx="5" fill="${f}"/>
    <path d="M22.5 26 Q23.2 24.6 25 24.6 L31 24.6 L31 33 L19.8 33 Z M33 24.6 L39 24.6 Q40.8 24.6 41.5 26 L44.2 33 L33 33 Z" fill="${b}"/>
    <circle cx="20" cy="46" r="5.5" fill="${b}" stroke="${f}" stroke-width="3"/><circle cx="44" cy="46" r="5.5" fill="${b}" stroke="${f}" stroke-width="3"/></g>`;
}
const brandText = (x, y, size, dark, a = "start") => `<text x="${x}" y="${y}" font-family="${F}" font-size="${size}" font-weight="800" text-anchor="${a}"><tspan fill="${dark ? "#fff" : C.ink}">Avto</tspan><tspan fill="${dark ? C.gold : C.brand}">Bozor</tspan></text>`;
function plate(x, y, region, scale = 1, dark = false) {
  const code = REGION_CODES[region] || "";
  const name = fit(region, 300, 30, 22, 600);
  const h = 64, cw = code ? 74 : 0, rw = name.t.length * name.sz * 0.6 + 44, fw = 52, w = cw + rw + fw;
  let s = `<g transform="translate(${x},${y}) scale(${scale})"><rect width="${w}" height="${h}" rx="12" fill="#fff" stroke="${C.ink}" stroke-width="4"/>`;
  if (code) s += `<line x1="${cw}" x2="${cw}" y1="2" y2="${h - 2}" stroke="${C.ink}" stroke-width="4"/>${T(cw / 2, 44, code, { size: 32, w: 800, a: "middle" })}`;
  s += T(cw + 20, 43, name.t, { size: name.sz, w: 600 });
  s += `<g transform="translate(${cw + rw + 4},16)"><rect width="30" height="18" rx="2" fill="#fff" stroke="rgba(0,0,0,.25)"/><rect width="30" height="6" fill="#0099b5"/><rect y="12" width="30" height="6" fill="#1eb53a"/><rect y="5.5" width="30" height="1" fill="#ce1126"/><rect y="11.5" width="30" height="1" fill="#ce1126"/></g>`;
  return s + T(cw + rw + 19, 52, "UZ", { size: 14, w: 700, a: "middle" }) + "</g>";
}
const plateW = (region) => { const code = REGION_CODES[region] || ""; const n = fit(region, 300, 30, 22, 600); return (code ? 74 : 0) + n.t.length * n.sz * 0.6 + 44 + 52; };
function ribbons(list, x = 32, y = 32) {
  let s = "", yy = y;
  for (const r of list || []) { const w = tw(r.text, 28) + 48; s += `<rect x="${x}" y="${yy}" width="${w}" height="58" rx="29" fill="${r.bg}"/>${T(x + w / 2, yy + 39, r.text, { size: 28, w: 800, fill: "#fff", a: "middle", ls: 1 })}`; yy += 70; }
  return s;
}
const stamp = (cx, cy, kind = "sold") => kind === "rent"
  ? `<g transform="translate(${cx},${cy}) rotate(-14)"><rect x="-320" y="-122" width="640" height="244" rx="22" fill="#fff" fill-opacity="0.15" stroke="#6d3fd6" stroke-width="12"/>${T(0, -14, "IJARAGA", { size: 96, w: 800, fill: "#6d3fd6", a: "middle", ls: 6 })}${T(0, 86, "BERILDI", { size: 96, w: 800, fill: "#6d3fd6", a: "middle", ls: 6 })}</g>`
  : `<g transform="translate(${cx},${cy}) rotate(-14)"><rect x="-300" y="-82" width="600" height="164" rx="22" fill="#fff" fill-opacity="0.15" stroke="${C.red}" stroke-width="12"/>${T(0, 40, "SOTILDI", { size: 118, w: 800, fill: C.red, a: "middle", ls: 8 })}</g>`;
const frameRect = (color) => `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="6" fill="none" stroke="${color}" stroke-width="12"/>`;
const BADGE = { cheap: ["#16a34a", "#fff"], market: ["rgba(255,255,255,.18)", "#fff"], drop: ["#0a6fe0", "#fff"], sold: ["#6b7280", "#fff"] };
const extraTile = (sl, n) => n > 0 ? `<rect x="${sl.left}" y="${sl.top}" width="${sl.width}" height="${sl.height}" fill="#091019" opacity="0.5"/>${T(sl.left + sl.width / 2, sl.top + sl.height / 2 + 24, `+${n}`, { size: 68, w: 800, fill: "#fff", a: "middle" })}` : "";
const specList = (o) => [["year", o.year], [o.hoursMode ? "km" : "km", o.mileage], o.capacity ? ["cap", o.capacity] : ["trans", o.trans], ["fuel", o.fuel]].filter((x) => x[1] && x[1] !== "—" && x[1] !== "Ko'rsatilmagan");

// =====================================================================
// 5 «PREMIUM» — to'liq rasm + qorong'i panel
// =====================================================================
const premium = {
  slots(n) {
    if (n <= 1) return [{ left: 0, top: 0, width: W, height: H }];
    // asosiy rasm butun kvadrat, o'ng tomonda 2–3 ta kichik rasm (ramkali)
    const out = [{ left: 0, top: 0, width: W, height: H }];
    const k = Math.min(n - 1, 3);
    for (let i = 0; i < k; i++) out.push({ left: W - 32 - 236, top: 32 + i * 176, width: 236, height: 160, thumb: true });
    return out;
  },
  svg(o, n = 1) {
    let s = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05080f" stop-opacity="0"/><stop offset="0.45" stop-color="#05080f" stop-opacity="0.55"/><stop offset="1" stop-color="#05080f" stop-opacity="0.94"/></linearGradient>
      <linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05080f" stop-opacity="0.55"/><stop offset="1" stop-color="#05080f" stop-opacity="0"/></linearGradient></defs>`;
    s += `<rect x="0" y="0" width="${W}" height="200" fill="url(#t)"/>`;
    s += `<rect x="0" y="${H - 560}" width="${W}" height="560" fill="url(#g)"/>`;
    // kichik rasmlar ramkasi
    this.slots(n).filter((x) => x.thumb).forEach((sl, i, arr) => {
      s += `<rect x="${sl.left - 4}" y="${sl.top - 4}" width="${sl.width + 8}" height="${sl.height + 8}" rx="16" fill="none" stroke="#fff" stroke-width="5"/>`;
      if (i === arr.length - 1 && o.extra > 0) s += `<rect x="${sl.left}" y="${sl.top}" width="${sl.width}" height="${sl.height}" rx="12" fill="#000" opacity="0.5"/>${T(sl.left + sl.width / 2, sl.top + sl.height / 2 + 18, `+${o.extra}`, { size: 52, w: 800, fill: "#fff", a: "middle" })}`;
    });
    // tepada: logo
    s += logo(40, 36, 56, true) + brandText(110, 78, 34, true);
    if (o.sold) s += stamp(W / 2, 470, o.stamp);
    if (o.ribbons && o.ribbons.length) s += ribbons(o.ribbons, 40, 112);
    // pastki ma'lumot
    const y0 = H - 330;
    if (o.badge && o.badge.text) {
      const [bg, fg] = BADGE[o.badge.tone] || BADGE.market, bw = tw(o.badge.text, 26) + 56;
      s += `<rect x="48" y="${y0 - 70}" width="${bw}" height="52" rx="26" fill="${bg}"/>${T(48 + bw / 2, y0 - 35, o.badge.text, { size: 26, w: 800, fill: fg, a: "middle", ls: 0.5 })}`;
    }
    const title = fit(o.title, W - 96, 76, 48);
    s += T(48, y0 + 50, title.t, { size: title.sz, w: 800, fill: "#fff" });
    // xususiyatlar — shaffof «chip»lar
    let x = 48; const cy = y0 + 86;
    for (const [k, v] of specList(o)) {
      const cw = tw(v, 28, 600) + 82;
      if (x + cw > W - 48) break;
      s += `<rect x="${x}" y="${cy}" width="${cw}" height="58" rx="29" fill="#fff" fill-opacity="0.14" stroke="#fff" stroke-opacity="0.25" stroke-width="2"/>${icon(k, x + 18, cy + 15, 28, "#fff")}${T(x + 56, cy + 39, v, { size: 28, w: 600, fill: "#fff" })}`;
      x += cw + 12;
    }
    // narx
    const py = y0 + 262;
    const pl = o.region ? plateW(o.region) * 0.95 : 0;
    const old = o.oldPrice ? tw(o.oldPrice, 34, 600) + 24 : 0;
    const pf = fit(o.price, W - 96 - pl - 40 - old, 104, 60);
    s += T(48, py, pf.t, { size: pf.sz, w: 800, fill: o.sold ? "#9aa3b2" : C.gold });
    if (o.oldPrice) s += T(48 + tw(pf.t, pf.sz) + 20, py - 8, o.oldPrice, { size: 34, w: 600, fill: "#fff", op: 0.65, deco: "line-through" });
    if (o.region) s += plate(W - 48 - pl, py - 62, o.region, 0.95);
    if (o.frame) s += frameRect(o.frame);
    return s + "</svg>";
  },
};

// =====================================================================
// 6 «BOZOR SHKALASI» — rasm + 4 ta katak + narx shkalasi
// =====================================================================
const meterCard = {
  PH: 700,
  slots(n) {
    const PH = this.PH;
    if (n <= 1) return [{ left: 0, top: 0, width: W, height: PH }];
    if (n === 2) return [{ left: 0, top: 0, width: 796, height: PH }, { left: 800, top: 0, width: 400, height: PH }];
    return [{ left: 0, top: 0, width: 796, height: PH }, { left: 800, top: 0, width: 400, height: 348 }, { left: 800, top: 352, width: 400, height: 348 }];
  },
  svg(o, n = 1) {
    const PH = this.PH;
    let s = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">`;
    if (n >= 3 && o.extra > 0) s += extraTile(this.slots(3)[2], o.extra);
    if (o.sold) s += stamp(W / 2, PH / 2, o.stamp);
    if (o.ribbons && o.ribbons.length) s += ribbons(o.ribbons);
    s += `<rect x="0" y="${PH}" width="${W}" height="${H - PH}" fill="#f4f6fa"/>`;
    // sarlavha va narx
    const priceSz = 70, pw = tw(o.price, priceSz);
    const title = fit(o.title, W - 96 - pw - 40, 50, 34);
    s += T(48, PH + 78, title.t, { size: title.sz, w: 800 });
    s += T(48, PH + 120, o.region ? o.region + (o.id ? ` · ID ${o.id}` : "") : "", { size: 26, fill: C.ink2 });
    s += T(W - 48, PH + 82, o.price, { size: priceSz, w: 800, a: "end", fill: o.sold ? C.ink3 : C.ink });
    if (o.oldPrice) s += T(W - 48, PH + 122, o.oldPrice, { size: 30, w: 600, a: "end", fill: C.ink3, deco: "line-through" });
    // 4 ta katak
    const items = specList(o).slice(0, 4), gap = 16, cw = (W - 96 - gap * 3) / 4, ty = PH + 152;
    items.forEach(([k, v], i) => {
      const x = 48 + i * (cw + gap);
      const lbl = { year: "Yili", km: o.hoursMode ? "Ishlagan" : "Probeg", trans: "Karobka", fuel: "Yoqilg'i", cap: "Yuk" }[k];
      const val = fit(v, cw - 36, 32, 22, 800);
      s += `<rect x="${x}" y="${ty}" width="${cw}" height="146" rx="22" fill="#fff" stroke="#e3e8ef" stroke-width="2"/>`;
      s += `<rect x="${x + 18}" y="${ty + 18}" width="48" height="48" rx="14" fill="#e8f0fd"/>${icon(k, x + 28, ty + 28, 28, C.brand)}`;
      s += T(x + 78, ty + 51, lbl, { size: 22, w: 600, fill: C.ink3 });
      s += T(x + 18, ty + 118, val.t, { size: val.sz, w: 800 });
    });
    // narx shkalasi
    const my = PH + 392, mx = 48, mw = W - 96 - 280;
    if (o.meter && !o.sold) {
      s += `<defs><linearGradient id="m" x1="0" x2="1"><stop offset="0" stop-color="#16a34a"/><stop offset="0.5" stop-color="#facc15"/><stop offset="1" stop-color="#ef4444"/></linearGradient></defs>`;
      s += `<rect x="${mx}" y="${my}" width="${mw}" height="16" rx="8" fill="url(#m)"/>`;
      const px = mx + mw * (0.5 + Math.max(-1, Math.min(1, o.meter.pos)) / 2);
      s += `<circle cx="${px}" cy="${my + 8}" r="17" fill="#fff" stroke="${C.ink}" stroke-width="6"/>`;
      s += T(mx, my + 54, "Arzon", { size: 22, w: 600, fill: C.ink3 }) + T(mx + mw / 2, my + 54, "Bozor narxi", { size: 22, w: 600, fill: C.ink3, a: "middle" }) + T(mx + mw, my + 54, "Qimmat", { size: 22, w: 600, fill: C.ink3, a: "end" });
      if (o.meter.label) s += T(mx, my - 18, o.meter.label, { size: 26, w: 800, fill: o.meter.pos < -0.15 ? "#15803d" : o.meter.pos > 0.15 ? "#b91c1c" : C.ink });
    } else if (o.badge && o.badge.text) s += T(mx, my + 20, o.badge.text, { size: 30, w: 800, fill: C.ink2 });
    s += logo(W - 48 - 236, my - 28, 46, false) + brandText(W - 48 - 180, my + 6, 30, false);
    s += T(W - 48, my + 44, `t.me/${o.channel}`, { size: 20, w: 600, fill: C.ink3, a: "end" });
    if (o.frame) s += frameRect(o.frame);
    return s + "</svg>";
  },
};

// =====================================================================
// 7 «BREND RAMKA» — ko'k fon, yumaloq rasm, katta oq narx
// =====================================================================
const brandFrame = {
  slots(n) {
    if (n <= 1) return [{ left: 40, top: 128, width: W - 80, height: 760, round: 32 }];
    return [{ left: 40, top: 128, width: 760, height: 760, round: 32 }, { left: 816, top: 128, width: 344, height: 372, round: 24 }, ...(n >= 3 ? [{ left: 816, top: 516, width: 344, height: 372, round: 24 }] : [])];
  },
  bg() { return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a73f0"/><stop offset="1" stop-color="#0a3f9c"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#b)"/>
    <circle cx="1120" cy="80" r="260" fill="#fff" opacity="0.05"/><circle cx="60" cy="1180" r="300" fill="#fff" opacity="0.05"/></svg>`; },
  svg(o, n = 1) {
    let s = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">`;
    // tepa: logo + SOTILADI
    s += logo(40, 34, 60, true) + brandText(116, 80, 38, true);
    // ijara e'lonida «SOTILADI» emas: «IJARAGA» / «IJARADA»
    const tag = o.isRent ? (o.sold ? "IJARADA" : "IJARAGA") : o.sold ? "SOTILDI" : "SOTILADI", tw2 = tw(tag, 30) + 60;
    const tagBg = o.isRent ? "#6d3fd6" : o.sold ? C.red : C.gold, tagFg = o.isRent || o.sold ? "#fff" : C.ink;
    s += `<rect x="${W - 40 - tw2}" y="38" width="${tw2}" height="56" rx="28" fill="${tagBg}"/>${T(W - 40 - tw2 / 2, 76, tag, { size: 30, w: 800, fill: tagFg, a: "middle", ls: 2 })}`;
    // rasm ramkalari
    this.slots(n).forEach((sl, i, arr) => { if (i === arr.length - 1 && n > arr.length && o.extra > 0) s += `<rect x="${sl.left}" y="${sl.top}" width="${sl.width}" height="${sl.height}" rx="${sl.round}" fill="#000" opacity="0.45"/>${T(sl.left + sl.width / 2, sl.top + sl.height / 2 + 22, `+${o.extra}`, { size: 64, w: 800, fill: "#fff", a: "middle" })}`; });
    if (o.sold) s += stamp(W / 2, 508, o.stamp);
    if (o.ribbons && o.ribbons.length) s += ribbons(o.ribbons.filter((r) => !/SOTILDI/.test(r.text)), 64, 152);
    if (o.badge && o.badge.text && !o.sold) {
      const bw = tw(o.badge.text, 26) + 56, [bg] = BADGE[o.badge.tone] || ["#fff"];
      s += `<rect x="64" y="${888 - 76}" width="${bw}" height="52" rx="26" fill="${o.badge.tone === "cheap" ? "#16a34a" : "#0f1a2b"}" opacity="0.92"/>${T(64 + bw / 2, 888 - 41, o.badge.text, { size: 26, w: 800, fill: "#fff", a: "middle", ls: 0.5 })}`;
      void bg;
    }
    // pastki qism
    const ps = fit(o.price, 560, 96, 54);
    const left = W - 96 - Math.max(tw(ps.t, ps.sz), o.oldPrice ? tw(o.oldPrice, 36, 600) : 0) - 40;
    const title = fit(o.title, left, 56, 34);
    s += T(48, 968, title.t, { size: title.sz, w: 800, fill: "#fff" });
    const sp = fit(specList(o).map((x) => x[1]).join("  ·  "), left, 30, 20, 600);
    s += T(48, 1014, sp.t, { size: sp.sz, w: 600, fill: "#fff", op: 0.8 });
    if (o.region) s += plate(48, 1052, o.region, 0.9);
    if (o.oldPrice) s += T(W - 48, 952, o.oldPrice, { size: 36, w: 600, fill: "#fff", op: 0.6, a: "end", deco: "line-through" });
    s += T(W - 48, 1040, ps.t, { size: ps.sz, w: 800, fill: "#fff", a: "end" });
    s += T(W - 48, 1112, `t.me/${o.channel}`, { size: 24, w: 600, fill: "#fff", op: 0.7, a: "end" });
    if (o.frame) s += frameRect(o.frame);
    return s + "</svg>";
  },
};

// Kollaj yig'ish (sharp): asosiy rasmlar + qatlam
async function render(sharp, layout, buffers, o) {
  const n = Math.min(buffers.length, layout === brandFrame ? 3 : layout === premium ? 4 : 3);
  const slots = layout.slots(n);
  const base = layout.bg ? sharp(Buffer.from(layout.bg())) : sharp({ create: { width: W, height: H, channels: 3, background: "#ffffff" } });
  const comps = [];
  for (let i = 0; i < slots.length; i++) {
    const sl = slots[i];
    let img = sharp(buffers[i]).resize(sl.width, sl.height, { fit: "cover" });
    if (o.sold) img = img.grayscale().modulate({ brightness: 0.85 });
    let buf = await img.toBuffer();
    const r = sl.round || (sl.thumb ? 12 : 0);
    if (r) buf = await sharp(buf).composite([{ input: Buffer.from(`<svg width="${sl.width}" height="${sl.height}"><rect width="${sl.width}" height="${sl.height}" rx="${r}" fill="#fff"/></svg>`), blend: "dest-in" }]).png().toBuffer();
    comps.push({ input: buf, left: sl.left, top: sl.top });
  }
  comps.push({ input: Buffer.from(layout.svg(o, buffers.length)), left: 0, top: 0 });
  return base.composite(comps).jpeg({ quality: 88 }).toBuffer();
}

module.exports = { premium, meterCard, brandFrame, render, W, H, util: { esc, T, fit, tw, logo, brandText, plate, plateW, icon, C, F } };
