// ==============================================================
// 🚗 MOSHINA KATALOGI (MARKA / MODEL) — BAZADA SAQLANADI
// --------------------------------------------------------------
// Bot ham, Mini App ham marka va modellarni shu yerdan oladi.
// Har bir marka va model bazada o'z ID siga ega, e'lonlar
// (ads.brand_id, ads.model_id) shu ID lar orqali bog'lanadi.
// Shu sababli "Lexus RX" va "Exeed RX" yoki "Chevrolet Matiz"
// va "Daewoo Matiz" endi qidiruvda aralashib ketmaydi.
// ==============================================================

// Asosiy ro'yxat. Bot har ishga tushganda bazada YO'Q bo'lganlarini
// qo'shadi (hech narsani o'chirmaydi). Yangi model qo'shish uchun bu
// yerga yozish yoki botda /model_qosh buyrug'idan foydalanish kifoya.
// { name, aliases } — aliases: eski e'lonlarda boshqacha yozilgan nomlar.
const MASTER_CATALOG = [
  { brand: "Chevrolet", models: ["Cobalt", "Gentra", "Lacetti", "Epica", "Spark", "Orlando", "Nexia 1", "Nexia 2", "Nexia 3", "Matiz", "Damas", "Labo", "Tracker", "Onix", "Monza", "Malibu 1", "Malibu 2", "Captiva", "Captiva 5", "Equinox", "Tahoe", "Traverse", { name: "Trailblazer", aliases: ["Trablaizer"] }] },
  { brand: "Daewoo", models: ["Matiz", "Nexia 1", "Tico", "Damas"] },
  { brand: "BYD", models: ["Song L", "Seal", "Chazor", "Song Plus", "Song Pro", "Champion", "Han", "Tang", "Seagull", "Yuan Up", "Yuan Plus", "Destroyer 05", "e2"] },
  { brand: "Kia", models: ["Sonet", "K3", "K4", "K5", "K8", "K9", "EV6", "Carens", "Sportage", "Sorento", "Carnival", "Cerato", "Seltos", "Bongo"] },
  { brand: "Hyundai", models: ["Accent", "Creta", "Kona", "Elantra", "Sonata", "Tucson", "Santa Fe", "Staria", "Porter", "Palisade"] },
  { brand: "Chery", models: ["Tiggo 7 Pro", "Tiggo 8 Pro", "Arrizo 6 Pro", "Tiggo 2 Pro", "Tiggo 4 Pro", "Tiggo 9"] },
  { brand: "Haval", models: ["M6", "H6", "Dargo", "H9", "Jolion"] },
  { brand: "Lada", models: ["Vesta", "Largus", "Granta", "Niva Legend", "Niva Travel", "XRAY"] },
  { brand: "Jetour", models: ["X70", "X70 Plus", "X90 Plus", "Dashing", "T2"] },
  { brand: "Changan", models: ["UNI-K", "UNI-T", "UNI-V", "CS35 Plus", "CS55 Plus", "CS75 Plus", "Eado"] },
  { brand: "Geely", models: ["Coolray", "Monjaro", "Tugella", "Emgrand", "Okavango", "Geometry C"] },
  { brand: "Exeed", models: ["RX", "VX", "TXL", "LX"] },
  { brand: "Omoda", models: ["C5", "S5"] },
  { brand: "Volkswagen", models: [{ name: "ID.4", aliases: ["ID4"] }, { name: "ID.6", aliases: ["ID6"] }, "Bora", "Lavida", "eTharu", "Passat", "Tiguan", "Touareg"] },
  { brand: "Xpeng", models: ["G6", "G9", "P7"] },
  { brand: "Lexus", models: ["RX", "LX", "ES", "NX", "GX"] },
  { brand: "Toyota", models: ["Highlander", "Avalon", "Prius", "Hilux", "Camry", "Corolla", "Prado", "Land Cruiser 100", "Land Cruiser 120", "Land Cruiser 150", "Land Cruiser 200", "Land Cruiser 300", "RAV4"] },
  { brand: "Honda", models: ["CR-V", { name: "e:NS1", aliases: ["NS1 (Honda)", "NS1"] }, "Civic", "Accord"] },
  { brand: "Nissan", models: ["Sylphy", "Altima", "X-Trail", "Qashqai"] },
  { brand: "Mercedes", aliases: ["Mercedes-Benz"], models: ["C-Class", "E-Class", "S-Class", "GLE", "GLS", "G-Class"] },
  { brand: "BMW", models: ["3-Series", "5-Series", "7-Series", "X3", "X5", "X6", "X7"] },
  { brand: "Zeekr", models: ["001", "007", "009", "X"] },
  { brand: "Li Auto", models: ["L7", "L8", "L9", "Mega"] },
  { brand: "Tesla", models: ["Model 3", "Model Y", "Model S", "Model X"] },
];

