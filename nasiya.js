// =====================================================================
// 💳 NASIYAGA BERISH: sotuvning bir turi (deal_type = 'sale'), shartlar ads.nasiya_json da
//   Naqd narx, nasiyadagi umumiy narx va boshlang'ich to'lov — IXTIYORIY (narxlardan kamida bittasi kerak)
//   ads.price — naqd narx (bo'lmasa — umumiy narx, unda ads.price_is_cash = 0 va bozor narxi bilan solishtirilmaydi)
//   ads.nasiya — qisqa matn (eski filtrlar va «ishonchli arzonlar» qoidasi ishlashi uchun)
//   Admin: auto:nasiya_deal
// =====================================================================
const CONTRACT = { notary: "Notarius orqali shartnoma", receipt: "Oddiy tilxat", bank: "Bank / lizing orqali" };
const DOCS = { proxy: "Ishonchnoma beriladi", after: "Hujjat to'liq to'langach o'tadi" };
const LATE = { none: "Kechiksa — jarima yo'q", deal: "Kechiksa — kelishiladi" };
const MONTHS = [3, 6, 12, 18, 24, 36, 48, 60];
const sp = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function parseNas(ad) {
  if (!ad || !ad.nasiya_json) return null;
  if (typeof ad.nasiya_json === "object") return ad.nasiya_json;
  try { return JSON.parse(ad.nasiya_json); } catch (e) { return null; }
}

