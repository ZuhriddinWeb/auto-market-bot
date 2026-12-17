// =====================================================================
// 🏘 O'ZBEKISTON TUMANLARI VA SHAHARLARI — viloyatlar bo'yicha
//   Kalitlar — catalog.AD_OPTIONS.regions dagi viloyat nomlari bilan bir xil.
//   Tartib: avval viloyat markazi / yirik shaharlar, keyin tumanlar (alifbo bo'yicha).
//   Ro'yxatda bo'lmagan tuman/shahar uchun admin «tuman:extra» sozlamasiga qo'shishi mumkin.
// =====================================================================
const DISTRICTS = {
  "Toshkent sh.": ["Bektemir", "Chilonzor", "Mirobod", "Mirzo Ulug'bek", "Olmazor", "Sergeli", "Shayxontohur", "Uchtepa", "Yakkasaroy", "Yangihayot", "Yashnobod", "Yunusobod"],
  "Toshkent vil.": ["Nurafshon sh.", "Angren sh.", "Bekobod sh.", "Chirchiq sh.", "Olmaliq sh.", "Ohangaron sh.", "Yangiyo'l sh.",
    "Bekobod tumani", "Bo'ka", "Bo'stonliq", "Chinoz", "Ohangaron tumani", "Oqqo'rg'on", "O'rtachirchiq", "Parkent", "Piskent", "Qibray", "Quyichirchiq", "Toshkent tumani", "Yangiyo'l tumani", "Yuqorichirchiq", "Zangiota"],
  "Sirdaryo": ["Guliston sh.", "Shirin sh.", "Yangiyer sh.", "Boyovut", "Guliston tumani", "Mirzaobod", "Oqoltin", "Sardoba", "Sayxunobod", "Sirdaryo tumani", "Xovos"],
  "Jizzax": ["Jizzax sh.", "Arnasoy", "Baxmal", "Do'stlik", "Forish", "G'allaorol", "Mirzacho'l", "Paxtakor", "Sharof Rashidov", "Yangiobod", "Zafarobod", "Zarbdor", "Zomin"],
  "Samarqand": ["Samarqand sh.", "Kattaqo'rg'on sh.", "Bulung'ur", "Ishtixon", "Jomboy", "Kattaqo'rg'on tumani", "Narpay", "Nurobod", "Oqdaryo", "Pastdarg'om", "Paxtachi", "Payariq", "Qo'shrabot", "Samarqand tumani", "Toyloq", "Urgut"],
  "Farg'ona": ["Farg'ona sh.", "Marg'ilon sh.", "Qo'qon sh.", "Quvasoy sh.", "Bag'dod", "Beshariq", "Buvayda", "Dang'ara", "Farg'ona tumani", "Furqat", "Oltiariq", "O'zbekiston", "Qo'shtepa", "Quva", "Rishton", "So'x", "Toshloq", "Uchko'prik", "Yozyovon"],
  "Namangan": ["Namangan sh.", "Chortoq", "Chust", "Davlatobod", "Kosonsoy", "Mingbuloq", "Namangan tumani", "Norin", "Pop", "To'raqo'rg'on", "Uchqo'rg'on", "Uychi", "Yangiqo'rg'on"],
  "Andijon": ["Andijon sh.", "Xonobod sh.", "Andijon tumani", "Asaka", "Baliqchi", "Bo'ston", "Buloqboshi", "Izboskan", "Jalaquduq", "Marhamat", "Oltinko'l", "Paxtaobod", "Qo'rg'ontepa", "Shahrixon", "Ulug'nor", "Xo'jaobod"],
  "Qashqadaryo": ["Qarshi sh.", "Shahrisabz sh.", "Chiroqchi", "Dehqonobod", "G'uzor", "Kasbi", "Kitob", "Koson", "Ko'kdala", "Mirishkor", "Muborak", "Nishon", "Qamashi", "Qarshi tumani", "Shahrisabz tumani", "Yakkabog'"],
  "Surxondaryo": ["Termiz sh.", "Angor", "Bandixon", "Boysun", "Denov", "Jarqo'rg'on", "Muzrabot", "Oltinsoy", "Qiziriq", "Qumqo'rg'on", "Sariosiyo", "Sherobod", "Sho'rchi", "Termiz tumani", "Uzun"],
  "Buxoro": ["Buxoro sh.", "Kogon sh.", "Buxoro tumani", "G'ijduvon", "Jondor", "Kogon tumani", "Olot", "Peshku", "Qorako'l", "Qorovulbozor", "Romitan", "Shofirkon", "Vobkent"],
  "Navoiy": ["Navoiy sh.", "Zarafshon sh.", "G'ozg'on sh.", "Karmana", "Konimex", "Navbahor", "Nurota", "Qiziltepa", "Tomdi", "Uchquduq", "Xatirchi"],
  "Xorazm": ["Urganch sh.", "Xiva sh.", "Bog'ot", "Gurlan", "Hazorasp", "Qo'shko'pir", "Shovot", "Tuproqqal'a", "Urganch tumani", "Xiva tumani", "Xonqa", "Yangiariq", "Yangibozor"],
  "Qoraqalpog'iston": ["Nukus sh.", "Amudaryo", "Beruniy", "Bo'zatov", "Chimboy", "Ellikqal'a", "Kegeyli", "Mo'ynoq", "Nukus tumani", "Qanliko'l", "Qo'ng'irot", "Qorao'zak", "Shumanay", "Taxiatosh", "Taxtako'pir", "To'rtko'l", "Xo'jayli"],
};

function createDistricts({ getSetting = () => null } = {}) {
  // Admin qo'shgan qo'shimchalar: JSON { "Andijon": ["Yangi tuman"] }
  const extra = () => { try { return JSON.parse(getSetting("tuman:extra") || "{}") || {}; } catch (e) { return {}; } };
  const list = (region) => [...(DISTRICTS[region] || []), ...((extra()[region] || []).filter((x) => !(DISTRICTS[region] || []).includes(x)))];
  const all = () => { const e = extra(), o = {}; for (const r of Object.keys(DISTRICTS)) o[r] = list(r); for (const r of Object.keys(e)) if (!o[r]) o[r] = e[r]; return o; };
  const valid = (region, d) => !!d && list(region).includes(d);
  // Ko'rinadigan nom: «Asaka tumani», «Marg'ilon sh.», «Chilonzor tumani»
  const label = (d) => !d ? "" : /\bsh\.$|\btumani$/.test(d) ? d : `${d} tumani`;
  // Xeshteg: #Asaka, #Margilon, #Mirzo_Ulugbek (apostrof va «sh.»/«tumani» olib tashlanadi)
  //   viloyat nomi bilan bir xil bo'lsa (Andijon tumani) — #Andijon_tumani, aks holda #Andijon bilan adashadi
  const tag = (d, region) => {
    if (!d) return "";
    const clean = (x) => String(x || "").replace(/['ʻʼ`’]/g, "").replace(/\s+(sh\.|vil\.)$/, "");
    let base = d.replace(/\s+(sh\.|tumani)$/, "");
    if (region && clean(base).toLowerCase() === clean(region).toLowerCase()) base = d.replace(/\s+sh\.$/, " shahri");
    return "#" + clean(base).replace(/\s+/g, "_");
  };
  // «Andijon, Asaka tumani» / «Toshkent sh., Chilonzor tumani»
  const place = (region, d) => [region, label(d)].filter(Boolean).join(", ");
  return { list, all, valid, label, tag, place, DISTRICTS };
}
module.exports = { createDistricts, DISTRICTS };