// 🚚 / 🚜 TOIFALAR: yuk mashinalari va maxsus texnika. Model darajasida toifa saqlanadi (car_models.category),
// shuning uchun bitta marka (masalan, Hyundai) ham yengil, ham yuk, ham maxsus texnikada bo'lishi mumkin.
// Bu yerdagi model katalogda bo'lsa (Labo, Porter, Bongo) — toifasi shu yerdagidek o'rnatiladi.
const CATEGORIES = { car: { emoji: "🚗", name: "Yengil avtomobil", short: "Yengil", tag: "" }, truck: { emoji: "🚚", name: "Yuk mashinasi", short: "Yuk", tag: "#Yuk_mashina" }, special: { emoji: "🚜", name: "Maxsus texnika", short: "Maxsus", tag: "#Maxsus_texnika" } };
const EXTRA_CATALOG = [
  { cat: "truck", brand: "Isuzu", models: ["NPR", "NQR", "NMR", "ELF", "Forward"] },
  { cat: "truck", brand: "GAZ", aliases: ["ГАЗ"], models: [{ name: "Gazel", aliases: ["Gazelle", "Газель"] }, "Gazel Next", "Gazel Business", "GAZon Next"] },
  { cat: "truck", brand: "KamAZ", aliases: ["Kamaz", "КамАЗ"], models: ["5320", "5511", "6520", "65115", "43118"] },
  { cat: "truck", brand: "Chevrolet", models: ["Labo"] },
  { cat: "truck", brand: "Hyundai", models: ["Porter", "HD65", "HD78", "Mighty"] },
  { cat: "truck", brand: "Kia", models: ["Bongo"] },
  { cat: "truck", brand: "Mercedes", models: ["Sprinter", "Actros", "Atego"] },
  { cat: "truck", brand: "MAN", models: ["TGS", "TGX", "TGM"] },
  { cat: "truck", brand: "Howo", aliases: ["Sinotruk"], models: ["A7", "T5G", "Samosval"] },
  { cat: "truck", brand: "Shacman", models: ["X3000", "F3000"] },
  { cat: "truck", brand: "Foton", models: ["Aumark", "Auman"] },
  { cat: "truck", brand: "FAW", models: ["J6", "Tiger"] },
  { cat: "truck", brand: "JAC", models: ["N80", "N120"] },
  { cat: "truck", brand: "Daewoo Trucks", models: ["Novus", "Ultra"] },
  { cat: "truck", brand: "Volvo", models: ["FH", "FM"] },
  { cat: "truck", brand: "Scania", models: ["R-series", "G-series"] },
  { cat: "truck", brand: "MAZ", aliases: ["МАЗ"], models: ["5440", "6430"] },
  { cat: "special", brand: "JCB", models: ["3CX", "4CX", "JS220"] },
  { cat: "special", brand: "Caterpillar", aliases: ["CAT"], models: ["320", "428", "432"] },
  { cat: "special", brand: "Komatsu", models: ["PC200", "WB93"] },
  { cat: "special", brand: "Hitachi", models: ["ZX200"] },
  { cat: "special", brand: "Hyundai", models: ["R210", "R220"] },
  { cat: "special", brand: "Doosan", models: ["DX225"] },
  { cat: "special", brand: "XCMG", models: ["QY25 (avtokran)", "ZL50 (pogruzchik)"] },
  { cat: "special", brand: "Zoomlion", models: ["QY25 (avtokran)"] },
  { cat: "special", brand: "Belarus", aliases: ["MTZ", "МТЗ"], models: ["82.1", "892", "1221"] },
  { cat: "special", brand: "John Deere", models: ["6M", "8R"] },
  { cat: "special", brand: "Case", models: ["580"] },
  { cat: "special", brand: "Isuzu", models: [{ name: "Citiport (avtobus)", aliases: ["Citiport"] }, { name: "Novo (avtobus)", aliases: ["Novo"] }] },
  { cat: "special", brand: "Yutong", models: ["ZK6122 (avtobus)"] },
];

// Eski botda "Honda / Nissan" bitta tugma edi — eski e'lonlarni to'g'ri bog'lash uchun
const LEGACY_BRAND_GROUPS = { "Honda / Nissan": ["Honda", "Nissan"] };

// E'lon formasidagi tanlovlar (bot va Mini App bir xil ro'yxatdan foydalanadi)
const AD_OPTIONS = {
  regions: ["Toshkent sh.", "Toshkent vil.", "Sirdaryo", "Jizzax", "Samarqand", "Farg'ona", "Namangan", "Andijon", "Qashqadaryo", "Surxondaryo", "Buxoro", "Navoiy", "Xorazm", "Qoraqalpog'iston"],
  paints: ["Toza", "Petno", "Bor"],
  colors: ["Oq", "Qora", "Mokriy asfalt", "Ko'k", "Qizil", "Kumushrang"],
  transmissions: ["Mexanika", "Avtomat", "Robot", "Variator"],
  fuels: ["Benzin", "Benzin+Metan", "Benzin+Propan", "Dizel", "Elektr", "Gibrid"],
  // Probeg o'rniga tanlanadigan maxsus qiymatlar ("Salon" — yangi, 0 km). Admin «Noma'lum» kabilarni qo'shadi.
  probegs: ["Salon"],
};
// Admin paneldan tahrirlanadigan ro'yxatlar (viloyatlar — davlat raqami kodlari bilan bog'liq, ular o'zgarmaydi)
const EDITABLE_OPTIONS = {
  paints: "💎 Kraska", colors: "🎨 Rang", transmissions: "⚙️ Korobka", fuels: "⛽ Yoqilg'i", probegs: "👣 Probeg variantlari",
};
const OPTION_DEFAULTS = Object.fromEntries(Object.keys(EDITABLE_OPTIONS).map(k => [k, AD_OPTIONS[k].slice()]));

