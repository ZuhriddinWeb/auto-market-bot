// =====================================================================
// 🖨 OYNAGA QR QOG'OZ: e'londan A4 (yotiq) varaq — SOTILADI, narx, telefon va QR kod
//   A — yo'l belgisi, B — sariq, D — narx yorlig'i, C — oq-qora (oddiy printer uchun). QR → ilovada shu e'lon (startapp=qr_ID)
//   Tashqi kutubxona kerak emas: QR va PDF shu faylda yasaladi, rasm — sharp bilan
// =====================================================================
const sharp = require("sharp");

// ---------- QR kod (bayt rejimi, M darajali himoya, 1–10-versiya: 213 baytgacha) ----------
const EC_PER = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], TOTAL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
const ALIGN = [0, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const gfMul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
function rsDivisor(n) { const r = new Array(n).fill(0); r[n - 1] = 1; let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = gfMul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } root = gfMul(root, 2); } return r; }
function rsRem(data, div) { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => (r[i] ^= gfMul(c, f))); } return r; }
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
function qrMatrix(text) {
  const bytes = [...Buffer.from(String(text), "utf8")];
  let ver = 1; for (; ver <= 10; ver++) if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= (TOTAL[ver] - EC_PER[ver] * BLOCKS[ver]) * 8) break;
  if (ver > 10) throw new Error("QR: matn juda uzun");
  const cap = (TOTAL[ver] - EC_PER[ver] * BLOCKS[ver]) * 8, bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8)); put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
  for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) put(p, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  // bloklarga bo'lish va xatolarni tuzatish kodlari
  const nb = BLOCKS[ver], ec = EC_PER[ver], short = nb - (TOTAL[ver] % nb), sl = Math.floor(TOTAL[ver] / nb), div = rsDivisor(ec), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k + sl - ec + (i < short ? 0 : 1)); k += d.length; const e = rsRem(d, div); if (i < short) d.push(null); blocks.push(d.concat(e)); }
  const code = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b) => { if (b[i] !== null) code.push(b[i]); });
  // matritsa
  const n = ver * 4 + 17, M = Array.from({ length: n }, () => new Array(n).fill(0)), F = Array.from({ length: n }, () => new Array(n).fill(false));
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < n && y < n) { M[y][x] = v ? 1 : 0; F[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const q = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, q !== 2 && q !== 4); }
  const al = ALIGN[ver], last = al.length - 1;
  al.forEach((cx, i) => al.forEach((cy, j) => { if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const format = (mask) => { // M darajasi = 00
    let rem = mask; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537); const b = ((mask << 10) | rem) ^ 0x5412, g = (i) => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1);
  };
  format(0);
  if (ver >= 7) { let rem = ver; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25); const b = (ver << 12) | rem; for (let i = 0; i < 18; i++) { const v = (b >>> i) & 1, a = n - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, v); set(c, a, v); } }
  let k = 0;
  for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) { const x = right - j, up = ((right + 1) & 2) === 0, y = up ? n - 1 - v : v; if (!F[y][x] && k < code.length * 8) { M[y][x] = (code[k >>> 3] >>> (7 - (k & 7))) & 1; k++; } } }
  // eng yaxshi niqob
  const apply = (m) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MASKS[m](x, y) === 0) M[y][x] ^= 1; };
  const penalty = () => {
    let p = 0, dark = 0; const line = (get) => { for (let a = 0; a < n; a++) { let run = 0, col = -1; const s = []; for (let b = 0; b < n; b++) { const v = get(a, b); s.push(v); if (v === col) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { col = v; run = 1; } } const t = s.join(""); for (const q of ["10111010000", "00001011101"]) for (let i = t.indexOf(q); i !== -1; i = t.indexOf(q, i + 1)) p += 40; } };
    line((a, b) => M[a][b]); line((a, b) => M[b][a]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += M[y][x]; if (x < n - 1 && y < n - 1 && M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) p += 3; }
    return p + (Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1) * 10;
  };
  let best = 0, bp = Infinity; for (let m = 0; m < 8; m++) { apply(m); format(m); const p = penalty(); if (p < bp) { bp = p; best = m; } apply(m); }
  apply(best); format(best); return M;
}
// QR ni SVG yo'liga aylantirish (atrofida 4 katak oq hoshiya — skaner uchun shart)
function qrSvg(text, x, y, size) {
  const M = qrMatrix(text), n = M.length + 8, k = size / n; let p = "";
  M.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i]) { let w = 1; while (r[i + w]) w++; p += `M${i + 4} ${j + 4}h${w}v1h-${w}z`; i += w; } });
  return `<g transform="translate(${x},${y}) scale(${k})"><rect width="${n}" height="${n}" fill="#fff"/><path d="${p}" fill="#000" shape-rendering="crispEdges"/></g>`;
}

