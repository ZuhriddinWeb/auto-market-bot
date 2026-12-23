// =====================================================================
// 💬 «OLAMAN» E'LONI CHATDA — ilovasiz, savol-javob tarzida (wanted.js bilan bitta baza va bitta tekshiruv)
//   Kirish: menyudagi «🔎 Mashina olaman», «📝 E'lon berish» ostidagi tugma, /olaman, /sotib_olaman, /ijaraga_olaman, /nasiyaga_olaman
//   Qadamlar: tur → mashina (marka/model yoki matn) → yil → shartlar → viloyat → telefon → izoh → tekshirish → adminga
//   Qoralama xotirada turadi (30 daqiqa): bot qayta ishga tushsa yoki boshqa tugma bosilsa — boshidan boshlanadi
// =====================================================================
const MENU_TEXT = "🔎 Mashina olaman";
const TTL = 30 * 60 * 1000;
const PAGE = 18;

function createWantedBot(d) {
  const { bot, InlineKeyboard, wanted: W, WEBAPP_URL } = d;
  const { KIND, TERMS, MONTHS, EXTRA, TRANS, ALL_UZ } = require("./wanted");
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const drafts = new Map(); // userId -> { step, b, at, brand, page }
  const brands = () => d.brands();
  const regions = () => d.regions();
  const get = (id) => { const x = drafts.get(id); if (!x) return null; if (Date.now() - x.at > TTL) { drafts.delete(id); return null; } x.at = Date.now(); return x; };
  const STEPS = { buy: ["car", "year", "budget", "trans", "region", "phone", "about", "check"], rent: ["car", "year", "term", "budget", "region", "phone", "about", "check"], nasiya: ["car", "year", "down", "monthly", "months", "extra", "region", "phone", "about", "check"] };
  const cancelRow = (kb, x) => { kb.row(); if (x.step !== "car") kb.text("⬅️ Orqaga", "wb_back"); return kb.text("❌ Bekor qilish", "wb_x"); };
  const grid = (kb, list, per) => { list.forEach(([t, data], i) => { if (i && i % per === 0) kb.row(); kb.text(t, data); }); return kb; };

  function screen(x) {
    const b = x.b, kb = new InlineKeyboard(), list = STEPS[b.kind], n = list.indexOf(x.step) + 1;
    const K = KIND[b.kind], head = `${K.e} <b>${K.name}</b> · ${n}/${list.length}\n\n`;
    let t = "";
    if (x.step === "car") {
      const bs = brands(), cur = x.brand != null ? bs.find((z) => z.id === x.brand) : null;
      t = `<b>Qanday mashina kerak?</b>\n${cur ? `${esc(cur.name)} — modelni tanlang` : "Markani tanlang"} yoki shunchaki yozib yuboring: <i>Cobalt yoki Gentra</i>\n(3 tagacha)`;
      if (b.models.length) t += `\n\n✅ Tanlandi: <b>${b.models.map(esc).join(", ")}</b>`;
      const all = cur ? [[`Istalgan ${cur.name}`, `wb_m:0`]].concat(cur.models.map((m) => [m.name, `wb_m:${m.id}`])) : bs.map((z) => [z.name, `wb_b:${z.id}`]);
      const pages = Math.max(1, Math.ceil(all.length / PAGE)); x.page = Math.min(Math.max(x.page || 0, 0), pages - 1);
      const full = (m) => (cur ? (m === `Istalgan ${cur.name}` ? cur.name : `${cur.name} ${m}`) : "");
      grid(kb, all.slice(x.page * PAGE, (x.page + 1) * PAGE).map(([m, c]) => [(b.models.includes(full(m)) ? "✅ " : "") + m, c]), 3);
      if (pages > 1) { kb.row(); if (x.page > 0) kb.text("◀️", "wb_p:-"); kb.text(`${x.page + 1}/${pages}`, "wb_nop"); if (x.page < pages - 1) kb.text("▶️", "wb_p:+"); }
      kb.row(); if (cur) kb.text("⬅️ Markalar", "wb_b:0"); else kb.text("🤷 Farqi yo'q", "wb_any");
      if (b.models.length) kb.text("➡️ Davom etish", "wb_next");
    } else if (x.step === "year") {
      const y = new Date().getFullYear();
      t = "<b>Yili qanday bo'lsin?</b>\nTugmani bosing yoki yozing: <i>2018-2022</i> yoki <i>2019</i>";
      grid(kb, [y - 1, y - 3, y - 5, y - 8, y - 12, y - 16].map((v) => [`${v} dan`, `wb_y:${v}`]), 3); kb.row().text("Farqi yo'q", "wb_y:0");
    } else if (x.step === "budget") {
      t = b.kind === "buy" ? "<b>Eng ko'pi bilan qancha to'laysiz?</b>\nYozing: <i>9000</i> ($) yoki <i>110 mln so'm</i>" : `<b>Byudjetingiz qancha?</b> (${b.term === "month" || b.term === "long" ? "oyiga" : "kuniga"}, so'm)\nYozing: <i>${b.term === "month" || b.term === "long" ? "4 mln" : "250 ming"}</i>`;
      if (!(b.kind === "buy" && b.any)) kb.text("🤝 Kelishiladi", "wb_skip");
    } else if (x.step === "trans") { t = "<b>Korobka qanday bo'lsin?</b>"; kb.text(TRANS.A, "wb_v:A").text(TRANS.M, "wb_v:M").text("Farqi yo'q", "wb_skip"); }
    else if (x.step === "term") { t = "<b>Qancha muddatga kerak?</b>"; grid(kb, Object.entries(TERMS).map(([k, v]) => [v, `wb_v:${k}`]), 2); }
    else if (x.step === "down") { t = "<b>Boshlang'ich to'lovga qancha bor?</b>\nYozing: <i>40 mln</i> yoki <i>3000$</i>"; kb.text("Boshlang'ichsiz", "wb_skip"); }
    else if (x.step === "monthly") { t = `<b>Oyiga qancha to'lay olasiz?</b>\nYozing: <i>${b.cur === "USD" ? "300" : "4 mln"}</i> (${b.cur === "USD" ? "dollarda" : "so'mda"})`; kb.text("🤝 Kelishiladi", "wb_skip"); }
    else if (x.step === "months") { t = "<b>Necha oyga?</b>"; grid(kb, MONTHS.map((v) => [`${v} oy`, `wb_v:${v}`]), 4); }
    else if (x.step === "extra") {
      t = "<b>Sotuvchi ishonishi uchun nimangiz bor?</b>\nBir nechtasini belgilash mumkin.";
      Object.entries(EXTRA).forEach(([k, v]) => kb.text(`${b.extra.includes(k) ? "✅ " : ""}${v}`, `wb_v:${k}`).row()); kb.text("➡️ Davom etish", "wb_next");
    } else if (x.step === "region") {
      t = "<b>Qaysi viloyatdan qidiramiz?</b>";
      grid(kb, regions().map((r, i) => [r, `wb_r:${i}`]), 2); if (b.kind === "buy") kb.row().text(`🇺🇿 ${ALL_UZ}`, "wb_r:all");
    } else if (x.step === "phone") {
      t = "<b>Telefon raqamingiz?</b>\nYozing: <i>90 123 45 67</i>. Mashina egalari shu raqamga qo'ng'iroq qiladi.";
      if (x.lastPhone) kb.text(`📞 +${x.lastPhone}`, "wb_ph");
    } else if (x.step === "about") { t = "<b>Qo'shimcha gapingiz bormi?</b>\nMasalan: <i>kraskasi toza bo'lsin, naqd olaman</i>"; kb.text("O'tkazib yuborish", "wb_skip"); }
    else if (x.step === "check") {
      const v = W.validate(b);
      t = v.error ? `⚠️ ${esc(v.error.replace(/<[^>]+>/g, ""))}` : `<b>Tekshirib oling:</b>\n\n${W.caption({ ...v.w, id: "…", status: "active" }).split(/\n#|\n🆔/)[0]}`;
      if (!v.error) kb.text("✅ Adminga yuborish", "wb_ok");
    }
    return { text: head + t, kb: cancelRow(kb, x) };
  }
  async function show(ctx, x, edit) {
    const s = screen(x), opt = { parse_mode: "HTML", reply_markup: s.kb, link_preview_options: { is_disabled: true } };
    if (edit) { try { return await ctx.editMessageText(s.text, opt); } catch (e) { if (/not modified/i.test(e.description || e.message || "")) return; } }
    return ctx.reply(s.text, opt);
  }
  function next(x) { const l = STEPS[x.b.kind]; x.step = l[Math.min(l.indexOf(x.step) + 1, l.length - 1)]; }

  async function start(ctx, kind, edit) {
    if (ctx.chat && ctx.chat.type !== "private") return;
    if (!W.on()) return ctx.reply("🔎 Bu bo'lim hozircha yopiq.");
    if (d.isSubscribed && !(await d.isSubscribed(ctx))) return d.askForSub ? d.askForSub(ctx) : null;
    const kinds = W.kindsOn();
    if (kind && !kinds.includes(kind)) return ctx.reply(`«${KIND[kind].name}» hozircha yopiq.`);
    drafts.delete(ctx.from.id);
    if (!kind && kinds.length === 1) kind = kinds[0];
    if (!kind) {
      const kb = new InlineKeyboard(); kinds.forEach((k) => kb.text(`${KIND[k].e} ${KIND[k].name}`, `wb_k:${k}`).row());
      if (WEBAPP_URL) kb.webApp("📋 Olaman e'lonlari (ilovada)", `${WEBAPP_URL}/#/wanted`);
      const text = "🔎 <b>Mashina olmoqchimisiz?</b>\n\nQanday mashina kerakligini ayting — e'loningiz kanalga chiqadi va mos mashina egalariga bot o'zi xabar beradi.\n\nTurini tanlang:";
      const opt = { parse_mode: "HTML", reply_markup: kb };
      return edit ? ctx.editMessageText(text, opt).catch(() => ctx.reply(text, opt)) : ctx.reply(text, opt);
    }
    if (drafts.size > 5000) for (const [k, v] of drafts) if (Date.now() - v.at > TTL) drafts.delete(k);
    const x = { step: "car", at: Date.now(), brand: null, page: 0, lastPhone: d.lastPhone ? await d.lastPhone(ctx.from.id).catch(() => null) : null,
      b: { kind, any: false, models: [], yearFrom: "", yearTo: "", cur: kind === "buy" ? "USD" : "UZS", budget: "", extra: [], region: "", phone: "", about: "" } };
    drafts.set(ctx.from.id, x);
    return show(ctx, x, edit);
  }

  // ---------- Kirish joylari ----------
  bot.hears(MENU_TEXT, (ctx) => start(ctx));
  bot.command("olaman", (ctx) => start(ctx));
  bot.command("sotib_olaman", (ctx) => start(ctx, "buy"));
  bot.command("ijaraga_olaman", (ctx) => start(ctx, "rent"));
  bot.command("nasiyaga_olaman", (ctx) => start(ctx, "nasiya"));
  bot.callbackQuery("wb_start", async (ctx) => { await ctx.answerCallbackQuery().catch(() => {}); await start(ctx); });
  bot.callbackQuery(/^wb_k:(buy|rent|nasiya)$/, async (ctx) => { await ctx.answerCallbackQuery().catch(() => {}); await start(ctx, ctx.match[1], true); });

  // ---------- Tugmalar ----------
  bot.callbackQuery(/^wb_(x|back|next|any|skip|ph|ok|nop|p|b|m|y|v|r)(?::(.+))?$/, async (ctx) => {
    const a = ctx.match[1], v = ctx.match[2], x = get(ctx.from.id);
    if (a === "nop") return ctx.answerCallbackQuery().catch(() => {});
    if (a === "x") { drafts.delete(ctx.from.id); await ctx.answerCallbackQuery({ text: "Bekor qilindi" }).catch(() => {}); return ctx.editMessageText("❌ Bekor qilindi. Qaytadan: /olaman").catch(() => {}); }
    if (!x) { await ctx.answerCallbackQuery({ text: "Bu forma eskirgan — qaytadan boshlang: /olaman", show_alert: true }).catch(() => {}); return; }
    const b = x.b, S = x.step;
    let alert = null, move = false;
    if (a === "back") { const l = STEPS[b.kind], i = l.indexOf(S); if (i > 0) x.step = l[i - 1]; }
    else if (S === "car") {
      const cur = x.brand != null ? brands().find((z) => z.id === x.brand) : null;
      if (a === "b") { x.brand = Number(v) || null; x.page = 0; }
      else if (a === "p") x.page += v === "+" ? 1 : -1;
      else if (a === "any") { b.any = true; b.models = []; move = true; }
      else if (a === "m" && cur) {
        const m = Number(v) ? cur.models.find((z) => z.id === Number(v)) : null, name = m ? `${cur.name} ${m.name}` : cur.name, i = b.models.indexOf(name);
        if (i >= 0) b.models.splice(i, 1); else if (b.models.length >= 3) alert = "Ko'pi bilan 3 ta"; else { b.models.push(name); b.any = false; }
      } else if (a === "next" && b.models.length) move = true;
    } else if (S === "year" && a === "y") { b.yearFrom = Number(v) || ""; b.yearTo = ""; move = true; }
    else if (S === "trans" && (a === "v" || a === "skip")) { b.trans = a === "v" ? v : ""; move = true; }
    else if (S === "term" && a === "v") { b.term = v; b.budgetPer = v === "month" || v === "long" ? "month" : "day"; move = true; }
    else if (S === "months" && a === "v") { b.months = v; move = true; }
    else if (S === "extra" && a === "v") { const i = b.extra.indexOf(v); if (i >= 0) b.extra.splice(i, 1); else b.extra.push(v); }
    else if (S === "extra" && a === "next") move = true;
    else if (S === "budget" && a === "skip" && !(b.kind === "buy" && b.any)) { b.budget = ""; move = true; }
    else if (["down", "monthly", "about"].includes(S) && a === "skip") { b[S] = ""; move = true; }
    else if (S === "region" && a === "r") { b.region = v === "all" && b.kind === "buy" ? ALL_UZ : regions()[Number(v)] || ""; move = !!b.region; }
    else if (S === "phone" && a === "ph" && x.lastPhone) { b.phone = x.lastPhone; move = true; }
    else if (S === "check" && a === "ok") {
      if (x.busy) return ctx.answerCallbackQuery().catch(() => {});
      x.busy = true;
      const r = await W.apply(ctx.from, b).catch((e) => ({ ok: false, error: "Xatolik, qayta urinib ko'ring.", e: console.error("🔎 olaman (chat):", e.message) }));
      x.busy = false;
      await ctx.answerCallbackQuery(r.ok ? {} : { text: r.error.replace(/<[^>]+>/g, "").slice(0, 190), show_alert: true }).catch(() => {});
      if (!r.ok) return;
      drafts.delete(ctx.from.id);
      if (d.log) d.log(ctx.from, `💬 «${KIND[b.kind].name}» e'loni yubordi (chatda) — S${r.id}`);
      return ctx.editMessageText(`✅ <b>E'loningiz yuborildi!</b> (S${r.id})\n\nAdmin tekshirgach kanalga chiqadi va mos mashina egalariga xabar beramiz.`, { parse_mode: "HTML" }).catch(() => {});
    }
    await ctx.answerCallbackQuery(alert ? { text: alert } : {}).catch(() => {});
    if (move) next(x);
    await show(ctx, x, true);
  });

  // ---------- Yozilgan javoblar ----------
  // Boshqa menyu/buyruq/tugma bosilsa qoralama yopiladi: keyin yozilgan matn bu formaga tushib qolmasin
  bot.use(async (ctx, nextMw) => {
    if (!ctx.from || !drafts.has(ctx.from.id) || (ctx.chat && ctx.chat.type !== "private")) return nextMw();
    if (ctx.callbackQuery) { drafts.delete(ctx.from.id); return nextMw(); } // wb_ tugmalari yuqorida ushlangan
    const msg = ctx.message; if (!msg) return nextMw();
    const x = get(ctx.from.id); if (!x) return nextMw();
    const text = String(msg.text || (msg.contact && msg.contact.phone_number) || "").trim();
    if (!text) return nextMw();
    if (text.startsWith("/") || (d.isMenu && d.isMenu(ctx))) { drafts.delete(ctx.from.id); return nextMw(); }
    const b = x.b; let err = null;
    if (x.step === "car") {
      const list = text.split(/[,;\n]|\s+(?:yoki|ёки|или)\s+/i).map((s) => s.trim().slice(0, 40)).filter(Boolean).slice(0, 3);
      if (!list.length) err = "Mashina nomini yozing.";
      else { b.models = list.map((s) => (d.carName ? d.carName(s) : s)); b.any = false; }
    } else if (x.step === "year") {
      const ys = (text.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
      if (!ys.length) err = "Yilni yozing, masalan: 2019 yoki 2018-2022"; else { b.yearFrom = ys[0]; b.yearTo = ys[1] || ""; }
    } else if (["budget", "down", "monthly"].includes(x.step)) {
      if (!/\d/.test(text)) err = "Summani raqam bilan yozing.";
      else {
        if (x.step === "down") b.cur = /\$|dollar|долл|usd/i.test(text) ? "USD" : "UZS";
        b[x.step] = text;
        // Summani shu yerning o'zida tekshiramiz: qolgan maydonlarga vaqtincha to'g'ri qiymat qo'yiladi
        const v = W.validate({ ...b, term: b.term || "day", months: b.months || 12, region: regions()[0], phone: "998901234567" });
        if (v.error) { err = v.error; b[x.step] = ""; }
      }
    } else if (x.step === "phone") {
      const p = text.replace(/\D/g, ""), ph = p.length === 9 ? "998" + p : p;
      if (!/^998\d{9}$/.test(ph)) err = "Raqam noto'g'ri. Masalan: 90 123 45 67"; else b.phone = ph;
    } else if (x.step === "about") b.about = text.slice(0, 300);
    else err = "Yuqoridagi tugmalardan birini tanlang 👆";
    if (err) return ctx.reply(`⚠️ ${err}`, { parse_mode: "HTML" }).catch(() => {});
    next(x);
    await show(ctx, x, false);
  });
  return { start, drafts, MENU_TEXT };
}
module.exports = { createWantedBot, MENU_TEXT };