// Xotiradagi nusxa (har so'rovda bazaga bormaslik uchun)
let cache = { brands: [] };
let brandsById = new Map();
let modelsById = new Map();
let brandMatchers = []; // [{ key, brandIds }]
let allModels = [];     // [{ id, brandId, name, keys }]

// Taqqoslash uchun nomni soddalashtiramiz: "Nexia-3" == "nexia 3" == "NEXIA3"
function norm(s) {
  return String(s || "").toLowerCase().replace(/[^0-9a-zа-яёўқғҳ]+/gi, "");
}

function splitAliases(str) {
  return String(str || "").split("|").map(s => s.trim()).filter(Boolean);
}

async function ensureSchema(db) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS car_brands (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      aliases VARCHAR(255) DEFAULT NULL,
      sort_order INT DEFAULT 0,
      UNIQUE KEY uq_brand_name (name)
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS car_models (
      id INT AUTO_INCREMENT PRIMARY KEY,
      brand_id INT NOT NULL,
      name VARCHAR(100) NOT NULL,
      aliases VARCHAR(255) DEFAULT NULL,
      sort_order INT DEFAULT 0,
      UNIQUE KEY uq_brand_model (brand_id, name)
    )
  `);

  const alters = [
    // ✏️ Admin nomini o'zgartirsa — asl (katalogdagi) nom shu yerda saqlanadi, bot qayta ishga tushganda dublikat qo'shilmaydi
    "ALTER TABLE car_brands ADD COLUMN orig_name VARCHAR(100) DEFAULT NULL",
    "ALTER TABLE car_models ADD COLUMN orig_name VARCHAR(100) DEFAULT NULL",
    "ALTER TABLE car_models ADD COLUMN hidden TINYINT NOT NULL DEFAULT 0", // 🙈 admin yashirgan model (eski e'lonlar uchun saqlanadi)
    "ALTER TABLE ads ADD COLUMN brand_id INT DEFAULT NULL",
    "ALTER TABLE ads ADD COLUMN model_id INT DEFAULT NULL",
    "ALTER TABLE ads ADD COLUMN source VARCHAR(20) DEFAULT 'bot'",
    "ALTER TABLE ads ADD INDEX idx_ads_model (model_id)",
    "ALTER TABLE ad_edits ADD COLUMN brand_id INT DEFAULT NULL",
    "ALTER TABLE ad_edits ADD COLUMN model_id INT DEFAULT NULL",
    "ALTER TABLE alerts ADD COLUMN model_id INT DEFAULT NULL",
    "ALTER TABLE search_logs ADD COLUMN model_id INT DEFAULT NULL",
    "ALTER TABLE car_models ADD COLUMN category VARCHAR(10) NOT NULL DEFAULT 'car'",
  ];
  for (const q of alters) {
    try { await db.execute(q); } catch (e) { /* ustun/indeks allaqachon bor */ }
  }
}

// Asosiy ro'yxatdagi bazada yo'q marka/modellarni qo'shadi
// Qatorlarni olish (orig_name ustuni hali bo'lmasa ham ishlaydi)
async function rowsWithOrig(db, sql, sqlNoOrig) { try { const [r] = await db.execute(sql); return r; } catch (e) { const [r] = await db.execute(sqlNoOrig); return r; } }
async function seedFromMaster(db) {
  const brandRows = await rowsWithOrig(db, "SELECT id, name, aliases, sort_order, orig_name FROM car_brands", "SELECT id, name, aliases, sort_order FROM car_brands");
  const brandByNorm = new Map(brandRows.map(b => [norm(b.name), b]));
  brandRows.forEach((b) => { if (b.orig_name && !brandByNorm.has(norm(b.orig_name))) brandByNorm.set(norm(b.orig_name), b); });

  for (let i = 0; i < MASTER_CATALOG.length; i++) {
    const item = MASTER_CATALOG[i];
    const aliases = (item.aliases || []).join("|") || null;
    let row = brandByNorm.get(norm(item.brand));
    if (!row) {
      const [res] = await db.execute("INSERT INTO car_brands (name, aliases, sort_order) VALUES (?, ?, ?)", [item.brand, aliases, i + 1]);
      row = { id: res.insertId, name: item.brand, aliases, sort_order: i + 1 };
      brandByNorm.set(norm(item.brand), row);
    } else if (row.sort_order !== i + 1 || (row.aliases || null) !== aliases) {
      await db.execute("UPDATE car_brands SET sort_order = ?, aliases = ? WHERE id = ?", [i + 1, aliases, row.id]);
    }
    item._id = row.id;
  }

  const modelRows = await rowsWithOrig(db, "SELECT id, brand_id, name, aliases, sort_order, orig_name FROM car_models", "SELECT id, brand_id, name, aliases, sort_order FROM car_models");
  const modelKey = (brandId, name) => `${brandId}:${norm(name)}`;
  const modelByKey = new Map(modelRows.map(m => [modelKey(m.brand_id, m.name), m]));
  modelRows.forEach((m) => { if (m.orig_name && !modelByKey.has(modelKey(m.brand_id, m.orig_name))) modelByKey.set(modelKey(m.brand_id, m.orig_name), m); });

  for (const item of MASTER_CATALOG) {
    for (let j = 0; j < item.models.length; j++) {
      const def = typeof item.models[j] === "string" ? { name: item.models[j] } : item.models[j];
      const aliases = (def.aliases || []).join("|") || null;
      const existing = modelByKey.get(modelKey(item._id, def.name));
      if (!existing) {
        const [res] = await db.execute("INSERT INTO car_models (brand_id, name, aliases, sort_order) VALUES (?, ?, ?, ?)", [item._id, def.name, aliases, j + 1]);
        modelByKey.set(modelKey(item._id, def.name), { id: res.insertId });
      } else if (existing.sort_order !== j + 1 || (existing.aliases || null) !== aliases) {
        await db.execute("UPDATE car_models SET sort_order = ?, aliases = ? WHERE id = ?", [j + 1, aliases, existing.id]);
      }
    }
  }
}

// 🚚 / 🚜 Yuk va maxsus texnika: yo'q marka/modellarni qo'shadi, mavjud modelga toifa beradi (hech narsani o'chirmaydi)
async function seedExtra(db) {
  const brandRows = await rowsWithOrig(db, "SELECT id, name, orig_name FROM car_brands", "SELECT id, name FROM car_brands");
  const byNorm = new Map(brandRows.map((b) => [norm(b.name), b]));
  brandRows.forEach((b) => { if (b.orig_name && !byNorm.has(norm(b.orig_name))) byNorm.set(norm(b.orig_name), b); });
  const [[mx]] = await db.execute("SELECT COALESCE(MAX(sort_order), 0) AS mx FROM car_brands").catch(() => [[{ mx: 100 }]]);
  let order = Math.max(Number(mx && mx.mx) || 0, 100);
  const modelRows = await rowsWithOrig(db, "SELECT id, brand_id, name, category, orig_name FROM car_models", "SELECT id, brand_id, name, category FROM car_models");
  // Mavjud modelning toifasi (masalan Labo → yuk) faqat BIR MARTA o'rnatiladi — keyin admin o'zgartirsa, qayta yozilmaydi
  let catDone = false;
  try { const [[r]] = await db.execute("SELECT value FROM bot_settings WHERE name = 'catalog:extra_cat_done'"); catDone = !!(r && r.value); } catch (e) {}
  const mKey = (bid, n) => `${bid}:${norm(n)}`;
  const byKey = new Map(modelRows.map((m) => [mKey(m.brand_id, m.name), m]));
  modelRows.forEach((m) => { if (m.orig_name && !byKey.has(mKey(m.brand_id, m.orig_name))) byKey.set(mKey(m.brand_id, m.orig_name), m); });
  for (const item of EXTRA_CATALOG) {
    let b = byNorm.get(norm(item.brand));
    if (!b) {
      const [res] = await db.execute("INSERT INTO car_brands (name, aliases, sort_order) VALUES (?, ?, ?)", [item.brand, (item.aliases || []).join("|") || null, ++order]);
      b = { id: res.insertId, name: item.brand }; byNorm.set(norm(item.brand), b);
    }
    for (let j = 0; j < item.models.length; j++) {
      const def = typeof item.models[j] === "string" ? { name: item.models[j] } : item.models[j];
      const ex = byKey.get(mKey(b.id, def.name));
      if (!ex) {
        const [res] = await db.execute("INSERT INTO car_models (brand_id, name, aliases, sort_order, category) VALUES (?, ?, ?, ?, ?)", [b.id, def.name, (def.aliases || []).join("|") || null, 500 + j, item.cat]);
        byKey.set(mKey(b.id, def.name), { id: res.insertId, category: item.cat });
      } else if (!catDone && (ex.category || "car") !== item.cat) {
        await db.execute("UPDATE car_models SET category = ? WHERE id = ?", [item.cat, ex.id]);
      }
    }
  }
  if (!catDone) await db.execute("INSERT INTO bot_settings (name, value) VALUES ('catalog:extra_cat_done', '1') ON DUPLICATE KEY UPDATE value = '1'").catch(() => {});
}
// ✏️ Admin: marka / model nomini o'zgartirish (asl nom orig_name da saqlanadi)
async function renameBrand(db, id, newName) {
  const b = brandById(id); if (!b) return { ok: false, error: "Marka topilmadi." };
  newName = cleanOptionValue(newName);
  if (newName.length < 2 || newName.length > 40) return { ok: false, error: "Marka nomi 2 dan 40 belgigacha bo'lsin." };
  if (norm(newName) === norm(b.name)) return { ok: true, brand: b, same: true };
  if (cache.brands.some(x => x.id !== b.id && norm(x.name) === norm(newName))) return { ok: false, error: "Bunday nomli marka allaqachon bor." };
  try { await db.execute("UPDATE car_brands SET orig_name = COALESCE(orig_name, name), name = ? WHERE id = ?", [newName, b.id]); }
  catch (e) { await db.execute("UPDATE car_brands SET name = ? WHERE id = ?", [newName, b.id]); }
  await reload(db);
  return { ok: true, brand: brandById(b.id), old: b.name };
}
async function renameModel(db, id, newName) {
  const m = modelById(id); if (!m) return { ok: false, error: "Model topilmadi." };
  newName = String(newName || "").replace(/[<>|]/g, "").replace(/\s+/g, " ").trim();
  if (newName.length < 1 || newName.length > 40) return { ok: false, error: "Model nomi 1 dan 40 belgigacha bo'lsin." };
  if (norm(newName) === norm(m.name)) return { ok: true, model: m, same: true };
  const b = brandById(m.brandId);
  if (b && b.models.some(x => x.id !== m.id && norm(x.name) === norm(newName))) return { ok: false, error: "Bu markada shunday model allaqachon bor." };
  try { await db.execute("UPDATE car_models SET orig_name = COALESCE(orig_name, name), name = ? WHERE id = ?", [newName, m.id]); }
  catch (e) { await db.execute("UPDATE car_models SET name = ? WHERE id = ?", [newName, m.id]); }
  await reload(db);
  return { ok: true, model: modelById(m.id), old: m.name };
}
// Admin: model toifasini o'zgartirish (yengil / yuk / maxsus) — shu modeldagi e'lonlar ham ko'chadi
async function setModelCategory(db, id, cat) {
  if (!CATEGORIES[cat]) return { ok: false, error: "Noma'lum toifa" };
  const m = modelById(id); if (!m) return { ok: false, error: "Model topilmadi" };
  await db.execute("UPDATE car_models SET category = ? WHERE id = ?", [cat, id]);
  const [r] = await db.execute("UPDATE ads SET category = ? WHERE model_id = ?", [cat, id]).catch(() => [{ affectedRows: 0 }]);
  await reload(db);
  return { ok: true, moved: r.affectedRows || 0 };
}

// Bazadan xotiraga yuklaydi
let adminModels = new Map();
// Admin uchun: markaning barcha modellari (yashirinlari ham)
function adminModelsOf(brandId) { return adminModels.get(Number(brandId)) || []; }
// 🙈 Modelni yashirish / qayta ko'rsatish
async function setModelHidden(db, id, hidden) {
  const m = modelById(id); if (!m) return { ok: false, error: "Model topilmadi." };
  await db.execute("UPDATE car_models SET hidden = ? WHERE id = ?", [hidden ? 1 : 0, m.id]);
  await reload(db);
  return { ok: true, model: modelById(m.id) };
}
async function reload(db) {
  const brandRows = await rowsWithOrig(db, "SELECT id, name, aliases, orig_name FROM car_brands ORDER BY sort_order, name", "SELECT id, name, aliases FROM car_brands ORDER BY sort_order, name");
  let modelRows;
  try { [modelRows] = await db.execute("SELECT id, brand_id, name, aliases, category, orig_name, hidden FROM car_models ORDER BY sort_order, name"); }
  catch (e0) { try { [modelRows] = await db.execute("SELECT id, brand_id, name, aliases, category, orig_name FROM car_models ORDER BY sort_order, name"); }
  catch (e) { try { [modelRows] = await db.execute("SELECT id, brand_id, name, aliases, category FROM car_models ORDER BY sort_order, name"); } catch (e2) { [modelRows] = await db.execute("SELECT id, brand_id, name, aliases FROM car_models ORDER BY sort_order, name"); } } }

  const brands = brandRows.map(b => ({ id: b.id, name: b.name, aliases: splitAliases(b.aliases), origName: b.orig_name || null, models: [] }));
  const nextBrandsById = new Map(brands.map(b => [b.id, b]));
  const nextModelsById = new Map();
  const nextAllModels = [];
  const nextAdminModels = new Map(); // brandId -> barcha modellar (yashirinlari bilan) — faqat admin uchun

  for (const m of modelRows) {
    const brand = nextBrandsById.get(m.brand_id);
    if (!brand) continue;
    const category = CATEGORIES[m.category] ? m.category : "car";
    const hidden = Number(m.hidden) === 1;
    const model = { id: m.id, name: m.name, brandId: brand.id, brandName: brand.name, category, origName: m.orig_name || null, hidden };
    if (!nextAdminModels.has(brand.id)) nextAdminModels.set(brand.id, []);
    nextAdminModels.get(brand.id).push({ id: m.id, name: m.name, category, hidden });
    if (!hidden) brand.models.push({ id: m.id, name: m.name, category }); // yashirin model formalar va ro'yxatlarda ko'rinmaydi
    nextModelsById.set(m.id, model);
    const keys = [m.name, m.orig_name, ...splitAliases(m.aliases)].map(norm).filter(Boolean);
    nextAllModels.push({ ...model, keys });
  }

  const matchers = [];
  for (const b of brands) {
    for (const key of [b.name, b.origName, ...b.aliases].map(norm).filter(Boolean)) matchers.push({ key, brandIds: [b.id] });
  }
  for (const [legacy, names] of Object.entries(LEGACY_BRAND_GROUPS)) {
    const ids = names.map(n => brands.find(b => norm(b.name) === norm(n))?.id).filter(Boolean);
    if (ids.length) matchers.push({ key: norm(legacy), brandIds: ids });
  }
  matchers.sort((a, b) => b.key.length - a.key.length); // uzun nom birinchi tekshiriladi

  cache = { brands: brands.map(b => ({ id: b.id, name: b.name, models: b.models })) };
  brandsById = nextBrandsById;
  modelsById = nextModelsById;
  adminModels = nextAdminModels;
  allModels = nextAllModels;
  brandMatchers = matchers;
}

// Berilgan markalar ichidan model topadi (aniq moslik, keyin boshlanishi bo'yicha)
function matchModelIn(brandIds, restNorm) {
  if (!restNorm) return null;
  const pool = brandIds ? allModels.filter(m => brandIds.includes(m.brandId)) : allModels;

  const exact = pool.filter(m => m.keys.includes(restNorm));
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null; // ikki xil markada bir xil nom — taxmin qilmaymiz

  let best = null, bestLen = 0, tie = false;
  for (const m of pool) {
    for (const k of m.keys) {
      if (k.length < 2 || !restNorm.startsWith(k)) continue;
      if (k.length > bestLen) { best = m; bestLen = k.length; tie = false; }
      else if (k.length === bestLen && best && best.id !== m.id) tie = true;
    }
  }
  return tie ? null : best;
}

// "Chevrolet Nexia 3" kabi matndan { brandId, modelId } ni aniqlaydi
function matchCarDetails(carDetails) {
  const n = norm(carDetails);
  if (!n) return { brandId: null, modelId: null };

  for (const bm of brandMatchers) {
    if (!n.startsWith(bm.key)) continue;
    const model = matchModelIn(bm.brandIds, n.slice(bm.key.length));
    if (model) return { brandId: model.brandId, modelId: model.id };
    return { brandId: bm.brandIds.length === 1 ? bm.brandIds[0] : null, modelId: null };
  }
  // Marka yozilmagan bo'lsa (masalan "Boshqa" orqali "Nexia 3" deb yozilgan)
  const model = matchModelIn(null, n);
  return model ? { brandId: model.brandId, modelId: model.id } : { brandId: null, modelId: null };
}

// Eski e'lon va obunalarni ID ga bog'laydi (faqat hali bog'lanmaganlarini)
async function backfill(db) {
  const result = { ads: 0, edits: 0, alerts: 0 };

  const [ads] = await db.execute("SELECT id, carDetails FROM ads WHERE brand_id IS NULL AND carDetails IS NOT NULL");
  for (const row of ads) {
    const m = matchCarDetails(row.carDetails);
    if (!m.brandId) continue;
    await db.execute("UPDATE ads SET brand_id = ?, model_id = ? WHERE id = ?", [m.brandId, m.modelId, row.id]);
    result.ads++;
  }

  const [edits] = await db.execute("SELECT editId, carDetails FROM ad_edits WHERE brand_id IS NULL AND carDetails IS NOT NULL");
  for (const row of edits) {
    const m = matchCarDetails(row.carDetails);
    if (!m.brandId) continue;
    await db.execute("UPDATE ad_edits SET brand_id = ?, model_id = ? WHERE editId = ?", [m.brandId, m.modelId, row.editId]);
    result.edits++;
  }

  // Obunalarda faqat model nomi saqlangan ("nexia 3") — faqat bir ma'noli bo'lsa bog'laymiz
  const [alerts] = await db.execute("SELECT id, query FROM alerts WHERE model_id IS NULL AND query IS NOT NULL");
  for (const row of alerts) {
    const model = matchModelIn(null, norm(row.query));
    if (!model || !model.keys.includes(norm(row.query))) continue;
    await db.execute("UPDATE alerts SET model_id = ? WHERE id = ?", [model.id, row.id]);
    result.alerts++;
  }
  return result;
}

// ---------- Variantlar (kraska, rang, korobka, yoqilg'i, probeg) — bazada ----------
async function ensureOptionsSchema(db) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS ad_options (
      id INT AUTO_INCREMENT PRIMARY KEY,
      kind VARCHAR(20) NOT NULL,
      value VARCHAR(40) NOT NULL,
      sort_order INT DEFAULT 0,
      UNIQUE KEY uq_opt (kind, value)
    )
  `);
}
// Ro'yxatlarni bazadan xotiraga (AD_OPTIONS massivlarining o'zi yangilanadi — bot ham, ilova ham darhol ko'radi)
async function loadOptions(db) {
  const [rows] = await db.execute("SELECT kind, value FROM ad_options ORDER BY sort_order, id");
  for (const kind of Object.keys(EDITABLE_OPTIONS)) {
    let vals = rows.filter(r => r.kind === kind).map(r => r.value);
    if (!vals.length) { // birinchi marta — boshlang'ich ro'yxatni bazaga yozamiz
      vals = OPTION_DEFAULTS[kind].slice();
      for (let i = 0; i < vals.length; i++) {
        try { await db.execute("INSERT INTO ad_options (kind, value, sort_order) VALUES (?, ?, ?)", [kind, vals[i], i + 1]); } catch (e) {}
      }
    }
    AD_OPTIONS[kind].length = 0;
    AD_OPTIONS[kind].push(...vals);
  }
}
function cleanOptionValue(v) {
  return String(v || "").replace(/[<>:|]/g, "").replace(/\s+/g, " ").trim();
}
async function addOption(db, kind, value) {
  if (!EDITABLE_OPTIONS[kind]) throw new Error("Noma'lum ro'yxat");
  value = cleanOptionValue(value);
  if (value.length < 2 || value.length > 24) return { ok: false, error: "Nomi 2 dan 24 belgigacha bo'lsin." };
  if (kind === "probegs" && /^\d/.test(value)) return { ok: false, error: "Probeg varianti raqam bilan boshlanmasin (raqamni sotuvchi o'zi yozadi)." };
  if (AD_OPTIONS[kind].some(v => norm(v) === norm(value))) return { ok: false, error: "Bu variant ro'yxatda bor." };
  const [[mx]] = await db.execute("SELECT COALESCE(MAX(sort_order), 0) AS mx FROM ad_options WHERE kind = ?", [kind]);
  await db.execute("INSERT INTO ad_options (kind, value, sort_order) VALUES (?, ?, ?)", [kind, value, (mx ? Number(mx.mx) : 0) + 1]);
  await loadOptions(db);
  return { ok: true, value };
}
async function removeOption(db, kind, value) {
  if (!EDITABLE_OPTIONS[kind]) throw new Error("Noma'lum ro'yxat");
  if (!AD_OPTIONS[kind].includes(value)) return { ok: false, error: "Bu variant topilmadi." };
  if (kind !== "probegs" && AD_OPTIONS[kind].length <= 1) return { ok: false, error: "Ro'yxatda kamida bitta variant qolishi kerak." };
  if (kind === "probegs" && value === "Salon") return { ok: false, error: "«Salon» (yangi mashina) variantini o'chirib bo'lmaydi." };
  await db.execute("DELETE FROM ad_options WHERE kind = ? AND value = ?", [kind, value]);
  await loadOptions(db);
  return { ok: true };
}

