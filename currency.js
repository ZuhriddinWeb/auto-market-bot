// =====================================================================
// 💱 SO'MDA NARX: e'lon narxi dollarda yoki so'mda kiritiladi.
//   • ads.price — DOIM dollarda (bozor narxi, TOP-3, diagrammalar, filtrlar shu bilan ishlaydi)
//   • ads.price_uzs — so'mda kiritilgan bo'lsa, asl so'm qiymati (ko'rsatishda shu birinchi chiqadi)
//   • Kurs: Markaziy bank (cbu.uz) dan har kuni; olinmasa — admin qo'lda kiritgan yoki oxirgi saqlangan kurs
// =====================================================================
const CBU_URL = "https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/";
const DEFAULT_RATE = 12800; // hech narsa bo'lmasa (faqat birinchi ishga tushishda)

const sp = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

function createCurrency({ getSetting, setSetting, isOn, log = console.error, fetchFn }) {
  const rate = () => {
    const manual = Number(getSetting("fx:manual"));
    if (manual > 1000) return manual;
    const r = Number(getSetting("fx:usd"));
    return r > 1000 ? r : DEFAULT_RATE;
  };
  const enabled = () => (isOn ? isOn("som_price") : true);

  async function refresh() {
    try {
      const f = fetchFn || (typeof fetch === "function" ? fetch : null);
      if (!f) return false;
      const res = await f(CBU_URL, { signal: AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined });
      const j = await res.json();
      const row = Array.isArray(j) ? j.find((x) => x.Ccy === "USD") || j[0] : null;
      const r = row ? parseFloat(String(row.Rate).replace(",", ".")) : 0;
      if (!(r > 1000 && r < 1000000)) return false;
      await setSetting("fx:usd", String(Math.round(r * 100) / 100));
      await setSetting("fx:date", String(row.Date || new Date().toISOString().slice(0, 10)));
      return true;
    } catch (e) { log("[kurs] Markaziy bank kursini olib bo'lmadi:", e.message); return false; }
  }

  // Foydalanuvchi yozgan narx: «7500», «7 500$», «127 000 000», «127 mln», «95 mln so'm», «950 ming so'm»
  // prefer: "USD" | "UZS" — tanlangan valyuta (tugma bilan). Matnda belgi bo'lsa — o'shani oladi.
  function parse(raw, prefer = "USD", min = 300, max = 500000) {
    const t = String(raw || "").toLowerCase().replace(/ /g, " ").trim();
    if (!t) return { error: "❗️ Narxni raqam bilan yozing." };
    const m = /(\d[\d\s.,]*)/.exec(t);
    if (!m) return { error: "❗️ Narxni raqam bilan yozing (masalan: 8500 yoki 110 mln so'm)." };
    let numStr = m[1].trim(), n;
    const hasMln = /mln|млн|million|миллион/.test(t), hasMlrd = /mlrd|млрд/.test(t), hasMing = /ming|минг|тыс|k\b/.test(t);
    // «1,5 mln» — o'nlik; «127 000 000» / «127.000.000» — minglik ajratgich
    if ((hasMln || hasMlrd || hasMing) && /^\d+[.,]\d{1,2}$/.test(numStr)) n = parseFloat(numStr.replace(",", "."));
    else n = parseInt(numStr.replace(/\D/g, ""), 10);
    if (!n) return { error: "❗️ Narxni raqam bilan yozing." };
    let cur = /\$|dollar|долл|usd|у\.е/.test(t) ? "USD" : /so'?m|сум|сўм|sum\b|uzs/.test(t) || hasMln || hasMlrd ? "UZS" : prefer;
    if (hasMlrd) n *= 1e9; else if (hasMln) n *= 1e6; else if (hasMing) n *= 1e3;
    // So'm tanlangan, lekin kichik son yozilgan: «127» → 127 mln so'm
    if (cur === "UZS" && n < 100000) n *= 1e6;
    // Dollar tanlangan, lekin juda katta son: «127000000» — bu so'm
    if (cur === "USD" && n >= 5000000 && enabled()) cur = "UZS";
    if (cur === "UZS" && !enabled()) return { error: "❗️ Narxni dollarda kiriting (masalan: 8500)." };
    if (cur === "USD") {
      n = Math.round(n);
      if (n < min) return { error: `❗️ Narx juda past! Dollarda kiriting (masalan: 8500)${enabled() ? " yoki so'mda (masalan: 110 mln so'm)" : ""}.` };
      if (n > max) return { error: "❗️ Narx juda baland! Real narxni kiriting." };
      return { usd: n, uzs: null, currency: "USD", value: String(n) };
    }
    const uzs = Math.round(n / 1000) * 1000;
    const usd = Math.round(uzs / rate());
    if (usd < min) return { error: `❗️ Narx juda past (${sp(uzs)} so'm ≈ ${sp(usd)}$). Masalan: 110 mln so'm.` };
    if (usd > max) return { error: "❗️ Narx juda baland! Real narxni kiriting." };
    return { usd, uzs, currency: "UZS", value: String(usd) };
  }

  // So'mni chiroyli yozish: short — «118 mln so'm», «950 ming so'm»; aks holda «118 000 000 so'm»
  function fmtUzs(n, short = false) {
    n = Math.round(Number(n) || 0);
    if (!short) return `${sp(n)} so'm`;
    if (n >= 1e9) return `${(n / 1e9).toFixed(n % 1e9 ? 2 : 0).replace(/\.?0+$/, "").replace(".", ",")} mlrd so'm`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0).replace(/\.0$/, "").replace(".", ",")} mln so'm`;
    if (n >= 1e3) return `${sp(n / 1e3)} ming so'm`;
    return `${sp(n)} so'm`;
  }
  // E'lon narxi matni. mode: "full" — «118 000 000 so'm (≈ 9 180$)», "short" — «118 mln so'm», "usd" — faqat $
  function label(ad, mode = "full") {
    const usd = Number(String(ad && ad.price != null ? ad.price : "").replace(/\D/g, "")) || 0;
    const uzs = Number(ad && ad.price_uzs) || 0;
    if (uzs && mode !== "usd") return mode === "short" ? fmtUzs(uzs, true) : `${fmtUzs(uzs)} (≈ ${sp(usd)}$)`;
    return `${sp(usd)}$`;
  }
  const toUzs = (usd) => Math.round((Number(usd) || 0) * rate() / 1e5) * 1e5;
  return { rate, refresh, parse, fmtUzs, label, toUzs, enabled, sp };
}

module.exports = { createCurrency };
