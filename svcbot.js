// =====================================================================
// 🤖 BOTDA «🛠 Avto xizmatlar» — ilovasiz ham ishlaydi (sekin internetda ham):
//   tur tanlanadi → foydalanuvchi hududidagi xizmatlar matn ko'rinishida (nomi, holati, manzili, telefoni, narxi)
//   har biri yonida «📱 Ilovada ochish» (narxlar, bron). Hududni shu yerda tanlash mumkin.
//   Biznes egalari: «➕ Xizmatimni qo'shish», «🏪 Mening xizmatim»; mijozlar: «📅 Mening bronlarim».
//   Admin: auto:services_dir (o'chiq bo'lsa — «bo'lim vaqtincha yopiq»)
// =====================================================================
function createSvcBot(d) {
  const { bot, InlineKeyboard, services: S, WEBAPP_URL } = d;
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const spaced = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const regions = () => (d.regions ? d.regions() : []);
  const app = (hash) => (WEBAPP_URL ? `${WEBAPP_URL}/#${hash}` : null);
  const distLabel = (x) => (!x ? "" : /\bsh\.$|\btumani$/.test(x) ? x : `${x} tumani`);
  const placeName = (pl) => (pl.level === "district" ? distLabel(pl.district) + ", " + pl.region : pl.level === "region" ? pl.region : "Butun O'zbekiston");
  const SHORT = { wash: "Moyka", service: "Servis", tow: "🆘 Evakuator", parts: "Ehtiyot qism", tires: "Shina", diag: "Diagnostika", body: "Kuzov", insure: "Sug'urta", gas: "Gaz", docs: "Hujjat" };

  async function menu(ctx, edit) {
    if (!S.on()) return ctx.reply("🛠 Avto xizmatlar bo'limi vaqtincha yopiq.");
    const r = await S.homeInfo(ctx.from);
    const pl = r.place, kb = new InlineKeyboard();
    let n = 0;
    for (const c of r.cats) {
      kb.text(`${c.id === "tow" ? "" : c.emoji + " "}${SHORT[c.id] || c.name}${c.n ? ` (${c.n})` : ""}`, `sb_c:${c.id}`);
      if (++n % 2 === 0) kb.row();
    }
    if (n % 2) kb.row();
    kb.text(`📍 ${pl.region ? "Hududni o'zgartirish" : "Hududni tanlash"}`, "sb_r").row();
    if (WEBAPP_URL) {
      kb.webApp("📱 Ilovada ochish (narxlar, bron)", app("/services")).row();
      const mine = S.cabOn() ? await S.mine(ctx.from).catch(() => []) : [];
      if (mine.length) kb.webApp(`🏪 Mening xizmatim${mine.length > 1 ? `lar (${mine.length})` : ""}`, app(mine.length > 1 ? "/svc-mine" : `/svc-cab/${mine[0].id}`)).row();
      if (d.book && d.book().on()) { const my = await d.book().mine(ctx.from).catch(() => []); if (my.some((b) => ["pending", "ok", "alt"].includes(b.status))) kb.webApp("📅 Mening bronlarim", app("/svc-bookings")).row(); }
      kb.webApp("➕ Xizmatimni qo'shish (biznes egalari)", app("/svc-add"));
    }
    const text = `🛠 <b>Avto xizmatlar</b> · 📍 ${esc(placeName(pl))}\n\n` +
      (r.total ? `Hududingizda <b>${r.total} ta</b> xizmat bor. Turini tanlang — manzili, telefoni va narxi chiqadi.` : `Bu hududda hali xizmat qo'shilmagan. Boshqa hududni tanlang yoki o'zingiz qo'shiling.`) +
      (pl.region ? "" : "\n\n<i>📍 Hududingizni tanlasangiz — yaqiningizdagilarni ko'rsatamiz.</i>");
    const opt = { parse_mode: "HTML", reply_markup: kb };
    return edit ? ctx.editMessageText(text, opt).catch(() => ctx.reply(text, opt)) : ctx.reply(text, opt);
  }

  bot.hears("🛠 Avto xizmatlar", async (ctx) => {
    if (d.isSubscribed && !(await d.isSubscribed(ctx))) return d.askForSub ? d.askForSub(ctx) : null;
    await menu(ctx, false);
  });
  bot.command("xizmatlar", (ctx) => menu(ctx, false));
  bot.callbackQuery("sb_menu", async (ctx) => { await ctx.answerCallbackQuery().catch(() => {}); await menu(ctx, true); });

  // Tur bo'yicha ro'yxat (matnda — internet sekin bo'lsa ham o'qiladi)
  bot.callbackQuery(/^sb_c:(\w+)$/, async (ctx) => {
    await ctx.answerCallbackQuery().catch(() => {});
    if (!S.on()) return;
    const cat = ctx.match[1], c = S.CATS.find((x) => x.id === cat); if (!c) return;
    const r = await S.homeInfo(ctx.from), pl = r.place;
    let items = await S.list({ cat, region: pl.level !== "all" ? pl.region : "", district: pl.level === "district" ? pl.district : "" });
    let wider = false;
    if (!items.length && pl.level === "district") { items = await S.list({ cat, region: pl.region }); wider = true; }
    const kb = new InlineKeyboard();
    let text = `${c.emoji} <b>${esc(c.name)}</b> · 📍 ${esc(wider ? pl.region : placeName(pl))}\n`;
    if (!items.length) text += `\nBu hududda hali yo'q.${WEBAPP_URL ? " Boshqa hududni tanlang yoki shu sohada ishlasangiz — qo'shiling." : ""}`;
    items.slice(0, 10).forEach((it, i) => {
      const where = [it.district ? distLabel(it.district) : it.region, it.address].filter(Boolean).join(", ");
      text += `\n<b>${i + 1}. ${esc(it.name)}</b>${it.partner ? " ⭐️" : ""}\n` +
        `${it.open ? "🟢 Ochiq" : "🔴 Yopiq"}${it.hours ? " · " + esc(it.hours) : ""}${it.open && it.queue >= 0 ? ` · navbat: ${it.queue}` : ""}\n` +
        (where ? `📍 ${esc(where)}\n` : "") + `📞 ${esc(it.phone)}${it.minPrice ? ` · 💰 ${spaced(it.minPrice)} so'mdan` : ""}\n`;
      if (WEBAPP_URL) kb.webApp(`${i + 1}. ${it.name}`.slice(0, 60), app(`/svc-item/${it.id}`)).row();
    });
    if (items.length > 10) text += `\n… va yana ${items.length - 10} ta — ilovada.`;
    if (WEBAPP_URL && items.length) text += `\n<i>Narxlar ro'yxati va joy band qilish — tugmani bosing 👇</i>`;
    kb.text("🔙 Orqaga", "sb_menu").text("📍 Hudud", "sb_r");
    await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } }).catch(() => {});
  });

  // 📍 Hudud tanlash: viloyat → tuman
  bot.callbackQuery("sb_r", async (ctx) => {
    await ctx.answerCallbackQuery().catch(() => {});
    const kb = new InlineKeyboard();
    regions().forEach((x, i) => { kb.text(x, `sb_rg:${i}`); if (i % 2 === 1) kb.row(); });
    kb.row().text("🔙 Orqaga", "sb_menu");
    await ctx.editMessageText("📍 <b>Viloyatingizni tanlang</b>", { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });
  bot.callbackQuery(/^sb_rg:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery().catch(() => {});
    const ri = Number(ctx.match[1]), region = regions()[ri]; if (!region) return;
    const list = d.DIST ? d.DIST.list(region) : [];
    if (!list.length) { await S.setHome(ctx.from, { region }); return menu(ctx, true); }
    const kb = new InlineKeyboard().text("🌐 Butun viloyat", `sb_ds:${ri}:-`).row();
    list.forEach((x, i) => { kb.text(x, `sb_ds:${ri}:${i}`); if (i % 3 === 2) kb.row(); });
    kb.row().text("🔙 Orqaga", "sb_r");
    await ctx.editMessageText(`📍 <b>${esc(region)}</b> — tuman yoki shaharni tanlang`, { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });
  bot.callbackQuery(/^sb_ds:(\d+):(-|\d+)$/, async (ctx) => {
    const region = regions()[Number(ctx.match[1])]; if (!region) return ctx.answerCallbackQuery().catch(() => {});
    const list = d.DIST ? d.DIST.list(region) : [];
    const district = ctx.match[2] === "-" ? null : list[Number(ctx.match[2])] || null;
    await S.setHome(ctx.from, { region, district });
    await ctx.answerCallbackQuery({ text: `📍 ${district ? distLabel(district) : region} saqlandi` }).catch(() => {});
    await menu(ctx, true);
  });
  return { menu };
}
module.exports = { createSvcBot };