// ---------- Marka / model: admin paneldan qo'shish va o'chirish ----------
async function addBrand(db, brandName) {
  brandName = cleanOptionValue(brandName);
  if (brandName.length < 2 || brandName.length > 40) return { ok: false, error: "Marka nomi 2 dan 40 belgigacha bo'lsin." };
  if (norm(brandName) === norm("Boshqa")) return { ok: false, error: "«Boshqa» — tizimdagi maxsus tugma." };
  const ex = cache.brands.find(b => norm(b.name) === norm(brandName));
  if (ex) return { ok: false, error: "Bu marka allaqachon bor.", brand: ex };
  const [[mx]] = await db.execute("SELECT COALESCE(MAX(sort_order), 0) AS mx FROM car_brands");
  const [res] = await db.execute("INSERT INTO car_brands (name, sort_order) VALUES (?, ?)", [brandName, Math.max(mx ? Number(mx.mx) : 0, 100) + 1]);
  await reload(db);
  return { ok: true, brand: brandById(res.insertId) || { id: res.insertId, name: brandName, models: [] } };
}
// Marka/model nechta e'lon, tahrir va obunada ishlatilgan (ishlatilgan bo'lsa o'chirmaymiz)
async function usageCount(db, field, id) {
  const [[a]] = await db.execute(`SELECT COUNT(*) AS cnt FROM ads WHERE ${field} = ?`, [id]);
  let n = Number(a ? a.cnt : 0);
  if (field === "model_id") {
    try { const [[al]] = await db.execute("SELECT COUNT(*) AS cnt FROM alerts WHERE model_id = ?", [id]); n += Number(al ? al.cnt : 0); } catch (e) {}
  }
  return n;
}
async function removeModel(db, modelId) {
  const m = modelById(modelId);
  if (!m) return { ok: false, error: "Model topilmadi." };
  const used = await usageCount(db, "model_id", m.id);
  if (used) return { ok: false, error: `Bu model ${used} ta e'lon yoki obunada ishlatilgan — o'chirib bo'lmaydi (eski e'lonlar buziladi).` };
  const names = [m.name, m.origName].filter(Boolean).map(norm), bnames = [m.brandName, (brandById(m.brandId) || {}).origName].filter(Boolean).map(norm);
  if ([...MASTER_CATALOG, ...EXTRA_CATALOG].some(b => bnames.includes(norm(b.brand)) && b.models.some(x => names.includes(norm(typeof x === "string" ? x : x.name)))))
    return { ok: false, error: "Bu model asosiy ro'yxatda — o'chirilsa, bot qayta ishga tushganda yana qo'shiladi." };
  await db.execute("DELETE FROM car_models WHERE id = ?", [m.id]);
  await reload(db);
  return { ok: true, model: m };
}
async function removeBrand(db, brandId) {
  const b = brandById(brandId);
  if (!b) return { ok: false, error: "Marka topilmadi." };
  if (b.models.length) return { ok: false, error: "Avval markaning barcha modellarini o'chiring." };
  if ([...MASTER_CATALOG, ...EXTRA_CATALOG].some(x => [b.name, b.origName].filter(Boolean).map(norm).includes(norm(x.brand)))) return { ok: false, error: "Bu marka asosiy ro'yxatda — uni o'chirib bo'lmaydi." };
  const used = await usageCount(db, "brand_id", b.id);
  if (used) return { ok: false, error: `Bu marka ${used} ta e'londa ishlatilgan — o'chirib bo'lmaydi.` };
  await db.execute("DELETE FROM car_brands WHERE id = ?", [b.id]);
  await reload(db);
  return { ok: true, brand: b };
}

