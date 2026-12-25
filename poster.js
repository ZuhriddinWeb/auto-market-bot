// =====================================================================
// 🖨 OYNAGA QR QOG'OZ: e'londan A4 (yotiq) varaq — SOTILADI, narx, telefon va QR kod
//   A — rangli (qizil), C — oq-qora (oddiy printer uchun). QR → ilovada shu e'lon (startapp=qr_ID)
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

// ---------- Varaq ----------
const W = 1123, H = 794; // A4 yotiq, 96 dpi birlikda
const VARIANTS = { A: "Rangli", C: "Oq-qora" };
// o: { word, car, spec, price, phone, url, bot }
function sheetSvg(kind, o) {
  const { T, fit, F } = require("./postcard2").util, bw = kind === "C";
  const big = (x, y, s, maxW, size, min, fill, a = "start") => { const f = fit(s, maxW, size, min, 800); return T(x, y - (size - f.sz) * 0.36, f.t, { size: f.sz, w: 800, fill, a, ls: -f.sz * 0.012 }); };
  const red = bw ? "#000" : "#d92d20", ink = bw ? "#000" : "#0f1a2b", qs = 334, qx = W - 40 - qs, left = 48, lw = qx - left - 24;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${F}"><rect width="${W}" height="${H}" fill="#fff"/>`;
  if (bw) s += `<rect x="22" y="22" width="${W - 44}" height="${H - 44}" fill="none" stroke="#000" stroke-width="8"/><rect x="48" y="204" width="${W - 96}" height="8"/><rect x="48" y="604" width="${W - 96}" height="8"/>`;
  else s += `<rect width="${W}" height="204" fill="${red}"/><rect y="604" width="${W}" height="190" fill="${ink}"/>`;
  s += big(W / 2, bw ? 170 : 166, o.word, 1000, bw ? 168 : 184, 90, bw ? "#000" : "#fff", "middle");
  s += big(left, 290, o.car, lw, 62, 34, ink) + big(left, 344, o.spec, lw, 32, 20, bw ? "#000" : "#3b4a60") + big(left, 520, o.price, lw, 172, 56, red);
  s += qrSvg(o.url, qx, 218, qs) + T(qx + qs / 2, 566, "Barcha rasmlar:", { size: 25, w: 700, fill: ink, a: "middle" }) + T(qx + qs / 2, 594, o.bot, { size: 25, w: 700, fill: ink, a: "middle" });
  s += big(W / 2, 746, o.phone, 1030, 136, 80, bw ? "#000" : "#fff", "middle");
  return s + "</svg>";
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
module.exports = { VARIANTS, qrMatrix, qrSvg, sheetSvg, jpeg, pdf };