function createNasiya({ CUR }) {
  const money = (n, cur, short = true) => (cur === "USD" ? `${sp(n)}$` : CUR.fmtUzs(n, short));
  // «127 mln», «127 000 000», «9500», «1,5 mln» → son (valyutaga qarab)
  function num(v, cur) {
    if (v == null || v === "") return 0;
    const s = String(v).toLowerCase();
    let n = parseFloat(s.replace(/\s/g, "").replace(",", ".").replace(/[^\d.]/g, ""));
    if (!(n > 0)) return 0;
    if (/mln|млн/.test(s)) n *= 1e6; else if (/mlrd/.test(s)) n *= 1e9; else if (/ming|минг/.test(s)) n *= 1e3;
    else if (cur === "UZS" && n < 10000) n *= 1e6; // «127» → 127 mln so'm
    return Math.round(n);
  }
  const toUsd = (n, cur) => (cur === "USD" ? n : n / CUR.rate());
  function normalize(input) {
    const i = input || {};
    const cur = i.cur === "USD" ? "USD" : "UZS";
    const cash = num(i.cash, cur), total = num(i.total, cur);
    if (!cash && !total) return { error: "Naqd narxni yoki nasiyadagi umumiy narxni yozing (kamida bittasi)." };
    for (const [v, nm] of [[cash, "Naqd narx"], [total, "Umumiy narx"]]) if (v) { const u = toUsd(v, cur); if (u < 300 || u > 1000000) return { error: `${nm} noto'g'ri ko'rinadi.` }; }
    if (cash && total && total < cash) return { error: "Nasiyadagi narx naqd narxdan kam bo'lishi mumkin emas." };
    const base = total || cash;
    let down = num(i.down, cur);
    if (down >= base) return { error: "Boshlang'ich to'lov umumiy narxdan kam bo'lishi kerak." };
    const months = Math.max(0, Math.min(60, parseInt(i.months, 10) || 0));
    let monthly = num(i.monthly, cur);
    if (!monthly && months && base) monthly = Math.round((base - down) / months / (cur === "UZS" ? 1000 : 1)) * (cur === "UZS" ? 1000 : 1);
    const req = i.req || {};
    const n = {
      cur, cash: cash || null, total: total || null, down: down || 0, months, monthly: monthly || 0, auto: !num(i.monthly, cur),
      req: { passport: !!req.passport, guarantor: !!req.guarantor, job: !!req.job },
      contract: CONTRACT[i.contract] ? i.contract : "", docs: DOCS[i.docs] ? i.docs : "", late: LATE[i.late] ? i.late : "",
      note: String(i.note || "").replace(/[<>]/g, "").trim().slice(0, 150),
    };
    return { nas: n };
  }
  const downPct = (n) => { const b = n.total || n.cash; return b && n.down ? Math.round((n.down / b) * 100) : 0; };
  // ads.price (USD, naqd yoki umumiy), price_uzs, price_is_cash
  function priceFields(n) {
    const v = n.cash || n.total;
    return { price: String(Math.round(toUsd(v, n.cur))), price_uzs: n.cur === "UZS" ? v : null, price_is_cash: n.cash ? 1 : 0, down_pct: downPct(n) };
  }
  function reqText(n) { const q = n.req || {}; return [q.passport ? "pasport" : "", q.guarantor ? "kafil" : "", q.job ? "rasmiy ish joyi" : ""].filter(Boolean).join(", "); }
  // Qisqa: «30% dan · 7,4 mln/oy» yoki «12 oy»
  function short(n) {
    if (!n) return "";
    const p = downPct(n), out = [];
    if (n.down) out.push(p ? `${p}% dan` : `${money(n.down, n.cur)} dan`); else out.push("boshlang'ichsiz");
    if (n.monthly) out.push(`${money(n.monthly, n.cur)}/oy`); else if (n.months) out.push(`${n.months} oy`);
    return out.join(" · ");
  }
  // Eski «nasiya» matni (filtrlar va qoidalar uchun)
  function summary(n) { return ("Bor: " + [n.down ? `boshlang'ich ${money(n.down, n.cur)}` : "boshlang'ichsiz", n.months ? `${n.months} oy` : "", n.monthly ? `oyiga ${money(n.monthly, n.cur)}` : ""].filter(Boolean).join(", ")).slice(0, 190); }
  function conditions(n) {
    const out = [];
    const r = reqText(n); if (r) out.push(["🪪", "Talab: " + r]);
    if (n.contract) out.push(["📄", CONTRACT[n.contract]]);
    if (n.docs) out.push(["🔑", DOCS[n.docs]]);
    if (n.late) out.push(["⏰", LATE[n.late]]);
    if (n.note) out.push(["💬", n.note]);
    return out;
  }
  // Kanal posti uchun blok (barcha matn uslublariga qo'shiladi)
  function block(ad) {
    const n = parseNas(ad); if (!n) return "";
    const L = [];
    const pr = [n.cash ? `Naqd: <b>${money(n.cash, n.cur)}</b>` : "", n.total ? `Nasiyada: <b>${money(n.total, n.cur)}</b>` : ""].filter(Boolean).join(" · ");
    if (pr) L.push("💰 " + pr);
    const p = downPct(n);
    L.push(`🔹 Boshlang'ich: ${n.down ? `<b>${money(n.down, n.cur)}</b>${p ? ` (${p}%)` : ""}` : "<b>yo'q</b>"}`);
    if (n.months || n.monthly) L.push(`🔹 ${n.months ? `Muddat: <b>${n.months} oy</b>` : ""}${n.months && n.monthly ? " · " : ""}${n.monthly ? `oyiga <b>${money(n.monthly, n.cur)}</b>` : ""}`);
    conditions(n).forEach(([e, t]) => L.push(`${e} ${esc(t)}`));
    return `💳 <b>NASIYAGA BERILADI</b>\n<blockquote>${L.join("\n")}</blockquote>`;
  }
  function plain(ad) { const b = block(ad); return b ? b.replace(/<\/?blockquote>/g, "") : ""; }
  function view(ad) {
    const n = parseNas(ad); if (!n) return null;
    return { cur: n.cur, cash: n.cash, total: n.total, down: n.down, downPct: downPct(n), months: n.months, monthly: n.monthly, short: short(n),
      cashText: n.cash ? money(n.cash, n.cur, false) : null, totalText: n.total ? money(n.total, n.cur, false) : null, downText: n.down ? money(n.down, n.cur, false) : null,
      monthlyText: n.monthly ? money(n.monthly, n.cur, false) : null, conditions: conditions(n).map(([e, t]) => e + " " + t), raw: n };
  }
  return { normalize, priceFields, short, summary, block, plain, view, conditions, downPct, parse: parseNas, money, num };
}
module.exports = { createNasiya, parseNas, CONTRACT, DOCS, LATE, MONTHS };