async function init(db) {
  await ensureSchema(db);
  try { await ensureOptionsSchema(db); await loadOptions(db); } catch (e) { console.error("Variantlarni yuklab bo'lmadi (boshlang'ich ro'yxat ishlatiladi):", e.message); }
  await seedFromMaster(db);
  try { await seedExtra(db); } catch (e) { console.error("Yuk/maxsus texnika katalogi:", e.message); }
  await reload(db);
  const filled = await backfill(db);
  const modelCount = allModels.length;
  console.log(`✅ Katalog tayyor: ${cache.brands.length} marka, ${modelCount} model. Bog'landi: ${filled.ads} e'lon, ${filled.edits} tahrir, ${filled.alerts} obuna.`);
}

// Admin uchun: yangi model (kerak bo'lsa yangi marka ham) qo'shish
async function addModel(db, brandName, modelName, category = "car") {
  if (!CATEGORIES[category]) category = "car";
  brandName = String(brandName || "").trim();
  modelName = String(modelName || "").trim();
  if (!brandName || !modelName) throw new Error("Marka va model nomi kerak");

  let brand = cache.brands.find(b => norm(b.name) === norm(brandName));
  let brandCreated = false;
  if (!brand) {
    const [[mx]] = await db.execute("SELECT COALESCE(MAX(sort_order), 0) AS mx FROM car_brands");
    const [res] = await db.execute("INSERT INTO car_brands (name, sort_order) VALUES (?, ?)", [brandName, Math.max(mx.mx, 100) + 1]);
    brand = { id: res.insertId, name: brandName, models: [] };
    brandCreated = true;
  }

  const exists = brand.models.find(m => norm(m.name) === norm(modelName));
  if (exists) return { brand, model: exists, brandCreated, created: false };

  let res;
  try { [res] = await db.execute("INSERT INTO car_models (brand_id, name, sort_order, category) VALUES (?, ?, ?, ?)", [brand.id, modelName, 1000, category]); }
  catch (e) { [res] = await db.execute("INSERT INTO car_models (brand_id, name, sort_order) VALUES (?, ?, ?)", [brand.id, modelName, 1000]); }
  await reload(db);
  return { brand, model: { id: res.insertId, name: modelName }, brandCreated, created: true };
}