// Chiroyli QR: yumshoq kataklar, rangli burchak belgilari (burchak belgisi yumaloqlansa ba'zi skanerlar o'qimaydi — sinovda tekshirilgan), o'rtada kichik logotip (M daraja 15% gacha yopilishni ko'taradi)
function qrPretty(text, x, y, size, ink = "#0f1a2b", mark = "#1667d9") {
  const M = qrMatrix(text), n = M.length, k = size / (n + 4), mid = (n - 1) / 2, R = 2.6; // 2 katak ichki hoshiya, qolgani oq panel hisobidan
  const eye = (i, j) => (i < 7 && j < 7) || (i >= n - 7 && j < 7) || (i < 7 && j >= n - 7), hole = (i, j) => Math.abs(i - mid) < R && Math.abs(j - mid) < R;
  const on = (i, j) => i >= 0 && j >= 0 && i < n && j < n && M[j][i] && !eye(i, j) && !hole(i, j);
  let p = "";
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (on(i, j)) {
    p += `<rect x="${i}" y="${j}" width="1" height="1" rx=".22"/>`;
    if (on(i + 1, j)) p += `<rect x="${i + 0.5}" y="${j}" width="1" height="1"/>`;
    if (on(i, j + 1)) p += `<rect x="${i}" y="${j + 0.5}" width="1" height="1"/>`;
  }
  const E = (i, j) => `<rect x="${i + 0.5}" y="${j + 0.5}" width="6" height="6" fill="none" stroke="${ink}" stroke-width="1"/><rect x="${i + 2}" y="${j + 2}" width="3" height="3"  fill="${mark}"/>`;
  const c = mid + 0.5;
  return `<g transform="translate(${x},${y}) scale(${k}) translate(2,2)"><g fill="${ink}">${p}</g>${E(0, 0)}${E(n - 7, 0)}${E(0, n - 7)}
    <g transform="translate(${c - 2.1},${c - 2.1}) scale(${4.2 / 64})"><rect width="64" height="64" rx="17" fill="${mark}"/><g fill="#fff"><path d="M15 37L20 25.5Q21.5 22 25.5 22H38.5Q42.5 22 44 25.5L49 37Z"/><rect x="10" y="33" width="44" height="13" rx="5"/><circle cx="20" cy="46" r="5"/><circle cx="44" cy="46" r="5"/></g><path d="M22.5 26Q23.2 24.6 25 24.6H31V33H19.8ZM33 24.6H39Q40.8 24.6 41.5 26L44.2 33H33Z" fill="${mark}"/></g></g>`;
}