// ---------- O'qish uchun yordamchilar ----------
function get() { return cache; }
function brandById(id) { const b = brandsById.get(Number(id)); return b ? { id: b.id, name: b.name, models: b.models } : null; }
function modelById(id) { return modelsById.get(Number(id)) || null; }
// Toifa bo'yicha: shu toifada modeli bor markalar (modellari ham faqat shu toifadan). cat bo'sh — hammasi
function brandsFor(cat) {
  if (!cat) return cache.brands;
  return cache.brands.map((b) => ({ id: b.id, name: b.name, models: b.models.filter((m) => (m.category || "car") === cat) })).filter((b) => b.models.length);
}
function modelsOf(brandId, cat) { const b = brandById(brandId); return b ? b.models.filter((m) => !cat || (m.category || "car") === cat) : []; }
const categoryOfModel = (id) => { const m = modelById(id); return m ? m.category || "car" : null; };
function findBrand(text) {
  const n = norm(text);
  if (!n) return null;
  const hit = brandMatchers.find(bm => bm.key === n && bm.brandIds.length === 1);
  return hit ? brandById(hit.brandIds[0]) : null;
}
function findModel(brandId, text) {
  const n = norm(text);
  if (!n) return null;
  return allModels.find(m => m.brandId === Number(brandId) && m.keys.includes(n)) || null;
}