// ---------- Varaq ----------
const W = 1123, H = 794; // A4 yotiq, 96 dpi birlikda
const VARIANTS = { A: "Yo'l belgisi", B: "Sariq", D: "Narx yorlig'i", C: "Oq-qora" };
// o: { word, car, spec, price, phone, url, bot }
function sheetSvg(kind, o) {
  const { T, fit, F } = require("./postcard2").util;
  const room = (s, w) => w * (1 + 0.17 * (String(s).replace(/[^A-Za-z']/g, "").length / Math.max(1, String(s).length))); // fit harflar enini ortiqcha hisoblaydi, raqamlarnikini emas
  const big = (x, y, s, maxW, size, min, fill, a = "start", w = 800) => { const f = fit(s, room(s, maxW), size, min, w); return T(x, y - (size - f.sz) * 0.3, f.t, { size: f.sz, w, fill, a, ls: -f.sz * 0.018 }); };
  // Telefon — avtomobil raqami shaklida: | 90 | 540 22 20 |
  const plate = (x, y, w, h, ink = "#0f1a2b", bg = "#fff") => {
    const m = /^(\d\d) (\d{3} \d\d \d\d)$/.exec(o.phone), st = 9, cy = y + h / 2, sz = h * 0.66;
    let r = `<rect x="${x + st / 2}" y="${y + st / 2}" width="${w - st}" height="${h - st}" rx="${h * 0.17}" fill="${bg}" stroke="${ink}" stroke-width="${st}"/>`;
    if (!m) return r + big(x + w / 2, cy + sz * 0.36, o.phone, w - 80, sz, 60, ink, "middle");
    const cw = h * 1.12;
    return r + `<rect x="${x + cw}" y="${y + st}" width="7" height="${h - st * 2}" fill="${ink}"/>` + big(x + cw / 2 + 4, cy + sz * 0.36, m[1], cw - 40, sz, 60, ink, "middle") + big(x + cw + (w - cw) / 2, cy + sz * 0.36, m[2], w - cw - 70, sz, 60, ink, "middle");
  };
  const qr = (x, y, w, ink, mark, cap = "#0f1a2b", sub = "#4a596f", extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${w + 84}" rx="34" fill="#fff"${extra}/>${qrPretty(o.url, x + 8, y + 8, w - 16, ink, mark)}${T(x + w / 2, y + w + 24, "Skanerlang", { size: 34, w: 800, fill: cap, a: "middle" })}${T(x + w / 2, y + w + 58, "barcha rasmlar ochiladi", { size: 22, w: 600, fill: sub, a: "middle" })}`;
  const wrap = (bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${F}"><rect width="${W}" height="${H}" fill="${bg}"/>${body}</svg>`;
  const word = o.word.charAt(0) + o.word.slice(1).toLowerCase();
  const brand = (x, y, fill, a = "start") => T(x, y, o.bot, { size: 24, w: 700, fill, a });
  if (kind === "A") {
    return wrap("#1157b8", `<rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="46" fill="none" stroke="#fff" stroke-width="9"/>
      ${big(72, 176, word, 620, 142, 60, "#fff")}<rect x="74" y="208" width="620" height="6" fill="#fff"/>
      ${big(72, 282, o.car, 620, 60, 32, "#fff")}${big(72, 328, o.spec, 620, 31, 20, "#cfe1ff", "start", 600)}${big(70, 482, o.price, 625, 156, 60, "#ffd23f")}
      ${qr(728, 56, 336, "#0d2d69", "#1157b8")}${brand(896, 507, "#cfe1ff", "middle")}${plate(72, 528, 979, 198)}`);
  }
  if (kind === "B") {
    return wrap("#ffc81f", `<path d="M0 640H${W}V${H}H0Z" fill="#17181c"/><path d="M0 654H${W}" stroke="#ffc81f" stroke-width="0"/>
      ${qr(60, 56, 330, "#17181c", "#17181c", "#17181c")}
      ${big(436, 186, word, 630, 146, 60, "#17181c")}${big(438, 262, o.car, 626, 58, 32, "#17181c")}${big(438, 308, o.spec, 626, 31, 20, "#5a4300", "start", 600)}${big(432, 474, o.price, 636, 166, 60, "#17181c")}
      ${plate(60, 534, 1003, 208, "#17181c")}`);
  }
  if (kind === "D") {
    const f = fit(o.price, room(o.price, 510), 138, 44, 800);
    return wrap("#f4efe6", `${big(64, 170, word, 620, 140, 60, "#0f1a2b")}${big(66, 244, o.car, 620, 58, 32, "#0f1a2b")}${big(66, 290, o.spec, 620, 31, 20, "#5b6472", "start", 600)}
      <path d="M96 418C58 380 40 340 -10 326" fill="none" stroke="#0f1a2b" stroke-width="6" stroke-linecap="round"/>
      <g transform="rotate(-3 380 420)"><path d="M150 326H672Q700 326 700 354V494Q700 522 672 522H150Q138 522 129 513L64 440Q50 424 64 408L129 335Q138 326 150 326Z" fill="#e0342b"/><circle cx="118" cy="424" r="19" fill="#f4efe6"/><circle cx="118" cy="424" r="19" fill="none" stroke="#9c1b14" stroke-width="5"/>${T(420, 424 + f.sz * 0.36, f.t, { size: f.sz, w: 800, fill: "#fff", a: "middle", ls: -f.sz * 0.018 })}</g>
      ${qr(736, 44, 340, "#0f1a2b", "#b3201a")}${brand(906, 502, "#5b6472", "middle")}
      <rect x="0" y="566" width="${W}" height="${H - 566}" fill="#0f1a2b"/>${big(W / 2, 728, o.phone, 1010, 138, 80, "#fff", "middle")}`);
  }
  // C — oq-qora: bo'yoq kam ketadi
  return wrap("#fff", `<rect x="26" y="26" width="${W - 52}" height="${H - 52}" rx="40" fill="none" stroke="#000" stroke-width="7"/>
    ${big(70, 172, word, 620, 142, 60, "#000")}<rect x="72" y="204" width="620" height="6" fill="#000"/>
    ${big(70, 278, o.car, 620, 58, 32, "#000")}${big(70, 324, o.spec, 620, 31, 20, "#000", "start", 600)}${big(68, 480, o.price, 625, 158, 60, "#000")}
    ${qr(728, 52, 336, "#000", "#000", "#000", "#000", ' stroke="#000" stroke-width="5"')}${brand(896, 504, "#000", "middle")}${plate(70, 526, 983, 200, "#000")}`);
}
async function jpeg(kind, o, width) {
  // density: SVG ni kerakli o'lchamda chizadi (kattalashtirilgan rasm emas — harflar aniq chiqadi)
  return sharp(Buffer.from(sheetSvg(kind, o)), { density: (72 * width) / W }).resize(width).flatten({ background: "#fff" }).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer();
}
// Bitta rasmli A4 yotiq PDF
function pdfFromJpeg(jpg, w, h) {
  const PW = 842, PH = 595, parts = [], off = []; let len = 0;
  const add = (b) => { const x = Buffer.isBuffer(b) ? b : Buffer.from(b, "latin1"); parts.push(x); len += x.length; };
  const obj = (n, b) => { off[n] = len; add(`${n} 0 obj\n`); [].concat(b).forEach(add); add("\nendobj\n"); };
  const c = `q ${PW} 0 0 ${PH} 0 0 cm /I Do Q`;
  add("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>"); obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, [`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, "\nendstream"]);
  obj(5, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
  const x = len; add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => String(off[n]).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
  return Buffer.concat(parts);
}
async function pdf(kind, o) { // 200 dpi — A4 uchun yetarli, xotirani ko'p olmaydi
  const jpg = await jpeg(kind, o, 2339), m = await sharp(jpg).metadata();
  return pdfFromJpeg(jpg, m.width, m.height);
}
module.exports = { VARIANTS, qrMatrix, qrSvg, qrPretty, sheetSvg, jpeg, pdf };