// Moshinaning to'liq nomi: "Chevrolet Cobalt" (Boshqa bo'lsa faqat yozilgan matn)
function carName(brandName, modelName) {
  if (!brandName || brandName === "Boshqa") return String(modelName || "").trim();
  return `${brandName} ${modelName || ""}`.trim();
}

// SQL filtri: model ID bo'yicha, ID siz eski e'lonlar uchun esa matn bo'yicha
function modelFilter(modelId, fallbackText) {
  if (modelId) {
    return { sql: "(model_id = ? OR (model_id IS NULL AND carDetails LIKE ?))", params: [Number(modelId), `%${fallbackText || ""}%`] };
  }
  return { sql: "carDetails LIKE ?", params: [`%${fallbackText || ""}%`] };
}

module.exports = {
  init, reload, addModel, backfill,
  addBrand, removeBrand, removeModel, usageCount, loadOptions, addOption, removeOption, EDITABLE_OPTIONS,
  get, brandById, modelById, findBrand, findModel,
  matchCarDetails, carName, modelFilter, norm,
  AD_OPTIONS, MASTER_CATALOG, CATEGORIES, EXTRA_CATALOG, brandsFor, modelsOf, categoryOfModel, setModelCategory, renameBrand, renameModel, adminModelsOf, setModelHidden,
};
