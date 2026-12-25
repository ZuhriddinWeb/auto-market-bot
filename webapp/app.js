/* Avto Bozor — Telegram Mini App
 * Botdagi barcha foydalanuvchi bo'limlari: Bozor (qidiruv), E'lon berish, Mening e'lonlarim,
 * Saqlanganlar, Obunalar, Baholash, Kredit kalkulyatori, Referal, Avtosalon, Salon reklamasi.
 * Har bir amal serverda bot bilan bir xil funksiyani chaqiradi (index.js).
 */
(function () {
  "use strict";
  var tg = window.Telegram && window.Telegram.WebApp;
  var inTelegram = !!(tg && tg.initData);
  // 📱 Android ilova (Capacitor): User-Agent'da «ArzonidaApp» bo'ladi; kirish — «Telegram orqali kirish» kaliti bilan
  var isNativeApp = /ArzonidaApp/.test(navigator.userAgent || "") && !inTelegram;
  var appToken = null;
  try { appToken = isNativeApp ? localStorage.getItem("appToken") : null; } catch (e) {}
  function authHeaders(extra) {
    var o = { "X-Telegram-Init-Data": tg && tg.initData ? tg.initData : "" };
    if (appToken) o.Authorization = "Bearer " + appToken;
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }
  var app = document.getElementById("app");
  var tabbar = document.getElementById("tabbar");

  // Mavzu: o'zimizning ranglar (yorug' / qorong'i — Telegramdagi tanlovga qarab)
  // 🎨 Dizayn: «v1» — klassik, «v2» — yangi (admin: Mavzu). Oxirgi tanlov eslab qolinadi — ochilishda «sakramasin»
  var uiMode = "v1";
  try { uiMode = localStorage.getItem("ab_ui") === "v2" ? "v2" : "v1"; } catch (e) {}
  document.documentElement.setAttribute("data-ui", uiMode);
  var headerBlue = false; // v2: bosh sahifaning ko'k tepasi
  function setUi(mode) {
    uiMode = mode === "v2" ? "v2" : "v1";
    document.documentElement.setAttribute("data-ui", uiMode);
    try { localStorage.setItem("ab_ui", uiMode); } catch (e) {}
    applyTheme();
  }
  function setHeaderBlue(on) { on = !!on && uiMode === "v2"; if (on === headerBlue) return; headerBlue = on; applyTheme(); }
  function applyTheme() {
    var dark = tg && tg.colorScheme ? tg.colorScheme === "dark" : !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    if (!tg) return;
    var v2 = uiMode === "v2";
    var bg = v2 ? (dark ? "#0a111c" : "#f3f5f9") : dark ? "#0b1119" : "#edf0f4", surface = dark ? (v2 ? "#141c2a" : "#151d29") : "#ffffff";
    var head = v2 && headerBlue ? (dark ? "#0b2350" : "#0f3577") : bg;
    try { tg.setHeaderColor(head); } catch (e) { try { tg.setHeaderColor("secondary_bg_color"); } catch (e2) {} }
    try { tg.setBackgroundColor(bg); } catch (e) {}
    try { if (tg.setBottomBarColor) tg.setBottomBarColor(surface); } catch (e) {}
  }
  applyTheme();
  if (tg) {
    tg.ready();
    tg.expand();
    try { if (tg.onEvent) tg.onEvent("themeChanged", applyTheme); } catch (e) {}
  }
  function brandColor() { return (getComputedStyle(document.documentElement).getPropertyValue("--brand") || "#1667d9").trim(); }

  // =====================================================================
  // Yordamchilar
  // =====================================================================
  // 🪟 Windows'dagi Telegram'da 🟢 (yashil doira) shrifti yo'q — bo'sh katak chiqadi. U yerda ✅ bilan almashtiramiz.
  var NO_GREEN = /Windows/i.test(navigator.userAgent || "");
  function tf(t) { return NO_GREEN && typeof t === "string" && t.indexOf("🟢") >= 0 ? t.replace(/🟢/g, "✅") : t; }
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = tf(v);
      else if (k === "html") el.innerHTML = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, "");
      else if (v !== false && v != null) el.setAttribute(k, v);
    });
    (children || []).forEach(function (c) { if (c != null && c !== false) el.appendChild(typeof c === "string" ? document.createTextNode(tf(c)) : c); });
    return el;
  }
  var ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    bell: '<path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    send: '<path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M12 9v11M4 13h16M12 9c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z"/>',
    building: '<path d="M4 21V5l8-2v18M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
    megaphone: '<path d="M4 10v4h3l8 4V6L7 10z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    share: '<path d="M12 4v11M7 9l5-5 5 5"/><path d="M5 14v5h14v-5"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>',
    gear: '<circle cx="6" cy="6" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><path d="M6 8v8M12 8v8M18 8v4H6"/>',
    fuel: '<path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M4 20h11M8 8h3"/><path d="M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    shield: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/>',
    car: '<path d="M5 16v-4l2-5h10l2 5v4"/><path d="M3 16h18v3H3z"/><path d="M5 12h14"/>',
    play: '<path d="M8 5.5v13l11-6.5z"/>',
    pin: '<path d="M12 21s-6-5.5-6-11a6 6 0 1 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.5"/>',
  };
  function icon(name, filled) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("fill", filled ? "currentColor" : "none");
    s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "2");
    s.setAttribute("stroke-linecap", "round");
    s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = ICONS[name] || "";
    return s;
  }
  function haptic(kind) {
    try {
      if (!tg || !tg.HapticFeedback) return;
      if (kind === "select") tg.HapticFeedback.selectionChanged();
      else tg.HapticFeedback.notificationOccurred(kind);
    } catch (e) {}
  }
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2800);
  }
  function digits(s) { return String(s == null ? "" : s).replace(/\D/g, ""); }
  function fmtNum(s) { var d = digits(s); return d ? Number(d).toLocaleString("en-US").replace(/,/g, " ") : ""; }
  function fmtPrice(s) { var n = fmtNum(s); return n ? n + " $" : ""; }
  // 💱 So'mda narx: «127 mln so'm», «950 ming so'm»; to'liq — «127 000 000 so'm»
  function fmtUzs(n, short) {
    n = Math.round(Number(n) || 0); if (!n) return "";
    if (!short) return fmtNum(n) + " so'm";
    if (n >= 1e9) return String(Math.round(n / 1e7) / 100).replace(".", ",") + " mlrd so'm";
    if (n >= 1e6) return String(Math.round(n / 1e5) / 10).replace(".", ",") + " mln so'm";
    if (n >= 1e3) return fmtNum(Math.round(n / 1e3)) + " ming so'm";
    return fmtNum(n) + " so'm";
  }
  // E'lon narxi: so'mda kiritilgan bo'lsa — so'm (asosiy), aks holda $
  // 🖼 Rasm vaqtincha yuklanmasa (server 503 — tarmoq uzilishi) — 1.5 soniyadan keyin bir marta qayta so'raladi
  document.addEventListener("error", function (e) {
    var im = e.target;
    if (!im || im.tagName !== "IMG" || !/\/api\/photo\//.test(im.src)) return;
    if (im.dataset.rt) { im.dataset.rt = "2"; return; } // ikkinchi marta ham bo'lmadi — taslim
    im.dataset.rt = "1";
    var src = im.src;
    setTimeout(function () { im.src = src + (src.indexOf("?") > -1 ? "&" : "?") + "r=1"; }, 1500 + Math.random() * 1000);
  }, true);
  function adPrice(it) { if (it && it.rent && it.rent.short) return it.rent.short; return it && it.priceUzs ? fmtUzs(it.priceUzs, true) : fmtPrice(it && it.price); }
  // 🔑 Ijara
  function rentOn() { return !!(catalog && catalog.rent && catalog.rent.on); }
  var RENT_PER = { day: ["kun", "Kunlik"], hour: ["soat", "Soatlik"], shift: ["smena", "Smena"], trip: ["reys", "Reys"], week: ["hafta", "Haftalik"], month: ["oy", "Oylik"] };
  function rentMoney(n, cur, short) { return cur === "USD" ? fmtNum(n) + " $" : fmtUzs(n, short); }
  // n kunlik eng arzon hisob (serverdagi rent.calcCost bilan bir xil)
  function rentCalc(r, n) {
    if (!r || !r.prices) return null;
    var p = r.prices, o = [];
    if (p.day) o.push(p.day * n);
    if (p.week) o.push(Math.ceil(n / 7) * p.week, Math.floor(n / 7) * p.week + (n % 7) * (p.day || p.week / 7));
    if (p.month) o.push(Math.ceil(n / 30) * p.month, Math.floor(n / 30) * p.month + (n % 30) * (p.day || p.month / 30));
    if (p.shift && !p.day) o.push(p.shift * n);
    o = o.filter(function (x) { return x > 0; });
    return o.length ? Math.round(Math.min.apply(null, o)) : null;
  }
  function fxRate() { return (catalog && catalog.fx && catalog.fx.rate) || 0; }
  function fmtKm(p) {
    if (p === "Salon") return "Yangi, 0 km";
    var t = String(p == null ? "" : p).trim();
    if (t && !/^\d/.test(t)) return t; // admin qo'shgan variant, masalan «Noma'lum»
    return fmtNum(p) ? fmtNum(p) + " km" : "";
  }
  // Telefon: 12 raqam (998 bilan) bo'lsa — faqat bitta 998 olinadi; aks holda yozilgani qoladi
  function phone9(raw) {
    var d = digits(raw);
    if (d.length > 12) d = d.slice(-12);
    if (d.length === 12 && d.indexOf("998") === 0) d = d.slice(3);
    return d;
  }
  function fmtPhone(raw) {
    var d = phone9(raw);
    if (d.length > 9) d = d.slice(-9);
    if (!d) return "";
    return "+998 " + [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");
  }
  function openLink(url) {
    if (!url) return;
    if (isNativeApp) { location.href = url; return; } // ilova tashqi havolalarni Telegram / brauzerda ochadi
    if (tg && /^https:\/\/t\.me\//.test(url) && tg.openTelegramLink) tg.openTelegramLink(url);
    else if (tg && tg.openLink) tg.openLink(url);
    else window.open(url, "_blank");
  }
  function copyText(text, okMsg) {
    function done() { toast(okMsg || "Nusxa olindi"); haptic("success"); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
    function fallback() {
      var ta = h("textarea", { style: "position:fixed;opacity:0" }); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { toast("Nusxa olib bo'lmadi"); }
      ta.remove();
    }
  }
  // Tasdiqlash oynasi: Promise qaytaradi; ikkinchi argument (cb) berilsa — «Ha» bosilganda chaqiriladi
  function confirmBox(text, cb) {
    var p = new Promise(function (resolve) {
      if (tg && tg.showConfirm && inTelegram) { try { tg.showConfirm(text, function (ok) { resolve(!!ok); }); return; } catch (e) {} }
      resolve(window.confirm(text));
    });
    if (typeof cb === "function") p.then(function (ok) { if (ok) cb(); });
    return p;
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = authHeaders();
    var body;
    if (opts.json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(opts.json); }
    return fetch(path, { method: opts.method || (opts.json !== undefined ? "POST" : "GET"), headers: headers, body: body })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: "Server javobi noto'g'ri." }; }); })
      .catch(function () { return { ok: false, error: "Internet aloqasini tekshiring va qayta urinib ko'ring." }; })
      .then(function (j) {
        if (j && j.ok === false && j.maintenance === true) showMaintenance(j);
        if (j && j.ok === false && j.code === "auth" && isNativeApp && appToken) { appToken = null; try { localStorage.removeItem("appToken"); } catch (e) {} setTimeout(boot, 0); }
        return j;
      });
  }
  // ⚡ Oldindan yuklash: ilova ochilayotganda (katalog va profil bilan bir vaqtda) bosh sahifa e'lonlari ham so'raladi —
  //   sekin internetda bitta to'liq «so'rov–javob» aylanishi tejaladi. Faqat aynan shu manzil so'ralsa ishlatiladi.
  var prefetched = {};
  function apiPre(path) {
    var p = prefetched[path];
    if (p) { delete prefetched[path]; return p; }
    return api(path);
  }
  function prefetch(path) { if (!prefetched[path]) prefetched[path] = api(path); }
  // 🛠 Texnik ishlar: ilova ishlayotgan paytda yoqilsa ham shu ekran chiqadi
  var maintMode = null;
  function showMaintenance(j) {
    maintMode = j || maintMode || {};
    if (typeof gate !== "function") return;
    gate("🛠 Texnik ishlar olib borilmoqda", maintMode.error || "Bot va ilova vaqtincha ishlamaydi. Tez orada qayta ochiladi.", [
      h("button", { type: "button", class: "btn", text: "Qayta tekshirish", onclick: function () { maintMode = null; boot(); } }),
      maintMode.channelUrl ? h("button", { type: "button", class: "btn ghost", text: "Kanalni ochish", onclick: function () { openLink(maintMode.channelUrl); } }) : null,
    ].filter(Boolean));
  }
  // Admin uchun log: faqat serverga bosilgan tugma haqida qisqa belgi yuboriladi (javob kutilmaydi)
  function logEvent(event, data) {
    try {
      fetch("/api/track", {
        method: "POST", keepalive: true,
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(Object.assign({ event: event }, data || {})),
      }).catch(function () {});
    } catch (e) {}
  }
  function upload(kind, blob, onProgress) {
    return new Promise(function (resolve) {
      var xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/upload?kind=" + kind);
      var ah = authHeaders(); for (var hk in ah) xhr.setRequestHeader(hk, ah[hk]);
      xhr.setRequestHeader("Content-Type", blob.type || (kind === "photo" ? "image/jpeg" : "video/mp4"));
      xhr.upload.onprogress = function (e) { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
      xhr.onload = function () { try { resolve(JSON.parse(xhr.responseText)); } catch (e) { resolve({ ok: false, error: "Yuklab bo'lmadi." }); } };
      xhr.onerror = function () { resolve({ ok: false, error: "Internet aloqasi uzildi." }); };
      xhr.send(blob);
    });
  }
  // Rasmni telefonda kichraytiramiz (1600px, JPEG) — mobil internetda tez yuklanadi
  function compressImage(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, hgt = img.naturalHeight;
        var scale = Math.min(1, max / Math.max(w, hgt));
        var c = document.createElement("canvas");
        c.width = Math.round(w * scale); c.height = Math.round(hgt * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { resolve(b || file); }, "image/jpeg", 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  // =====================================================================
  // Telegram asosiy tugmasi (pastdagi ko'k tugma) va orqaga tugmasi
  // =====================================================================
  var mainHandler = null, mainText = "";
  function setMain(text, handler) {
    mainText = text || "";
    if (inTelegram && tg.MainButton) {
      if (mainHandler) tg.MainButton.offClick(mainHandler);
      mainHandler = handler || null;
      if (handler) {
        try { tg.MainButton.hideProgress(); } catch (e) {}
        tg.MainButton.setParams({ text: text, is_visible: true, is_active: true, color: brandColor(), text_color: "#ffffff" });
        tg.MainButton.onClick(handler);
      } else tg.MainButton.hide();
    } else {
      var old = document.getElementById("fallback-main"); if (old) old.remove();
      mainHandler = handler || null;
      if (handler) document.body.appendChild(h("button", { id: "fallback-main", class: "btn fallback-main", type: "button", text: text, onclick: handler }));
    }
  }
  function mainBusy(on, text) {
    if (inTelegram && tg.MainButton) {
      if (on) { tg.MainButton.showProgress(false); tg.MainButton.disable(); tg.MainButton.setText(text || "Yuborilmoqda..."); }
      else { tg.MainButton.hideProgress(); tg.MainButton.enable(); tg.MainButton.setText(mainText); }
    } else {
      var b = document.getElementById("fallback-main");
      if (b) { b.disabled = on; b.textContent = on ? (text || "Yuborilmoqda...") : mainText; }
    }
  }
  var currentParent = "/";
  var navDepth = 0;
  function go(path) { navDepth++; location.hash = path; }
  function replaceTo(path) { location.replace("#" + path); }
  function back() { if (navDepth > 0) { navDepth--; history.back(); } else replaceTo(currentParent || "/"); }
  if (inTelegram && tg.BackButton) tg.BackButton.onClick(back);

  var closingConfirm = false;
  function setClosingConfirm(on) {
    if (!tg || !tg.isVersionAtLeast || !tg.isVersionAtLeast("6.2") || closingConfirm === on) return;
    closingConfirm = on;
    try { on ? tg.enableClosingConfirmation() : tg.disableClosingConfirmation(); } catch (e) {}
  }

  // =====================================================================
  // Pastdan chiquvchi oyna
  // =====================================================================
  var sheetEl = null;
  function closeSheet() { if (sheetEl) { sheetEl.remove(); sheetEl = null; } }
  function openSheet(title, children) {
    closeSheet();
    var sheet = h("div", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": title }, [h("div", { class: "grab" }), h("h2", { text: title })].concat(children));
    sheetEl = h("div", { class: "sheet-back", onclick: function (e) { if (e.target === sheetEl) closeSheet(); } }, [sheet]);
    document.body.appendChild(sheetEl);
    var first = sheet.querySelector("input, select, textarea");
    if (first) setTimeout(function () { first.focus(); }, 60);
    return closeSheet;
  }

  // =====================================================================
  // Umumiy holat
  // =====================================================================
  var catalog = null, me = null;
  function brandById(id) { return catalog.brands.find(function (b) { return b.id === Number(id); }) || null; }
  function modelById(id) {
    for (var i = 0; i < catalog.brands.length; i++) {
      var m = catalog.brands[i].models.find(function (x) { return x.id === Number(id); });
      if (m) return { id: m.id, name: m.name, brand: catalog.brands[i], category: m.category || "car" };
    }
    return null;
  }
  function refreshMe() { return api("/api/me").then(function (m) { if (m.ok) me = m; return m; }); }

  // ---------- Kichik UI qismlari ----------
  function field(refs, key, label, body, help) {
    var f = h("div", { class: "field", "data-field": key }, [
      label ? h("span", { class: "label", id: "lbl-" + key, text: label }) : null,
      body,
      help ? h("p", { class: "help", text: help }) : null,
      h("p", { class: "error", id: "err-" + key }),
    ]);
    refs["f_" + key] = f;
    return f;
  }
  // 💱 Bir xil ko'rinish: sarlavha chapda, valyuta tugmasi o'ngda (sotuv, nasiya, ijara — hammasida bir xil)
  function labelRow(text, sw, id) { return h("div", { class: "label-row" }, [h("span", { class: "label", id: id || null, text: text }), sw]); }
  function setError(refs, key, msg) {
    var f = refs["f_" + key];
    if (!f) return;
    f.classList.toggle("invalid", !!msg);
    var e = f.querySelector(".error");
    if (e) e.textContent = msg || "";
  }
  // opts.collapse = N — uzun ro'yxatda dastlab N tasi (+ tanlangani) ko'rinadi, qolgani «Yana N ta» ortida
  function chipGroup(labelId, items, isActive, onPick, opts) {
    opts = opts || {};
    var expanded = false;
    var wrap = h("div", { class: "chips" + (opts.scroll ? " scroll" : ""), role: "group", "aria-labelledby": labelId, "aria-label": opts.ariaLabel || null });
    function chip(it) {
      return h("button", {
        type: "button", class: "chip" + (it.dashed ? " dashed" : "") + (opts.onSection ? " on-section" : ""), "aria-pressed": isActive(it) ? "true" : "false",
        onclick: function () { onPick(it); haptic("select"); render(); },
      }, [it.name]);
    }
    function render() {
      wrap.innerHTML = "";
      var list = items();
      var limit = opts.collapse && !expanded && list.length > opts.collapse + 2 ? opts.collapse : 0;
      var hidden = 0, moreAdded = false;
      function addMore() {
        if (moreAdded || !hidden) return;
        moreAdded = true;
        wrap.appendChild(h("button", { type: "button", class: "chip chip-more", "aria-expanded": "false", onclick: function () { expanded = true; render(); } }, ["Yana " + hidden + " ta"]));
      }
      if (limit) hidden = list.filter(function (it, i) { return i >= limit && !it.dashed && !isActive(it); }).length;
      list.forEach(function (it, i) {
        if (limit && i >= limit && !it.dashed && !isActive(it)) return;
        if (limit && it.dashed) addMore(); // «Yana N ta» — «Boshqa» dan oldin
        wrap.appendChild(chip(it));
      });
      if (limit) addMore();
    }
    render();
    wrap.rerender = render;
    return wrap;
  }
  function textInput(state, key, attrs, onChange) {
    var el = h("input", Object.assign({ class: "input", id: "in-" + key, "aria-labelledby": "lbl-" + key }, attrs));
    el.value = state[key] == null ? "" : state[key];
    el.addEventListener("input", function () { state[key] = el.value; if (onChange) onChange(el.value); });
    return el;
  }
  function textArea(state, key, attrs, onChange) {
    var el = h("textarea", Object.assign({ class: "input", id: "in-" + key, "aria-labelledby": "lbl-" + key }, attrs));
    el.value = state[key] || "";
    el.addEventListener("input", function () { state[key] = el.value; if (onChange) onChange(el.value); });
    return el;
  }
  function selectBox(state, key, options, placeholder, onChange) {
    var el = h("select", { class: "input", id: "in-" + key, "aria-labelledby": "lbl-" + key }, [h("option", { value: "", text: placeholder || "Tanlang" })]);
    options.forEach(function (o) { var v = typeof o === "object" ? o : { value: o, text: o }; el.appendChild(h("option", { value: String(v.value), text: v.text })); });
    el.value = state[key] == null ? "" : String(state[key]);
    el.addEventListener("change", function () { state[key] = el.value; if (onChange) onChange(el.value); });
    return el;
  }
  // 🏘 Tumanlar: viloyatga bog'liq ro'yxat (admin «Tuman tanlash» ni yoqqan bo'lsa)
  function distList(region) { return (catalog && catalog.districts && region && catalog.districts[region]) || []; }
  function distLabel(d) { return !d ? "" : /\bsh\.$|\btumani$/.test(d) ? d : d + " tumani"; }
  function placeText(region, d) { return [region, distLabel(d)].filter(Boolean).join(", "); }
  // Viloyat tanlanganda tuman maydoni to'ldiriladi; viloyat yo'q yoki ro'yxat bo'sh bo'lsa — yashiriladi
  function districtField(state, placeholder, onChange) {
    var sel = h("select", { class: "input", id: "in-district", "aria-labelledby": "lbl-district" });
    var wrap = h("div", { class: "field dist-field" }, [h("span", { class: "label", id: "lbl-district", text: "Tuman / shahar" }), sel]);
    function fill() {
      var l = distList(state.region);
      sel.innerHTML = ""; sel.appendChild(h("option", { value: "", text: placeholder }));
      l.forEach(function (d) { sel.appendChild(h("option", { value: d, text: distLabel(d) })); });
      if (state.district && l.indexOf(state.district) < 0) state.district = "";
      sel.value = state.district || "";
      wrap.hidden = !l.length;
    }
    sel.addEventListener("change", function () { state.district = sel.value; if (onChange) onChange(sel.value); });
    fill();
    return { el: wrap, refresh: fill };
  }
  function switchRow(state, key, title, sub, onChange) {
    var cb = h("input", { type: "checkbox", role: "switch", "aria-label": title });
    cb.checked = !!state[key];
    cb.addEventListener("change", function () { state[key] = cb.checked; haptic("select"); if (onChange) onChange(cb.checked); });
    return h("label", { class: "switch-row" }, [
      h("span", null, [h("span", { class: "txt", text: title }), sub ? h("span", { class: "sub", text: sub }) : null]),
      h("span", { class: "switch" }, [cb, h("span", { class: "track" })]),
    ]);
  }
  function yearOptions() { var out = []; for (var y = catalog.years.max; y >= catalog.years.min; y--) out.push(String(y)); return out; }
  function listItem(o) {
    return h("button", { type: "button", class: "item" + (o.danger ? " danger" : ""), onclick: o.onclick, disabled: o.disabled || false }, [
      o.icon ? h("span", { class: "ico", style: "--ico:" + (o.color || "var(--brand)") + ";background:" + (o.color || "var(--brand)") }, [icon(o.icon)]) : null,
      h("span", { class: "body" }, [h("span", { class: "t", text: o.title }), o.sub ? h("span", { class: "s", text: o.sub }) : null]),
      o.end ? h("span", { class: "end", text: o.end }) : null,
      o.chev === false ? null : h("span", { class: "chev" }, [icon("chev")]),
    ]);
  }
  function emptyState(title, text, btnText, onBtn, iconName) {
    return h("div", { class: "empty" }, [h("span", { class: "em-ico" }, [icon(iconName || "search")]), h("b", { text: title }), text, btnText ? h("button", { type: "button", class: "btn", text: btnText, onclick: onBtn }) : null]);
  }
  function messageScreen(title, text, actions, stamp) {
    return h("div", { class: "screen" }, [stamp ? h("span", { class: "stamp", text: stamp }) : null, h("h1", { text: title }), text ? h("p", { text: text }) : null].concat(actions || []));
  }
  function skeleton() { return h("div", { class: "skeleton", "aria-hidden": "true" }); }
  function skeletonCards(n) { return h("div", { class: "skeleton-cards", "aria-hidden": "true" }, Array.apply(null, Array(n || 4)).map(function () { return h("div", { class: "sk" }); })); }

  // Viloyat — O'zbekiston davlat raqami uslubida: [60 | Andijon]
  var REGION_CODES = { "Toshkent sh.": "01", "Toshkent vil.": "10", "Sirdaryo": "20", "Jizzax": "25", "Samarqand": "30", "Farg'ona": "40", "Namangan": "50", "Andijon": "60", "Qashqadaryo": "70", "Surxondaryo": "75", "Buxoro": "80", "Navoiy": "85", "Xorazm": "90", "Qoraqalpog'iston": "95" };
  function plate(region, large) {
    if (!region) return null;
    var code = REGION_CODES[region];
    return h("span", { class: "plate" + (large ? " lg" : ""), title: "Viloyat: " + region }, [code ? h("b", { text: code }) : null, h("span", { text: region }), large ? h("i", { text: "UZ" }) : null]);
  }
  function vipDays() { return (me && me.vip && me.vip.days) || 7; }
  // Pullik statuslar (🚨 Shoshilinch, ⬆️ TOP, 🌟 VIP, 💎 Premium) — narx/muddat serverdan (admin panel)
  function promoList() {
    if (me && Array.isArray(me.promos)) return me.promos; // admin o'chirgan statuslar ro'yxatda bo'lmaydi
    return [{ kind: "vip", title: "🌟 VIP", perks: ["Kanal tepasiga qadaladi", "Ilovada birinchi chiqadi"], price: me.vip.price, days: vipDays() }];
  }
  function promoInfo(kind) { return promoList().find(function (p) { return p.kind === kind; }) || promoList()[0]; }
  function fmtDateTime(iso) {
    var d = new Date(iso); if (isNaN(d)) return "";
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return p(d.getDate()) + "." + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function relDay(iso) {
    var t = Date.parse(iso || "");
    if (!t) return "";
    var d = Math.floor((Date.now() - t) / 86400000);
    if (d <= 0) return "Bugun";
    if (d === 1) return "Kecha";
    if (d < 30) return d + " kun oldin";
    var mo = Math.floor(d / 30);
    return mo < 12 ? mo + " oy oldin" : "1 yildan ko'proq oldin";
  }

  // Kartochka (bozor, saqlanganlar)
  // Kartadagi belgilar (chap yuqori burchak): status + bepul belgilar, ko'pi bilan 2 ta
  // Karta ustidagi belgilar: tepada — status (bitta), pastda chapda — narx afzalligi (yashil)
  function cardTags(it) {
    var t = null;
    if (it.isPremium) t = h("span", { class: "tag tag-premium", text: "💎 Premium" });
    else if (it.isVip) t = h("span", { class: "tag tag-vip", text: "★ VIP" });
    else if (it.isUrgent) t = h("span", { class: "tag tag-urgent", text: "🚨 Shoshilinch" });
    else if (it.isNew) t = h("span", { class: "tag tag-new", text: "🆕 Yangi" });
    var r = it.deal === "rent" ? h("span", { class: "tag tag-rent", text: "🔑 IJARA" }) : it.nas ? h("span", { class: "tag tag-nas", text: "💳 NASIYA" }) : it.inspected ? h("span", { class: "tag tag-insp", text: "🔍 Tekshirilgan" }) : null;
    return t || r ? h("div", { class: "tags" }, [r, t]) : null;
  }
  function dealTag(it) {
    if (it.status === "sold") return null;
    if (it.rent) return h("span", { class: "deal-tag rent-st " + (it.rent.status === "busy" ? "busy" : "free"), text: it.rent.status === "busy" ? "● Band" : "● Bo'sh" });
    if (it.badge && it.badge.type === "cheap") return h("span", { class: "deal-tag", title: "Bozor narxidan " + it.badge.pct + "% arzon", text: "−" + it.badge.pct + "% bozordan" });
    if (it.priceDrop) return h("span", { class: "deal-tag drop", text: "📉 −" + it.priceDrop.pct + "%" });
    return null;
  }
  function isNewSince(it) {
    return !!(me && me.newSince && it.createdAt && new Date(it.createdAt).getTime() > new Date(me.newSince.since).getTime() && it.status === "active");
  }
  // 🚚 / 🚜 toifalar
  var CAT_UI = { car: { e: "🚗", t: "Yengil" }, truck: { e: "🚚", t: "Yuk" }, special: { e: "🚜", t: "Maxsus" } };
  function catsOn() { return !!(catalog && catalog.catsOn); }
  function brandsFor(cat) {
    if (!cat) return catalog.brands;
    return catalog.brands.map(function (b) { return { id: b.id, name: b.name, models: b.models.filter(function (m) { return (m.category || "car") === cat; }) }; }).filter(function (b) { return b.models.length; });
  }
  function cardMeta(it) {
    var c = it.category || "car";
    var mil = c === "special" ? (it.hours != null ? fmtNum(it.hours) + " m/s" : "") : fmtKm(it.probeg);
    return [c !== "car" ? CAT_UI[c].e + " " + it.year : it.year, mil, c === "truck" && it.capacity ? String(it.capacity).replace(".", ",") + " t" : it.trans].filter(Boolean).join(" · ");
  }
  function adCard(it, onFavChange, mini) {
    var heart = h("button", { type: "button", class: "heart", "aria-label": "Saqlash", "aria-pressed": it.isFav ? "true" : "false" }, [icon("heart", it.isFav)]);
    heart.addEventListener("click", function (e) {
      e.stopPropagation();
      var on = !it.isFav;
      it.isFav = on;
      heart.setAttribute("aria-pressed", on ? "true" : "false");
      heart.innerHTML = ""; heart.appendChild(icon("heart", on));
      haptic("select");
      api("/api/favorites/" + it.id, { json: { on: on } }).then(function (r) {
        if (!r.ok) { it.isFav = !on; toast(r.error || "Saqlab bo'lmadi"); heart.setAttribute("aria-pressed", it.isFav ? "true" : "false"); heart.innerHTML = ""; heart.appendChild(icon("heart", it.isFav)); return; }
        toast(on ? "Saqlandi. Narxi tushsa, bot xabar beradi." : "Saqlanganlardan olib tashlandi");
        if (onFavChange) onFavChange(it, on);
      });
    });
    var ph = h("div", { class: "ph" }, [
      it.photo ? h("img", { src: it.photo, alt: it.title, loading: "lazy", decoding: "async", onerror: function () { if (this.dataset.rt === "2") this.remove(); } }) : null,
      it.photo ? null : h("span", { class: "ph-empty" }, [icon("camera")]),
      cardTags(it),
      isNewSince(it) ? h("span", { class: "new-dot", title: "Oxirgi kirganingizdan keyin qo'shilgan" }) : null,
      dealTag(it),
      it.photosCount > 1 ? h("span", { class: "cnt", "aria-label": it.photosCount + " ta rasm" }, [icon("camera"), String(it.photosCount)]) : null,
      it.status === "sold" ? h("div", { class: "sold-veil" }, [h("span", { text: "SOTILDI" })]) : null,
      it.status === "active" ? heart : null,
    ]);
    var drop = it.savedDrop > 0 ? h("div", { class: "saved-drop" }, ["📉 ", fmtNum(it.savedDrop) + " $ arzonladi"]) : null;
    return h("div", { class: "card" + (mini ? " mini" : "") + (it.isPremium ? " is-premium" : it.isVip ? " is-vip" : ""), role: "link", tabindex: "0", onclick: function () { go("/ad/" + it.id); }, onkeydown: function (e) { if (e.key === "Enter") go("/ad/" + it.id); } }, [
      ph,
      h("div", { class: "info" }, [
        h("div", { class: "price" }, [it.status === "sold" && it.soldPrice ? fmtPrice(it.soldPrice) : adPrice(it),
          it.priceUzs && it.status !== "sold" && !it.rent && !it.nas ? h("small", { class: "fx", text: "≈ " + fmtPrice(it.price) }) : null,
          it.rent && it.rent.driver === "yes" ? h("small", { class: "fx", text: "haydovchi bilan" }) : null,
          it.nas && it.nas.short ? h("small", { class: "fx nas-sub", text: it.nas.short }) : null,
          it.savedFrom && it.savedDrop > 0 ? h("s", { class: "was", text: fmtNum(it.savedFrom) }) : it.priceDrop ? h("s", { class: "was", text: fmtNum(it.priceDrop.old) }) : null]),
        h("div", { class: "title", text: it.title }),
        h("div", { class: "meta", text: cardMeta(it) }),
        drop,
        mini ? null : h("div", { class: "foot" }, [plate(it.region), it.rent && it.rent.deposit === 0 ? h("span", { class: "tagline", text: "Zalogsiz" }) : null, it.hasNasiya ? h("span", { class: "tagline", text: "Nasiya" }) : null, it.createdAt ? h("span", { class: "when", text: relDay(it.createdAt).replace(" oldin", "").replace("1 yildan ko'proq", "1 yil+") }) : null]),
      ]),
    ]);
  }

  // 👀 Yaqinda ko'rilganlar (shu qurilmada saqlanadi)
  var RECENT_KEY = "ab_recent_v1";
  function recentGet() { try { var a = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function recentAdd(ad) {
    try {
      var a = recentGet().filter(function (x) { return x.id !== ad.id; });
      a.unshift({ id: ad.id, title: ad.title, year: ad.year, price: ad.price, photo: (ad.thumbs && ad.thumbs[0]) || ad.photo || null });
      localStorage.setItem(RECENT_KEY, JSON.stringify(a.slice(0, 12)));
    } catch (e) {}
  }
  function recentClear() { try { localStorage.removeItem(RECENT_KEY); } catch (e) {} }

  // =====================================================================
  // 1. BOZOR (qidiruv)
  // =====================================================================
  var market = {
    f: { q: "", brandId: null, modelId: null, minPrice: "", maxPrice: "", yearFrom: "", yearTo: "", region: "", district: "", trans: "", fuel: "", nasiya: false, urgent: false, sort: "new", deal: false, drop: false, today: false, transg: "", since: "", cat: "", dealType: "sale", period: "", driver: "", rfree: false },
    items: [], page: 0, pages: 1, total: 0, loading: false, loaded: false, scrollY: 0,
  };
  function marketParams(page) {
    var f = market.f, p = new URLSearchParams();
    ["q", "brandId", "modelId", "minPrice", "maxPrice", "yearFrom", "yearTo", "region", "district", "trans", "fuel", "sort", "transg", "since", "cat", "downMax"].forEach(function (k) { if (f[k]) p.set(k, f[k]); });
    if (f.nasiya) p.set("nasiya", "1");
    if (f.urgent) p.set("urgent", "1");
    if (f.deal) p.set("deal", "1");
    if (f.drop) p.set("drop", "1");
    if (f.today) p.set("today", "1");
    if (f.dealType === "rent" && rentOn()) {
      p.set("dealType", "rent");
      if (f.period) p.set("period", f.period);
      if (f.driver) p.set("driver", f.driver);
      if (f.rfree) p.set("free", "1");
    }
    p.set("page", page);
    return p.toString();
  }
  // Biror shart tanlanganmi (bosh sahifa bezaklari yashiriladi, obuna taklifi chiqadi)
  function hasCriteria() {
    var f = market.f;
    return !!(f.q || f.brandId || f.modelId || f.deal || f.drop || f.today || f.transg || f.since || f.period || f.driver || f.rfree || f.downMax || activeFilterCount());
  }
  // Tanlangan shartlar matni (obuna oynasi uchun)
  function criteriaText() {
    var f = market.f, out = [];
    var m = f.modelId ? modelById(f.modelId) : null, b = !m && f.brandId ? brandById(f.brandId) : null;
    if (m) out.push(m.brand.name + " " + m.name); else if (b) out.push(b.name); else if (f.q) out.push("«" + f.q + "»");
    if (f.maxPrice) out.push(fmtNum(f.maxPrice) + " $ gacha");
    if (f.yearFrom) out.push(f.yearFrom + "+");
    if (f.transg) out.push(f.transg === "A" ? "Avtomat" : "Mexanika");
    else if (f.trans) out.push(f.trans);
    if (f.region) out.push(f.region && f.district ? placeText(f.region, f.district) : f.region);
    return out;
  }
  function activeFilterCount() {
    var f = market.f, n = 0;
    if (f.minPrice || f.maxPrice) n++;
    if (f.yearFrom || f.yearTo) n++;
    if (f.region) n++; if (f.trans) n++; if (f.fuel) n++; if (f.nasiya) n++; if (f.urgent) n++;
    return n;
  }

  // Marka belgisi: webapp/brands/ da logotip bo'lsa — rasm, bo'lmasa — bosh harflar
  function brandSlug(name) { return String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function brandMark(b) {
    var initials = b.name.replace(/[^A-Za-zА-Яа-я0-9]/g, "").slice(0, 2).toUpperCase();
    var src = catalog.logos && catalog.logos[brandSlug(b.name)];
    if (!src) return h("i", { text: initials });
    var box = h("i", { class: "logo" });
    box.appendChild(h("img", { src: src, alt: "", loading: "lazy", decoding: "async", onerror: function () { box.className = ""; box.textContent = initials; } }));
    return box;
  }
  function screenMarket() {
    var refs = {};
    var hero = h("div", { class: "mk-hero" });
    var head = h("div", { class: "search-head" });
    var extras = h("div", { class: "mk-extras" });
    var grid = h("div", { class: "cards" });
    var footer = h("div");
    var strip = h("div");
    var tools = h("div");
    app.appendChild(hero); app.appendChild(head); app.appendChild(extras); app.appendChild(strip); app.appendChild(tools); app.appendChild(grid); app.appendChild(footer);
    var premCache = market.prem || null;

    // Tepa: logotip + «Bugun +N e'lon»
    function renderHero() {
      hero.innerHTML = "";
      if (hasCriteria()) return;
      hero.appendChild(h("div", { class: "mk-brandline" }, [
        h("div", { class: "mk-logo" }, ["Avto", h("span", { text: "Bozor" })]),
        me && me.todayCount ? h("span", { class: "live" }, [h("i"), "Bugun +" + me.todayCount + " e'lon"]) : null,
      ]));
    }
    // Qidiruv ostidagi bo'limlar: markalar, «oxirgi kirganingizdan beri», yaqinda ko'rilganlar, Premium, obuna taklifi
    function renderExtras() {
      extras.innerHTML = "";
      var crit = hasCriteria();
      if (!crit) {
        // Markalar: ↔️ bitta suriladigan qator (admin: «Markalar bir qatorda») yoki eski 2 qatorli to'r
        var row = flag("brandRow");
        var bl = brandsFor(market.f.cat).slice(0, row ? 16 : 9);
        var tiles = bl.map(function (b) {
          return h("button", { type: "button", class: "bt", onclick: function () { haptic("select"); market.f.brandId = b.id; market.f.modelId = null; refreshAll(); } }, [brandMark(b), h("span", { text: b.name })]);
        }).concat([h("button", { type: "button", class: "bt more", onclick: openBrands }, [h("i", { text: "+" }), h("span", { text: "Hammasi" })])]);
        if (!row) extras.appendChild(h("div", { class: "brand-tiles", role: "group", "aria-label": "Marka" }, tiles));
        else {
          // Surilishini bildiruvchi belgilar: sarlavha yonida «Barchasi →», o'ng chetda soya va oxirgi marka yarim ko'rinadi,
          // birinchi 2 marta ochilganda qator o'zi biroz surilib qaytadi
          var track = h("div", { class: "brand-tiles row", role: "group", "aria-label": "Marka (yonga suriladi)" }, tiles);
          var wrap = h("div", { class: "brand-scroll" }, [track]);
          var upd = function () { wrap.classList.toggle("at-start", track.scrollLeft < 8); wrap.classList.toggle("at-end", track.scrollLeft + track.clientWidth >= track.scrollWidth - 8); };
          track.addEventListener("scroll", upd, { passive: true });
          extras.appendChild(h("div", { class: "brand-head" }, [
            h("b", { text: "Markalar" }),
            h("button", { type: "button", class: "link", onclick: openBrands, text: "Barchasi (" + brandsFor(market.f.cat).length + ") →" }),
          ]));
          extras.appendChild(wrap);
          setTimeout(function () {
            upd();
            var n = 0; try { n = Number(localStorage.getItem("ab_brand_nudge") || 0); } catch (e) {}
            var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            if (n < 2 && !reduce && track.scrollWidth > track.clientWidth + 20) {
              try { localStorage.setItem("ab_brand_nudge", String(n + 1)); } catch (e) {}
              setTimeout(function () { track.scrollTo({ left: 70, behavior: "smooth" }); setTimeout(function () { track.scrollTo({ left: 0, behavior: "smooth" }); }, 650); }, 600);
            }
          }, 0);
        }
        // Oxirgi kirganingizdan beri
        var ns = me && me.newSince;
        if (ns && ns.count && !market.nsHidden && market.f.dealType !== "rent") {
          extras.appendChild(h("button", { type: "button", class: "new-banner", onclick: function () { haptic("select"); market.f.since = ns.since; refreshAll(); } }, [
            h("span", { class: "n", text: ns.count > 99 ? "99+" : String(ns.count) }),
            h("span", { class: "tx" }, [h("b", { text: "Oxirgi kirganingizdan beri" }), h("span", { text: ns.count + " ta yangi e'lon" + (ns.cheap ? " · " + ns.cheap + " tasi bozordan arzon" : "") })]),
            h("span", { class: "go", text: "Ko'rish" }),
          ]));
        }
        // Yaqinda ko'rilganlar
        var rc = recentGet();
        if (rc.length) {
          extras.appendChild(h("div", { class: "sec-row" }, [h("h3", { text: "👀 Siz ko'rgan mashinalar" }), h("button", { type: "button", class: "link", text: "Tozalash", onclick: function () { recentClear(); renderExtras(); } })]));
          extras.appendChild(h("div", { class: "recent-row" }, rc.map(function (x) {
            return h("button", { type: "button", class: "rc", onclick: function () { go("/ad/" + x.id); } }, [
              x.photo ? h("img", { src: x.photo, alt: "", loading: "lazy" }) : h("span", { class: "noimg" }),
              h("b", { text: fmtPrice(x.price) }), h("small", { text: x.title + (x.year ? " · " + x.year : "") }),
            ]);
          })));
        }
        // 💎 Premium va VIP
        // 🚚 toifa tanlangan bo'lsa — Premium ham shu toifadan
        var premList = market.f.dealType === "rent" ? [] : (premCache || []).filter(function (it) { return !market.f.cat || (it.category || "car") === market.f.cat; });
        if (premList.length) {
          extras.appendChild(h("div", { class: "sec-row" }, [h("h3", { text: "💎 Premium e'lonlar" })]));
          extras.appendChild(h("div", { class: "prem-row" }, premList.map(function (it) {
            return h("button", { type: "button", class: "prem", onclick: function () { go("/ad/" + it.id); } }, [
              it.photo ? h("img", { src: it.photo.replace(/([?&])w=\d+/, "$1w=1080"), alt: it.title, loading: "lazy" }) : null,
              h("span", { class: "ov" }),
              h("span", { class: "tl" }, [h("span", { class: "tag " + (it.isPremium ? "tag-premium" : "tag-vip"), text: it.isPremium ? "💎 Premium" : "★ VIP" }), dealTag(it)]),
              h("span", { class: "tx" }, [h("b", { text: adPrice(it) }), h("span", { text: [it.title, it.year, fmtKm(it.probeg)].filter(Boolean).join(" · ") })]),
            ]);
          })));
        }
      } else {
        // 🔔 Shu qidiruvga obuna taklifi
        if (market.f.brandId || market.f.modelId) {
          extras.appendChild(h("div", { class: "sub-card" }, [
            h("span", { class: "bell", text: "🔔" }),
            h("span", { class: "tx" }, [h("b", { text: "Yangisi chiqsa xabar beraymi?" }), h("span", { text: "Shu shartlarga mos e'lon chiqishi bilan bot sizga yozadi" })]),
            h("button", { type: "button", class: "btn sm", text: "Obuna", onclick: subscribeAlert }),
          ]));
        }
      }
      if (!crit && market.f.dealType !== "rent") extras.appendChild(svcHomeBlock()); // 🛠 A + B
    }
    function refreshAll() { renderHero(); renderHead(); renderExtras(); reload(); }
    function openBrands() {
      openSheet("Marka tanlang", [h("div", { class: "group" }, [h("div", { class: "field" }, [chipGroup(null, function () { return catalog.brands; }, function (b) { return market.f.brandId === b.id; }, function (b) {
        market.f.brandId = b.id; market.f.modelId = null; closeSheet(); refreshAll();
      }, { ariaLabel: "Marka" })])])]);
    }
    // Premium e'lonlar (bir marta yuklanadi)
    if (!premCache) api("/api/ads?prem=1&page=1").then(function (r) { if (r && r.ok) { premCache = market.prem = r.items.slice(0, 8); if (!hasCriteria()) renderExtras(); } });
    // Salon reklamalari lentasi: qidiruv so'zi yozilganda yashiriladi (e'lonlar orasidagi karta qoladi)
    function renderStrip() {
      strip.innerHTML = "";
      if (salonAds.items.length && !market.f.q) strip.appendChild(salonStrip(salonAds.items));
    }
    renderStrip();

    function renderHead() {
      head.innerHTML = "";
      // 🔑 Sotuv | Ijara — bozor tepasida (admin ijarani o'chirsa — ko'rinmaydi)
      if (rentOn()) {
        var isR = market.f.dealType === "rent";
        var segBtn = function (k, t) {
          var on = (k === "rent") === isR;
          return h("button", { type: "button", class: "seg-b" + (on ? " on" : ""), role: "tab", "aria-selected": on ? "true" : "false", onclick: function () {
            if (on) return; haptic("select");
            market.f.dealType = k;
            // sotuvga oid tez filtrlar ijarada ishlamaydi (va aksincha)
            market.f.deal = false; market.f.drop = false; market.f.maxPrice = ""; market.f.minPrice = ""; market.f.nasiya = false; market.f.downMax = "";
            market.f.period = ""; market.f.driver = ""; market.f.rfree = false; if (market.f.sort === "price_asc" || market.f.sort === "price_desc") market.f.sort = "new";
            refreshAll();
          } }, [t]);
        };
        head.appendChild(h("div", { class: "deal-seg", role: "tablist", "aria-label": "Sotuv yoki ijara" }, [segBtn("sale", "🏷 Sotuv"), segBtn("rent", "🔑 Ijara")]));
        // 🔎 Ijarada: «Ijaraga olmoqchilar: N ta so'rov» — mashina egalari mijoz topadi, izlovchi so'rov qoldiradi
        if (isR && flag("wanted")) {
          var ws = h("button", { type: "button", class: "wn-strip", onclick: function () { go("/wanted?kind=rent"); } }, [h("span", { class: "wn-ico", text: "🔎" }), h("span", { class: "wn-tx" }, [h("b", { text: "Ijaraga olmoqchilar" }), h("small", { text: wantCount == null ? "«Ijaraga olaman» e'lonlari" : wantCount ? wantCount + " ta «olaman» e'loni — mashinangiz bo'lsa qo'ng'iroq qiling" : "Mashina kerakmi? «Ijaraga olaman» e'loni bering" })]), icon("chev")]);
          head.appendChild(ws);
          if (wantCount == null) api("/api/wanted/summary").then(function (r) { if (r && r.ok) { wantCount = r.count || 0; var sm = ws.querySelector("small"); if (sm) sm.textContent = wantCount ? wantCount + " ta «olaman» e'loni — mashinangiz bo'lsa qo'ng'iroq qiling" : "Mashina kerakmi? «Ijaraga olaman» e'loni bering"; } });
        }
      }
      // 💳 «Nasiya» filtri yoqilganda: «Nasiyaga olmoqchilar» — sotuvchi xaridor topadi
      if (market.f.dealType !== "rent" && market.f.nasiya && flag("wantedNas")) {
        var wsn = h("button", { type: "button", class: "wn-strip", onclick: function () { go("/wanted?kind=nasiya"); } }, [h("span", { class: "wn-ico", text: "💳" }), h("span", { class: "wn-tx" }, [h("b", { text: "Nasiyaga olmoqchilar" }), h("small", { text: "«Nasiyaga olaman» e'lonlari" })]), icon("chev")]);
        head.appendChild(wsn);
        api("/api/wanted/summary?kind=nasiya").then(function (r) { var sm = wsn.querySelector("small"); if (r && r.ok && sm) sm.textContent = r.count ? r.count + " ta «olaman» e'loni — mashinangiz bo'lsa qo'ng'iroq qiling" : "Nasiyaga mashina kerakmi? «Nasiyaga olaman» e'loni bering"; });
      }
      // Qidiruv: yozilgan so'z bo'yicha (e'lon nomida) + katalogdan aniq model takliflari
      var search = h("input", { class: "input", type: "search", id: "in-q", placeholder: "Marka yoki model qidirish", "aria-label": "Qidiruv", enterkeyhint: "search", autocomplete: "off", spellcheck: "false" });
      search.value = market.f.q || "";
      var clearBtn = h("button", { type: "button", class: "clear", "aria-label": "Qidiruvni tozalash", text: "×", hidden: !search.value, onclick: function () {
        search.value = ""; clearBtn.hidden = true; renderSuggest(""); if (market.f.q) { market.f.q = ""; refreshAll(); } search.focus();
      } });
      var sugBox = h("div", { class: "suggest", hidden: true });
      var timer = null;
      search.addEventListener("input", function () {
        clearBtn.hidden = !search.value;
        renderSuggest(search.value);
        clearTimeout(timer);
        timer = setTimeout(function () { var v = search.value.trim(); if (v !== (market.f.q || "")) { market.f.q = v; renderHero(); renderExtras(); reload(); } }, 450);
      });
      search.addEventListener("keydown", function (e) {
        if (e.key !== "Enter") return;
        clearTimeout(timer); search.blur();
        var v = search.value.trim(); if (v !== (market.f.q || "")) { market.f.q = v; renderHero(); renderExtras(); reload(); }
      });
      function renderSuggest(v) {
        sugBox.innerHTML = "";
        var q = String(v || "").trim().toLowerCase();
        var out = [];
        if (q.length >= 2) catalog.brands.forEach(function (b) {
          if (b.name.toLowerCase().indexOf(q) === 0) out.push({ brand: b, model: null, name: b.name });
          b.models.forEach(function (m) {
            if (m.name.toLowerCase().indexOf(q) === 0 || (b.name + " " + m.name).toLowerCase().indexOf(q) === 0) out.push({ brand: b, model: m, name: b.name + " " + m.name });
          });
        });
        out = out.slice(0, 8);
        sugBox.hidden = !out.length;
        out.forEach(function (sg) {
          sugBox.appendChild(h("button", { type: "button", class: "chip", text: sg.name, onclick: function () {
            clearTimeout(timer);
            market.f.brandId = sg.brand.id; market.f.modelId = sg.model ? sg.model.id : null; market.f.q = "";
            haptic("select"); refreshAll();
          } }));
        });
      }
      var n = activeFilterCount();
      head.appendChild(h("div", { class: "search-row" }, [
        h("div", { class: "search-box" }, [icon("search"), search, clearBtn]),
        h("button", { type: "button", class: "tool", "aria-label": "Filtr" + (n ? ", " + n + " ta tanlangan" : ""), onclick: openFilters }, [icon("filter"), n ? h("span", { class: "n", text: String(n) }) : null]),
      ]));
      head.appendChild(sugBox);

      // 🚚 / 🚜 Toifa: Hammasi · Yengil · Yuk · Maxsus (admin paneldan o'chirilsa — ko'rinmaydi)
      if (catsOn()) {
        var crow = h("div", { class: "chips scroll cat-row", role: "group", "aria-label": "Toifa" });
        [["", "Hammasi"], ["car", "🚗 Yengil"], ["truck", "🚚 Yuk"], ["special", "🚜 Maxsus"]].forEach(function (c) {
          var on = (market.f.cat || "") === c[0];
          crow.appendChild(h("button", { type: "button", class: "chip" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false", onclick: function () {
            if (on) return; haptic("select"); market.f.cat = c[0];
            // tanlangan marka shu toifada bo'lmasa — olib tashlanadi
            if (market.f.brandId && c[0] && !brandsFor(c[0]).some(function (b) { return b.id === market.f.brandId; })) { market.f.brandId = null; market.f.modelId = null; }
            refreshAll();
          } }, [c[1]]));
        });
        head.appendChild(crow);
      }

      // ⚡ Tez filtrlar
      var QUICK = market.f.dealType === "rent" ? [
        { k: "period", v: "day", t: "📅 Kunlik" }, { k: "period", v: "month", t: "🗓 Oylik" },
        { k: "driver", v: "no", t: "🚗 Haydovchisiz" }, { k: "driver", v: "yes", t: "🧑‍✈️ Haydovchi bilan" },
        { k: "rfree", t: "🟢 Hozir bo'sh" }, { k: "transg", v: "A", t: "⚙️ Avtomat" },
      ] : [
        { k: "deal", t: "🔥 Arzon" }, { k: "drop", t: "📉 Narxi tushgan" },
      ].concat(flag("nasiya") ? [{ k: "nasiya", t: "💳 Nasiyaga" }, { k: "downMax", v: "30", t: "30% gacha boshlang'ich" }] : []).concat([{ k: "today", t: "🆕 Bugungi" },
        { k: "transg", v: "A", t: "⚙️ Avtomat" }, { k: "maxPrice", v: "10000", t: "💰 10 000 $ gacha" },
      ]);
      var qrow = h("div", { class: "chips scroll quick", role: "group", "aria-label": "Tez filtrlar" });
      if (market.f.since) qrow.appendChild(h("button", { type: "button", class: "chip", "aria-pressed": "true", onclick: function () { market.f.since = ""; market.nsHidden = true; refreshAll(); } }, ["🆕 Oxirgi kirishdan beri ✕"]));
      QUICK.forEach(function (q) {
        var on = q.v ? String(market.f[q.k]) === q.v : !!market.f[q.k];
        qrow.appendChild(h("button", { type: "button", class: "chip", "aria-pressed": on ? "true" : "false", onclick: function () {
          haptic("select");
          market.f[q.k] = on ? (q.v ? "" : false) : (q.v || true);
          if (q.k === "deal" && !on) market.f.sort = "new";
          refreshAll();
        } }, [q.t]));
      });
      head.appendChild(qrow);
      var b = market.f.brandId ? brandById(market.f.brandId) : null;
      if (b) {
        var models = [{ id: null, name: "Barcha " + b.name }].concat(b.models.filter(function (m) { return !market.f.cat || (m.category || "car") === market.f.cat; }));
        var mrow = chipGroup(null, function () { return models; }, function (m) { return market.f.modelId === m.id; }, function (m) {
          market.f.modelId = m.id; refreshAll();
        }, { scroll: true, onSection: true, ariaLabel: "Model" });
        mrow.insertBefore(h("button", { type: "button", class: "chip brand-x", "aria-label": b.name + " — olib tashlash", onclick: function () { market.f.brandId = null; market.f.modelId = null; refreshAll(); } }, [b.name + " ✕"]), mrow.firstChild);
        head.appendChild(mrow);
      }
      var sortSel = h("select", { class: "sort", "aria-label": "Saralash" }, [
        h("option", { value: "new", text: "Avval yangilari" }), h("option", { value: "price_asc", text: "Avval arzonlari" }), h("option", { value: "price_desc", text: "Avval qimmatlari" }),
      ]);
      sortSel.value = market.f.sort;
      sortSel.addEventListener("change", function () { market.f.sort = sortSel.value; haptic("select"); reload(); });
      refs.count = h("span", { class: "count", text: market.loaded ? (fmtNum(market.total) || "0") + " ta e'lon" : "" });
      // Soni va saralash — ro'yxatning o'zi ustida
      tools.innerHTML = "";
      if (!hasCriteria()) tools.appendChild(h("div", { class: "sec-row" }, [h("h3", { text: market.f.dealType === "rent" ? "🔑 Ijaraga beriladi" : "Yangi e'lonlar" })]));
      tools.appendChild(h("div", { class: "toolbar list-tools" }, [refs.count, sortSel]));
      // Tanlangan marka/model tugmasi ko'rinib tursin
      head.querySelectorAll(".chips.scroll").forEach(function (row) {
        var on = row.querySelector('[aria-pressed="true"]');
        if (on && on.offsetLeft > row.clientWidth - 60) row.scrollLeft = on.offsetLeft - 40;
      });
    }

    function renderItems(fresh) {
      if (fresh) grid.innerHTML = "";
      var start = fresh ? 0 : grid.querySelectorAll(".card").length;
      market.items.slice(start).forEach(function (it, k) {
        grid.appendChild(adCard(it));
        var n = start + k + 1, sl = salonAds.items;
        if (sl.length && n % 8 === 0) grid.appendChild(salonFeedCard(sl[(n / 8 - 1) % sl.length]));
        if (n === 4 && flag("services") && flag("svcFeed") && market.f.dealType !== "rent") grid.appendChild(svcFeedCard()); // 🛠 C
      });
      footer.innerHTML = "";
      if (market.loaded && market.items.length === 0) {
        footer.appendChild(emptyState("Hech narsa topilmadi", market.f.q ? "«" + market.f.q + "» bo'yicha e'lon yo'q. Boshqacha yozib ko'ring yoki filtrlarni yumshating." : market.f.deal ? "Hozir bozor narxidan arzon e'lon topilmadi. Keyinroq qarab ko'ring." : market.f.dealType === "rent" ? "Hozircha bu shartlarga mos ijara e'loni yo'q. Mashinangizni ijaraga bermoqchimisiz? «E'lon berish» → «Ijaraga beraman»." : "Filtrlarni yumshating yoki boshqa modelni tanlang.", market.f.modelId || market.f.brandId ? "Chiqishi bilan xabar berish" : null, subscribeAlert, "car"));
      } else if (market.page < market.pages) {
        footer.appendChild(h("button", { type: "button", class: "btn ghost more", id: "more", text: market.loading ? "Yuklanmoqda..." : "Yana ko'rsatish", onclick: function () { load(market.page + 1); } }));
      }

      if (refs.count) refs.count.textContent = (fmtNum(market.total) || "0") + " ta e'lon";
    }

    function load(page) {
      if (market.loading && page !== 1) return;
      var seq = market.seq = (market.seq || 0) + 1; // qidiruv tez o'zgarsa — faqat oxirgi so'rov javobi chiqadi
      market.loading = true;
      if (page === 1 && !market.items.length) { footer.innerHTML = ""; footer.appendChild(skeletonCards(4)); }
      Promise.all([apiPre("/api/ads?" + marketParams(page)), page === 1 ? loadSalonAds() : null]).then(function (res) {
        var r = res[0];
        if (seq !== market.seq) return;
        if (page === 1) renderStrip();
        market.loading = false;
        if (!r.ok) {
          toast(r.error || "Yuklab bo'lmadi");
          if (page === 1) { footer.innerHTML = ""; footer.appendChild(emptyState("Yuklab bo'lmadi", r.error || "", "Qayta urinish", function () { load(1); }, "search")); }
          return;
        }
        market.loaded = true;
        market.page = r.page; market.pages = r.pages; market.total = r.total;
        market.items = page === 1 ? r.items : market.items.concat(r.items);
        renderItems(page === 1);
      });
    }
    function reload() { market.items = []; market.page = 0; market.loaded = false; window.scrollTo(0, 0); grid.innerHTML = ""; load(1); }

    // 🔔 Shu qidiruvga obuna: shartlar avtomatik olinadi, tasdiqlangach — sozlamalar
    function subscribeAlert() {
      var f = market.f;
      if (!f.modelId && !f.brandId) return toast("Avval marka yoki modelni tanlang");
      var st = { notifyDrop: true, quiet: me ? me.quiet !== false : true };
      var body = { modelId: f.modelId || null, brandId: f.modelId ? null : f.brandId, maxPrice: digits(f.maxPrice) || 999999, minYear: f.yearFrom || null, trans: f.transg || (f.trans ? (/mex/i.test(f.trans) ? "M" : "A") : null), region: f.region || null, notifyDrop: true };
      haptic("select");
      api("/api/alerts", { json: body }).then(function (r) {
        if (!r.ok) return toast(r.error || "Xatolik");
        haptic("success");
        var id = r.id;
        openSheet("🔔 Obuna bo'ldingiz!", [
          h("p", { class: "page-sub" }, [h("b", { text: [r.title].concat(r.conditions || []).join(" · ") }), " — yangi e'lon chiqishi bilan bot sizga yozadi."]),
          h("div", { class: "group" }, [
            h("div", { class: "field" }, [switchRow(st, "notifyDrop", "📉 Narxi tushsa ham", "Mos e'lon arzonlashganda xabar", function (v) { if (id) api("/api/alerts/" + id, { json: { notifyDrop: v } }); })]),
            h("div", { class: "field" }, [switchRow(st, "quiet", "🌙 Kechasi bezovta qilmaslik", "22:00 – 08:00 xabarlar ertalab keladi", function (v) { if (me) me.quiet = v; api("/api/prefs", { json: { quiet: v } }); })]),
          ]),
          h("div", { class: "actions" }, [h("button", { type: "button", class: "btn", text: "Tushunarli", onclick: closeSheet }),
            h("button", { type: "button", class: "btn ghost", text: "Obunalarim", onclick: function () { closeSheet(); go("/my?tab=alerts"); } })]),
        ]);
      });
    }

    function openFilters() {
      var f = Object.assign({}, market.f);
      var opts = catalog.options;
      var fDist = null; // 🏘
      var years = yearOptions();
      openSheet("Filtrlar", [
        h("div", { class: "group" }, [
          h("div", { class: "field" }, [h("span", { class: "label", text: "Narxi, $" }), h("div", { class: "row2" }, [
            textInput(f, "minPrice", { inputmode: "numeric", placeholder: "dan", "aria-label": "Narxi dan" }),
            textInput(f, "maxPrice", { inputmode: "numeric", placeholder: "gacha", "aria-label": "Narxi gacha" }),
          ])]),
          h("div", { class: "field" }, [h("span", { class: "label", text: "Yili" }), h("div", { class: "row2" }, [
            selectBox(f, "yearFrom", years, "dan"), selectBox(f, "yearTo", years, "gacha"),
          ])]),
          h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-region", text: "Viloyat" }), selectBox(f, "region", opts.regions, "Hammasi", function () { f.district = ""; if (fDist) fDist.refresh(); })]),
          (fDist = districtField(f, "Barcha tumanlar")).el,
          h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-ftrans", text: "Korobka" }), chipGroup("lbl-ftrans", function () { return opts.transmissions.map(function (n) { return { name: n }; }); }, function (it) { return f.trans === it.name; }, function (it) { f.trans = f.trans === it.name ? "" : it.name; })]),
          h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-ffuel", text: "Yoqilg'i" }), chipGroup("lbl-ffuel", function () { return opts.fuels.map(function (n) { return { name: n }; }); }, function (it) { return f.fuel === it.name; }, function (it) { f.fuel = f.fuel === it.name ? "" : it.name; })]),
          h("div", { class: "field" }, [switchRow(f, "nasiya", "Faqat nasiyaga beriladiganlar")]),
          h("div", { class: "field" }, [switchRow(f, "urgent", "Faqat shoshilinch sotiladiganlar")]),
        ]),
        h("div", { class: "actions" }, [
          h("button", { type: "button", class: "btn", text: "Natijalarni ko'rsatish", onclick: function () {
            f.minPrice = digits(f.minPrice); f.maxPrice = digits(f.maxPrice);
            market.f = f; closeSheet(); refreshAll();
          } }),
          h("button", { type: "button", class: "btn ghost", text: "Tozalash", onclick: function () {
            market.f = Object.assign(market.f, { minPrice: "", maxPrice: "", yearFrom: "", yearTo: "", region: "", district: "", trans: "", fuel: "", nasiya: false, urgent: false, deal: false, drop: false, today: false, transg: "", since: "" });
            closeSheet(); refreshAll();
          } }),
        ]),
      ]);
    }

    renderHero(); renderHead(); renderExtras();
    if (market.loaded) { renderItems(true); setTimeout(function () { window.scrollTo(0, market.scrollY); }, 0); }
    else load(1);

    var io = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting && market.loaded && !market.loading && market.page < market.pages) load(market.page + 1);
      }, { rootMargin: "400px" });
      io.observe(footer);
    }
    return function () { market.scrollY = window.scrollY; if (io) io.disconnect(); };
  }

  // =====================================================================
  // 2. E'LON SAHIFASI
  // =====================================================================
  // Narx shkalasi: e'lon narxi shu model (±2 yil) o'rtachasiga nisbatan qayerda
  // Zonalar kanaldagi belgi bilan bir xil: -5% dan arzon — «arzon», +10% dan qimmat — «qimmat»
  function priceMeter(price, mk) {
    var diff = (price - mk.avg) / mk.avg;
    var pct = Math.round(Math.abs(diff) * 100);
    var verdict = "Bozor narxida", cls = "";
    if (diff <= -0.05) { verdict = "Bozor narxidan " + pct + "% arzon"; cls = "cheap"; }
    else if (diff >= 0.10) { verdict = "Bozor narxidan " + pct + "% qimmat"; cls = "high"; }
    if (mk.confident === false) verdict = "Taxminan: " + verdict.charAt(0).toLowerCase() + verdict.slice(1);
    var RANGE = 0.3; // shkala: o'rtachadan ±30%
    var left = Math.max(3, Math.min(97, (Math.max(-RANGE, Math.min(RANGE, diff)) + RANGE) / (2 * RANGE) * 100));
    var pin = h("span", { class: "pin" });
    var el = h("section", { class: "meter", "aria-label": "Narx bozorga nisbatan: " + verdict }, [
      h("div", { class: "m-title", text: "Narx bozorga nisbatan" }),
      h("div", { class: "m-verdict " + cls, text: verdict }),
      h("div", { class: "bar", style: "grid-template-columns:25fr 15fr 20fr", "aria-hidden": "true" }, [h("i"), h("i"), h("i"), pin]),
      h("div", { class: "scale", "aria-hidden": "true" }, [h("span", { text: "Arzon" }), h("span", { text: "Bozor narxi " + fmtPrice(mk.avg) }), h("span", { text: "Qimmat" })]),
      h("p", { class: "m-foot", text: (mk.label || mk.count + " ta o'xshash e'lon") + ". Ko'pchiligi " + fmtPrice(mk.min) + " – " + fmtPrice(mk.max) + "." + (mk.confident === false ? " O'xshash e'lonlar kam — baho taxminiy." : "") }),
    ]);
    // Yagona animatsiya: ko'rsatkich o'rtadan e'lon narxi turgan joyga siljiydi
    requestAnimationFrame(function () { requestAnimationFrame(function () { pin.style.left = left + "%"; }); });
    return el;
  }

  // 📅 Ijara kalendari: 2 oy, band kunlar qizil. editable — egasi bosib belgilaydi
  var UZ_MON = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];
  function isoDay(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function rentCalendar(busy, opts) {
    opts = opts || {};
    var set = {}; (busy || []).forEach(function (x) { set[x] = 1; });
    var wrap = h("div", { class: "rcal" });
    var today = new Date(); today.setHours(0, 0, 0, 0);
    function draw() {
      wrap.innerHTML = "";
      for (var mo = 0; mo < (opts.months || 2); mo++) {
        var first = new Date(today.getFullYear(), today.getMonth() + mo, 1);
        var grid = h("div", { class: "rcal-grid", role: "grid" });
        ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"].forEach(function (w) { grid.appendChild(h("span", { class: "rcal-w", text: w })); });
        var pad = (first.getDay() + 6) % 7;
        for (var i = 0; i < pad; i++) grid.appendChild(h("span", { class: "rcal-e" }));
        var dim = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        for (var dd = 1; dd <= dim; dd++) (function (day) {
          var dt = new Date(first.getFullYear(), first.getMonth(), day), key = isoDay(dt), past = dt < today;
          var cls = "rcal-d" + (past ? " past" : "") + (set[key] ? " busy" : past ? "" : " free") + (+dt === +today ? " today" : "");
          var el = h(opts.editable && !past ? "button" : "span", { class: cls, text: String(day), "aria-label": day + " " + UZ_MON[first.getMonth()] + (set[key] ? ", band" : ", bo'sh") });
          if (opts.editable && !past) { el.type = "button"; el.onclick = function () { if (set[key]) delete set[key]; else set[key] = 1; haptic("select"); if (opts.onChange) opts.onChange(Object.keys(set)); draw(); }; }
          grid.appendChild(el);
        })(dd);
        wrap.appendChild(h("div", { class: "rcal-m" }, [h("b", { class: "rcal-t", text: UZ_MON[first.getMonth()] + " " + first.getFullYear() }), grid]));
      }
      wrap.appendChild(h("div", { class: "rcal-leg" }, [h("span", null, [h("i", { class: "lg free" }), "Bo'sh"]), h("span", null, [h("i", { class: "lg busy" }), "Band"])]));
    }
    draw();
    wrap.getDays = function () { return Object.keys(set); };
    return wrap;
  }
  // 💳 Sotuv e'lonida: kredit / bo'lib to'lash — oyiga qancha?
  function creditBlock(ad) {
    var price = Number(digits(ad.price)) || 0;
    var uzs = ad.priceUzs ? Number(ad.priceUzs) : 0;
    var st = { down: 30, months: 24, rate: (catalog.flags && catalog.flags.creditRate != null) ? catalog.flags.creditRate : 24 };
    var out = h("div", { class: "cr-out", "aria-live": "polite" });
    function money(n) { return uzs ? fmtUzs(Math.round(n / 1000) * 1000) : fmtPrice(Math.round(n)); }
    function calc() {
      var base = uzs || price, loan = base * (1 - st.down / 100), r = st.rate / 100 / 12, n = st.months;
      var m = r ? loan * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : loan / n;
      out.innerHTML = "";
      out.appendChild(h("span", { class: "cr-m", text: money(m) }));
      out.appendChild(h("small", { text: "oyiga · " + n + " oy · boshlang'ich " + money(base * st.down / 100) + " (" + st.down + "%)" }));
      out.appendChild(h("small", { text: "Jami to'lov: " + money(base * st.down / 100 + m * n) + (st.rate ? " · yillik " + st.rate + "%" : " · foizsiz") }));
    }
    var downC = h("div", { class: "chips" }), monC = h("div", { class: "chips" });
    function chips(box, arr, key, fmt) { box.innerHTML = ""; arr.forEach(function (v) { box.appendChild(h("button", { type: "button", class: "chip", "aria-pressed": st[key] === v ? "true" : "false", text: fmt(v), onclick: function () { st[key] = v; haptic("select"); chips(box, arr, key, fmt); calc(); } })); }); }
    chips(downC, [0, 20, 30, 50], "down", function (v) { return v ? v + "%" : "0"; });
    chips(monC, [12, 24, 36, 48], "months", function (v) { return v + " oy"; });
    var rateIn = h("input", { class: "input", inputmode: "decimal", value: String(st.rate), maxlength: "4", "aria-label": "Yillik foiz" });
    rateIn.addEventListener("input", function () { st.rate = Math.min(80, parseFloat(rateIn.value.replace(",", ".")) || 0); calc(); });
    calc();
    return h("details", { class: "cr-box" }, [
      h("summary", null, [h("span", { text: "💳 Kredit yoki bo'lib to'lash: oyiga qancha?" })]),
      h("div", { class: "cr-in" }, [
        h("span", { class: "label", text: "Boshlang'ich to'lov" }), downC,
        h("span", { class: "label", text: "Muddat" }), monC,
        h("label", { class: "cr-rate" }, [h("span", { class: "label", text: "Yillik foiz" }), h("span", { class: "input-suffix" }, [rateIn, h("span", { text: "%" })])]),
        out,
        h("p", { class: "help", text: "Taxminiy hisob. Aniq shartlarni bank yoki sotuvchi bilan kelishing" + (ad.hasNasiya ? " — sotuvchi nasiyaga ham beradi." : ".") }),
      ]),
    ]);
  }
  // 💳 Nasiya bloki: naqd va nasiya narxi, kalkulyator, to'lov jadvali, shartlar
  function nasMoney(n, cur, short) { return cur === "USD" ? fmtNum(n) + " $" : fmtUzs(n, short); }
  function nasBlock(ad) {
    var n = ad.nas, r = n.raw || {}, cur = n.cur, base = n.total || n.cash, down = n.down || 0;
    var cmp = h("div", { class: "nas-cmp" }, [
      n.cash ? h("div", null, [h("small", { text: "Naqd" }), h("b", { text: nasMoney(n.cash, cur, true) })]) : null,
      n.total ? h("div", { class: "hl" }, [h("small", { text: "Nasiyada" }), h("b", { text: nasMoney(n.total, cur, true) })]) : null,
    ]);
    var out = h("div", { class: "nas-out", "aria-live": "polite" }), tbl = h("table", { class: "nas-sched" });
    var opts = [3, 6, 12, 18, 24, 36, 48, 60].filter(function (m) { return !n.months || m <= n.months; });
    if (n.months && opts.indexOf(n.months) < 0) opts.push(n.months);
    var st = { m: n.months || 12 };
    var chips = h("div", { class: "chips" });
    function draw() {
      chips.innerHTML = "";
      opts.forEach(function (m) { chips.appendChild(h("button", { type: "button", class: "chip", "aria-pressed": st.m === m ? "true" : "false", text: m + " oy", onclick: function () { st.m = m; haptic("select"); draw(); } })); });
      var monthly = st.m === n.months && n.monthly ? n.monthly : Math.round((base - down) / st.m / (cur === "UZS" ? 1000 : 1)) * (cur === "UZS" ? 1000 : 1);
      out.innerHTML = ""; tbl.innerHTML = "";
      out.appendChild(h("span", { class: "big", text: "≈ " + nasMoney(monthly, cur, false) + " / oy" }));
      out.appendChild(h("small", { text: (down ? "Boshlang'ich: " + nasMoney(down, cur, false) + (n.downPct ? " (" + n.downPct + "%)" : "") : "Boshlang'ichsiz") + " · " + st.m + " oy" }));
      [[down ? "Hozir (boshlang'ich)" : "Boshlang'ich", down ? nasMoney(down, cur, false) : "yo'q"], ["1–" + st.m + " oylar, har oy", nasMoney(monthly, cur, false)], ["Jami", nasMoney(st.m === n.months && n.total && !(n.raw && n.raw.auto === false) ? n.total : down + monthly * st.m, cur, false)]].forEach(function (rw) { tbl.appendChild(h("tr", null, [h("td", { text: rw[0] }), h("td", { text: rw[1] })])); });
    }
    draw();
    return h("section", { class: "nas-box2" }, [
      cmp,
      h("div", { class: "m-title", text: "💳 Nasiya kalkulyatori" }),
      chips, out, tbl,
      n.conditions && n.conditions.length ? h("ul", { class: "rent-cond" }, n.conditions.map(function (c) { return h("li", { text: c }); })) : null,
      h("p", { class: "help", text: (n.total ? "" : "Sotuvchi faqat naqd narxni yozgan — oylik to'lov taxminiy. ") + "Aniq shartlarni sotuvchi bilan kelishing va notarius orqali rasmiylashtiring." }),
    ]);
  }
  // 🔑 Ijara bloki: narxlar, holat, shartlar, kalkulyator, bozor narxi
  function rentBlock(ad) {
    var r = ad.rent, raw = r.raw || {};
    var rows = [];
    Object.keys(RENT_PER).forEach(function (k) { if (r.prices[k]) rows.push(h("div", { class: "rp" }, [h("b", { text: rentMoney(r.prices[k], r.cur, true) }), h("small", { text: "/ " + RENT_PER[k][0] })])); });
    var facts = [["🔒 Zalog", r.depositText], ["🧑‍✈️ Haydovchi", r.driverText], r.minDays ? ["📅 Eng kam", r.minDays + " kun"] : null, r.areaText ? ["🗺 Hudud", r.areaText] : null].filter(Boolean);
    var calcOut = h("div", { class: "rc-out" });
    var days = Math.max(r.minDays || 1, raw.prices && raw.prices.month && !raw.prices.day ? 30 : 3);
    var dval = h("b", { class: "rc-d" });
    function upd() {
      dval.textContent = days + " kun";
      var t = rentCalc(raw, days);
      calcOut.innerHTML = "";
      if (!t) return;
      calcOut.appendChild(h("span", { class: "rc-sum", text: rentMoney(t, r.cur) }));
      if (r.deposit) calcOut.appendChild(h("small", { text: "+ zalog " + rentMoney(r.deposit, r.cur, true) + " (qaytariladi)" }));
      if (days >= 2) calcOut.appendChild(h("small", { text: "≈ " + rentMoney(Math.round(t / days / 1000) * 1000 || Math.round(t / days), r.cur, true) + " / kun" }));
    }
    function step(d) { return function () { var mn = r.minDays || 1; days = Math.max(mn, Math.min(365, days + d)); haptic("select"); upd(); }; }
    var quick = h("div", { class: "chips" }, [1, 3, 7, 30].filter(function (n) { return n >= (r.minDays || 1); }).map(function (n) { return h("button", { type: "button", class: "chip", text: n + " kun", onclick: function () { days = n; haptic("select"); upd(); } }); }));
    upd();
    var mk = ad.rentInfo && ad.rentInfo.market;
    return h("section", { class: "rent-box" }, [
      h("div", { class: "rp-row" }, rows),
      h("dl", { class: "rent-facts" }, [].concat.apply([], facts.map(function (f) { return [h("dt", { text: f[0] }), h("dd", { text: f[1] })]; }))),
      r.conditions.length ? h("ul", { class: "rent-cond" }, r.conditions.map(function (c) { return h("li", { text: c }); })) : null,
      h("div", { class: "rent-calc" }, [
        h("div", { class: "m-title", text: "🧮 Ijara kalkulyatori" }),
        h("div", { class: "rc-row" }, [h("button", { type: "button", class: "icon-btn", "aria-label": "Kamaytirish", text: "−", onclick: step(-1) }), dval, h("button", { type: "button", class: "icon-btn", "aria-label": "Ko'paytirish", text: "+", onclick: step(1) })]),
        quick, calcOut,
      ]),
      ad.rentInfo && ad.rentInfo.busy ? h("div", { class: "rent-calbox" }, [h("div", { class: "m-title", text: "📅 Band va bo'sh kunlar" }), rentCalendar(ad.rentInfo.busy, { months: 2 })]) : null,
      mk ? h("p", { class: "m-foot", text: "📊 Bu modelning ijara bozor narxi: ~" + fmtNum(mk.median) + " $/kun (" + mk.count + " ta e'lon)" + (mk.diff <= -10 ? " — bu e'lon " + -mk.diff + "% arzon" : mk.diff >= 15 ? " — bu e'lon " + mk.diff + "% qimmat" : "") }) : null,
    ]);
  }
  function rentRequestSheet(ad) {
    var r = ad.rent, raw = r.raw || {};
    var today = new Date(); var iso = function (d) { return d.toISOString().slice(0, 10); };
    var st = { date: iso(today), days: String(Math.max(r.minDays || 1, 1)), phone: "", note: "" };
    var sum = h("p", { class: "help rent-sum" });
    function upd() { var n = parseInt(st.days, 10) || 0; var t = n ? rentCalc(raw, n) : null; sum.textContent = t ? n + " kunga: " + rentMoney(t, r.cur) + (r.deposit ? " + zalog " + rentMoney(r.deposit, r.cur, true) : "") : ""; }
    var dateIn = h("input", { class: "input", type: "date", min: iso(today), value: st.date, "aria-label": "Qaysi kundan" });
    dateIn.addEventListener("change", function () { st.date = dateIn.value; });
    var daysIn = h("input", { class: "input", type: "number", inputmode: "numeric", min: String(r.minDays || 1), max: "365", value: st.days, "aria-label": "Necha kun" });
    daysIn.addEventListener("input", function () { st.days = daysIn.value; upd(); });
    var phoneIn = h("input", { class: "input", type: "tel", inputmode: "tel", placeholder: "90 123 45 67", "aria-label": "Telefon raqamingiz" });
    phoneIn.addEventListener("input", function () { st.phone = phoneIn.value; });
    var noteIn = h("input", { class: "input", type: "text", maxlength: "150", placeholder: "Masalan: to'yga, Samarqandga borib kelish", "aria-label": "Izoh" });
    noteIn.addEventListener("input", function () { st.note = noteIn.value; });
    var send = h("button", { type: "button", class: "btn", text: "So'rov yuborish", onclick: function () {
      var n = parseInt(st.days, 10) || 0;
      if (n < (r.minDays || 1)) return toast("Eng kam muddat — " + (r.minDays || 1) + " kun");
      send.disabled = true; send.textContent = "Yuborilmoqda...";
      askWriteAccess().then(function () { return api("/api/rent/request", { json: { adId: ad.id, startDate: st.date, days: n, phone: st.phone ? "998" + digits(st.phone).slice(-9) : "", note: st.note } }); }).then(function (res) {
        send.disabled = false; send.textContent = "So'rov yuborish";
        if (!res.ok) return toast(res.error || "Xatolik");
        closeSheet(); haptic("success"); toast("✅ So'rov egasiga yuborildi. Rozi bo'lsa — bot raqamini yuboradi.");
      });
    } });
    upd();
    openSheet("🔑 Ijaraga so'rov", [
      h("div", { class: "group" }, [
        h("div", { class: "field" }, [h("span", { class: "label", text: "Qaysi kundan?" }), dateIn]),
        h("div", { class: "field" }, [h("span", { class: "label", text: "Necha kunga?" + (r.minDays > 1 ? " (kamida " + r.minDays + ")" : "") }), daysIn, sum]),
        h("div", { class: "field" }, [h("span", { class: "label", text: "Telefoningiz (ixtiyoriy)" }), phoneIn, h("p", { class: "help", text: "Egasi rozi bo'lsa, unga raqamingiz, sizga uning raqami yuboriladi." })]),
        h("div", { class: "field" }, [h("span", { class: "label", text: "Izoh (ixtiyoriy)" }), noteIn]),
      ]),
      h("p", { class: "help", text: "⚠️ Oldindan to'lov qilmang — mashinani ko'rib, shartnoma tuzing." }),
      send,
    ]);
  }
  function screenAd(m) {
    var id = Number(m[1]);
    app.appendChild(skeleton());
    var alive = true;
    api("/api/ads/" + id).then(function (r) {
      if (!alive) return;
      app.innerHTML = "";
      if (!r.ok) { app.appendChild(messageScreen("E'lon topilmadi", r.error || "", [h("button", { type: "button", class: "btn", text: "Bozorga qaytish", onclick: function () { replaceTo("/"); } })])); return; }
      var ad = r.ad;
      var n = ad.photos.length;
      var pos = h("span", { class: "pos", text: "1/" + Math.max(1, n) });
      var dots = n > 1 && n <= 8 ? h("div", { class: "dots", "aria-hidden": "true" }, ad.photos.map(function (_, i) { return h("i", { class: i ? "" : "on" }); })) : null;
      var track = h("div", { class: "track" }, ad.photos.map(function (src, i) { return h("img", { src: src, alt: ad.title + ", rasm " + (i + 1), loading: i ? "lazy" : "eager" }); }));
      track.addEventListener("scroll", function () {
        var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        pos.textContent = (i + 1) + "/" + n;
        if (dots) Array.prototype.forEach.call(dots.children, function (d, k) { d.className = k === i ? "on" : ""; });
      }, { passive: true });
      var heart = h("button", { type: "button", class: "heart", "aria-label": "Saqlash", "aria-pressed": ad.isFav ? "true" : "false" }, [icon("heart", ad.isFav)]);
      heart.addEventListener("click", toggleFav);
      var share = ad.channelUrl ? h("button", { type: "button", class: "share", "aria-label": "Ulashish", onclick: function () {
        logEvent("share_ad", { adId: ad.id });
        openLink("https://t.me/share/url?url=" + encodeURIComponent(ad.channelUrl) + "&text=" + encodeURIComponent(ad.title + (ad.year ? ", " + ad.year : "") + " — " + adPrice(ad)));
      } }, [icon("share")]) : null;
      var canFav = ad.status === "active" && !ad.isOwner;
      if (share && !canFav) share.style.right = "12px";
      recentAdd(ad);
      app.appendChild(h("div", { class: "gallery" }, [track, n > 1 ? pos : null, n > 1 && n <= 8 ? dots : null, share, canFav ? heart : null,
        ad.status === "sold" ? h("div", { class: "sold-veil" }, [h("span", { text: "SOTILDI" })]) : null]));

      // Narx va nom
      var priceText = ad.rent ? ad.rent.short : ad.status === "sold" && ad.soldPrice ? fmtPrice(ad.soldPrice) : (ad.priceUzs ? fmtUzs(ad.priceUzs) : fmtPrice(ad.price));
      var when = relDay(ad.createdAt);
      var badges = [];
      if (ad.rent) badges.push(h("span", { class: "badge rent", text: "🔑 Ijaraga beriladi" }), h("span", { class: "badge " + (ad.rent.status === "busy" ? "busy" : "free"), text: ad.rent.statusText }));
      if (ad.inspected) badges.push(h("span", { class: "badge insp", text: "🔍 Tekshirilgan: " + ad.inspected }));
      if (ad.rentInfo && ad.rentInfo.trusted) badges.push(h("span", { class: "badge trusted-rent", text: "✅ Ishonchli ijara" }));
      if (ad.isPremium) badges.push(h("span", { class: "badge premium", text: "💎 Premium e'lon" }));
      else if (ad.isVip) badges.push(h("span", { class: "badge vip", text: "★ VIP e'lon" }));
      if (ad.isUrgent) badges.push(h("span", { class: "badge urgent", text: "🚨 Shoshilinch sotiladi" }));
      if (ad.isNew) badges.push(h("span", { class: "badge new", text: "🆕 Yangi e'lon" }));
      if (ad.nasiya) badges.push(h("span", { class: "badge amber" }, [icon("card"), "Nasiyaga beriladi"]));
      if (ad.badge && !(ad.market && ad.status === "active")) badges.push(h("span", { class: "badge " + ad.badge.type, text: ad.badge.text }));
      app.appendChild(h("div", { class: "ad-head" }, [
        h("div", { class: "ad-price" }, [priceText,
          ad.status === "sold" && ad.soldPrice && ad.soldPrice !== ad.price ? h("s", { text: fmtPrice(ad.price) }) : (ad.priceDrop ? h("s", { text: fmtPrice(ad.priceDrop.old) }) : null),
          ad.priceDrop && ad.status === "active" ? h("span", { class: "drop-chip", text: "📉 −" + ad.priceDrop.pct + "%" }) : null,
          // 💱 ikkinchi valyutada taxminiy qiymat
          ad.status !== "sold" && fxRate() && !ad.rent ? h("span", { class: "fx-line", text: ad.priceUzs ? "≈ " + fmtPrice(ad.price) : "≈ " + fmtUzs(Math.round(Number(digits(ad.price)) * fxRate() / 1e5) * 1e5, true) }) : null]),
        h("div", { class: "ad-title", text: ad.title + (ad.year ? ", " + ad.year : "") }),
        h("div", { class: "ad-sub" }, [
          ad.region ? plate(ad.region, true) : null,
          when ? h("span", null, [icon("clock"), when]) : null,
          ad.views ? h("span", null, [icon("eye"), fmtNum(ad.views)]) : null,
          ad.saves > 0 ? h("span", null, [icon("heart"), String(ad.saves)]) : null,
        ]),
        badges.length ? h("div", { class: "badges" }, badges) : null,
      ]));

      if (ad.market && ad.status === "active" && !ad.rent) app.appendChild(priceMeter(Number(digits(ad.price)), ad.market));
      if (ad.rent) app.appendChild(rentBlock(ad));
      else if (ad.nas) app.appendChild(nasBlock(ad));
      else if (ad.status === "active" && flag("credit") && !ad.isOwner) app.appendChild(creditBlock(ad));

      // Asosiy ko'rsatkichlar
      var tiles = [["calendar", "Yili", ad.year], (ad.category === "special" ? ["gauge", "Ishlagan", ad.hours != null ? fmtNum(ad.hours) + " moto-soat" : "—"] : ["gauge", "Probeg", fmtKm(ad.probeg)]), ["gear", "Korobka", ad.trans], ["fuel", "Yoqilg'i", ad.fuel ? String(ad.fuel).replace(/\s*\+\s*/g, " + ") : ""]]
        .concat(ad.category === "truck" && ad.capacity ? [["gauge", "Yuk ko'tarish", String(ad.capacity).replace(".", ",") + " t"]] : [])
        .filter(function (t) { return t[2]; });
      app.appendChild(h("div", { class: "spec-row" }, tiles.map(function (t) { return h("div", { class: "sp" }, [h("span", { class: "sp-ic", "aria-hidden": "true" }, [icon(t[0])]), h("span", { class: "k", text: t[1] }), h("b", { class: "v", text: t[2] })]); })));
      // Sotuvchi
      if (ad.status === "active") {
        var sname = ad.dealer || "Xususiy sotuvchi";
        app.appendChild(h("div", { class: "seller" + (ad.dealer ? " trusted" : "") }, [
          h("span", { class: "av", text: ad.dealer ? ad.dealer.replace(/[^A-Za-zА-Яа-я0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase() || "AS" : "" }, ad.dealer ? null : [icon("user")]),
          h("span", { class: "who" }, [
            h("b", null, [ad.rent && !ad.dealer ? "Ijaraga beruvchi" : sname, ad.dealer ? h("span", { class: "ok" }, [icon("shield"), ad.rent ? "Ishonchli ijara" : "Ishonchli sotuvchi"]) : null]),
            h("small", { text: (ad.sellerAds ? ad.sellerAds + " ta faol e'lon" : "") + (ad.dealer ? " · Avtosalon" : "") }),
          ]),
        ]));
      }

      // 💬 Narx taklifi
      if (ad.offer && ad.status === "active") {
        if (ad.offer.pending > 0) app.appendChild(h("button", { type: "button", class: "offer-box in", onclick: function () { go("/my/ad/" + ad.id); } }, [h("span", { class: "oi", text: "💬" }), h("span", { class: "tx" }, [h("b", { text: ad.offer.pending + " ta narx taklifi" }), h("span", { text: "Xaridorlar javobingizni kutyapti" })]), h("span", { class: "btn sm", text: "Javob berish" })]));
        else if (ad.offer.can || ad.offer.mine) {
          app.appendChild(offerBlock(ad));
          if (pendingOfferAd === Number(ad.id)) { pendingOfferAd = null; if (ad.offer.can && (!ad.offer.mine || !/pending|countered|accepted/.test(ad.offer.mine.status))) setTimeout(function () { offerSheet(ad); }, 350); }
        }
      }
      var specs = h("dl", { class: "specs" });
      [["Kraska", ad.paint], ["Rangi", ad.color]].forEach(function (row) {
        if (!row[1]) return;
        specs.appendChild(h("dt", { text: row[0] })); specs.appendChild(h("dd", { text: row[1] }));
      });
      if (ad.region) { specs.appendChild(h("dt", { text: ad.district && catalog.districts ? "Joyi" : "Viloyat" })); specs.appendChild(h("dd", { text: catalog.districts ? placeText(ad.region, ad.district) : ad.region })); }
      if (ad.status === "active" && ad.phoneHidden) { specs.appendChild(h("dt", { text: "Telefon" })); specs.appendChild(h("dd", { class: "muted", text: "📵 Mashina band — raqam bo'shaganda ko'rinadi" })); }
      if (ad.status === "active" && ad.phone) {
        specs.appendChild(h("dt", { text: "Telefon" }));
        specs.appendChild(h("dd", null, [h("a", { class: "tel-link", href: "tel:+" + digits(ad.phone), onclick: function () { logEvent("call", { adId: ad.id }); } }, [fmtPhone(ad.phone)])]));
        if (ad.phone2) { specs.appendChild(h("dt", { text: "2-raqam" })); specs.appendChild(h("dd", null, [h("a", { class: "tel-link", href: "tel:+" + digits(ad.phone2), onclick: function () { logEvent("call", { adId: ad.id }); } }, [fmtPhone(ad.phone2)])])); }
      }
      app.appendChild(h("p", { class: "sec-title", text: "Batafsil" }));
      app.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [specs])]));
      [["Nasiya (bo'lib to'lash)", ad.nas ? null : ad.nasiya], ["Maxsus taklif", ad.dealerOffer], ["Barter", ad.barter], ["Mashina tarixi", ad.history]].forEach(function (b) {
        if (!b[1]) return;
        app.appendChild(h("p", { class: "sec-title", text: b[0] }));
        app.appendChild(h("div", { class: "group" }, [h("div", { class: "field text-block", text: b[1] })]));
      });

      if (ad.status === "active" && !ad.isOwner) app.appendChild(h("div", { class: "safety" }, [h("span", { text: "🔒" }), h("span", { text: ad.rent ? "Mashinani ko'rmasdan oldindan to'lov qilmang. Ijara shartnomasini tuzing, mashina holatini rasmga oling." : "Mashinani ko'rmasdan va hujjatlarini tekshirmasdan oldindan pul o'tkazmang." })]));
      if (ad.status === "active" && !ad.isOwner && !ad.rent && flag("services") && flag("svcFeed")) app.appendChild(svcAdBlock(ad)); // 🛠 Bu mashina uchun
      var links = [];
      if (ad.isOwner && ad.status === "active" && ((ad.rent && flag("wanted")) || (ad.nas && flag("wantedNas")) || (!ad.rent && flag("wantedBuy")))) app.appendChild(wantForAdBlock(ad)); // 🔎 mos so'rovlar
      if (ad.isOwner && ad.status !== "sold") links.push(listItem({ icon: "edit", color: "#1667d9", title: "E'lonni boshqarish", sub: ad.rent ? "Bo'sh / band, tahrir, VIP" : "Sotildi, narx, tahrir, VIP", onclick: function () { go("/my/ad/" + ad.id); } }));
      if (me && me.isAdmin && flag("adminEdit") && (ad.status === "active" || ad.status === "pending")) links.push(listItem({ icon: "edit", color: "#ff9500", title: "✏️ Admin: ma'lumotni tuzatish", sub: "Yil, probeg, rang, narx… kanal posti ham yangilanadi", onclick: function () {
        api("/api/admin/ad/" + ad.id).then(function (x) { if (!x.ok) return toast(x.error || "Xato"); adminEditSheet(x.ad, "active", function () { render(); }); });
      } }));
      if (ad.channelUrl) links.push(listItem({ icon: "send", color: "#2aabee", title: ad.hasVideo ? "Kanalda ko'rish (video bilan)" : "Kanalda ko'rish", sub: "Post, izohlar va baholar", onclick: function () { logEvent("channel", { adId: ad.id }); openLink(ad.channelUrl); } }));
      if (links.length) { app.appendChild(h("div", { class: "list", style: "margin-top:16px" }, links)); }

      if (r.similar && r.similar.length) {
        app.appendChild(h("p", { class: "sec-title", text: "O'xshash e'lonlar" }));
        app.appendChild(h("div", { class: "similar" }, r.similar.map(function (it) { return adCard(it, null, true); })));
      }

      // 📵 Ijara mashinasi band — raqam ko'rinmaydi; so'rov yuborish mumkin (doimiy band bo'lmasa)
      if (ad.status === "active" && ad.phoneHidden) {
        var canReq = ad.rentInfo && ad.rentInfo.canRequest;
        showActionBar([
          canReq ? h("button", { type: "button", class: "btn rent-req wide", onclick: function () { rentRequestSheet(ad); } }, ["🔑 Keyingi sanaga so'rov"]) : h("div", { class: "busy-note" }, [h("b", { text: "🔴 Mashina hozir band" }), h("small", { text: ad.phoneHidden === "perm" ? "Bo'shaganda raqam shu yerda ko'rinadi" : "Raqam mashina bo'shaganda ko'rinadi" })]),
          canFav ? h("button", { type: "button", class: "icon-btn", "aria-label": "Saqlash", "aria-pressed": ad.isFav ? "true" : "false", onclick: function () { toggleFav(); } }, [icon("heart", ad.isFav)]) : null,
        ].filter(Boolean));
      }
      // Pastdagi doimiy panel: qo'ng'iroq — hammaga (egasi va admin ham raqamni ko'rsin)
      var barKids = null;
      if (ad.status === "active" && ad.phone) {
        var barHeart = canFav ? h("button", { type: "button", class: "icon-btn", "aria-label": "Saqlash", "aria-pressed": ad.isFav ? "true" : "false", onclick: toggleFav }, [icon("heart", ad.isFav)]) : null;
        barKids = [
          h("a", { class: "btn", href: "tel:+" + digits(ad.phone), "aria-label": "Qo'ng'iroq qilish: " + fmtPhone(ad.phone), onclick: function (e) {
            logEvent("call", { adId: ad.id });
            // ☎️ 2 ta raqam bo'lsa — qaysi biriga qo'ng'iroq qilishni tanlash
            if (ad.phone2) { e.preventDefault(); openSheet("Qaysi raqamga qo'ng'iroq qilasiz?", [h("div", { class: "group" }, [ad.phone, ad.phone2].map(function (p, i) { return listItem({ icon: "phone", color: "#34c759", title: fmtPhone(p), sub: i ? "2-raqam" : "Asosiy raqam", onclick: function () { location.href = "tel:+" + digits(p); } }); }))]); }
          } }, [icon("phone"), h("span", { class: "call-t" }, [h("b", { text: "Qo'ng'iroq qilish" }), h("small", { text: fmtPhone(ad.phone) + (ad.phone2 ? " +1" : "") })])]),
          h("button", { type: "button", class: "icon-btn", "aria-label": "Raqamdan nusxa olish", onclick: function () { copyText("+" + digits(ad.phone), "Raqam nusxalandi"); logEvent("copy_phone", { adId: ad.id }); } }, [icon("copy")]),
          barHeart,
        ].filter(Boolean);
        // 🔑 Ijaraga so'rov
        if (ad.rentInfo && ad.rentInfo.canRequest) barKids.unshift(h("button", { type: "button", class: "btn rent-req", "aria-label": "Ijaraga so'rov yuborish", onclick: function () { rentRequestSheet(ad); } }, ["🔑 So'rov"]));
      }
      if (barKids) showActionBar(barKids);
      if (pendingRentAd === Number(ad.id)) { pendingRentAd = null; if (ad.rentInfo && ad.rentInfo.canRequest) setTimeout(function () { rentRequestSheet(ad); }, 350); }

      function toggleFav() {
        var on = !ad.isFav; ad.isFav = on;
        [heart, barHeart].forEach(function (hb) { if (!hb) return; hb.setAttribute("aria-pressed", on ? "true" : "false"); hb.innerHTML = ""; hb.appendChild(icon("heart", on)); });
        haptic("select");
        api("/api/favorites/" + ad.id, { json: { on: on } }).then(function (res) {
          if (!res.ok) { toast(res.error || "Xatolik"); return; }
          toast(on ? "Saqlandi. Narxi tushsa, bot xabar beradi." : "Saqlanganlardan olib tashlandi");
          market.items.forEach(function (it) { if (it.id === ad.id) it.isFav = on; });
        });
      }
    });
    return function () { alive = false; hideActionBar(); };
  }
  // =====================================================================
  // 🏢 SALON REKLAMALARI: bozor tepasidagi lenta, e'lonlar orasidagi karta, salon sahifasi
  // =====================================================================
  var salonAds = { at: 0, items: [], p: null };
  function loadSalonAds() {
    if (salonAds.p) return salonAds.p;
    if (salonAds.at && Date.now() - salonAds.at < 120000) return Promise.resolve(salonAds.items);
    salonAds.p = api("/api/salon-ads").then(function (r) {
      salonAds.items = r && r.ok ? r.items || [] : []; salonAds.at = Date.now(); salonAds.p = null; return salonAds.items;
    }, function () { salonAds.p = null; return []; });
    return salonAds.p;
  }
  function initials(name) {
    var w = String(name || "A").replace(/[«»"']/g, "").trim().split(/\s+/);
    return ((w[0] || "A").charAt(0) + (w[1] ? w[1].charAt(0) : "")).toUpperCase();
  }
  function salonMedia(sa, cls) {
    return h("div", { class: "s-media" + (cls ? " " + cls : "") }, [
      h("span", { class: "s-fallback", text: initials(sa.salonName) }),
      sa.img ? h("img", { src: sa.img, alt: sa.salonName, loading: "lazy", decoding: "async", onerror: function () { this.remove(); } }) : null,
      sa.mediaType === "video" ? h("span", { class: "s-play", "aria-hidden": "true" }, [icon("play", true)]) : null,
    ]);
  }
  function salonWho(sa) {
    return h("div", { class: "s-who" }, [h("span", { class: "s-ava", text: initials(sa.salonName), "aria-hidden": "true" }), h("span", { class: "nm", text: sa.salonName }), icon("shield")]);
  }
  function openSalon(sa) { haptic("select"); go("/salon/" + sa.id); }
  // Bozor tepasidagi gorizontal lenta
  function salonStrip(items) {
    return h("section", { class: "s-strip", "aria-label": "Avtosalonlar takliflari" }, [
      h("div", { class: "s-head" }, [h("b", { text: "Avtosalonlar takliflari" }), h("span", { class: "ad-label", text: "Reklama" })]),
      h("div", { class: "s-row" }, items.map(function (sa) {
        return h("button", { type: "button", class: "s-card", "aria-label": sa.salonName + ": " + sa.short, onclick: function () { openSalon(sa); } }, [
          salonMedia(sa),
          h("div", { class: "s-body" }, [salonWho(sa), h("p", { class: "s-txt", text: sa.short })]),
        ]);
      })),
    ]);
  }
  // E'lonlar orasidagi keng karta (har 8 ta e'londan keyin)
  function salonFeedCard(sa) {
    return h("button", { type: "button", class: "s-feed", "aria-label": "Reklama — " + sa.salonName, onclick: function () { openSalon(sa); } }, [
      salonMedia(sa),
      h("div", { class: "s-body" }, [
        h("span", { class: "ad-label", text: "Reklama · Avtosalon" }),
        salonWho(sa),
        h("p", { class: "s-txt", text: sa.short }),
        h("span", { class: "s-more" }, ["Batafsil", icon("chev")]),
      ]),
    ]);
  }
  function screenSalon(m) {
    var id = Number(m[1]), alive = true;
    var body = h("div"); body.appendChild(skeleton()); app.appendChild(body);
    api("/api/salon-ads/" + id).then(function (r) {
      if (!alive) return;
      body.innerHTML = "";
      if (!r.ok) return body.appendChild(emptyState("Reklama topilmadi", r.error || "", "Bozorga qaytish", function () { go("/"); }, "building"));
      var sa = r.salon;
      function trackCall() { api("/api/salon-ads/" + sa.id + "/call", { json: {} }); }
      var hero = h("div", { class: "s-hero" });
      if (sa.mediaType === "video" && sa.video) {
        var v = h("video", { src: sa.video, controls: true, playsinline: true, preload: "metadata" });
        if (sa.img) v.setAttribute("poster", sa.img);
        v.addEventListener("error", function () {
          hero.innerHTML = ""; hero.appendChild(salonMedia(sa, "big"));
          if (sa.channelUrl) hero.appendChild(h("button", { type: "button", class: "btn secondary s-watch", text: "Videoni kanalda ko'rish", onclick: function () { openLink(sa.channelUrl); } }));
        });
        hero.appendChild(v);
      } else hero.appendChild(salonMedia(sa, "big"));
      body.appendChild(hero);
      body.appendChild(h("div", { class: "s-title" }, [
        h("span", { class: "s-ava big", text: initials(sa.salonName), "aria-hidden": "true" }),
        h("div", { style: "min-width:0" }, [h("h1", { class: "page s-name", text: sa.salonName }), h("span", { class: "badge trust" }, [icon("shield"), "Ishonchli avtosalon"])]),
      ]));
      if (r.stats) body.appendChild(h("div", { class: "notice", style: "margin-bottom:12px" }, [h("span", { text: "📊" }), h("div", null, [
        h("b", { text: "Reklamangiz natijasi (faqat siz ko'rasiz)" }),
        h("span", { class: "s", text: "Ochishdi: " + r.stats.opens + " · Qo'ng'iroq: " + r.stats.calls + (sa.until ? " · Ilovada " + fmtDateTime(sa.until) + " gacha" : "") }),
      ])]));
      body.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [h("p", { class: "s-text", text: sa.text })])]));
      var items = [];
      if (sa.location) items.push(listItem({ icon: "pin", color: "#ff3b30", title: sa.location, sub: "Xaritada ko'rish", onclick: function () { openLink("https://yandex.uz/maps/?text=" + encodeURIComponent(sa.location)); } }));
      sa.phones.forEach(function (p) {
        items.push(listItem({ icon: "phone", color: "#34c759", title: fmtPhone(p), sub: "Qo'ng'iroq qilish", onclick: function () { trackCall(); location.href = "tel:+" + digits(fmtPhone(p)); } }));
      });
      if (sa.channelUrl) items.push(listItem({ icon: "send", color: "#2aabee", title: "Kanaldagi posti", onclick: function () { openLink(sa.channelUrl); } }));
      if (items.length) body.appendChild(h("div", { class: "list", style: "margin-top:12px" }, items));
      if (r.ads && r.ads.length) {
        body.appendChild(h("p", { class: "sec-title", text: "Salondagi mashinalar · " + r.ads.length }));
        body.appendChild(h("div", { class: "cards" }, r.ads.map(function (it) { return adCard(it); })));
      }
      if (sa.phones.length) {
        var ph = "+" + digits(fmtPhone(sa.phones[0]));
        showActionBar([
          h("a", { class: "btn", href: "tel:" + ph, "aria-label": "Qo'ng'iroq qilish: " + fmtPhone(sa.phones[0]), onclick: trackCall }, [icon("phone"), "Qo'ng'iroq qilish"]),
          h("button", { type: "button", class: "icon-btn", "aria-label": "Raqamdan nusxa olish", onclick: function () { copyText(ph, "Raqam nusxalandi"); } }, [icon("copy")]),
        ]);
      }
    });
    return function () { alive = false; hideActionBar(); };
  }

  function showActionBar(kids) {
    hideActionBar();
    document.body.appendChild(h("div", { class: "actionbar", id: "actionbar" }, [h("div", { class: "actionbar-in" }, kids)]));
    document.body.classList.add("has-actionbar");
  }
  function hideActionBar() {
    var b = document.getElementById("actionbar"); if (b) b.remove();
    document.body.classList.remove("has-actionbar");
  }

  // =====================================================================
  // 3. E'LON BERISH / TAHRIRLASH FORMASI
  // =====================================================================
  var DRAFT_KEY = "ad_draft_v1";
  function draftKey() { return DRAFT_KEY + "_" + (me && me.user ? me.user.id : "0"); }

  // "E'lon berish" — har safar holatni serverdan yangilab olamiz:
  // admin tasdiqlagan/rad etgan bo'lsa, ilovani qayta ochmasdan forma ochiladi.
  function screenNew(m, query) {
    app.appendChild(skeleton());
    var alive = true, inner = null;
    refreshMe().catch(function () {}).then(function () {
      if (!alive) return;
      app.innerHTML = "";
      inner = screenSell(m, query) || null;
    });
    return function () { alive = false; if (inner) inner(); };
  }
  function openNewForm() {
    var path = (location.hash.slice(1) || "/").split("?")[0];
    if (path === "/new") render(); else go("/new");
  }

  function screenSell(m, query, editAd) {
    var isEdit = !!editAd;
    if (!isEdit && !me.canPost) {
      var why = {
        pending: ["Oldingi e'loningiz tekshirilmoqda", "Admin uni tasdiqlagach yoki rad etgach, yangi e'lon bera olasiz. Natijani bot sizga yozadi."],
        limit: [(me.adLimit || "") + (me.adLimit ? " ta " : "") + "faol e'lon chegarasi", "Yangi e'lon berish uchun faol e'lonlaringizdan birini «Sotildi» deb belgilang."],
        banned: ["E'lon berish yopilgan", ""],
      }[me.code] || ["Hozircha e'lon berib bo'lmaydi", ""];
      logEvent("form_blocked", { code: me.code });
      app.appendChild(messageScreen(why[0], why[1] || me.message || "", [
        h("button", { type: "button", class: "btn", text: "Mening e'lonlarim", onclick: function () { replaceTo("/my"); } }),
        h("button", { type: "button", class: "btn ghost", text: "Bozorga qaytish", onclick: function () { replaceTo("/"); } }),
      ], me.code === "pending" ? "KUTING" : null));
      return;
    }
    if (!isEdit) logEvent("form_open");
    var refs = {};
    var S = {
      brandId: null, modelId: null, modelText: "", customModel: false, fullName: "",
      year: "", probeg: "", salon: false, probegSpecial: "", paint: "", color: "", colorCustom: "", trans: "", fuel: "",
      price: "", currency: "USD", category: "car", capacity: "", hours: "", phone: "", region: "", district: "", history: "", barter: "", nasiya: false, nasiyaTerms: "", offer: "", urgent: false,
      deal: "sale", rent: null, // 🔑 ijara
      phone2: "", // ☎️ 2-raqam
      nas: null, // 💳 nasiya
    };
    function nasDefaults() { return { cur: catalog.fx && catalog.fx.on ? "UZS" : "USD", cash: "", total: "", down: "", months: 0, monthly: "", req: { passport: false, guarantor: false, job: false }, contract: "", docs: "", late: "", note: "" }; }
    function rentDefaults() { return { cur: catalog.fx && catalog.fx.on ? "UZS" : "USD", prices: {}, driver: "", deposit: "", minDays: 0, area: "", req: { license: false, exp: "", age: 0, passport: false }, fuel: "", km: "", kmExtra: "", insurance: false, delivery: "no", loader: false, operator: false }; }
    var photos = []; // { key, file, blob, url, token, ref, status, progress }
    var video = null;
    var keySeq = 0;
    var submitting = false;

    if (isEdit) {
      ["brandId", "modelId", "modelText", "customModel", "fullName", "year", "probeg", "salon", "probegSpecial", "paint", "color", "colorCustom", "trans", "fuel", "price", "currency", "category", "capacity", "hours", "phone", "phone2", "region", "district", "history", "barter", "nasiya", "nasiyaTerms", "offer"].forEach(function (k) { if (editAd[k] !== undefined && editAd[k] !== null) S[k] = editAd[k]; });
      if (editAd.deal === "nasiya" && editAd.nas) { S.deal = "nasiya"; var en = editAd.nas; S.nas = Object.assign(nasDefaults(), { cur: en.cur, cash: en.cash ? fmtNum(en.cash) : "", total: en.total ? fmtNum(en.total) : "", down: en.down ? fmtNum(en.down) : "", months: en.months || 0, monthly: en.auto === false && en.monthly ? fmtNum(en.monthly) : "", req: Object.assign(nasDefaults().req, en.req || {}), contract: en.contract || "", docs: en.docs || "", late: en.late || "", note: en.note || "" }); }
      if (editAd.deal === "rent" && editAd.rent) { S.deal = "rent"; S.rent = Object.assign(rentDefaults(), editAd.rent); S.rent.req = Object.assign(rentDefaults().req, editAd.rent.req || {}); }
      photos = editAd.photos.map(function (p) { return { key: ++keySeq, ref: p.ref, url: p.url, status: "done", progress: 1 }; });
      if (editAd.hasVideo) video = { key: ++keySeq, old: true, status: "done" };
    } else {
      try { var raw = localStorage.getItem(draftKey()); if (raw) Object.assign(S, JSON.parse(raw)); } catch (e) {}
      if (query.get("brandId")) { S.brandId = Number(query.get("brandId")); S.modelId = query.get("modelId") ? Number(query.get("modelId")) : null; S.customModel = false; }
      if (query.get("year")) S.year = query.get("year");
      if (S.brandId !== null && S.brandId !== 0 && !brandById(S.brandId)) { S.brandId = null; S.modelId = null; }
      if (!S.phone && me.lastPhone) S.phone = String(me.lastPhone).replace(/^998/, "");
      if (query.get("deal") === "rent") S.deal = "rent";
    }
    if (!editAd && query && query.get && query.get("deal") === "nasiya") S.deal = "nasiya";
    if (S.deal === "rent" && !rentOn()) S.deal = "sale";
    if (S.deal === "nasiya" && !flag("nasiya")) S.deal = "sale";
    if (!S.nas || typeof S.nas !== "object") S.nas = nasDefaults();
    var isNasForm = function () { return S.deal === "nasiya"; };
    if (!S.rent || typeof S.rent !== "object") S.rent = rentDefaults();
    var isRentForm = function () { return S.deal === "rent"; };

    function touched() {
      if (!isEdit) { try { localStorage.setItem(draftKey(), JSON.stringify(S)); } catch (e) {} }
      updateSign();
      renderFx();
      updateSections();
      setClosingConfirm(true);
      scheduleHint();
    }
    // 💡 Narx maslahati: shu model + yil + karobka bo'yicha bozor narxi (kanal belgisi bilan bir xil hisob)
    var hintTimer = null, hintKey = "", hintData = null;
    function scheduleHint() { clearTimeout(hintTimer); hintTimer = setTimeout(updateHint, 500); }
    function updateHint() {
      if (!refs.hint) return;
      var modelId = S.brandId > 0 && !S.customModel ? S.modelId : null;
      var text = modelId ? "" : carName();
      if (!S.year || (!modelId && text.length < 3)) { refs.hint.hidden = true; return; }
      var key = [modelId, text, S.year, S.trans].join("|");
      if (key === hintKey && hintData) return renderHint();
      hintKey = key;
      api("/api/price-hint", { json: { modelId: modelId, text: text, year: S.year, trans: S.trans } }).then(function (r) {
        if (key !== hintKey) return;
        hintData = r && r.ok && r.found ? r : null;
        renderHint();
      });
    }
    function renderHint() {
      var r = hintData, el = refs.hint;
      el.innerHTML = "";
      if (!r) { el.hidden = true; return; }
      el.hidden = false;
      var price = formUsd();
      var diff = price ? Math.round((price - r.median) / r.median * 100) : null;
      var cls = "", head = "💡 Bozor narxi", text;
      if (diff === null) text = "Bunday mashinalar ~" + fmtNum(r.median) + " $ turadi.";
      else if (diff <= -5) { cls = "good"; head = "✅ Yaxshi narx — tez sotiladi"; text = "Bozor narxi ~" + fmtNum(r.median) + " $. Sizniki " + Math.abs(diff) + "% arzon" + (r.confident ? " — kanalda «🔥 Bozordan arzon» belgisi bilan chiqadi." : "."); }
      else if (diff < 10) { cls = "ok"; head = "👍 Bozor narxida"; text = "Bunday mashinalar ~" + fmtNum(r.median) + " $ turadi. Biroz tushirsangiz, «arzon» belgisi bilan chiqadi."; }
      else { cls = "high"; head = "⚠️ Bozordan " + diff + "% qimmat"; text = "Bunday mashinalar ~" + fmtNum(r.median) + " $ turadi. Qimmat e'lonlar sekinroq sotiladi."; }
      el.className = "price-hint " + cls;
      var left = price ? Math.max(3, Math.min(97, ((price - r.median) / r.median + 0.3) / 0.6 * 100)) : 50;
      el.appendChild(h("b", { text: head }));
      el.appendChild(h("p", { text: text }));
      el.appendChild(h("div", { class: "ph-bar" }, [h("i"), price ? h("span", { class: "pin", style: "left:" + left + "%" }) : null]));
      el.appendChild(h("div", { class: "ph-sc" }, [h("span", { text: fmtNum(r.low) + " $" }), h("span", { text: r.label.split(" · ")[0] + (r.confident ? "" : " (taxminiy)") }), h("span", { text: fmtNum(r.high) + " $" })]));
    }
    // Bo'lim sarlavhalari: raqam → to'ldirilgach ✓ (qaysi bo'lim qolganini bir qarashda ko'rish uchun)
    function secTitle(n, text, opt) {
      var el = h("p", { class: "group-title" }, [h("span", { class: "step", text: String(n) }), text, opt ? h("span", { class: "opt", text: opt }) : null]);
      refs["sec" + n] = el;
      return el;
    }
    function updateSections() {
      if (!refs.sec1) return;
      var e = validate();
      var done = {
        1: !e.brand && !e.model && !e.year,
        2: !e.paint && !e.color && !e.trans && !e.fuel,
        3: !e.price && !e.nas && !e.rent && !e.phone && !e.region,
        4: !e.photos && !e.video && photos.length > 0 && !uploading(),
      };
      if (refs.progBar) {
        var NAMES = { 1: "Mashina", 2: "Holati", 3: "Narx va aloqa", 4: "Rasmlar" };
        var cntDone = [1, 2, 3, 4].filter(function (k) { return done[k]; }).length;
        var next = [1, 2, 3, 4].filter(function (k) { return !done[k]; })[0];
        Array.prototype.forEach.call(refs.progBar.children, function (bar, i) { bar.className = done[i + 1] ? "d" : (i + 1 === next ? "cur" : ""); });
        refs.progT.textContent = cntDone === 4 ? "✅ Hammasi tayyor" : cntDone + " / 4 bo'lim tayyor";
        refs.progN.textContent = next ? "Keyingi: " + NAMES[next] : "Joylashingiz mumkin";
      }
      [1, 2, 3, 4].forEach(function (k) {
        var el = refs["sec" + k];
        if (!el || el.classList.contains("done") === done[k]) return;
        el.classList.toggle("done", done[k]);
        var st = el.querySelector(".step");
        st.innerHTML = "";
        if (done[k]) st.appendChild(icon("check")); else st.textContent = String(k);
      });
    }
    function carName() {
      if (S.brandId === 0) return S.fullName.trim();
      var b = brandById(S.brandId);
      if (!b) return "";
      var mm = S.customModel ? S.modelText.trim() : ((b.models.find(function (x) { return x.id === S.modelId; }) || {}).name || "");
      return (b.name + " " + mm).trim();
    }
    function updateSign() {
      var name = carName();
      refs.signCar.textContent = (name || "Mashinangiz") + (S.year ? ", " + S.year : "");
      refs.signCar.classList.toggle("empty-v", !name);
      var p = S.currency === "UZS" ? (digits(S.price) ? fmtUzs(formUzs(), true) : "") : (fmtNum(S.price) ? fmtNum(S.price) + " $" : "");
      if (isRentForm()) { var k0 = Object.keys(RENT_PER).find(function (k) { return digits(S.rent.prices[k]); }); p = k0 ? rentMoney(rentNum(S.rent.prices[k0]), S.rent.cur, true) + " / " + RENT_PER[k0][0] : ""; }
      if (isNasForm()) { var nb = nasNum(S.nas.total) || nasNum(S.nas.cash), np = nb && nasNum(S.nas.down) ? Math.round(nasNum(S.nas.down) / nb * 100) : 0; p = nb ? nasMoney(nb, S.nas.cur, true) + (np ? " · " + np + "% dan" : "") : ""; }
      if (refs.signTitle) { refs.signTitle.textContent = isRentForm() ? "IJARAGA" : isNasForm() ? "NASIYAGA" : "SOTILADI"; refs.signTitle.classList.toggle("nas", isNasForm()); }
      refs.signPrice.textContent = p || "Narxi ...";
      refs.signPrice.classList.toggle("empty-v", !p);
      var ph = fmtPhone(S.phone);
      refs.signPhone.textContent = ph || "+998 __ ___ __ __";
      refs.signPhone.classList.toggle("empty-v", !ph);
    }
    // 💱 Valyuta tugmasi: $ | so'm (admin «So'mda narx» ni o'chirsa — faqat $)
    function formUsd() {
      var n = Number(digits(S.price)) || 0;
      if (S.currency !== "UZS") return n;
      if (n && n < 100000) n *= 1e6; // «127» → 127 mln so'm
      return fxRate() ? Math.round(n / fxRate()) : 0;
    }
    function formUzs() { var n = Number(digits(S.price)) || 0; if (n && n < 100000) n *= 1e6; return Math.round(n / 1000) * 1000; }
    function renderFx() {
      if (!refs.fx) return;
      var on = S.currency === "UZS" && digits(S.price);
      refs.fx.hidden = !on;
      if (on) refs.fx.textContent = "≈ " + fmtNum(formUsd()) + " $ · kurs: 1 $ = " + fmtNum(Math.round(fxRate())) + " so'm. Kanalda ikkalasi ham ko'rinadi.";
    }
    function curToggle() {
      if (!(catalog.fx && catalog.fx.on) && S.currency !== "UZS") return h("span", { text: "$" });
      var box = h("span", { class: "cur-tg", role: "group", "aria-label": "Valyuta" });
      [["USD", "$"], ["UZS", "so'm"]].forEach(function (c) {
        box.appendChild(h("button", { type: "button", class: (S.currency || "USD") === c[0] ? "on" : "", "aria-pressed": (S.currency || "USD") === c[0] ? "true" : "false", text: c[1], onclick: function () {
          if ((S.currency || "USD") === c[0]) return;
          haptic("select"); S.currency = c[0]; S.price = "";
          refs.priceInp.value = ""; refs.priceInp.placeholder = c[0] === "UZS" ? "Masalan: 127 000 000" : "Masalan: 8500"; refs.priceInp.maxLength = c[0] === "UZS" ? 15 : 7;
          if (refs.priceSfx) refs.priceSfx.textContent = c[1];
          [].forEach.call(box.children, function (b) { var on = b.textContent === c[1]; b.className = on ? "on" : ""; b.setAttribute("aria-pressed", on ? "true" : "false"); });
          setError(refs, "price", ""); renderFx(); if (hintData) renderHint(); updateSign(); touched(); refs.priceInp.focus();
        } }));
      });
      return box;
    }
    function inp(key, attrs, errKey) { return textInput(S, key, attrs, function () { setError(refs, errKey || key, ""); touched(); }); }
    function ta(key, attrs) { return textArea(S, key, attrs, touched); }
    function chips(key, items, isActive, onPick, opts) {
      return chipGroup("lbl-" + key, items, isActive, function (it) { onPick(it); setError(refs, key, ""); touched(); }, opts);
    }

    // Qog'oz
    refs.signCar = h("p", { class: "sign-car" });
    refs.signPrice = h("p", { class: "sign-price" });
    refs.signPhone = h("p", { class: "sign-phone" });
    if (isEdit) app.appendChild(h("h1", { class: "page", text: "E'lonni tahrirlash" }));
    app.appendChild(h("div", { class: "sign-wrap" }, [
      h("div", { class: "sign", "aria-label": "E'loningiz ko'rinishi" }, [(refs.signTitle = h("p", { class: "sign-title", text: "SOTILADI" })), refs.signCar, refs.signPrice, refs.signPhone]),
      h("p", { class: "sign-note", text: isEdit ? "O'zgarishlar admin tekshiruvidan so'ng kanaldagi e'longa tushadi." : "Pastdagi ma'lumotlarni to'ldiring — e'loningiz kanalda shu ma'lumotlar bilan chiqadi." + (me.paidAds ? " E'lon joylash: " + fmtNum(me.adPrice) + " so'm." : "") }),
    ]));
    // 📍 Jarayon: 4 bo'lim — qaysi biri tayyor, keyingisi nima
    refs.progT = h("span", { class: "pt" }); refs.progN = h("span", { class: "pn" });
    refs.progBar = h("div", { class: "pbar" }, [h("i"), h("i"), h("i"), h("i")]);
    app.appendChild(h("div", { class: "form-progress", "aria-live": "polite" }, [h("div", { class: "pl" }, [refs.progT, refs.progN]), refs.progBar]));

    // --- Mashina ---
    var modelField = h("div", { class: "slot" });
    function renderModelField() {
      modelField.innerHTML = "";
      if (S.brandId === null) return;
      if (S.brandId === 0) {
        modelField.appendChild(field(refs, "model", "Marka va model", inp("fullName", { placeholder: "Masalan: Changan UNI-V", maxlength: "60", autocomplete: "off", "aria-labelledby": "lbl-model" }, "model")));
        return;
      }
      var b = brandById(S.brandId);
      var custom = h("div", { class: "reveal" });
      function renderCustom() {
        custom.innerHTML = "";
        if (S.customModel) custom.appendChild(inp("modelText", { placeholder: b.name + " modelini yozing", maxlength: "60", autocomplete: "off", "aria-labelledby": "lbl-model" }, "model"));
      }
      modelField.appendChild(field(refs, "model", "Model", h("div", null, [
        chips("model", function () { return b.models.filter(function (m) { return !catsOn() || (m.category || "car") === (S.category || "car"); }).concat([{ id: -1, name: "Ro'yxatda yo'q", dashed: true }]); },
          function (x) { return x.id === -1 ? S.customModel : (!S.customModel && S.modelId === x.id); },
          function (x) {
            if (x.id === -1) { S.customModel = true; S.modelId = null; } else { S.customModel = false; S.modelId = x.id; }
            renderCustom();
            if (S.customModel) setTimeout(function () { var i = document.getElementById("in-modelText"); if (i) i.focus(); }, 30);
          }, { collapse: 12 }),
        custom,
        // Shu markaning boshqa toifadagi modellari (masalan Chevrolet → 🚚 Labo): bosilsa toifa o'zi almashadi
        (function () {
          if (!catsOn()) return null;
          var other = b.models.filter(function (m) { return (m.category || "car") !== (S.category || "car"); });
          if (!other.length) return null;
          return h("div", { class: "cross-cat" }, [h("span", { class: "help", text: "Boshqa toifada:" })].concat(other.slice(0, 6).map(function (m) {
            var c = CAT_UI[m.category || "car"] || {};
            return h("button", { type: "button", class: "chip dashed", text: c.e + " " + m.name + " — " + c.t, onclick: function () {
              haptic("select"); S.category = m.category || "car"; S.modelId = m.id; S.customModel = false;
              if (catField) [].forEach.call(catField.querySelectorAll("button"), function (bt, i) { var on = ["car", "truck", "special"][i] === S.category; bt.setAttribute("aria-pressed", on ? "true" : "false"); bt.classList.toggle("on", on); });
              renderBrandField(); renderModelField(); syncCategory(); if (refs.rentBox) renderRent(); touched();
              toast(c.e + " " + m.name + " — «" + c.t + "» toifasiga o'tdi");
            } });
          })));
        })(),
      ])));
      renderCustom();
    }
    var probegInput = inp("probeg", { inputmode: "numeric", placeholder: "85000", maxlength: "9", autocomplete: "off" }, "year");
    function syncSalon() {
      var off = S.salon || !!S.probegSpecial;
      probegInput.disabled = off; probegInput.placeholder = S.salon ? "0" : off ? "—" : "85000";
      if (off) { probegInput.value = ""; S.probeg = ""; setError(refs, "year", ""); }
    }
    syncSalon();
    // Admin qo'shgan probeg variantlari (masalan «Noma'lum») — raqam o'rniga tanlanadi
    var probegSpecials = ((catalog.options && catalog.options.probegs) || []).filter(function (v) { return v !== "Salon"; });
    var salonRow = switchRow(S, "salon", "Yangi, salondan", "Probeg 0 km deb yoziladi", function () { if (S.salon) S.probegSpecial = ""; syncSalon(); renderSpecials(); touched(); });
    var specialsBox = h("div", { class: "slot" });
    function renderSpecials() {
      specialsBox.innerHTML = "";
      if (!probegSpecials.length) return;
      specialsBox.appendChild(h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-probegSpecial", text: "Probeg aniq emasmi?" }),
        chips("probegSpecial", function () { return probegSpecials.map(function (n) { return { name: n }; }); }, function (it) { return S.probegSpecial === it.name; }, function (it) {
          S.probegSpecial = S.probegSpecial === it.name ? "" : it.name;
          if (S.probegSpecial && S.salon) { S.salon = false; var cb = salonRow.querySelector("input"); if (cb) cb.checked = false; }
          syncSalon(); renderSpecials();
        })]));
    }
    renderSpecials();
    // 🚜 Maxsus texnika: probeg o'rniga moto-soat; 🚚 yuk mashinasi: yuk ko'tarish quvvati
    var hoursInput = inp("hours", { inputmode: "numeric", placeholder: "9400", maxlength: "6", autocomplete: "off" }, "year");
    var probegWrap = h("div", null, [h("span", { class: "label", id: "lbl-probeg", text: "Probeg" }), h("div", { class: "input-suffix" }, [probegInput, h("span", { text: "km" })])]);
    var hoursWrap = h("div", null, [h("span", { class: "label", id: "lbl-hours", text: "Ishlagan (moto-soat)" }), h("div", { class: "input-suffix" }, [hoursInput, h("span", { text: "soat" })])]);
    var yearRow = h("div", { class: "field" }, [h("div", { class: "row2" }, [
      h("div", null, [h("span", { class: "label", id: "lbl-year", text: "Yili" }), selectBox(S, "year", yearOptions(), "Tanlang", function () { setError(refs, "year", ""); touched(); })]),
      probegWrap, hoursWrap,
    ]), h("p", { class: "error" })]);
    refs.f_year = yearRow;
    var capField = field(refs, "capacity", "Yuk ko'tarish quvvati", h("div", { class: "input-suffix" }, [inp("capacity", { inputmode: "decimal", placeholder: "Masalan: 5", maxlength: "5", autocomplete: "off" }), h("span", { text: "tonna" })]), "Ixtiyoriy");
    var salonBox = h("div", { class: "field" }, [salonRow]);
    function syncCategory() {
      var c = catsOn() ? (S.category || "car") : "car";
      probegWrap.hidden = c === "special"; hoursWrap.hidden = c !== "special";
      capField.hidden = c !== "truck"; specialsBox.hidden = c === "special";
    }
    // Toifa tanlovi (birinchi qator)
    var brandSlot = h("div", { class: "slot" });
    function renderBrandField() {
      brandSlot.innerHTML = "";
      brandSlot.appendChild(field(refs, "brand", catsOn() && S.category && S.category !== "car" ? "Marka" : "Marka", chips("brand", function () { return brandsFor(catsOn() ? S.category || "car" : "").concat([{ id: 0, name: "Boshqa marka", dashed: true }]); },
        function (b) { return S.brandId === b.id; },
        function (b) { if (S.brandId !== b.id) { S.modelId = null; S.customModel = false; S.modelText = ""; } S.brandId = b.id; renderModelField(); }, { collapse: 9 })));
    }
    var catField = catsOn() ? field(refs, "category", "Toifa", chips("category", function () { return [{ id: "car", name: "🚗 Yengil avtomobil" }, { id: "truck", name: "🚚 Yuk mashinasi" }, { id: "special", name: "🚜 Maxsus texnika" }]; },
      function (x) { return (S.category || "car") === x.id; },
      function (x) {
        if ((S.category || "car") === x.id) return;
        S.category = x.id;
        if (S.brandId > 0 && !brandsFor(x.id).some(function (b) { return b.id === S.brandId; })) { S.brandId = null; S.modelId = null; S.customModel = false; }
        else if (S.modelId) { var mm = modelById(S.modelId); if (mm && (mm.category || "car") !== x.id) S.modelId = null; }
        renderBrandField(); renderModelField(); syncCategory(); if (refs.rentBox) renderRent();
      })) : null;

    // 🔑 Sotaman | Ijaraga beraman
    if (rentOn() || flag("nasiya")) {
      var segOpts = [["sale", "🏷 Sotaman"]].concat(flag("nasiya") ? [["nasiya", "💳 Nasiyaga"]] : []).concat(rentOn() ? [["rent", flag("nasiya") ? "🔑 Ijaraga" : "🔑 Ijaraga beraman"]] : []);
      var dealSeg = h("div", { class: "deal-seg form-seg" + (segOpts.length === 3 ? " seg3" : ""), role: "tablist", "aria-label": "E'lon turi" });
      var olamanOn = !editAd && wantKinds().length > 0;
      var paintSeg = function () {
        dealSeg.innerHTML = "";
        segOpts.forEach(function (d) {
          var on = S.deal === d[0];
          dealSeg.appendChild(h("button", { type: "button", class: "seg-b" + (on ? " on" : "") + (d[0] === "nasiya" ? " nas" : ""), role: "tab", "aria-selected": on ? "true" : "false", onclick: function () {
            if (on) return; haptic("select"); S.deal = d[0]; paintSeg(); syncDeal(); touched();
          } }, olamanOn ? kindBtnTx.apply(null, GIVE_TX[d[0]]) : [d[1]]));
        });
      };
      paintSeg();
      var olRow = !editAd ? olamanSeg(null) : null;
      app.appendChild(olRow ? h("div", { class: "kind-pick" }, [h("span", { class: "kp-l", text: KP_GIVE }), dealSeg]) : dealSeg);
      if (olRow) app.appendChild(olRow);
    } else if (!editAd) { var olOnly = olamanSeg(null); if (olOnly) app.appendChild(olOnly); }
    app.appendChild(secTitle(1, "Mashina"));
    app.appendChild(h("div", { class: "group" }, [
      catField,
      brandSlot,
      modelField,
      yearRow,
      capField,
      salonBox,
      specialsBox,
    ]));
    renderBrandField();
    renderModelField();
    syncCategory();

    // --- Holati ---
    var opts = catalog.options;
    function simple(list) { return function () { return list.map(function (n) { return { name: n }; }); }; }
    var colorCustom = h("div", { class: "reveal" });
    function renderColorCustom() {
      colorCustom.innerHTML = "";
      if (S.color === "__other") colorCustom.appendChild(inp("colorCustom", { placeholder: "Rangini yozing", maxlength: "30", "aria-labelledby": "lbl-color" }, "color"));
    }
    app.appendChild(secTitle(2, "Holati"));
    app.appendChild(h("div", { class: "group" }, [
      field(refs, "paint", "Kraska", chips("paint", simple(opts.paints), function (it) { return S.paint === it.name; }, function (it) { S.paint = it.name; })),
      field(refs, "color", "Rangi", h("div", null, [
        chips("color", function () { return opts.colors.map(function (n) { return { name: n }; }).concat([{ name: "Boshqa rang", other: true, dashed: true }]); },
          function (it) { return it.other ? S.color === "__other" : S.color === it.name; },
          function (it) { S.color = it.other ? "__other" : it.name; renderColorCustom(); }),
        colorCustom,
      ])),
      field(refs, "trans", "Korobka", chips("trans", simple(opts.transmissions), function (it) { return S.trans === it.name; }, function (it) { S.trans = it.name; })),
      field(refs, "fuel", "Yoqilg'i", chips("fuel", simple(opts.fuels), function (it) { return S.fuel === it.name; }, function (it) { S.fuel = it.name; })),
    ]));
    renderColorCustom();

    // --- Narx va aloqa ---
    app.appendChild(secTitle(3, "Narx va aloqa"));
    refs.saleBox = h("div", null, [
      (function () {
        var f = field(refs, "price", null, h("div", { class: "input-suffix" }, [(refs.priceInp = inp("price", { inputmode: "numeric", placeholder: S.currency === "UZS" ? "Masalan: 127 000 000" : "Masalan: 8500", maxlength: S.currency === "UZS" ? "15" : "7", autocomplete: "off" })), (refs.priceSfx = h("span", { text: S.currency === "UZS" ? "so'm" : "$" }))]));
        f.insertBefore(labelRow("Narxi", curToggle(), "lbl-price"), f.firstChild);
        return f;
      })(),
      (refs.fx = h("div", { class: "fx-hint", hidden: true, "aria-live": "polite" })),
      (refs.hint = h("div", { class: "price-hint", hidden: true, "aria-live": "polite" })),
    ]);
    refs.rentBox = h("div", { class: "rent-form" });
    refs.nasBox = h("div", { class: "nas-form" });
    app.appendChild(h("div", { class: "group" }, [
      refs.saleBox, refs.nasBox, refs.rentBox,
      field(refs, "phone", "Telefon", inp("phone", { type: "tel", inputmode: "tel", placeholder: "90 123 45 67", maxlength: "28", autocomplete: "tel" }), "Xaridorlar shu raqamga qo'ng'iroq qiladi."),
      (function () { // ☎️ 2-raqam (ixtiyoriy)
        var f2 = field(refs, "phone2", "2-raqam (ixtiyoriy)", inp("phone2", { type: "tel", inputmode: "tel", placeholder: "Masalan: 93 765 43 21", maxlength: "28" }), "Oila a'zosi yoki ishxona raqami — xaridor ikkalasini ham ko'radi.");
        var add = h("button", { type: "button", class: "link-btn add-phone2", text: "➕ Ikkinchi raqam qo'shish", onclick: function () { add.hidden = true; f2.hidden = false; var i = f2.querySelector("input"); if (i) i.focus(); } });
        if (!S.phone2) f2.hidden = true; else add.hidden = true;
        return h("div", null, [add, f2]);
      })(),
      field(refs, "region", "Viloyat", selectBox(S, "region", opts.regions, "Tanlang", function () { setError(refs, "region", ""); S.district = ""; if (refs.distF) refs.distF.refresh(); touched(); })),
      (function () { // 🏘 Tuman (ixtiyoriy)
        refs.distF = districtField(S, "Tanlang (ixtiyoriy)", function () { touched(); });
        refs.distF.el.appendChild(h("p", { class: "help", text: "Xaridorlar tuman bo'yicha qidiradi. Postda #tuman xeshtegi chiqadi — tanishlar guruhiga ulashish oson." }));
        return refs.distF.el;
      })(),
    ]));

    // --- Rasm va video ---
    refs.photoGrid = h("div", { class: "photos" });
    refs.photoInput = h("input", { type: "file", accept: "image/*", multiple: true, class: "file-input", "aria-label": "Rasm qo'shish" });
    refs.photoInput.addEventListener("change", function () { addPhotos(refs.photoInput.files); refs.photoInput.value = ""; });
    refs.videoBox = h("div", { class: "photos" });
    refs.videoInput = h("input", { type: "file", accept: "video/*", class: "file-input", "aria-label": "Video qo'shish" });
    refs.videoInput.addEventListener("change", function () { if (refs.videoInput.files[0]) setVideo(refs.videoInput.files[0]); refs.videoInput.value = ""; });
    app.appendChild(secTitle(4, "Rasm va video"));
    app.appendChild(h("div", { class: "group" }, [
      field(refs, "photos", "Rasmlar, 1 tadan 6 tagacha", h("div", null, [refs.photoGrid, refs.photoInput]), "Birinchi rasm asosiy bo'ladi. Old, orqa, yon, salon va spidometrni suratga oling."),
      field(refs, "video", "Video (ixtiyoriy)", h("div", null, [refs.videoBox, refs.videoInput]), "30 soniyalik obzor video bo'lsa, mashina tezroq sotiladi. 49 MB gacha."),
    ]));

    // --- Qo'shimcha ---
    var nasiyaReveal = h("div", { class: "reveal" });
    function renderNasiya() {
      nasiyaReveal.innerHTML = "";
      if (S.nasiya) nasiyaReveal.appendChild(ta("nasiyaTerms", { "aria-label": "Nasiya shartlari", "aria-labelledby": null, placeholder: "Masalan: 50% oldindan, qolgani 6 oyga. Bo'sh qoldirsangiz «shartlari kelishiladi» deb yoziladi.", maxlength: "200", rows: "2" }));
    }
    var extras = [
      field(refs, "history", "Mashina tarixi (ixtiyoriy)", ta("history", { placeholder: "Masalan: 2 yil oldin metan o'rnatilgan, moyi har 7500 km da almashtirilgan.", maxlength: "400" })),
      (refs.barterF = field(refs, "barter", "Barter (ixtiyoriy)", inp("barter", { placeholder: "Masalan: Cobalt ga almashaman", maxlength: "150" }), "Bo'sh qoldirsangiz, faqat naqd deb yoziladi.")),
      (refs.nasiyaF = h("div", { class: "field" }, [switchRow(S, "nasiya", "Nasiyaga beraman", "Bo'lib to'lash xaridorlarni ko'paytiradi", function () { renderNasiya(); touched(); }), nasiyaReveal])),
    ];
    if (me.isDealer) extras.push(field(refs, "offer", "Maxsus taklif (avtosalon)", ta("offer", { placeholder: "Aksiya, kredit, sovg'a. Masalan: 12 oygacha 0% bo'lib to'lash!", maxlength: "300" })));
    extras.push(h("div", { class: "field" }, [switchRow(S, "urgent", "Qaynoq narxda sotaman", "Admin ma'qullasa, kanalda «🔥 QAYNOQ NARX» sarlavhasi bilan chiqadi (bepul)", touched)]));
    app.appendChild(secTitle(5, "Qo'shimcha", "ixtiyoriy"));
    app.appendChild(h("div", { class: "group" }, extras));
    renderNasiya();
    renderRent(); renderNas(); syncDeal();

    // --- 💳 To'lov (admin «E'lonlarni pullikka o'tkazish» ni yoqqan bo'lsa) ---
    var paid = !isEdit && !!me.paidAds;
    var receipt = null; // { url, status, token }
    refs.receiptBox = h("div", { class: "photos" });
    refs.receiptInput = h("input", { type: "file", accept: "image/*", class: "file-input", "aria-label": "To'lov cheki" });
    refs.receiptInput.addEventListener("change", function () {
      var file = refs.receiptInput.files[0]; refs.receiptInput.value = "";
      if (!file) return;
      var rc = receipt = { url: URL.createObjectURL(file), status: "uploading" };
      setError(refs, "receipt", ""); renderReceipt();
      compressImage(file).then(function (b) { return upload("photo", b); }).then(function (r) {
        if (receipt !== rc) return;
        if (r.ok) { rc.status = "done"; rc.token = r.token; } else { rc.status = "error"; toast(r.error || "Chek yuklanmadi"); }
        renderReceipt();
      });
    });
    function renderReceipt() {
      var box = refs.receiptBox; box.innerHTML = "";
      if (receipt) {
        box.appendChild(h("div", { class: "thumb" }, [h("img", { src: receipt.url, alt: "To'lov cheki" }),
          receipt.status === "uploading" ? h("div", { class: "veil" }, ["Yuklanmoqda"]) : null,
          receipt.status === "error" ? h("div", { class: "veil" }, ["Yuklanmadi"]) : null,
          h("button", { type: "button", class: "remove", "aria-label": "Chekni o'chirish", text: "×", onclick: function () { receipt = null; renderReceipt(); } })]));
      } else box.appendChild(h("button", { type: "button", class: "add-tile", onclick: function () { refs.receiptInput.click(); } }, [h("b", { text: "+" }), "Chek rasmi"]));
    }
    if (paid) {
      app.appendChild(secTitle(6, "To'lov"));
      app.appendChild(h("div", { class: "group" }, [
        h("div", { class: "field" }, [
          h("span", { class: "label", text: "E'lon joylash narxi" }),
          h("div", { class: "pay-sum", text: fmtNum(me.adPrice) + " so'm" }),
          h("p", { class: "help", text: "Kartaga o'tkazing va chek skrinshotini yuklang. Admin e'lonni tasdiqlagach, kanalga chiqadi." }),
          h("div", { class: "copy-box", style: "margin-top:10px" }, [h("code", { text: me.vip.card }), h("button", { type: "button", text: "Nusxa", onclick: function () { copyText(me.vip.card.replace(/\s/g, ""), "Karta raqami nusxalandi"); } })]),
          h("p", { class: "help", text: "Karta egasi: " + me.vip.cardName }),
        ]),
        field(refs, "receipt", "To'lov cheki", h("div", null, [refs.receiptBox, refs.receiptInput])),
      ]));
      renderReceipt();
    }

    // ---- Rasmlar ----
    function addPhotos(fileList) {
      var files = Array.prototype.slice.call(fileList || []);
      var free = 6 - photos.length;
      if (files.length > free) toast("Ko'pi bilan 6 ta rasm. Ortiqchasi qo'shilmadi.");
      files.slice(0, free).forEach(function (file) {
        if (!/^image\//.test(file.type)) return;
        var p = { key: ++keySeq, file: file, url: URL.createObjectURL(file), status: "uploading", progress: 0 };
        photos.push(p);
        startPhotoUpload(p);
      });
      setError(refs, "photos", ""); touched();
      renderPhotos();
    }
    function startPhotoUpload(p) {
      if (p.ref) return Promise.resolve();
      p.status = "uploading"; p.progress = 0; p.token = null;
      var ready = p.blob ? Promise.resolve(p.blob) : compressImage(p.file).then(function (b) { p.blob = b; return b; });
      return ready.then(function (blob) { return upload("photo", blob, function (f) { p.progress = f; paintThumb(p); }); })
        .then(function (r) {
          if (photos.indexOf(p) === -1) return;
          if (r.ok) { p.status = "done"; p.token = r.token; } else { p.status = "error"; p.error = r.error; }
          renderPhotos();
        });
    }
    function paintThumb(p) { var bar = app.querySelector('[data-key="' + p.key + '"] .bar i'); if (bar) bar.style.width = Math.round(p.progress * 100) + "%"; }
    function renderPhotos() {
      var g = refs.photoGrid; g.innerHTML = "";
      photos.forEach(function (p, i) {
        var kids = [h("img", { src: p.url, alt: "Rasm " + (i + 1) })];
        if (i === 0) kids.push(h("span", { class: "main-tag", text: "Asosiy" }));
        if (p.status === "uploading") kids.push(h("div", { class: "veil" }, ["Yuklanmoqda"]), h("div", { class: "bar" }, [h("i", { style: "width:" + Math.round(p.progress * 100) + "%" })]));
        if (p.status === "error") kids.push(h("button", { type: "button", class: "veil", onclick: function () { startPhotoUpload(p); renderPhotos(); } }, ["Yuklanmadi. Qayta urinish uchun bosing"]));
        kids.push(h("button", { type: "button", class: "remove", "aria-label": "Rasmni o'chirish", text: "×", onclick: function () {
          photos.splice(photos.indexOf(p), 1); if (p.file) URL.revokeObjectURL(p.url); renderPhotos(); haptic("select"); touched();
        } }));
        g.appendChild(h("div", { class: "thumb", "data-key": String(p.key) }, kids));
      });
      if (photos.length < 6) g.appendChild(h("button", { type: "button", class: "add-tile", onclick: function () { refs.photoInput.click(); } }, [h("b", { text: "+" }), photos.length ? "Yana qo'shish" : "Rasm qo'shish"]));
      updateSections();
    }
    function setVideo(file) {
      if (!/^video\//.test(file.type)) return toast("Bu video fayl emas.");
      if (file.size > 49 * 1024 * 1024) return toast("Video 49 MB dan katta. Qisqaroq video tanlang.");
      if (video && video.url) URL.revokeObjectURL(video.url);
      video = { key: ++keySeq, file: file, url: URL.createObjectURL(file), status: "uploading", progress: 0 };
      renderVideo(); startVideoUpload(video); touched();
    }
    function startVideoUpload(v) {
      if (v.old) return Promise.resolve();
      v.status = "uploading"; v.progress = 0; v.token = null;
      return upload("video", v.file, function (f) { v.progress = f; paintThumb(v); }).then(function (r) {
        if (video !== v) return;
        if (r.ok) { v.status = "done"; v.token = r.token; } else { v.status = "error"; v.error = r.error; toast(r.error || "Video yuklanmadi."); }
        renderVideo();
      });
    }
    function renderVideo() {
      var box = refs.videoBox; box.innerHTML = "";
      if (video) {
        var v = video, kids;
        if (v.old) kids = [h("span", { text: "Hozirgi video saqlanadi" })];
        else {
          kids = [h("video", { src: v.url, muted: true, playsinline: true, preload: "metadata" })];
          if (v.status === "uploading") kids.push(h("div", { class: "veil" }, ["Yuklanmoqda"]), h("div", { class: "bar" }, [h("i", { style: "width:" + Math.round(v.progress * 100) + "%" })]));
          if (v.status === "error") kids.push(h("button", { type: "button", class: "veil", onclick: function () { startVideoUpload(v); renderVideo(); } }, ["Yuklanmadi. Qayta urinish uchun bosing"]));
        }
        kids.push(h("button", { type: "button", class: "remove", "aria-label": "Videoni o'chirish", text: "×", onclick: function () { if (v.url) URL.revokeObjectURL(v.url); video = null; renderVideo(); touched(); } }));
        box.appendChild(h("div", { class: "thumb" + (v.old ? " oldvideo" : ""), "data-key": String(v.key) }, kids));
      } else {
        box.appendChild(h("button", { type: "button", class: "add-tile", onclick: function () { refs.videoInput.click(); } }, [h("b", { text: "+" }), "Video qo'shish"]));
      }
    }
    renderPhotos(); renderVideo();

    // ---- 💳 Nasiya shartlari (naqd narx, umumiy narx, boshlang'ich — ixtiyoriy) ----
    function nasNum(v) { var n = Number(digits(v)) || 0; if (S.nas && S.nas.cur === "UZS" && n > 0 && n < 10000) n *= 1e6; return n; }
    function renderNas() {
      var box = refs.nasBox; if (!box) return; box.innerHTML = "";
      var N = S.nas, cur = N.cur, sfx = cur === "UZS" ? "so'm" : "$";
      var curBox = h("span", { class: "cur-tg", role: "group", "aria-label": "Valyuta" });
      if (catalog.fx && catalog.fx.on) [["USD", "$"], ["UZS", "so'm"]].forEach(function (c) {
        curBox.appendChild(h("button", { type: "button", class: cur === c[0] ? "on" : "", "aria-pressed": cur === c[0] ? "true" : "false", text: c[1], onclick: function () { if (N.cur === c[0]) return; N.cur = c[0]; N.cash = N.total = N.down = N.monthly = ""; haptic("select"); renderNas(); updateSign(); touched(); } }));
      });
      var calc = h("div", { class: "nas-calc", "aria-live": "polite" }), dHint = h("p", { class: "help" }), uHint = h("p", { class: "help" });
      function refresh() {
        var c = nasNum(N.cash), t = nasNum(N.total), d = nasNum(N.down), base = t || c, m = Number(N.months) || 0;
        uHint.textContent = c && t ? (t >= c ? "Ustama: +" + nasMoney(t - c, cur, false) + " (" + Math.round((t - c) / c * 1000) / 10 + "%)" : "⚠️ Nasiyadagi narx naqd narxdan kam bo'lmasin") : "Ixtiyoriy — bo'lib to'lansa jami qancha.";
        dHint.textContent = d && base ? (d < base ? "= " + Math.round(d / base * 100) + "% · " + nasMoney(base, cur, true) + " dan" : "⚠️ Umumiy narxdan kam bo'lsin") : "Ixtiyoriy — summani yozing yoki pastdan foizni tanlang.";
        calc.innerHTML = "";
        if (base && m) {
          var mon = nasNum(N.monthly) || Math.round((base - d) / m / (cur === "UZS" ? 1000 : 1)) * (cur === "UZS" ? 1000 : 1);
          calc.appendChild(h("span", { class: "big", text: "≈ " + nasMoney(mon, cur, false) + " / oy" }));
          calc.appendChild(h("small", { text: m + " oy davomida · " + (nasNum(N.monthly) ? "siz yozgan" : "avtomatik hisoblandi") }));
        } else calc.appendChild(h("small", { text: base ? "Muddatni tanlang — oylik to'lov o'zi hisoblanadi." : "Narx va muddatni yozsangiz, oylik to'lov o'zi hisoblanadi." }));
        updateSign(); touched();
      }
      function moneyInput(key, ph, label) {
        var el = h("input", { class: "input", inputmode: "numeric", placeholder: ph, maxlength: "15", "aria-label": label, autocomplete: "off" });
        el.value = N[key] || "";
        el.addEventListener("input", function () { N[key] = el.value; setError(refs, "nas", ""); refresh(); });
        return el;
      }
      box.appendChild(h("div", { class: "nas-note" }, [h("b", { text: "ℹ️ Narxlar va boshlang'ich to'lov majburiy emas" }), h("span", { text: "Naqd narx yoki nasiyadagi narxdan kamida bittasini yozing — qolganini xaridor bilan kelishasiz. Bozor narxi naqd narx bilan solishtiriladi." })]));
      if (curBox.children.length) box.appendChild(h("div", { class: "field cur-field" }, [labelRow("Narxlar qaysi valyutada?", curBox)]));
      box.appendChild(field(refs, "nas", "Naqd narxi (ixtiyoriy)", h("div", { class: "input-suffix" }, [moneyInput("cash", cur === "UZS" ? "Masalan: 118 000 000" : "Masalan: 9000", "Naqd narxi"), h("span", { text: sfx })]), "Bir yo'la to'lansa — shu narx."));
      box.appendChild(h("div", { class: "field" }, [h("span", { class: "label", text: "Nasiyadagi umumiy narxi (ixtiyoriy)" }), h("div", { class: "input-suffix" }, [moneyInput("total", cur === "UZS" ? "Masalan: 127 000 000" : "Masalan: 9800", "Nasiyadagi umumiy narxi"), h("span", { text: sfx })]), uHint]));
      var downInp = moneyInput("down", cur === "UZS" ? "Masalan: 38 000 000" : "Masalan: 3000", "Boshlang'ich to'lov");
      var pct = h("div", { class: "chips" }, [0, 10, 20, 30, 50].map(function (p) {
        return h("button", { type: "button", class: "chip", text: p ? p + "%" : "Boshlang'ichsiz", onclick: function () {
          var base = nasNum(N.total) || nasNum(N.cash);
          if (p && !base) { toast("Avval narxni yozing — foiz shundan hisoblanadi"); return; }
          var v = p ? Math.round(base * p / 100 / (cur === "UZS" ? 100000 : 10)) * (cur === "UZS" ? 100000 : 10) : 0;
          N.down = v ? fmtNum(v) : ""; downInp.value = N.down; haptic("select"); refresh();
        } });
      }));
      box.appendChild(h("div", { class: "field" }, [h("span", { class: "label", text: "Boshlang'ich to'lov (ixtiyoriy)" }), h("div", { class: "input-suffix" }, [downInp, h("span", { text: sfx })]), pct, dHint]));
      var mIn = h("input", { class: "input", inputmode: "numeric", placeholder: "1–60", maxlength: "2", "aria-label": "Muddat, oy" });
      mIn.value = N.months || "";
      mIn.addEventListener("input", function () { var v = Math.min(60, parseInt(digits(mIn.value), 10) || 0); N.months = v; if (String(v) !== mIn.value && mIn.value) mIn.value = v || ""; paintM(); refresh(); });
      var mChips = h("div", { class: "chips" });
      function paintM() { mChips.innerHTML = ""; [3, 6, 12, 18, 24, 36, 48, 60].forEach(function (m) { mChips.appendChild(h("button", { type: "button", class: "chip", "aria-pressed": Number(N.months) === m ? "true" : "false", text: m + " oy", onclick: function () { N.months = Number(N.months) === m ? 0 : m; mIn.value = N.months || ""; haptic("select"); paintM(); refresh(); } })); }); }
      paintM();
      box.appendChild(h("div", { class: "field" }, [h("span", { class: "label", text: "Muddat (60 oygacha)" }), mChips, h("div", { class: "input-suffix nas-m" }, [mIn, h("span", { text: "oy" })])]));
      box.appendChild(calc);
      box.appendChild(h("div", { class: "field" }, [h("span", { class: "label", text: "Oylik to'lov (ixtiyoriy)" }), h("div", { class: "input-suffix" }, [moneyInput("monthly", "Bo'sh — o'zi hisoblanadi", "Oylik to'lov"), h("span", { text: sfx + " / oy" })])]));
      var ro = function (key, items) { return chipGroup(null, function () { return items; }, function (it) { return N[key] === it.id; }, function (it) { N[key] = N[key] === it.id ? "" : it.id; touched(); renderNas(); }); };
      box.appendChild(h("p", { class: "rent-sub nas", text: "🪪 Xaridorga talablar" }));
      box.appendChild(h("div", { class: "field" }, [switchRow(N.req, "passport", "Pasport kerak", null, touched)]));
      box.appendChild(h("div", { class: "field" }, [switchRow(N.req, "guarantor", "Kafil (poruchitel) kerak", "Kamida 1 kishi", touched)]));
      box.appendChild(h("div", { class: "field" }, [switchRow(N.req, "job", "Rasmiy ish joyi / daromad", "Ish joyidan spravka", touched)]));
      box.appendChild(h("p", { class: "rent-sub nas", text: "📄 Rasmiylashtirish" }));
      box.appendChild(field(refs, "n_ct", "Shartnoma", ro("contract", [{ id: "notary", name: "Notarius orqali" }, { id: "receipt", name: "Oddiy tilxat" }, { id: "bank", name: "Bank / lizing" }])));
      box.appendChild(field(refs, "n_dc", "Mashina hujjati", ro("docs", [{ id: "proxy", name: "Ishonchnoma beriladi" }, { id: "after", name: "To'liq to'langach o'tadi" }])));
      box.appendChild(field(refs, "n_lt", "Kechiksa", ro("late", [{ id: "none", name: "Jarima yo'q" }, { id: "deal", name: "Kelishiladi" }])));
      box.appendChild(field(refs, "n_nt", "Qo'shimcha (ixtiyoriy)", textInput(N, "note", { maxlength: "150", placeholder: "Masalan: faqat viloyat ichida" })));
      refresh();
    }

    // ---- 🔑 Ijara shartlari ----
    function rentNum(v) { var n = Number(digits(v)) || 0; if (S.rent.cur === "UZS" && n > 0 && n < 1000) n *= 1000; return n; }
    function rentPayload() {
      var r = S.rent, prices = {};
      Object.keys(RENT_PER).forEach(function (k) { if (digits(r.prices[k])) prices[k] = String(rentNum(r.prices[k])); });
      var dep = Number(digits(r.deposit)) || 0; if (r.cur === "UZS" && dep > 0 && dep < 1000) dep *= 1e6;
      return { cur: r.cur, prices: prices, driver: r.driver, deposit: dep, minDays: r.minDays, area: r.area, req: { license: r.req.license, exp: digits(r.req.exp), age: r.req.age, passport: r.req.passport },
        fuel: r.fuel, km: digits(r.km), kmExtra: digits(r.kmExtra), insurance: r.insurance, delivery: r.delivery, loader: r.loader, operator: r.operator };
    }
    function syncDeal() {
      var rent = isRentForm();
      refs.saleBox.hidden = rent || isNasForm(); refs.rentBox.hidden = !rent; refs.nasBox.hidden = !isNasForm();
      if (refs.barterF) refs.barterF.hidden = rent;
      if (refs.nasiyaF) refs.nasiyaF.hidden = rent || flag("nasiya"); // yangi «Nasiyaga» bo'limi bor bo'lsa — eski tugma kerak emas
      updateSign(); updateSections();
    }
    function renderRent() {
      var box = refs.rentBox; if (!box) return; box.innerHTML = "";
      var r = S.rent, cat = catsOn() ? S.category || "car" : "car";
      var pers = cat === "truck" ? ["hour", "trip", "day", "month"] : cat === "special" ? ["hour", "shift", "day", "month"] : ["day", "week", "month"];
      var ro = function (obj, key, items, cb) { return chipGroup(null, function () { return items; }, function (it) { return obj[key] === it.id; }, function (it) { obj[key] = obj[key] === it.id && it.toggle ? (typeof it.id === "number" ? 0 : "") : it.id; touched(); if (cb) cb(); renderRent(); }); };
      var curBox = h("span", { class: "cur-tg", role: "group", "aria-label": "Valyuta" });
      if (catalog.fx && catalog.fx.on) [["USD", "$"], ["UZS", "so'm"]].forEach(function (c) {
        curBox.appendChild(h("button", { type: "button", class: r.cur === c[0] ? "on" : "", "aria-pressed": r.cur === c[0] ? "true" : "false", text: c[1], onclick: function () { if (r.cur === c[0]) return; r.cur = c[0]; r.prices = {}; r.deposit = ""; r.kmExtra = ""; haptic("select"); renderRent(); updateSign(); } }));
      });
      var priceRows = pers.map(function (k) {
        var el = h("input", { class: "input", inputmode: "numeric", placeholder: r.cur === "UZS" ? (k === "month" ? "9 000 000" : k === "week" ? "2 200 000" : k === "hour" ? "150 000" : "350 000") : (k === "month" ? "700" : "30"), maxlength: "13", "aria-label": RENT_PER[k][1] + " narx" });
        el.value = r.prices[k] || "";
        el.addEventListener("input", function () { r.prices[k] = el.value; setError(refs, "rent", ""); updateSign(); touched(); });
        return h("label", { class: "rent-pr" }, [h("span", { class: "k", text: RENT_PER[k][1] }), h("span", { class: "input-suffix" }, [el, h("span", { text: (r.cur === "UZS" ? "so'm" : "$") + " / " + RENT_PER[k][0] })])]);
      });
      var dep = h("input", { class: "input", inputmode: "numeric", placeholder: r.cur === "UZS" ? "Masalan: 2 000 000" : "Masalan: 200", maxlength: "13", "aria-label": "Zalog" });
      dep.value = r.deposit || ""; dep.addEventListener("input", function () { r.deposit = dep.value; touched(); });
      var km = h("input", { class: "input", inputmode: "numeric", placeholder: "Cheksiz", maxlength: "5", "aria-label": "Kunlik km limit" });
      km.value = r.km || ""; km.addEventListener("input", function () { r.km = km.value; kx.hidden = !digits(km.value); touched(); });
      var kxIn = h("input", { class: "input", inputmode: "numeric", placeholder: r.cur === "UZS" ? "Masalan: 1 500" : "Masalan: 0.2", maxlength: "8", "aria-label": "Ortiqcha 1 km narxi" });
      kxIn.value = r.kmExtra || ""; kxIn.addEventListener("input", function () { r.kmExtra = kxIn.value; touched(); });
      var kx = h("div", { class: "input-suffix", hidden: !digits(r.km) }, [kxIn, h("span", { text: (r.cur === "UZS" ? "so'm" : "$") + " / ortiq km" })]);
      var exp = h("input", { class: "input", inputmode: "numeric", placeholder: "Masalan: 2", maxlength: "2", "aria-label": "Haydovchilik staji" });
      exp.value = r.req.exp || ""; exp.addEventListener("input", function () { r.req.exp = exp.value; touched(); });
      (function () {
        var f = field(refs, "rent", null, h("div", null, [h("p", { class: "help rent-hint", text: "Bir yoki bir nechta muddat uchun yozing" }), h("div", { class: "rent-prs" }, priceRows)]));
        f.insertBefore(labelRow("Ijara narxi", curBox.children.length ? curBox : null, "lbl-rent"), f.firstChild);
        box.appendChild(f);
      })();
      box.appendChild(field(refs, "r_driver", "Haydovchi", ro(r, "driver", [{ id: "no", name: "🚗 Haydovchisiz" }, { id: "yes", name: "🧑‍✈️ Haydovchi bilan" }, { id: "both", name: "🔁 Ikkalasi ham" }])));
      box.appendChild(field(refs, "r_dep", "Zalog (depozit)", h("div", null, [h("div", { class: "input-suffix" }, [dep, h("span", { text: r.cur === "UZS" ? "so'm" : "$" })]), h("div", { class: "chips" }, [h("button", { type: "button", class: "chip", "aria-pressed": digits(r.deposit) ? "false" : "true", text: "Zalogsiz", onclick: function () { r.deposit = ""; renderRent(); } })])]), "Ijara tugagach qaytariladigan summa"));
      box.appendChild(field(refs, "r_min", "Eng kam muddat", ro(r, "minDays", [{ id: 0, name: "Cheklovsiz" }, { id: 1, name: "1 kun" }, { id: 2, name: "2 kun" }, { id: 3, name: "3 kun" }, { id: 7, name: "1 hafta" }, { id: 30, name: "1 oy" }])));
      box.appendChild(field(refs, "r_area", "Qayerda ishlatish mumkin", ro(r, "area", [{ id: "city", name: "🏙 Shahar ichida", toggle: 1 }, { id: "region", name: "🗺 Viloyat ichida", toggle: 1 }, { id: "uz", name: "🇺🇿 O'zbekiston bo'ylab", toggle: 1 }])));
      box.appendChild(h("p", { class: "rent-sub", text: "🪪 Ijarachiga talablar" }));
      box.appendChild(h("div", { class: "field" }, [switchRow(r.req, "license", "Haydovchilik guvohnomasi (prava)", null, touched)]));
      box.appendChild(field(refs, "r_exp", "Staj kamida", h("div", { class: "input-suffix" }, [exp, h("span", { text: "yil" })]), "Bo'sh qoldirsangiz — talab yo'q"));
      box.appendChild(field(refs, "r_age", "Yoshi", ro(r.req, "age", [{ id: 0, name: "Farqi yo'q" }, { id: 18, name: "18+" }, { id: 21, name: "21+" }, { id: 25, name: "25+" }])));
      box.appendChild(h("div", { class: "field" }, [switchRow(r.req, "passport", "Pasport kerak", null, touched)]));
      box.appendChild(h("p", { class: "rent-sub", text: "📋 Narxga nima kiradi" }));
      box.appendChild(field(refs, "r_fuel", "Yoqilg'i", ro(r, "fuel", [{ id: "full", name: "To'la bak → to'la", toggle: 1 }, { id: "included", name: "Narxga kiradi", toggle: 1 }, { id: "renter", name: "Ijarachidan", toggle: 1 }])));
      box.appendChild(field(refs, "r_km", "Kunlik masofa limiti", h("div", null, [h("div", { class: "input-suffix" }, [km, h("span", { text: "km / kun" })]), kx]), "Bo'sh — masofa cheklanmagan"));
      box.appendChild(h("div", { class: "field" }, [switchRow(r, "insurance", "Sug'urta bor", "KASKO yoki OSAGO", touched)]));
      box.appendChild(field(refs, "r_dlv", "Manzilga yetkazib berish", ro(r, "delivery", [{ id: "no", name: "Yo'q" }, { id: "free", name: "Bepul" }, { id: "paid", name: "Pullik" }])));
      if (cat === "truck") box.appendChild(h("div", { class: "field" }, [switchRow(r, "loader", "Yuklovchi (gruzchik) bilan", null, touched)]));
      if (cat === "special") box.appendChild(h("div", { class: "field" }, [switchRow(r, "operator", "Operator (mashinist) bilan", null, touched)]));
    }

    // ---- Tekshirish va yuborish ----
    function validate() {
      var errs = {};
      if (S.brandId === null) errs.brand = "Markani tanlang.";
      else if (S.brandId === 0 && S.fullName.trim().length < 2) errs.model = "Marka va modelni yozing.";
      else if (S.brandId > 0 && !S.modelId && !(S.customModel && S.modelText.trim())) errs.model = S.customModel ? "Model nomini yozing." : "Modelni tanlang.";
      var yp = [];
      if (!S.year) yp.push("yilini tanlang");
      if ((S.category || "car") !== "special" && !S.salon && !S.probegSpecial && !digits(S.probeg)) yp.push("probegni yozing yoki «Yangi, salondan» ni yoqing");
      if (S.category === "truck" && S.capacity && !(parseFloat(String(S.capacity).replace(",", ".")) > 0)) errs.capacity = "Tonnada raqam bilan yozing, masalan 5.";
      if (yp.length) errs.year = yp.join(", ").replace(/^./, function (c) { return c.toUpperCase(); }) + ".";
      if (!S.paint) errs.paint = "Kraska holatini tanlang.";
      if (!S.color || (S.color === "__other" && !S.colorCustom.trim())) errs.color = "Rangini tanlang.";
      if (!S.trans) errs.trans = "Korobka turini tanlang.";
      if (!S.fuel) errs.fuel = "Yoqilg'i turini tanlang.";
      var price = formUsd();
      if (isNasForm()) {
        var nc = nasNum(S.nas.cash), nt = nasNum(S.nas.total), nd = nasNum(S.nas.down), nm = Number(S.nas.months) || 0;
        if (!nc && !nt) errs.nas = "Naqd narxni yoki nasiyadagi umumiy narxni yozing — kamida bittasi kerak.";
        else if (nc && nt && nt < nc) errs.nas = "Nasiyadagi narx naqd narxdan kam bo'lmasin.";
        else if (nd && nd >= (nt || nc)) errs.nas = "Boshlang'ich to'lov umumiy narxdan kam bo'lsin.";
        else if (nm > 60) errs.nas = "Muddat 60 oydan oshmasin.";
      } else if (isRentForm()) { if (!Object.keys(RENT_PER).some(function (k) { return digits(S.rent.prices[k]); })) errs.rent = "Kamida bitta ijara narxini yozing (kunlik, oylik...)."; }
      else if (!digits(S.price)) errs.price = "Narxni yozing.";
      else if (price < 300) errs.price = S.currency === "UZS" ? "Narx juda past. So'mda to'liq yozing, masalan 127 000 000." : "Narx juda past. Dollarda yozing, masalan 8500.";
      else if (price > 500000) errs.price = "Narx juda baland. Real narxni yozing.";
      var ph = phone9(S.phone);
      if (ph.length !== 9) errs.phone = "Raqamni to'liq yozing, masalan 90 123 45 67.";
      if (!S.region) errs.region = "Viloyatni tanlang.";
      if (photos.length === 0) errs.photos = "Kamida 1 ta rasm qo'shing.";
      else if (photos.some(function (p) { return p.status === "error"; })) errs.photos = "Yuklanmagan rasmni qayta yuklang yoki o'chiring.";
      if (video && video.status === "error") errs.video = "Video yuklanmadi. Qayta urinib ko'ring yoki o'chiring.";
      if (paid && (!receipt || receipt.status === "error")) errs.receipt = "To'lov chekini yuklang.";
      return errs;
    }
    function showErrors(errs) {
      ["brand", "model", "year", "capacity", "paint", "color", "trans", "fuel", "price", "nas", "rent", "phone", "region", "photos", "video", "receipt"].forEach(function (k) { setError(refs, k, errs[k] || ""); });
      var first = app.querySelector(".field.invalid");
      if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    function uploading() { return photos.some(function (p) { return p.status === "uploading"; }) || (video && video.status === "uploading") || (paid && receipt && receipt.status === "uploading"); }
    function waitUploads() {
      if (!uploading()) return Promise.resolve();
      return new Promise(function (resolve) { var t = setInterval(function () { if (!uploading()) { clearInterval(t); resolve(); } }, 300); });
    }
    function payload() {
      return {
        brandId: S.brandId, modelId: S.customModel ? null : S.modelId, modelText: S.customModel ? S.modelText : "",
        fullName: S.fullName, year: S.year, salon: S.salon, probegSpecial: S.salon ? "" : S.probegSpecial, probeg: S.probeg,
        category: catsOn() ? S.category || "car" : "car", hours: S.category === "special" ? S.hours : "", capacity: S.category === "truck" ? S.capacity : "",
        paint: S.paint, color: S.color === "__other" ? S.colorCustom : S.color, trans: S.trans, fuel: S.fuel,
        price: S.currency === "UZS" ? String(formUzs()) : S.price, currency: S.currency === "UZS" ? "UZS" : "USD", phone: S.phone, phone2: S.phone2, region: S.region, district: S.district || "", history: S.history, barter: S.barter,
        nasiya: isRentForm() ? false : S.nasiya, nasiyaTerms: S.nasiyaTerms, offer: S.offer, urgent: S.urgent,
        deal: isRentForm() ? "rent" : isNasForm() ? "nasiya" : "sale", rent: isRentForm() ? rentPayload() : null,
        nas: isNasForm() ? { cur: S.nas.cur, cash: String(nasNum(S.nas.cash) || ""), total: String(nasNum(S.nas.total) || ""), down: String(nasNum(S.nas.down) || ""), months: S.nas.months, monthly: String(nasNum(S.nas.monthly) || ""), req: S.nas.req, contract: S.nas.contract, docs: S.nas.docs, late: S.nas.late, note: S.nas.note } : null,
        photos: photos.map(function (p) { return p.ref || p.token; }),
        video: video ? (video.old ? "old" : video.token) : null,
        receipt: paid && receipt ? receipt.token : null,
      };
    }
    function submit() {
      if (submitting) return;
      var errs = validate();
      if (Object.keys(errs).length) { showErrors(errs); haptic("error"); return; }
      showErrors({});
      submitting = true;
      mainBusy(true, uploading() ? "Rasmlar yuklanmoqda..." : "Yuborilmoqda...");
      waitUploads().then(function () {
        var errs2 = validate();
        if (Object.keys(errs2).length) { submitting = false; mainBusy(false); showErrors(errs2); haptic("error"); return; }
        mainBusy(true, "Yuborilmoqda...");
        send(true);
      });
    }
    function send(allowRetry) {
      var url = isEdit ? "/api/my/ads/" + editAd.id + "/edit" : "/api/ads";
      return api(url, { json: payload() }).then(function (r) {
        if (r.ok) { done(r.adId); return; }
        if (r.code === "upload_expired" && allowRetry) {
          mainBusy(true, "Rasmlar qayta yuklanmoqda...");
          var jobs = photos.map(startPhotoUpload);
          if (video) jobs.push(startVideoUpload(video));
          return Promise.all(jobs).then(function () { return send(false); });
        }
        submitting = false; mainBusy(false); haptic("error");
        if (r.code && ["pending", "limit", "banned", "not_subscribed"].indexOf(r.code) !== -1) {
          setMain(null); app.innerHTML = "";
          app.appendChild(messageScreen("E'lon berib bo'lmaydi", r.error, [h("button", { type: "button", class: "btn", text: "Mening e'lonlarim", onclick: function () { replaceTo("/my"); } })]));
          return;
        }
        if (r.code === "receipt_required") { showErrors({ receipt: r.error }); return; }
        toast(r.error || "Yuborib bo'lmadi. Qayta urinib ko'ring.");
      });
    }
    function done(adId) {
      haptic("success");
      if (!isEdit) { try { localStorage.removeItem(draftKey()); } catch (e) {} }
      setClosingConfirm(false);
      setMain(null);
      // Yana e'lon bera oladimi — serverdan so'raymiz (admin va avtosalonlar uchun cheklov yo'q,
      // oddiy foydalanuvchi esa oldingi e'loni tasdiqlanguncha kutadi — botdagi qoida)
      (isEdit ? Promise.resolve() : refreshMe()).then(function () {
        app.innerHTML = "";
        var actions = [];
        if (!isEdit && me.canPost) actions.push(h("button", { type: "button", class: "btn", onclick: openNewForm }, [icon("plus"), "Yana e'lon berish"]));
        actions.push(h("button", { type: "button", class: "btn" + (actions.length ? " ghost" : ""), text: "Mening e'lonlarim", onclick: function () { replaceTo("/my"); } }));
        actions.push(h("button", { type: "button", class: "btn ghost", text: "Bozorga qaytish", onclick: function () { replaceTo("/"); } }));
        app.appendChild(messageScreen(
          isEdit ? "Tahrir adminga yuborildi" : "E'lon adminga yuborildi",
          isEdit ? "Tekshiruvdan so'ng kanaldagi e'lon yangilanadi." : "Tekshiruvdan so'ng kanalga joylanadi. Natijani bot sizga yozadi." + (adId ? " E'lon ID: " + adId + "." : "") +
            (!me.canPost ? " Admin tasdiqlagach, keyingi e'lonni berishingiz mumkin." : ""),
          actions,
          "YUBORILDI"
        ));
      });
    }
    setMain(isEdit ? "Tahrirni yuborish" : "Adminga yuborish", submit);
    updateSign();
    updateSections();
    scheduleHint();
    return function () { setClosingConfirm(false); clearTimeout(hintTimer); };
  }

  function screenEdit(m) {
    var id = Number(m[1]);
    currentParent = "/my/ad/" + id;
    app.appendChild(skeleton());
    var alive = true;
    api("/api/my/ads/" + id).then(function (r) {
      if (!alive) return;
      app.innerHTML = "";
      if (!r.ok) { app.appendChild(messageScreen("E'lon topilmadi", r.error || "")); return; }
      if (r.ad.status !== "active") { app.appendChild(messageScreen("Tahrirlab bo'lmaydi", "Faqat kanalda faol turgan e'lonni tahrirlash mumkin.")); return; }
      inner = screenSell(m, new URLSearchParams(), r.ad);
    });
    var inner = null;
    return function () { alive = false; if (inner) inner(); };
  }

  // =====================================================================
  // 4. MENING (e'lonlarim, saqlanganlar, obunalar)
  // =====================================================================
  function statusPill(it) {
    if (it.status === "pending") return h("span", { class: "pill pending", text: it.queued ? "Tasdiqlandi · navbatda" : "Tekshirilmoqda" });
    if (it.status === "sold") return h("span", { class: "pill sold", text: "Sotilgan" + (it.soldPrice ? ": " + fmtPrice(it.soldPrice) : "") });
    if (it.editPending) return h("span", { class: "pill pending", text: "Tahrir tekshirilmoqda" });
    if (it.isPremium) return h("span", { class: "pill premium", text: "💎 Premium · " + fmtDateTime(it.promos.premium).split(" ")[0] + " gacha" });
    if (it.vipUntil) return h("span", { class: "pill vip", text: "★ VIP · " + fmtDateTime(it.vipUntil).split(" ")[0] + " gacha" });
    if (it.isTop) return h("span", { class: "pill top", text: "⬆️ TOP · " + fmtDateTime(it.promos.top).split(" ")[0] + " gacha" });
    if (it.isUrgent) return h("span", { class: "pill urgent", text: "🚨 Shoshilinch · " + fmtDateTime(it.promos.urgent).split(" ")[0] + " gacha" });
    return h("span", { class: "pill active", text: "Kanalda faol" });
  }
  // Kanaldagi «Narxga baho» reaksiyalari: 🔥 arzon · 👍 normal · 🤔 qimmat
  function votesLine(it) {
    var v = it.votes;
    if (!v) return null;
    return h("div", { class: "votes", title: "Kanalda narxingizga berilgan baho: 🔥 arzon · 👍 normal · 🤔 qimmat", text: "Kanalda: 🔥 " + v.fire + " · 👍 " + v.ok + " · 🤔 " + v.think });
  }
  // 👁 E'lon egasiga: ko'rishlar · bugun · qo'ng'iroq · saqlagan
  function statsLine(it) {
    var st = it.stats;
    if (!st || it.status === "pending") return null;
    var parts = ["👁 " + fmtNum(st.views) + (st.today ? " (bugun +" + st.today + ")" : "")];
    if (st.contacts) parts.push("📞 " + st.contacts);
    if (st.saves) parts.push("❤️ " + st.saves);
    if (st.offers) parts.push("💬 " + st.offers + " ta taklif");
    return h("div", { class: "votes", title: "Ko'rishlar (bir odam sutkada bir marta) · qo'ng'iroq qilganlar · saqlaganlar", text: parts.join(" · ") });
  }
  function screenMy(m, query) {
    var tab = query.get("tab") || "ads";
    var myHero = null; // 🖌 v2: ko'k profil kartasi (ism + e'lonlar soni)
    if (uiMode === "v2") {
      var nm = (me && me.user && (me.user.first_name || me.user.username)) || "Profil";
      var ini = String(nm).replace(/[^A-Za-zА-Яа-яЁёʻ'0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase() || "👤";
      myHero = { a: h("b", { text: "—" }), v: h("b", { text: "—" }), c: h("b", { text: "—" }) };
      app.appendChild(h("div", { class: "my-hero" }, [
        h("div", { class: "mh-top" }, [h("span", { class: "mh-av", text: ini }), h("div", { class: "mh-who" }, [h("b", { text: nm }), h("small", { text: me && me.user && me.user.username ? "@" + me.user.username : "Telegram orqali" })])]),
        h("div", { class: "mh-stats" }, [h("div", null, [myHero.a, h("small", { text: "Faol e'lon" })]), h("div", null, [myHero.v, h("small", { text: "Ko'rishlar" })]), h("div", null, [myHero.c, h("small", { text: "Qo'ng'iroq" })])]),
      ]));
    } else app.appendChild(h("h1", { class: "page", text: "Mening" }));
    var seg = h("div", { class: "seg", role: "tablist" }, [["ads", "E'lonlarim"], ["fav", "Saqlangan"], ["alerts", "Obunalar"]].map(function (t) {
      return h("button", { type: "button", role: "tab", "aria-selected": t[0] === tab ? "true" : "false", text: t[1], onclick: function () { replaceTo("/my?tab=" + t[0]); } });
    }));
    var body = h("div");
    app.appendChild(seg); app.appendChild(body);
    if (isNativeApp) app.appendChild(h("div", { class: "actions", style: "margin-top:24px" }, [h("button", { type: "button", class: "btn ghost", text: "Ilovadan chiqish", onclick: appLogout })]));
    body.appendChild(skeleton());

    if (tab === "ads") {
      api("/api/my/ads").then(function (r) {
        body.innerHTML = "";
        if (!r.ok) return body.appendChild(emptyState("Yuklab bo'lmadi", r.error || ""));
        if (myHero) {
          var sum = function (k) { return r.items.reduce(function (a, it) { return a + (it.stats && Number(it.stats[k]) || 0); }, 0); };
          myHero.a.textContent = fmtNum(r.items.filter(function (it) { return it.status === "active"; }).length) || "0";
          myHero.v.textContent = fmtNum(sum("views")) || "0"; myHero.c.textContent = fmtNum(sum("contacts")) || "0";
        }
        // 🔎 «Olaman» e'lonlari (ijaraga / nasiyaga olaman) — shu yerdan ham ko'rinsin
        if (flag("wanted") || flag("wantedNas")) {
          var olBtn = h("button", { type: "button", class: "wn-strip light", onclick: function () { go("/wanted?tab=mine"); } }, [h("span", { class: "wn-ico", text: "🔎" }), h("span", { class: "wn-tx" }, [h("b", { text: "«Olaman» e'lonlarim" }), h("small", { text: "Sotib, ijaraga yoki nasiyaga olaman" })]), icon("chev")]);
          body.appendChild(olBtn);
          api("/api/wanted").then(function (w) { var sm = olBtn.querySelector("small"); if (w && w.ok && sm && w.mine) { var act = w.mine.filter(function (x) { return x.status === "active" || x.status === "pending"; }).length; sm.textContent = act ? act + " ta faol · bosing va ko'ring" : "Mashina kerakmi? E'lon bering — mosi chiqsa xabar beramiz"; } });
        }
        if (r.freeUps > 0) body.appendChild(h("div", { class: "notice" }, [h("span", { text: "🚀" }), h("div", null, [h("b", { text: r.freeUps + " ta bepul UP bonusingiz bor" }), h("span", { class: "s", text: "Faol e'lonni oching va «Bepul UP» ni bosing — e'lon kanalda yangi qatorga chiqadi." })])]));
        if (!r.items.length) return body.appendChild(emptyState("Hali e'loningiz yo'q", "Mashinangizni bepul joylang — minglab xaridor kutmoqda.", "E'lon berish", function () { go("/new"); }, "car"));
        body.appendChild(h("button", { type: "button", class: "btn new-ad", onclick: function () { go("/new"); } }, [icon("plus"), "Yangi e'lon berish"]));
        var list = h("div", { class: "list" }), shrN = 0;
        r.items.forEach(function (it) {
          list.appendChild(h("button", { type: "button", class: "my-row", onclick: function () { go(it.status === "active" ? "/my/ad/" + it.id : "/ad/" + it.id); } }, [
            it.photo ? h("img", { src: it.photo, alt: "" }) : h("span", { class: "noimg" }),
            h("span", { class: "body" }, [h("div", { class: "t", text: it.title + (it.year ? ", " + it.year : "") }), h("div", { class: "p", text: adPrice(it) }), statsLine(it), votesLine(it), statusPill(it)]),
            h("span", { class: "chev" }, [icon("chev")]),
          ]));
          // 📤 ulashish: dastlabki 3 ta faol e'londa (ko'p e'lonli salonlarda ro'yxat cho'zilmasin)
          if (it.status === "active" && it.share && shrN < 3) { shrN++; list.appendChild(h("div", { class: "shr-row" }, [shareProgress(it.share), h("button", { type: "button", class: "btn secondary sm", text: "📤 Guruhlarga yuborish", onclick: function () { haptic("select"); shareMyAd(it.id, this); } })])); }
        });
        body.appendChild(list);
      });
    } else if (tab === "fav") {
      renderSaved(body, null);
    } else {
      renderAlerts(body);
    }
  }
  // 💬 NARX TAKLIF QILISH (xaridor)
  function askWriteAccess() {
    return new Promise(function (resolve) {
      try { if (tg && tg.requestWriteAccess && tg.isVersionAtLeast && tg.isVersionAtLeast("6.9")) return tg.requestWriteAccess(function () { resolve(); }); } catch (e) {}
      resolve();
    });
  }
  function offerBlock(ad) {
    var o = ad.offer, mine = o.mine;
    var box = h("div", { class: "offer-box" });
    var newBtn = o.can ? h("button", { type: "button", class: "btn sm", text: mine ? "Yangi taklif" : "Taklif qilish", onclick: function () { offerSheet(ad); } }) : null;
    function act(action, okText) {
      return function (e) {
        var b = e.currentTarget; b.disabled = true;
        api("/api/offers/" + mine.id, { json: { action: action } }).then(function (r) {
          b.disabled = false;
          if (!r.ok) return toast(r.error || "Xatolik");
          haptic("success"); toast(okText); render();
        });
      };
    }
    var v;
    if (!mine) v = ["💬", "Narx taklif qiling", "Sotuvchi javobini bot orqali bilasiz", [newBtn], ""];
    else if (mine.status === "pending") v = ["⏳", "Taklifingiz: " + fmtPrice(mine.amount), "Sotuvchi javobini kutyapmiz. Javob bot orqali keladi.", null, "wait"];
    else if (mine.status === "countered") v = ["🔁", "Sotuvchi " + fmtPrice(mine.counter) + " ga rozi", "Siz taklif qilgan: " + fmtPrice(mine.amount), [
      h("button", { type: "button", class: "btn sm", text: "Roziman", onclick: act("agree", "✅ Kelishildi! Sotuvchining raqami bot orqali yuborildi.") }),
      h("button", { type: "button", class: "btn sm ghost", text: "Yo'q", onclick: act("decline", "Sotuvchiga xabar berildi") })], "counter"];
    else if (mine.status === "accepted") v = ["✅", "Kelishildi: " + fmtPrice(mine.counter || mine.amount), "Sotuvchiga qo'ng'iroq qiling — raqami pastda", null, "ok"];
    else v = [mine.status === "expired" ? "⏳" : "❌", mine.status === "expired" ? "Sotuvchi javob bermadi" : fmtPrice(mine.amount) + " qabul qilinmadi", "Boshqa narx taklif qilishingiz yoki qo'ng'iroq qilishingiz mumkin", [newBtn], "no"];
    box.className = "offer-box" + (v[4] ? " " + v[4] : "");
    box.appendChild(h("span", { class: "oi", text: v[0] }));
    box.appendChild(h("span", { class: "tx" }, [h("b", { text: v[1] }), h("span", { text: v[2] })]));
    var btns = (v[3] || []).filter(Boolean);
    if (btns.length) box.appendChild(h("span", { class: "ob" }, btns));
    return box;
  }
  function offerSheet(ad) {
    var price = Number(digits(ad.price)), min = Math.ceil(price * 0.5);
    var st = { amount: "" };
    var sugs = [];
    [3, 5, 8].forEach(function (p) { var v = Math.floor(price * (1 - p / 100) / 100) * 100; if (v >= min && v < price && sugs.every(function (x) { return x.v !== v; })) sugs.push({ v: v, p: Math.round((price - v) / price * 100) }); });
    var hint = h("p", { class: "help offer-hint" });
    var inp;
    function upd() {
      var a = Number(digits(st.amount));
      hint.classList.remove("bad");
      if (!a) { hint.textContent = ""; return; }
      if (a >= price) { hint.textContent = "Taklif e'lon narxidan (" + fmtPrice(price) + ") past bo'lsin"; hint.classList.add("bad"); }
      else if (a < min) { hint.textContent = "Juda past — kamida " + fmtPrice(min); hint.classList.add("bad"); }
      else hint.textContent = "−" + Math.round((price - a) / price * 100) + "% · e'lon narxidan " + fmtPrice(price - a) + " kam";
      chips.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", c.dataset.v === String(a) ? "true" : "false"); });
    }
    var chips = h("div", { class: "chips" }, sugs.map(function (x) {
      return h("button", { type: "button", class: "chip", "data-v": String(x.v), "aria-pressed": "false", onclick: function () { st.amount = String(x.v); inp.value = fmtNum(x.v); haptic("select"); upd(); } }, [fmtNum(x.v) + " $ · −" + x.p + "%"]);
    }));
    inp = textInput(st, "offer", { inputmode: "numeric", placeholder: sugs[1] ? "Masalan: " + fmtNum(sugs[1].v) : "Narx, $", "aria-labelledby": "lbl-offer" }, function (val) { st.amount = val; upd(); });
    var mk = ad.market && ad.market.confident && ad.market.median ? h("div", { class: "offer-mk" }, ["📊 Bozor narxi:", h("b", { text: "~" + fmtPrice(ad.market.median) }), ad.market.label ? h("small", { text: ad.market.label }) : null]) : null;
    var send = h("button", { type: "button", class: "btn", text: "Taklifni yuborish", onclick: function () {
      var a = Number(digits(st.amount));
      if (!a || a >= price || a < min) { upd(); if (!a) toast("Narxni yozing"); return; }
      send.disabled = true; send.textContent = "Yuborilmoqda...";
      askWriteAccess().then(function () { return api("/api/offers", { json: { adId: ad.id, amount: a } }); }).then(function (r) {
        send.disabled = false; send.textContent = "Taklifni yuborish";
        if (!r.ok) return toast(r.error || "Xatolik");
        closeSheet(); haptic("success"); toast("✅ Taklif yuborildi. Javobni bot orqali bilasiz."); render();
      });
    } });
    openSheet("💬 Narx taklif qilish", [
      h("p", { class: "page-sub" }, ["E'lon narxi: ", h("b", { text: fmtPrice(price) }), ". Sotuvchi qabul qilsa, bot sizga uning raqamini yuboradi."]),
      mk,
      h("div", { class: "group" }, [h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-offer", text: "Sizning taklifingiz, $" }), sugs.length ? chips : null, h("div", { style: sugs.length ? "margin-top:10px" : "" }, [inp]), hint])]),
      h("p", { class: "help", style: "margin:10px 2px 0", text: "🔒 Ismingiz va Telegram profilingiz sotuvchiga ko'rsatilmaydi. Taklif 48 soat amal qiladi." }),
      h("div", { class: "actions" }, [send]),
    ]);
  }
  // 💬 Sotuvchi: e'loniga kelgan takliflar (boshqarish sahifasida)
  function offersSection(id, onChange) {
    var wrap = h("div");
    function load() {
      api("/api/offers?adId=" + id).then(function (r) {
        wrap.innerHTML = "";
        if (!r.ok || !r.items || !r.items.length) return;
        var price = r.price || 0;
        var pend = r.items.filter(function (o) { return o.status === "pending"; }).length;
        wrap.appendChild(h("p", { class: "group-title", text: "💬 Narx takliflari" + (pend ? " · " + pend + " ta javob kutyapti" : "") }));
        var list = h("div", { class: "offer-list" });
        r.items.forEach(function (o) {
          var st = { pending: ["Javob kutyapti", "wait"], countered: ["Qarshi taklif: " + fmtPrice(o.counter), "counter"], accepted: ["✅ Kelishildi" + (o.counter ? ": " + fmtPrice(o.counter) : ""), "ok"], rejected: ["Rad etilgan", "no"], expired: ["Muddati o'tgan", "no"] }[o.status] || [o.status, "no"];
          var row = h("div", { class: "offer-row " + st[1] }, [
            h("div", { class: "or-top" }, [h("b", { text: fmtPrice(o.amount) }), price ? h("span", { class: "pct", text: "−" + Math.round((price - o.amount) / price * 100) + "%" }) : null, h("span", { class: "when", text: relDay(o.at) })]),
            h("div", { class: "or-st", text: st[0] }),
          ]);
          if (o.status === "pending") row.appendChild(h("div", { class: "or-act" }, [
            h("button", { type: "button", class: "btn sm", text: "Qabul qilish", onclick: function () { reply(o, "accept"); } }),
            h("button", { type: "button", class: "btn sm ghost", text: "Qarshi taklif", onclick: function () { counter(o); } }),
            h("button", { type: "button", class: "btn sm ghost danger", text: "Rad etish", onclick: function () { reply(o, "reject"); } }),
          ]));
          list.appendChild(row);
        });
        wrap.appendChild(list);
        wrap.appendChild(h("p", { class: "page-sub stat-note", text: "Xaridorning ismi ko'rsatilmaydi. Qabul qilsangiz, unga raqamingiz yuboriladi va u sizga qo'ng'iroq qiladi." }));
      });
    }
    function reply(o, action, amount) {
      var go2 = function () {
        api("/api/offers/" + o.id, { json: { action: action, amount: amount } }).then(function (r) {
          if (!r.ok) return toast(r.error || "Xatolik");
          closeSheet(); haptic("success");
          toast(action === "accept" ? "✅ Qabul qilindi. Xaridorga raqamingiz yuborildi." : action === "reject" ? "Rad etildi, xaridorga xabar berildi." : "🔁 Qarshi taklif yuborildi.");
          load(); if (onChange) onChange();
        });
      };
      if (action === "accept") confirmBox(fmtPrice(o.amount) + " taklifini qabul qilasizmi? Xaridorga raqamingiz yuboriladi.").then(function (ok) { if (ok) go2(); });
      else go2();
    }
    function counter(o) {
      var st = { c: "" };
      openSheet("🔁 Qarshi taklif", [
        h("p", { class: "page-sub", text: "Xaridor taklifi: " + fmtPrice(o.amount) + ". Qancha narxga rozisiz?" }),
        h("div", { class: "group" }, [h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-counter", text: "Sizning narxingiz, $" }), textInput(st, "counter", { inputmode: "numeric", placeholder: "Masalan: " + fmtNum(Math.round((o.amount * 1.04) / 100) * 100), "aria-labelledby": "lbl-counter" })])]),
        h("div", { class: "actions" }, [h("button", { type: "button", class: "btn", text: "Yuborish", onclick: function () { if (!digits(st.c)) return toast("Narxni yozing"); reply(o, "counter", digits(st.c)); } })]),
      ]);
    }
    load();
    return wrap;
  }
  // ❤️ Saqlanganlar: arzonlaganlari ajralib turadi, sotilganlar o'rniga o'xshashlari taklif qilinadi
  function screenSaved() {
    app.appendChild(h("h1", { class: "page", text: "Saqlangan" }));
    var sub = h("p", { class: "page-sub" });
    var body = h("div");
    app.appendChild(sub); app.appendChild(body);
    body.appendChild(skeletonCards(4));
    renderSaved(body, sub);
  }
  function renderSaved(body, sub) {
    api("/api/favorites").then(function (r) {
      body.innerHTML = "";
      if (!r.ok) return body.appendChild(emptyState("Yuklab bo'lmadi", r.error || ""));
      if (!r.items.length) { if (sub) sub.textContent = ""; return body.appendChild(emptyState("Saqlanganlar yo'q", "Yoqqan mashinangizda ♡ ni bosing — shu yerda turadi. Narxi tushsa, bot sizga darhol xabar beradi.", "Bozorga o'tish", function () { replaceTo("/"); }, "heart")); }
      var dropped = r.items.filter(function (it) { return it.savedDrop > 0; }).length;
      if (sub) sub.textContent = r.items.length + " ta mashina" + (dropped ? " · " + dropped + " tasi arzonladi 📉" : "");
      // 🤔 2–3 tasini belgilab, guruhdan maslahat so'rash
      if (flag("compare") && r.items.filter(function (it) { return it.status === "active"; }).length >= 2) body.appendChild(h("button", { type: "button", class: "wn-strip light cmp-strip", onclick: function () { go("/compare"); } }, [h("span", { class: "wn-ico", text: "🤔" }), h("span", { class: "wn-tx" }, [h("b", { text: "Qaysi birini olay?" }), h("small", { text: "2–3 tasini belgilang, do'stlaringiz ovoz bersin" })]), h("span", { class: "chev" }, [icon("chev")])]));
      var grid = h("div", { class: "cards" });
      // Avval arzonlaganlari, keyin faollari, oxirida sotilganlar
      var items = r.items.slice().sort(function (a, b) { return (b.savedDrop > 0) - (a.savedDrop > 0) || (a.status === "sold") - (b.status === "sold"); });
      items.forEach(function (it) { grid.appendChild(adCard(it, function (x, on) { if (!on) renderSaved(body, sub); })); });
      body.appendChild(grid);
      var sold = items.filter(function (it) { return it.status === "sold" && it.modelId; })[0];
      if (sold) {
        body.appendChild(h("div", { class: "sub-card", style: "margin-top:12px" }, [
          h("span", { class: "bell", text: "🔍" }),
          h("span", { class: "tx" }, [h("b", { text: sold.title + " sotildi" }), h("span", { text: "Shu modelning boshqa e'lonlarini ko'ring" })]),
          h("button", { type: "button", class: "btn sm", text: "Ko'rish", onclick: function () {
            var m = modelById(sold.modelId);
            Object.assign(market.f, { q: "", brandId: m ? m.brand.id : null, modelId: sold.modelId, since: "" });
            market.loaded = false; market.items = []; replaceTo("/");
          } }),
        ]));
      }
    });
  }
  // 👋 Birinchi kirish: kim sifatida keldi
  function screenWelcome() {
    var name = me && me.user && me.user.first_name ? me.user.first_name : "";
    function pick(role) {
      haptic("select");
      api("/api/role", { json: { role: role } }).then(function () { if (me) me.role = role; replaceTo(role === "sell" ? "/new" : "/"); });
    }
    app.appendChild(h("div", { class: "welcome" }, [
      h("div", { class: "wave", text: "👋" }),
      h("h1", { text: "Xush kelibsiz" + (name ? ", " + name : "") + "!" }),
      h("p", { class: "lead", text: "Nima qilmoqchisiz? Shunga qarab sizga keraklisini ko'rsatamiz." }),
      h("button", { type: "button", class: "role", onclick: function () { pick("buy"); } }, [h("span", { class: "ic buy", text: "🚗" }), h("span", { class: "tx" }, [h("b", { text: "Mashina sotib olaman" }), h("span", { text: "Arzon e'lonlar, narx tahlili va yangisi chiqsa xabar" })]), icon("chev")]),
      h("button", { type: "button", class: "role", onclick: function () { pick("sell"); } }, [h("span", { class: "ic sell", text: "💰" }), h("span", { class: "tx" }, [h("b", { text: "Mashinamni sotaman" }), h("span", { text: "Bepul e'lon — kanal va ilovaga chiqadi" })]), icon("chev")]),
      me && (me.activeCount || me.todayCount) ? h("div", { class: "w-stats" }, [
        me.activeCount ? h("div", null, [h("b", { text: fmtNum(me.activeCount) }), h("span", { text: "faol e'lon" })]) : null,
        me.todayCount ? h("div", null, [h("b", { text: "+" + me.todayCount }), h("span", { text: "bugun" })]) : null,
      ]) : null,
      h("p", { class: "w-note", text: "Keyin istalgan payt pastdagi menyudan boshqa bo'limga o'tasiz." }),
    ]));
  }
  function renderAlerts(body) {
    api("/api/alerts").then(function (r) {
      body.innerHTML = "";
      if (!r.ok) return body.appendChild(emptyState("Yuklab bo'lmadi", r.error || ""));
      body.appendChild(h("p", { class: "page-sub", text: "Shu mashinalardan biri kanalga chiqishi bilan bot sizga yozadi." }));
      var pst = { quiet: me ? me.quiet !== false : true };
      body.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [switchRow(pst, "quiet", "🌙 Kechasi bezovta qilmaslik", "22:00 – 08:00 xabarlar ertalab keladi", function (v) { if (me) me.quiet = v; api("/api/prefs", { json: { quiet: v } }); toast(v ? "Kechasi xabar kelmaydi" : "Xabarlar istalgan payt keladi"); })])]));
      if (r.items.length) {
        var list = h("div", { class: "list", style: "margin-top:12px" });
        r.items.forEach(function (a) {
          var cond = (a.conditions && a.conditions.length ? a.conditions.join(" · ") : "Istalgan narxda") + (a.notifyDrop ? " · 📉 narxi tushsa ham" : "");
          list.appendChild(listItem({
            icon: "bell", color: "#ff9500", title: a.title, sub: cond, chev: false,
            end: "O'chirish",
            onclick: function () {
              confirmBox("«" + a.title + "» obunasini o'chirasizmi?").then(function (ok) {
                if (!ok) return;
                api("/api/alerts/" + a.id, { method: "DELETE" }).then(function (res) { if (res.ok) { toast("Obuna o'chirildi"); renderAlerts(body); } else toast(res.error || "Xatolik"); });
              });
            },
          }));
        });
        body.appendChild(list);
      } else {
        body.appendChild(emptyState("Obunalar yo'q", "Qidirayotgan mashinangizni qo'shing — bozorga chiqsa birinchi bo'lib bilasiz.", null, null, "bell"));
      }
      body.appendChild(h("div", { class: "actions" }, [h("button", { type: "button", class: "btn secondary", onclick: function () { addAlertSheet(function () { renderAlerts(body); }); } }, [icon("plus"), "Obuna qo'shish"])]));
    });
  }
  function addAlertSheet(onDone) {
    var st = { brandId: null, modelId: null, maxPrice: "" };
    var modelBox = h("div");
    function renderModels() {
      modelBox.innerHTML = "";
      var b = st.brandId ? brandById(st.brandId) : null;
      if (!b) return;
      modelBox.appendChild(h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-amodel", text: "Model" }),
        chipGroup("lbl-amodel", function () { return b.models; }, function (x) { return st.modelId === x.id; }, function (x) { st.modelId = x.id; })]));
    }
    openSheet("Obuna qo'shish", [
      h("div", { class: "group" }, [
        h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-abrand", text: "Marka" }),
          chipGroup("lbl-abrand", function () { return catalog.brands; }, function (b) { return st.brandId === b.id; }, function (b) { st.brandId = b.id; st.modelId = null; renderModels(); })]),
        modelBox,
        h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-maxPrice", text: "Narxi ko'pi bilan ($, ixtiyoriy)" }), textInput(st, "maxPrice", { inputmode: "numeric", placeholder: "Masalan: 9000" })]),
      ]),
      h("div", { class: "actions" }, [h("button", { type: "button", class: "btn", text: "Obuna bo'lish", onclick: function () {
        if (!st.modelId) return toast("Marka va modelni tanlang");
        api("/api/alerts", { json: { modelId: st.modelId, maxPrice: digits(st.maxPrice) || 999999 } }).then(function (r) {
          if (!r.ok) return toast(r.error || "Xatolik");
          closeSheet(); haptic("success"); toast("Obuna qo'shildi"); onDone();
        });
      } })]),
    ]);
  }

  function flag(k) { return !!(catalog && catalog.flags && catalog.flags[k]); }
  // ⚡ Tez sotish: sotuvchi uchun bo'lim (e'lonni boshqarish sahifasida)
  function quickSellSection(adId, it) {
    var box = h("div", { class: "qs-box" });
    function draw(r) {
      box.innerHTML = "";
      var req = r && r.request;
      box.appendChild(h("p", { class: "group-title", text: "⚡ Tez sotish" }));
      if (!req || req.status === "expired" || req.status === "done") {
        box.appendChild(h("div", { class: "qs-card" }, [
          h("div", { class: "qs-ic", "aria-hidden": "true", text: "⚡" }),
          h("div", null, [
            h("b", { text: "Avtosalonlar narx taklif qilsin" }),
            h("p", { text: "E'loningiz tasdiqlangan avtosalonlarga yuboriladi. 48 soat ichida ular o'z narxini aytadi — eng yaxshisini tanlaysiz yoki hech birini tanlamaysiz." }),
            req && req.status === "done" ? h("p", { class: "qs-done", text: "✅ Oldingi so'rovda taklif tanlangan." }) : null,
            h("button", { type: "button", class: "btn qs-go", text: "🚀 Salonlarga yuborish", onclick: function () {
              confirmBox("E'lon avtosalonlarga yuborilsinmi? Kanaldagi e'loningiz turaveradi.", function () {
                api("/api/quick/start", { json: { adId: adId } }).then(function (x) { if (!x.ok) return toast(x.error || "Xatolik"); haptic("success"); toast(x.already ? "So'rov allaqachon ochiq" : "✅ " + x.sent + " ta salonga yuborildi"); load2(); });
              });
            } }),
          ]),
        ]));
      }
      if (req && (req.status === "open" || (r.offers && r.offers.length))) {
        if (req.status === "open") box.appendChild(h("div", { class: "notice" }, [h("span", { text: "⏳" }), h("div", null, [h("b", { text: req.sent + " ta salonga yuborildi" }), h("span", { class: "s", text: "Takliflar kelishi bilan bot xabar beradi. Muddat: 48 soat." })])]));
        var offers = r.offers || [];
        if (!offers.length && req.status === "open") box.appendChild(h("p", { class: "help", text: "Hali taklif yo'q." }));
        var ask = Number(digits(it.price)) || 0;
        offers.forEach(function (o, i) {
          var diff = ask ? Math.round((o.price - ask) / ask * 100) : null;
          box.appendChild(h("div", { class: "qs-offer" + (o.status === "won" ? " won" : "") + (i === 0 && req.status === "open" ? " best" : "") }, [
            h("div", { class: "qo-main" }, [
              h("b", { class: "qo-p", text: o.label }),
              h("span", { class: "qo-d", text: "🏢 " + o.dealer + (diff != null ? " · siz so'raganidan " + (diff >= 0 ? "+" : "") + diff + "%" : "") }),
              o.note ? h("span", { class: "qo-n", text: "💬 " + o.note }) : null,
            ]),
            req.status === "open" ? h("button", { type: "button", class: "btn qo-acc", text: "Tanlash", onclick: function () {
              confirmBox(o.dealer + " taklifi (" + o.label + ") tanlansinmi? Raqamlaringiz almashadi.", function () {
                api("/api/quick/offer/" + o.id + "/accept", { json: {} }).then(function (x) { if (!x.ok) return toast(x.error); haptic("success"); toast("✅ Tanlandi! Salon raqami botga yuborildi."); load2(); });
              });
            } }) : o.status === "won" ? h("span", { class: "qo-won", text: "✅ Tanlangan" }) : null,
          ]));
        });
      }
    }
    function load2() { api("/api/quick/ad/" + adId).then(function (r) { if (r && r.on !== false) draw(r); }); }
    load2();
    return box;
  }
  // ⚡ Salon: narx taklif qilish sahifasi (kanal/bot xabaridagi «💰 Narx taklif qilish»)
  function screenQuickOffer(m) {
    var qsId = Number(m[1]);
    app.appendChild(skeleton());
    api("/api/quick/" + qsId).then(function (q) {
      if (!q.ok) { app.innerHTML = ""; return app.appendChild(messageScreen("So'rov topilmadi", q.error || "")); }
      return api("/api/ads/" + q.adId).then(function (adr) {
        app.innerHTML = "";
        var ad = adr && adr.ok ? adr.ad : null;
        app.appendChild(h("h1", { class: "page", text: "⚡ Tez sotish — narx taklifi" }));
        app.appendChild(h("p", { class: "page-sub", text: q.open ? "Sotuvchi takliflarni solishtirib, eng yaxshisini tanlaydi. Tanlansangiz — raqami botga keladi." : "Bu so'rov yopilgan." }));
        if (ad && ad.id) {
          app.appendChild(h("button", { type: "button", class: "my-row qs-ad", onclick: function () { go("/ad/" + ad.id); } }, [
            ad.photos && ad.photos[0] ? h("img", { src: ad.photos[0], alt: "" }) : h("span", { class: "noimg" }),
            h("span", { class: "body" }, [h("div", { class: "t", text: (ad.title || ad.carDetails || "") + (ad.year ? ", " + ad.year : "") }), h("div", { class: "p", text: "So'ralgan: " + adPrice(ad) }),
              h("div", { class: "s", text: [ad.probeg ? fmtNum(ad.probeg) + " km" : "", ad.transmission, ad.region].filter(Boolean).join(" · ") })]),
            h("span", { class: "chev" }, [icon("chev")]),
          ]));
          if (ad.market && ad.market.median) app.appendChild(h("p", { class: "help", text: "📊 Bozor narxi: ~" + fmtPrice(ad.market.median) + " (" + (ad.market.count || "") + " ta o'xshash e'lon)" }));
        }
        app.appendChild(h("p", { class: "help", text: "Hozircha " + q.offers + " ta salon taklif berdi." }));
        if (!q.open) return;
        var st = { price: q.mine ? String(q.mine.priceUzs || q.mine.price) : "", currency: q.mine && q.mine.priceUzs ? "UZS" : "USD", note: q.mine ? q.mine.note : "" };
        var pin = h("input", { class: "input", inputmode: "numeric", placeholder: "Masalan: 9500", value: st.price, "aria-label": "Taklif narxi" });
        pin.addEventListener("input", function () { st.price = pin.value; });
        var cur = h("span", { class: "cur-tg", role: "group", "aria-label": "Valyuta" });
        function paintCur() { cur.innerHTML = ""; [["USD", "$"], ["UZS", "so'm"]].forEach(function (c) { cur.appendChild(h("button", { type: "button", class: st.currency === c[0] ? "on" : "", text: c[1], onclick: function () { st.currency = c[0]; pin.placeholder = c[0] === "UZS" ? "Masalan: 120 000 000" : "Masalan: 9500"; paintCur(); } })); }); }
        paintCur();
        var nin = h("input", { class: "input", maxlength: "150", placeholder: "Masalan: bugun naqd, ko'rib olaman", value: st.note, "aria-label": "Izoh" });
        nin.addEventListener("input", function () { st.note = nin.value; });
        app.appendChild(h("div", { class: "group" }, [
          h("div", { class: "field" }, [h("span", { class: "label", text: "Sizning narxingiz" }), h("div", { class: "input-suffix cur-wrap" }, [pin, cur])]),
          h("div", { class: "field" }, [h("span", { class: "label", text: "Izoh (ixtiyoriy)" }), nin]),
        ]));
        if (q.mine) app.appendChild(h("div", { class: "notice" }, [h("span", { text: "✅" }), h("div", null, [h("b", { text: "Taklifingiz: " + q.mine.label }), h("span", { class: "s", text: "Narxni o'zgartirib, qayta yuborishingiz mumkin." })])]));
        setMain(q.mine ? "Taklifni yangilash" : "Taklif yuborish", function () {
          if (!digits(st.price)) return toast("Narxni yozing");
          api("/api/quick/" + qsId + "/offer", { json: { price: st.price, currency: st.currency, note: st.note } }).then(function (x) {
            if (!x.ok) return toast(x.error || "Xatolik");
            haptic("success"); toast("✅ Taklif sotuvchiga yuborildi"); go("/qs/" + qsId);
          });
        });
      });
    });
  }

  // 📤 Guruhga yuborish. Yangi Telegram: tayyor xabar oynasi (chat tanlanadi — ketadi). Eski: inline yoki havola
  function canShareMsg() { return !isNativeApp && tg && tg.shareMessage && tg.isVersionAtLeast && tg.isVersionAtLeast("8.0"); }
  function sendVia(r, onSent) {
    if (r.msgId && canShareMsg()) { try { tg.shareMessage(r.msgId, function (ok) { if (ok && onSent) onSent(); }); return "msg"; } catch (e) {} }
    if (r.inline && !isNativeApp && tg && tg.switchInlineQuery && (!tg.isVersionAtLeast || tg.isVersionAtLeast("6.7"))) { try { tg.switchInlineQuery(r.inline, ["users", "groups", "channels"]); return "inline"; } catch (e) {} }
    if (r.url) { openLink(r.url); return "url"; }
    return null;
  }
  function shareMyAd(id) { go("/share/" + id); }
  // Yuborish sahifasi: botdagi «📤 Guruhlarga yuborish» ham shu yerga ochiladi, oyna o'zi chiqadi
  function screenShare(m, query, isCard) {
    var id = Number(m[1]), alive = true, sent = 0, first = null, busy = false;
    var body = h("div"); app.appendChild(h("h1", { class: "page", text: isCard ? "Do'stlarga yuborish" : "Guruhlarga yuborish" })); app.appendChild(body); body.appendChild(skeletonCards(1));
    function prep() { return api("/api/share/prepare", { json: isCard ? { card: id } : { ad: id } }); }
    function open(btn, ready) {
      if (busy) return; busy = true; if (btn) { btn.disabled = true; btn.classList.add("busy"); }
      (ready ? Promise.resolve(ready) : prep()).then(function (r) { // har safar yangi tayyor xabar
        busy = false; if (btn) { btn.disabled = false; btn.classList.remove("busy"); }
        if (!alive) return; if (!r.ok) return toast(r.error || "Xatolik");
        if (!sendVia(r, function () { sent++; haptic("success"); draw(); })) toast("Telegram'ni yangilang va qayta urinib ko'ring");
      });
    }
    function draw() {
      body.innerHTML = "";
      var easy = first.msgId && canShareMsg(), goal = 3;
      if (first.title) body.appendChild(h("div", { class: "group shs-ad" }, [first.photo ? h("img", { src: first.photo, alt: "" }) : null, h("div", null, [h("b", { text: first.title }), h("div", { class: "p", text: first.price || "" })])]));
      if (!isCard && easy) body.appendChild(h("div", { class: "shs-dots", "aria-label": sent + " ta chatga yuborildi" }, ["Mahalla", "Ish", "Qarindoshlar"].map(function (t, i) { var on = i < sent; return h("div", { class: on ? "on" : "" }, [h("i", { text: on ? "✓" : String(i + 1) }), h("span", { text: t })]); })));
      body.appendChild(h("p", { class: "page-sub shs-t", text: easy ? (sent === 0 ? "Guruhni tanlang, xabar o'zi ketadi." : sent < goal && !isCard ? "✅ Yuborildi! Yana bitta guruhga yuboring." : "🎉 Zo'r, yuborildi! Xohlasangiz, yana yuborishingiz mumkin.") : "1. Pastdagi tugmani bosib, guruhni tanlang.\n2. Yozish joyi tepasida chiqqan rasmni bosing, xabar ketadi." }));
      body.appendChild(h("div", { class: "actions" }, [
        h("button", { type: "button", class: "btn", text: sent ? "📤 Yana yuborish" : "📤 Guruhni tanlash", onclick: function () { haptic("select"); open(this); } }),
        first.url ? h("button", { type: "button", class: "btn ghost", text: "🔗 Havola bilan yuborish", onclick: function () { openLink(first.url); } }) : null,
      ]));
    }
    prep().then(function (r) {
      if (!alive) return; body.innerHTML = "";
      if (!r.ok) return body.appendChild(emptyState("Yuborib bo'lmaydi", r.error || "", "Mening e'lonlarim", function () { go("/my"); }, "send"));
      first = r; draw(); if (r.msgId && canShareMsg()) open(null, r);
    });
    return function () { alive = false; };
  }
  // 🖨 Mashina oynasiga QR qog'oz: ko'rinishni tanlash → PDF botdagi chatga keladi
  function posterSheet(id, qr) {
    var box = h("div", { class: "pst" }, [h("div", { class: "pst-sk" })]);
    openSheet("Oynaga QR qog'oz", [h("p", { class: "help", text: "A4 varaqni chiqarib, mashina oynasiga yopishtiring. O'tkinchi QR ni skanerlasa, e'loningiz barcha rasmlari bilan ochiladi." + (qr ? " Hozirgacha QR orqali " + qr + " kishi kirgan." : "") }), box]);
    api("/api/my/ads/" + id + "/poster").then(function (r) {
      box.innerHTML = "";
      if (!r.ok) return box.appendChild(h("p", { class: "help", text: r.error || "Yuklab bo'lmadi" }));
      r.items.forEach(function (x) {
        box.appendChild(h("div", { class: "pst-i" }, [h("img", { src: x.img, alt: x.name + " varaq" }), h("button", { type: "button", class: "btn", text: "PDF olish · " + x.name.toLowerCase(), onclick: function () {
          var b = this; b.disabled = true; b.classList.add("busy");
          api("/api/my/ads/" + id + "/poster", { json: { v: x.k } }).then(function (q) { b.disabled = false; b.classList.remove("busy"); if (!q.ok) return toast(q.error || "Xatolik"); haptic("success"); closeSheet(); toast("🖨 PDF botdagi chatingizga yuborildi"); });
        } })]));
      });
    });
  }
  function shareProgress(sh) {
    var R = sh.reward;
    if (!R) return null;
    return h("div", { class: "shr-pg" }, [
      h("div", { class: "shr-h" }, [h("b", { text: R.done ? "🎁 Bepul UP olindi" : "🎁 " + (R.ups > 1 ? R.ups + " ta bepul UP" : "Bepul UP") + " gacha" }), h("span", { text: R.done ? "✅" : R.cur + " / " + R.need })]),
      h("div", { class: "shr-bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(R.need), "aria-valuenow": String(R.cur) }, [h("i", { style: "width:" + Math.round((R.cur / R.need) * 100) + "%" })]),
    ]);
  }
  function shareBlock(id, sh) {
    var R = sh.reward, tx = R && !R.done ? "Havolangizdan yana " + (R.need - R.cur) + " kishi kirsa, e'lonni kanalda bepul ko'tarasiz. Bir odam bir marta sanaladi."
      : sh.n ? "Siz yuborgan havoladan " + sh.n + " kishi kirdi." : "Mahalla, ish va qarindoshlar guruhiga yuboring: tanishlaringiz ham ko'rsin.";
    return h("div", { class: "group shr-box" }, [shareProgress(sh), h("p", { class: "help", text: tx }), h("button", { type: "button", class: "btn", text: "📤 Guruhlarga yuborish", onclick: function () { haptic("select"); shareMyAd(id, this); } }),
      sh.poster ? h("button", { type: "button", class: "btn secondary", text: "🖨 Oynaga QR qog'oz" + (sh.qr ? " · " + sh.qr + " kishi kirdi" : ""), onclick: function () { haptic("select"); posterSheet(id, sh.qr); } }) : null]);
  }
  // ---------- Bitta e'lonni boshqarish ----------
  function screenManage(m) {
    var id = Number(m[1]);
    app.appendChild(skeleton());
    var alive = true;
    function load() {
      Promise.all([api("/api/my/ads"), refreshMe()]).then(function (res) {
        if (!alive) return;
        var r = res[0];
        app.innerHTML = "";
        var it = r.ok ? r.items.find(function (x) { return x.id === id; }) : null;
        if (!it) { app.appendChild(messageScreen("E'lon topilmadi", "Bu e'lon o'chirilgan yoki sizga tegishli emas.")); return; }
        app.appendChild(h("div", { class: "list", style: "margin-top:4px" }, [h("button", { type: "button", class: "my-row", onclick: function () { go("/ad/" + id); } }, [
          it.photo ? h("img", { src: it.photo, alt: "" }) : h("span", { class: "noimg" }),
          h("span", { class: "body" }, [h("div", { class: "t", text: it.title + (it.year ? ", " + it.year : "") }), h("div", { class: "p", text: adPrice(it) }), statsLine(it), votesLine(it), statusPill(it)]),
          h("span", { class: "chev" }, [icon("chev")]),
        ])]));
        if (it.stats && it.status === "active") {
          var st = it.stats;
          app.appendChild(h("p", { class: "group-title", text: "Statistika" }));
          app.appendChild(h("div", { class: "stat-row stat-4" }, [
            h("div", { class: "stat" }, [h("b", { text: fmtNum(st.views) }), h("span", { text: "kishi ko'rdi" })]),
            h("div", { class: "stat" }, [h("b", { text: (st.today ? "+" : "") + st.today }), h("span", { text: "bugun" })]),
            h("div", { class: "stat" }, [h("b", { text: String(st.contacts) }), h("span", { text: "qo'ng'iroq / raqam" })]),
            h("div", { class: "stat" }, [h("b", { text: String(st.saves) }), h("span", { text: "saqlagan" })]),
          ]));
          app.appendChild(h("p", { class: "page-sub stat-note", text: "Ilova va bot qidiruvidagi ko'rishlar: bir odam sutkada bir marta hisoblanadi. Kanaldagi ko'rishlar post tagida alohida ko'rinadi." }));
        }
        if (it.status === "active" && it.share) { app.appendChild(h("p", { class: "group-title", text: "Ulashish" })); app.appendChild(shareBlock(id, it.share)); }
        if (it.status === "active") app.appendChild(offersSection(id));
        if (it.status === "active" && !it.rent && flag("quickSell")) app.appendChild(quickSellSection(id, it));
        if (it.status !== "active") { app.appendChild(h("p", { class: "page-sub", style: "margin-top:12px", text: it.status === "pending" ? "E'lon admin tekshiruvida. Tasdiqlangach shu yerdan boshqarasiz." : "E'lon sotilgan deb belgilangan." })); return; }
        if (it.editPending) app.appendChild(h("div", { class: "notice", style: "margin-top:12px" }, [h("span", { text: "⏳" }), h("div", null, [h("b", { text: "Tahriringiz admin tekshiruvida" }), h("span", { class: "s", text: "Tasdiqlangach kanaldagi e'lon yangilanadi." })])]));

        app.appendChild(h("p", { class: "group-title", text: "Amallar" }));
        var items = it.rent ? [
          listItem({ icon: "edit", color: "#007aff", title: "To'liq tahrirlash", sub: "Narx, shartlar, rasmlar", onclick: function () { go("/edit/" + id); } }),
        ] : [
          listItem({ icon: "check", color: "#34c759", title: "Sotildi deb belgilash", sub: "Admin tasdiqlagach kanalda «Sotildi» bo'ladi", onclick: soldSheet }),
          listItem({ icon: "down", color: "#ff9500", title: "Narxni o'zgartirish", sub: "Narx tushsa, saqlaganlarga xabar boradi", onclick: priceSheet }),
          listItem({ icon: "edit", color: "#007aff", title: "To'liq tahrirlash", sub: "Rasm, matn va boshqa ma'lumotlar", onclick: function () { go("/edit/" + id); } }),
        ];
        // 🔑 Ijara holati: 🟢 Bo'sh / 🔴 Band (kanaldagi post ham yangilanadi)
        if (it.rent) {
          var setRs = function (status, days) {
            if (status === "perm") return confirmBox("Mashina muddatsiz «🔴 Band» bo'ladi: o'zi bo'shamaydi, haftalik eslatma ham kelmaydi, so'rovlar qabul qilinmaydi. Bo'shaganda «🟢 Bo'sh» ni o'zingiz bosasiz.", function () { setRs2("perm"); });
            setRs2(status, days);
          };
          var setRs2 = function (status, days) {
            var from = days ? new Date(Date.now() + days * 864e5).toISOString().slice(0, 10) : null;
            haptic("select");
            api("/api/my/ads/" + id + "/rent", { json: { status: status, from: from } }).then(function (rr) {
              if (!rr.ok) return toast(rr.error || "Xatolik");
              toast("Saqlandi: " + rr.text + ". Kanaldagi post ham yangilandi."); load();
            });
          };
          var busy = it.rent.status === "busy", perm = !!it.rent.perm;
          app.appendChild(h("div", { class: "rent-status" }, [
            h("div", { class: "rs-now " + (busy ? "busy" : "free"), text: it.rent.statusText }),
            h("div", { class: "deal-seg" }, [
              h("button", { type: "button", class: "seg-b" + (!busy ? " on" : ""), onclick: function () { if (busy) setRs("free"); } }, ["🟢 Bo'sh"]),
              h("button", { type: "button", class: "seg-b" + (busy ? " on" : ""), onclick: function () { if (!busy) setRs("busy"); } }, ["🔴 Band"]),
            ]),
            h("div", { class: "chips" }, [[1, "Ertagacha"], [3, "3 kun"], [7, "1 hafta"], [30, "1 oy"]].map(function (x) { return h("button", { type: "button", class: "chip", text: "🔴 " + x[1] + " band", onclick: function () { setRs("busy", x[0]); } }); })
              .concat([h("button", { type: "button", class: "chip" + (perm ? " on" : ""), "aria-pressed": perm ? "true" : "false", text: "🔴 Doimiy band", onclick: function () { if (!perm) setRs("perm"); } })])),
            h("p", { class: "help", text: perm
              ? "Doimiy band: o'zi bo'shamaydi va eslatma kelmaydi. Mashina bo'shaganda «🟢 Bo'sh» ni bosing."
              : "Muddat tugagach e'lon o'zi «🟢 Bo'sh» bo'ladi. «Doimiy band» — siz o'zingiz bo'shatmaguncha band turadi." }),
            busy && flag("rentHidePhone") !== false ? h("p", { class: "help", text: "📵 Band paytida raqamingiz kanalda va ilovada ko'rinmaydi — bekor qo'ng'iroqlar kelmaydi." }) : null,
          ]));
          // 📅 Kalendar: band kunlarni bosib belgilash
          if (flag("rentCal")) {
            var calBox = h("div", { class: "rent-status" }, [h("b", { text: "📅 Band kunlar kalendari" }), h("p", { class: "help", text: "Kunni bosing — band/bo'sh bo'ladi. Qabul qilgan so'rovlaringiz kunlari o'zi belgilanadi. Bugun band bo'lsa, kanaldagi post «🔴 Band» bo'ladi." })]);
            app.appendChild(calBox);
            api("/api/my/ads/" + id + "/rent/days").then(function (dr) {
              var orig = {}; ((dr && dr.days) || []).forEach(function (x) { orig[x] = 1; });
              var save = h("button", { type: "button", class: "btn", disabled: true, text: "Saqlash" });
              var cal = rentCalendar(dr.days || [], { editable: true, months: 3, onChange: function () { save.disabled = false; } });
              save.onclick = function () {
                var now = {}; cal.getDays().forEach(function (x) { now[x] = 1; });
                var add = Object.keys(now).filter(function (x) { return !orig[x]; }), del = Object.keys(orig).filter(function (x) { return !now[x]; });
                save.disabled = true;
                Promise.all([add.length ? api("/api/my/ads/" + id + "/rent/days", { json: { days: add, busy: true } }) : null, del.length ? api("/api/my/ads/" + id + "/rent/days", { json: { days: del, busy: false } }) : null]).then(function (rs) {
                  var bad = rs.find(function (x) { return x && !x.ok; }); if (bad) return toast(bad.error);
                  haptic("success"); toast("📅 Kalendar saqlandi"); load();
                });
              };
              calBox.appendChild(cal); calBox.appendChild(save);
            });
          }
        }
        var promoItems = promoList().map(function (P) {
          var until = it.promos && it.promos[P.kind];
          return listItem({ icon: P.kind === "top" ? "up" : "star", color: { urgent: "#ff3b30", top: "#34aadc", vip: "#ffb300", premium: "#af52de" }[P.kind] || "#ffb300",
            title: (until ? "Uzaytirish: " : "") + P.title.replace(/^\S+\s/, ""),
            sub: until ? "Faol: " + fmtDateTime(until) + " gacha" : ({ urgent: "«Shoshilinch» sarlavhasi va belgisi", top: "Har kuni o'zi ko'tariladi", vip: "Kanal tepasiga qadaladi", premium: "VIP + har kuni ko'tarish" }[P.kind] || P.perks[0]) + " · " + P.days + " kun",
            end: fmtNum(P.price) + " so'm", onclick: function () { go("/promo/" + P.kind + "/" + id); } });
        });
        if (me.freeUps > 0) items.push(listItem({ icon: "up", color: "#af52de", title: "Bepul UP", sub: "E'lon kanalda yangi qatorga chiqadi", end: me.freeUps + " ta", onclick: doUp }));
        if (it.channelUrl) items.push(listItem({ icon: "eye", color: "#8e8e93", title: "Kanalda ko'rish", onclick: function () { openLink(it.channelUrl); } }));
        app.appendChild(h("div", { class: "list" }, items));
        if (promoItems.length) {
          app.appendChild(h("p", { class: "group-title", text: "E'lonni ko'tarish" }));
          app.appendChild(h("div", { class: "list" }, promoItems));
        }

        function soldSheet() {
          var st = { price: "" };
          function send(withPrice) {
            api("/api/my/ads/" + id + "/sold", { json: { price: withPrice ? String(st.price || "").trim() : null } }).then(function (res) {
              if (!res.ok) return toast(res.error || "Xatolik");
              closeSheet(); haptic("success");
              toast("So'rov adminga yuborildi. Tasdiqlangach kanalda belgilanadi.");
            });
          }
          openSheet("Mashina qanchaga sotildi?", [
            h("p", { class: "page-sub", text: "Real sotuv narxi boshqa sotuvchilarga bozor narxini bilishda yordam beradi. Aytish shart emas." }),
            h("div", { class: "group" }, [h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-soldp", text: "Sotilgan narx ($ yoki so'm)" }), textInput(st, "price", { inputmode: "numeric", placeholder: "Masalan: " + digits(it.price), "aria-labelledby": "lbl-soldp" })])]),
            h("div", { class: "actions" }, [
              h("button", { type: "button", class: "btn", text: "Yuborish", onclick: function () { if (!digits(st.price)) return toast("Narxni yozing yoki «Narxsiz yuborish» ni bosing"); send(true); } }),
              h("button", { type: "button", class: "btn ghost", text: "Narxsiz yuborish", onclick: function () { send(false); } }),
            ]),
          ]);
        }
        function priceSheet() {
          var st = { price: "" };
          openSheet("Yangi narx", [
            h("p", { class: "page-sub", text: "Hozirgi narx: " + adPrice(it) + ". Kanaldagi e'lon darhol yangilanadi." }),
            h("div", { class: "group" }, [h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-newp", text: it.priceUzs ? "Yangi narx, so'm" : "Yangi narx, $" }), textInput(st, "price", { inputmode: "numeric", placeholder: it.priceUzs ? "Masalan: 120 mln" : "Masalan: 8200", "aria-labelledby": "lbl-newp" })])]),
            h("div", { class: "actions" }, [h("button", { type: "button", class: "btn", text: "Narxni o'zgartirish", onclick: function (e) {
              var btn = e.currentTarget; btn.disabled = true; btn.textContent = "Kanal yangilanmoqda...";
              api("/api/my/ads/" + id + "/price", { json: { price: st.price } }).then(function (res) {
                btn.disabled = false; btn.textContent = "Narxni o'zgartirish";
                if (!res.ok) return toast(res.error || "Xatolik");
                closeSheet(); haptic("success");
                toast(res.dropped ? "Narx tushirildi. Kanalga «Qaynoq narx» chiqdi, saqlaganlarga xabar ketdi." : "Narx o'zgartirildi.");
                load();
              });
            } })]),
          ]);
        }
        function doUp() {
          confirmBox("E'lonni kanalda yangi qatorga ko'taramizmi? 1 ta bonus ishlatiladi.").then(function (ok) {
            if (!ok) return;
            api("/api/my/ads/" + id + "/up", { json: {} }).then(function (res) {
              if (!res.ok) return toast(res.error || "Xatolik");
              haptic("success"); toast("E'lon kanalda yangi qatorga chiqdi!"); load();
            });
          });
        }
      });
    }
    load();
    return function () { alive = false; };
  }

  // ---------- VIP ----------
  function screenVip(m) { return screenPromo("vip", Number(m[1])); }
  function screenPromoRoute(m) { return screenPromo(m[1], Number(m[2])); }
  function screenPromo(kind, id) {
    var P = promoList().find(function (p) { return p.kind === kind; });
    currentParent = "/my/ad/" + id;
    if (!P) {
      app.appendChild(messageScreen("Vaqtincha to'xtatilgan", "Bu xizmat hozir sotuvda emas. Boshqa statuslarni e'lonni boshqarish sahifasidan tanlashingiz mumkin.",
        [h("button", { type: "button", class: "btn", text: "Orqaga", onclick: function () { replaceTo("/my/ad/" + id); } })], "⏸"));
      return;
    }
    var shot = null; // { url, token, status }
    app.appendChild(h("h1", { class: "page", text: P.title }));
    app.appendChild(h("p", { class: "page-sub", text: P.days + " kun davomida. Muddat admin tasdiqlagan paytdan hisoblanadi; tugashidan bir kun oldin bot eslatadi, keyin status o'zi olinadi." }));
    app.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [h("ul", { class: "perks" }, P.perks.map(function (x) { return h("li", { text: x }); }))])]));
    app.appendChild(h("div", { class: "result" }, [h("div", { class: "lbl", text: "Narxi · " + P.days + " kun" }), h("div", { class: "big", text: fmtNum(P.price) + " so'm" })]));
    app.appendChild(h("p", { class: "group-title", text: "To'lov tartibi" }));
    app.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [
      h("ol", { class: "steps" }, [
        h("li", { text: "Quyidagi kartaga " + fmtNum(P.price) + " so'm o'tkazing." }),
        h("li", { text: "To'lov chekining skrinshotini oling." }),
        h("li", { text: "Skrinshotni shu yerga yuklab, «Chekni yuborish» ni bosing." }),
      ]),
      h("div", { class: "copy-box", style: "margin-top:12px" }, [h("code", { text: me.vip.card }), h("button", { type: "button", text: "Nusxa", onclick: function () { copyText(me.vip.card.replace(/\s/g, ""), "Karta raqami nusxalandi"); } })]),
      h("p", { class: "help", text: "Karta egasi: " + me.vip.cardName }),
    ])]));
    var box = h("div", { class: "photos" });
    var input = h("input", { type: "file", accept: "image/*", class: "file-input", "aria-label": "Chek rasmi" });
    input.addEventListener("change", function () {
      var file = input.files[0]; input.value = "";
      if (!file) return;
      shot = { url: URL.createObjectURL(file), status: "uploading" };
      render();
      compressImage(file).then(function (b) { return upload("photo", b); }).then(function (r) {
        if (!shot) return;
        if (r.ok) { shot.status = "done"; shot.token = r.token; } else { shot.status = "error"; toast(r.error || "Yuklanmadi"); }
        render();
      });
    });
    function render() {
      box.innerHTML = "";
      if (shot) {
        box.appendChild(h("div", { class: "thumb" }, [h("img", { src: shot.url, alt: "Chek" }),
          shot.status === "uploading" ? h("div", { class: "veil" }, ["Yuklanmoqda"]) : null,
          shot.status === "error" ? h("div", { class: "veil" }, ["Yuklanmadi"]) : null,
          h("button", { type: "button", class: "remove", "aria-label": "O'chirish", text: "×", onclick: function () { shot = null; render(); } })]));
      } else box.appendChild(h("button", { type: "button", class: "add-tile", onclick: function () { input.click(); } }, [h("b", { text: "+" }), "Chek rasmi"]));
    }
    render();
    app.appendChild(h("p", { class: "group-title", text: "To'lov cheki" }));
    app.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [box, input])]));
    var busy = false;
    setMain("Chekni yuborish", function () {
      if (busy) return;
      if (!shot || shot.status !== "done") return toast(shot && shot.status === "uploading" ? "Chek yuklanmoqda, biroz kuting" : "Avval chek rasmini yuklang");
      busy = true; mainBusy(true);
      api("/api/my/ads/" + id + "/vip", { json: { token: shot.token, kind: kind } }).then(function (r) {
        busy = false; mainBusy(false);
        if (!r.ok) return toast(r.error || "Xatolik");
        haptic("success"); setMain(null); app.innerHTML = "";
        app.appendChild(messageScreen("Chek adminga yuborildi", "To'lov tekshirilgach, e'loningizga " + P.title + " statusi beriladi. Natijani bot sizga yozadi.",
          [h("button", { type: "button", class: "btn", text: "Mening e'lonlarim", onclick: function () { replaceTo("/my"); } })], "YUBORILDI"));
      });
    });
  }

  // =====================================================================
  // 5. XIZMATLAR
  // =====================================================================
  function screenServices() {
    app.appendChild(h("h1", { class: "page", text: "Xizmatlar" }));
    app.appendChild(h("p", { class: "group-title", text: "Hisob-kitob" }));
    app.appendChild(h("div", { class: "list" }, [
      listItem({ icon: "tag", color: "#34c759", title: "Mashina narxini aniqlash", sub: "Bazadagi real e'lonlar asosida", onclick: function () { go("/evaluate"); } }),
      flag("greet") ? listItem({ icon: "gift", color: "#d92d20", title: "Yangi mashina muborak!", sub: "Tabrik kartasi: o'zingizga yoki do'stingizga", onclick: function () { go("/muborak"); } }) : null,
      listItem({ icon: "calc", color: "#5856d6", title: "Bo'lib to'lashni hisoblash", sub: "Oylik to'lov va ustama", onclick: function () { go("/credit"); } }),
    ]));
    // 🛠 Avto xizmatlar katalogi
    if (flag("services")) {
      var svcBox = h("div", { class: "svc-grid" });
      var mineBox = h("div");
      app.appendChild(h("p", { class: "group-title", text: "🛠 Avto xizmatlar" }));
      app.appendChild(mineBox);
      app.appendChild(svcBox);
      api("/api/services").then(function (r) {
        if (!r || !r.on) return;
        r.cats.forEach(function (c) { svcBox.appendChild(h("button", { type: "button", class: "svc-tile", onclick: function () { go("/svc/" + c.id); } }, [h("span", { class: "svc-e", "aria-hidden": "true", text: c.emoji }), h("b", { text: c.name }), h("small", { text: c.count ? c.count + " ta" : "tez kunda" })])); });
        svcBox.appendChild(h("button", { type: "button", class: "svc-tile add", onclick: function () { go("/svc-add"); } }, [h("span", { class: "svc-e", "aria-hidden": "true", text: "➕" }), h("b", { text: "Xizmatimni qo'shish" }), h("small", { text: r.reg && r.reg.mode === "paid" ? "biznes egalari uchun" : "biznes egalari uchun · bepul" })]));
      });
      // 📅 Mijoz: bronlarim (faqat bron bo'lsa ko'rinadi)
      if (flag("svcBook")) api("/api/svc/bookings").then(function (r) {
        if (!r || !r.ok || !r.items.length) return;
        var act = r.items.filter(function (b) { return ["pending", "ok", "alt"].indexOf(b.status) >= 0; });
        mineBox.appendChild(h("div", { class: "list", style: "margin-top:12px" }, [listItem({ icon: "calendar", color: "#007aff", title: "Mening bronlarim", sub: act.length ? act.length + " ta faol · " + bkWhen(act[0]) + " — " + act[0].service.name : "Tarix", end: act.some(function (b) { return b.status === "alt"; }) ? "🕐" : null, onclick: function () { go("/svc-bookings"); } })]));
      });
      // 🏪 Xizmat egasi bo'lsa — kabinetga kirish
      if (flag("svcCab")) api("/api/svc/mine").then(function (r) {
        if (!r || !r.ok || !r.items.length) return;
        var it = r.items[0], b = it.billing || {};
        mineBox.appendChild(h("div", { class: "list", style: "margin-top:12px" }, [listItem({ icon: "building", color: "#34c759", title: r.items.length > 1 ? "Mening xizmatlarim (" + r.items.length + ")" : "Mening xizmatim: " + it.name,
          sub: it.status === "pending" ? "⏳ Tekshiruvda · narxlarni hozirdan to'ldiring" : !b.active && it.status === "active" ? "⛔️ Tarif tugagan — mijozlar ko'rmayapti" : "Kabinet: narxlar, ish vaqti, ochiq/yopiq, navbat",
          onclick: function () { go(r.items.length > 1 ? "/svc-mine" : "/svc-cab/" + it.id); } })]));
      });
    }
    // 🏢 Avtosalon kabineti
    if (me.isDealer && flag("cabinet")) app.appendChild(h("div", { class: "list", style: "margin-top:12px" }, [listItem({ icon: "gauge", color: "#5856d6", title: "Avtosalon kabineti", sub: "Statistika va ko'p e'lonni birdaniga boshqarish", onclick: function () { go("/cabinet"); } })]));
    app.appendChild(h("p", { class: "group-title", text: "Bonus va hamkorlik" }));
    app.appendChild(h("div", { class: "list" }, [
      listItem({ icon: "gift", color: "#ff2d55", title: "Do'st taklif qiling — bepul VIP", sub: me.ref && me.ref.on ? me.ref.need + " ta do'st = " + me.ref.days + " kun VIP" : "Bepul VIP va UP bonuslari", end: me.freeUps ? me.freeUps + " ta" : null, onclick: function () { go("/referral"); } }),
      listItem({ icon: "building", color: "#007aff", title: me.isDealer ? "Avtosalon: " + me.dealerName : "Avtosalon bo'lish", sub: me.isDealer ? "Cheksiz e'lon va «Ishonchli sotuvchi» belgisi" : "Doimiy sotuvchilar uchun bepul", onclick: function () { go("/dealer"); } }),
      listItem({ icon: "megaphone", color: "#ff9500", title: "Salon reklamasi", end: me.salonCredits > 0 ? "🎟 " + me.salonCredits : null, sub: me.salonCredits > 0 ? "Paketda " + me.salonCredits + " ta post qoldi — to'lovsiz joylang" : me.salonPaid && me.salonPrices ? "Kanal " + fmtNum(me.salonPrices.single) + " · Ilova " + fmtNum(me.salonPrices.app) + " · Ikkalasi " + fmtNum(me.salonPrices.both) + " so'm" : me.salonPaid ? "Avtosalonlar uchun, " + fmtNum(me.salonPrice) + " so'mdan" : "Avtosalonlar uchun, kuniga " + (me.salonLimit || 2) + " ta", onclick: function () { go("/salon-ad"); } }),
    ]));
    app.appendChild(h("p", { class: "group-title", text: "Kanal" }));
    app.appendChild(h("div", { class: "list" }, [listItem({ icon: "send", color: "#2aabee", title: "Avto Bozor kanali", sub: "Barcha e'lonlar bir joyda", onclick: function () { openLink(me.channelUrl); } })]));
  }

  // =====================================================================
  // 🏠 Bosh oynada avto xizmatlar: A — ikonkalar qatori, B — banner, C — e'lonlar orasidagi karta (+ e'lon sahifasida)
  //   Hudud: o'zi tanlagani → bozordagi filtr → o'z e'loni (server aniqlaydi). Noma'lum bo'lsa — «📍 Hududni tanlang».
  // =====================================================================
  var svcHome = { key: null, at: 0, p: null };
  function svcHomeLoad(force) {
    var f = (typeof market !== "undefined" && market && market.f) || {};
    var key = (f.region || "") + "|" + (f.district || "");
    if (!force && svcHome.p && svcHome.key === key && Date.now() - svcHome.at < 120000) return svcHome.p;
    svcHome.key = key; svcHome.at = Date.now();
    svcHome.p = api("/api/svc/home" + (f.region ? "?region=" + encodeURIComponent(f.region) + (f.district ? "&district=" + encodeURIComponent(f.district) : "") : ""));
    return svcHome.p;
  }
  function svcPlaceShort(pl) { return pl.level === "district" ? String(pl.district).replace(/ (sh\.|tumani)$/, "") : pl.level === "region" ? pl.region : "O'zbekiston"; }
  function svcPlaceLoc(pl) { // «Asakada», «Marg'ilon shahrida», «Toshkent viloyatida»
    var n = pl.level === "district" ? pl.district : pl.level === "region" ? pl.region : "O'zbekiston";
    if (/ sh\.$/.test(n)) return n.replace(/ sh\.$/, " shahrida");
    if (/ vil\.$/.test(n)) return n.replace(/ vil\.$/, " viloyatida");
    if (/ tumani$/.test(n)) return n + "da";
    return n + "da";
  }
  function svcListPath(cat, pl) { return "/svc/" + cat + (pl && pl.region && pl.level !== "all" ? "?r=" + encodeURIComponent(pl.region) + (pl.level === "district" ? "&d=" + encodeURIComponent(pl.district) : "") : ""); }
  function svcPickPlace(after) {
    var st = { region: "", district: "" };
    var cur = svcHome.data && svcHome.data.place; if (cur && cur.region) { st.region = cur.region; st.district = cur.district || ""; }
    var dist = districtField(st, "Butun viloyat");
    openSheet("📍 Hududingiz", [
      h("p", { class: "help", style: "margin:0 0 10px", text: "Yaqiningizdagi moyka, servis va evakuatorlarni ko'rsatamiz. Keyin istalgan payt o'zgartirasiz." }),
      h("div", { class: "group" }, [field({}, "region", "Viloyat", selectBox(st, "region", (catalog.options && catalog.options.regions) || [], "Tanlang", function () { st.district = ""; dist.refresh(); })), dist.el]),
      h("div", { class: "actions" }, [h("button", { type: "button", class: "btn", text: "Saqlash", onclick: function () {
        if (!st.region) return toast("Viloyatni tanlang");
        api("/api/svc/home", { json: { region: st.region, district: st.district } }).then(function () { closeSheet(); haptic("success"); svcHomeLoad(true); if (after) after(); });
      } })]),
    ]);
  }
  function svcBannerHidden() { try { return Number(localStorage.getItem("svcBanHide") || 0) > Date.now(); } catch (e) { return false; } }
  // A + B: bozor sahifasida «Premium» dan keyin
  function svcHomeBlock() {
    var box = h("div", { class: "sv-home" });
    if (!flag("services") || (!flag("svcRow") && !flag("svcBanner"))) return box;
    function draw(r) {
      box.innerHTML = "";
      if (!r || !r.ok || !r.on) return;
      svcHome.data = r;
      var pl = r.place, cats = r.cats.filter(function (c) { return c.n > 0; });
      if (flag("svcBanner") && !svcBannerHidden() && r.total > 0) {
        box.appendChild(h("div", { class: "sv-ban", role: "button", tabindex: "0", onclick: function () { go("/services"); } }, [
          h("span", { class: "em", "aria-hidden": "true", text: "🛠" }),
          h("span", { class: "tx" }, [h("b", { text: svcPlaceLoc(pl) + " " + r.total + " ta avto xizmat" }), h("small", { text: flag("svcBook") ? "Narxini ko'ring va onlayn joy band qiling" : "Narxlari, ish vaqti va telefonlari bir joyda" })]),
          h("span", { class: "go", text: "Ko'rish" }),
          h("button", { type: "button", class: "x", "aria-label": "Yopish", text: "✕", onclick: function (e) { e.stopPropagation(); try { localStorage.setItem("svcBanHide", String(Date.now() + 3 * 864e5)); } catch (er) {} draw(r); } }),
        ]));
      }
      if (flag("svcRow") && (cats.length || !pl.region)) {
        box.appendChild(h("div", { class: "sv-hd" }, [
          h("b", { text: "🛠 Avto xizmatlar" }),
          h("button", { type: "button", class: "sv-place" + (pl.region ? "" : " ask"), onclick: function () { svcPickPlace(function () { svcHomeLoad(true).then(draw); }); } }, [icon("pin"), pl.region ? svcPlaceShort(pl) : "Hududni tanlang"]),
          h("button", { type: "button", class: "link", text: "Hammasi →", onclick: function () { go("/services"); } }),
        ]));
        var list = cats.length ? cats : r.cats;
        box.appendChild(h("div", { class: "sv-track", role: "group", "aria-label": "Avto xizmatlar (yonga suriladi)" }, list.map(function (c) {
          return h("button", { type: "button", class: "sv-i" + (c.id === "tow" ? " sos" : ""), onclick: function () { haptic("select"); go(svcListPath(c.id, pl)); } }, [
            h("span", { class: "ic", "aria-hidden": "true", text: c.id === "tow" ? "🆘" : c.emoji }), h("span", { class: "nm", text: c.id === "tow" ? "Evakuator" : c.id === "parts" ? "Ehtiyot qism" : c.id === "service" ? "Servis" : c.id === "wash" ? "Moyka" : c.id === "tires" ? "Shina" : c.id === "insure" ? "Sug'urta" : c.id === "docs" ? "Hujjat" : c.id === "gas" ? "Gaz" : c.id === "body" ? "Kuzov" : c.name }),
            c.n ? h("small", { text: c.n + " ta" }) : null,
          ]);
        })));
      }
    }
    svcHomeLoad(false).then(draw);
    return box;
  }
  // C: e'lonlar orasidagi karta
  function svcFeedCard() {
    var box = h("div", { class: "sv-feed-wrap" });
    svcHomeLoad(false).then(function (r) {
      if (!r || !r.ok || !r.on) return box.remove();
      var by = {}; r.cats.forEach(function (c) { by[c.id] = c; });
      var pick = ["diag", "insure", "docs"].map(function (k) { return by[k]; }).filter(function (c) { return c && c.n; });
      if (!pick.length) return box.remove();
      var d = by.diag && by.diag.n ? by.diag : null, pl = r.place;
      box.appendChild(h("div", { class: "sv-feed", role: "button", tabindex: "0", onclick: function () { go(svcListPath(pick[0].id, pl)); } }, [
        h("div", { class: "t" }, [h("span", { class: "em", "aria-hidden": "true", text: "🔍" }), h("span", null, [h("b", { text: "Mashina olishdan oldin tekshirtiring" }),
          h("small", { text: d ? "Diagnostika · " + svcPlaceShort(pl) + "da " + d.n + " ta" + (d.min ? " · " + fmtNum(d.min) + " so'mdan" : "") : "Sug'urta va hujjatlar · " + svcPlaceShort(pl) })])]),
        h("div", { class: "ch" }, pick.map(function (c) {
          return h("button", { type: "button", onclick: function (e) { e.stopPropagation(); go(svcListPath(c.id, pl)); } }, [c.emoji + " " + (c.id === "insure" ? "Sug'urta" : c.id === "docs" ? "Oldi-sotdi hujjati" : c.name) + (c.min ? " · " + fmtNum(c.min) + " dan" : "")]);
        })),
      ]));
    });
    return box;
  }
  // C': e'lon sahifasida — shu mashina turgan hudud bo'yicha
  function svcAdBlock(ad) {
    var box = h("div");
    api("/api/svc/home?ctx=ad&region=" + encodeURIComponent(ad.region || "") + (ad.district ? "&district=" + encodeURIComponent(ad.district) : "")).then(function (r) {
      if (!r || !r.ok || !r.on) return;
      var by = {}; r.cats.forEach(function (c) { by[c.id] = c; });
      var pick = ["diag", "insure", "docs", "service"].map(function (k) { return by[k]; }).filter(function (c) { return c && c.n; });
      if (!pick.length) return;
      var pl = r.place;
      box.appendChild(h("p", { class: "sec-title", text: "🛠 Bu mashina uchun · " + svcPlaceShort(pl) }));
      box.appendChild(h("div", { class: "list" }, pick.map(function (c) {
        var t = { diag: "Xariddan oldin diagnostika", insure: "Sug'urta (OSAGO)", docs: "Oldi-sotdi va qayta ro'yxat", service: "Avtoservis" }[c.id];
        return listItem({ icon: { diag: "search", insure: "shield", docs: "edit", service: "gear" }[c.id], color: { diag: "#5856d6", insure: "#34c759", docs: "#ff9500", service: "#007aff" }[c.id], title: t, sub: c.n + " ta joy" + (c.min ? " · " + fmtNum(c.min) + " so'mdan" : ""), onclick: function () { go(svcListPath(c.id, pl)); } });
      })));
    });
    return box;
  }
  // 🖥 Admin: Avto xizmatlar — barcha imkoniyatlar bir joyda (istalgan nechtasini birga yoqish mumkin)
  function screenAdminSvcSettings() {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    var box = h("div"); app.appendChild(box);
    var ORDER = ["services_dir", "svc_cabinet", "svc_booking", "svc_cartype", "svc_home_row", "svc_home_banner", "svc_home_feed"];
    var SECT = { services_dir: "Asosiy", svc_cabinet: "Xizmat egalari uchun", svc_booking: "Xizmat egalari uchun", svc_cartype: "Xizmat egalari uchun", svc_home_row: "Bosh oynada ko'rinishi (A · B · C)", svc_home_feed: "Bosh oynada ko'rinishi (A · B · C)", svc_home_banner: "Bosh oynada ko'rinishi (A · B · C)" };
    function load() {
      box.innerHTML = ""; box.appendChild(skeletonCards(2));
      Promise.all([api("/api/admin/features"), api("/api/admin/svc-pricing")]).then(function (res) {
        var F = res[0], P = res[1];
        box.innerHTML = "";
        box.appendChild(h("h1", { class: "page", text: "🛠 Avto xizmatlar" }));
        box.appendChild(h("p", { class: "page-sub", text: "Har birini alohida yoqing yoki o'chiring — istalgan nechtasi birga ishlaydi. O'zgarish darhol kuchga kiradi." }));
        if (P && P.ok) {
          var S = P.stats, tile = function (v, t) { return h("div", { class: "stat" }, [h("b", { text: String(v) }), h("span", { text: t })]); };
          box.appendChild(h("div", { class: "stat-row stat-4" }, [tile(S.active, "katalogda"), tile(S.free, "bepul"), tile(S.paying, "pullik"), tile(S.pendingPays, "to'lov kutmoqda")]));
        }
        var items = ((F && F.items) || []).filter(function (x) { return ORDER.indexOf(x.key) >= 0; }).sort(function (a, b) { return ORDER.indexOf(a.key) - ORDER.indexOf(b.key); });
        var rows = {};
        box.appendChild(h("div", { class: "svc-a", style: "margin:14px 0 4px" }, [
          h("button", { type: "button", class: "ap-mini", text: "✅ Hammasini yoqish", onclick: function () { bulk(true); } }),
          h("button", { type: "button", class: "ap-mini", text: "⛔️ Hammasini o'chirish", onclick: function () { bulk(false); } }),
          h("button", { type: "button", class: "ap-mini", text: "⭐️ Faqat bosh oyna: A + B + C", onclick: function () { bulk(true, ["services_dir", "svc_home_row", "svc_home_feed", "svc_home_banner"]); } }),
        ]));
        function bulk(on, keys) {
          var list = items.filter(function (x) { return !keys || keys.indexOf(x.key) >= 0; });
          confirmBox((on ? "Yoqilsinmi: " : "O'chirilsinmi: ") + list.length + " ta imkoniyat?", function () {
            Promise.all(list.map(function (x) { return api("/api/admin/features", { json: { key: x.key, on: on } }); })).then(function () { haptic("success"); toast(on ? "✅ Yoqildi" : "⛔️ O'chirildi"); load(); });
          });
        }
        var sect = null, group = null;
        items.forEach(function (it) {
          if (SECT[it.key] !== sect) { sect = SECT[it.key]; box.appendChild(h("p", { class: "group-title", text: sect })); group = h("div", { class: "ap-flist" }); box.appendChild(group); }
          var row = h("div", { class: "ap-frow" + (it.on ? " on" : "") }, [
            h("div", { class: "ap-ftxt" }, [h("b", { text: it.btn }), h("span", { text: it.title.replace(/^\S+\s/, "") }), h("small", { text: "🕒 " + it.when })]),
            h("div", { class: "ap-fact" }, [apSwitch(it.on, it.btn, function (on, cb) { setFeature(it.key, on, cb, it.btn).then(function (ok) { if (ok) { it.on = on; row.classList.toggle("on", on); if (it.key === "svc_home_banner") load(); } }); })]),
          ]);
          rows[it.key] = row; group.appendChild(row);
          if (it.key === "svc_home_banner" && P && P.ok) {
            var until = P.bannerUntil, left = until ? Math.ceil((until - Date.now()) / 864e5) : null;
            group.appendChild(h("div", { class: "sv-adm-ban" }, [
              h("span", { class: "label", text: "Banner muddati: " + (!until ? "cheksiz" : left > 0 ? left + " kun qoldi (" + svcDate(new Date(until).toISOString()) + " gacha)" : "tugagan — banner ko'rinmayapti") }),
              h("div", { class: "chips" }, [[7, "7 kun"], [14, "14 kun"], [30, "30 kun"], [0, "Cheksiz"]].map(function (d) {
                return h("button", { type: "button", class: "chip", text: d[1], onclick: function () { api("/api/admin/svc-pricing", { json: { bannerDays: d[0] } }).then(function (x) { toast(x.ok ? "✅ Banner muddati: " + d[1] : x.error); load(); }); } });
              })),
            ]));
          }
        });
        if (!items.length) box.appendChild(h("p", { class: "help", text: "Imkoniyatlar ro'yxatini yuklab bo'lmadi." }));
        box.appendChild(h("p", { class: "group-title", text: "Boshqaruv" }));
        box.appendChild(h("div", { class: "list" }, [
          listItem({ icon: "building", color: "#007aff", title: "Xizmatlar ro'yxati", sub: "Arizalar, tasdiqlash, tarif, egasi", onclick: function () { go("/admin/services"); } }),
          listItem({ icon: "tag", color: "#5856d6", title: "Ro'yxatdan o'tish narxi", sub: "Bepul / pullik, tur bo'yicha narx, aksiya kodlari", onclick: function () { go("/admin/svc-pricing"); } }),
        ]));
        box.appendChild(h("p", { class: "help", style: "margin-top:14px", text: "📍 Foydalanuvchi hududi: o'zi tanlagani → bozordagi filtri → o'z e'lonining joyi. Noma'lum bo'lsa, qatorda «📍 Hududni tanlang» chiqadi va butun O'zbekiston bo'yicha ko'rsatiladi." }));
      });
    }
    load();
  }

  // =====================================================================
  // 🛠 AVTO XIZMATLAR: mijoz ro'yxati, xizmat sahifasi, ariza, 🏪 egasi kabineti
  // =====================================================================
  function som(n) { return fmtNum(n) + " so'm"; }
  function svcTel(p) { return "tel:+" + digits(p).replace(/^(?!998)(\d{9})$/, "998$1"); }
  function svcDate(iso) { if (!iso) return ""; var d = new Date(iso); return ("0" + d.getDate()).slice(-2) + "." + ("0" + (d.getMonth() + 1)).slice(-2) + "." + d.getFullYear(); }
  function svcUpdated(iso) {
    if (!iso) return "";
    var days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    return days <= 0 ? "bugun" : days === 1 ? "kecha" : days < 30 ? days + " kun oldin" : svcDate(iso);
  }
  function svcStatus(it) {
    return it.open ? h("span", { class: "sc-st on", text: "🟢 Ochiq" + (it.hours ? " · " + it.hours : "") }) : h("span", { class: "sc-st off", text: "Yopiq" + (it.hours ? " · " + it.hours : "") });
  }
  function svcCallBtn(it, cls) {
    return h("a", { class: "btn" + (cls ? " " + cls : ""), href: svcTel(it.phone), onclick: function (e) { e.stopPropagation(); api("/api/services/" + it.id + "/call", { json: {} }); } }, [icon("phone"), "Qo'ng'iroq"]);
  }

  // 🛠 Xizmatlar ro'yxati (toifa bo'yicha)
  function screenSvcList(m, query) {
    var cat = m[1], st = { region: (query && query.get("r")) || "", district: (query && query.get("d")) || "" };
    var list = h("div"), head = h("div"), filt = h("div");
    app.appendChild(head); app.appendChild(filt); app.appendChild(list);
    var regions = (catalog.options && catalog.options.regions) || [];
    var dist = districtField(st, "Barcha tumanlar", function () { load(); });
    filt.appendChild(chipGroup(null, function () { return [{ id: "", name: "Barcha viloyatlar" }].concat(regions.map(function (x) { return { id: x, name: x }; })); }, function (x) { return st.region === x.id; }, function (x) { st.region = x.id; st.district = ""; dist.refresh(); load(); }, { scroll: true }));
    filt.appendChild(dist.el);
    function load() {
      list.innerHTML = ""; list.appendChild(skeletonCards(3));
      api("/api/services?cat=" + encodeURIComponent(cat) + (st.region ? "&region=" + encodeURIComponent(st.region) : "") + (st.region && st.district ? "&district=" + encodeURIComponent(st.district) : "")).then(function (r) {
        var c = (r.cats || []).find(function (x) { return x.id === cat; }) || { name: "Xizmatlar", emoji: "🛠" };
        head.innerHTML = "";
        head.appendChild(h("h1", { class: "page", text: c.emoji + " " + c.name }));
        list.innerHTML = "";
        if (!r.ok) return list.appendChild(emptyState("Yuklab bo'lmadi", r.error || "", null, null, "search"));
        if (!r.items.length) return list.appendChild(emptyState("Hozircha yo'q", st.region ? "Bu hududda hali xizmat qo'shilmagan. Boshqa viloyatni tanlang yoki o'zingiz qo'shiling." : "Bu bo'limga hali xizmat qo'shilmagan. O'zingiz shu sohada ishlasangiz — ariza yuboring.", "➕ Xizmatimni qo'shish", function () { go("/svc-add"); }, "building"));
        r.items.forEach(function (it) {
          list.appendChild(h("div", { class: "sc-card" + (it.partner ? " partner" : "") + (it.open ? "" : " closed"), role: "button", tabindex: "0", onclick: function () { go("/svc-item/" + it.id); } }, [
            it.photo ? h("img", { class: "sc-ph", src: it.photo, alt: "", loading: "lazy" }) : h("span", { class: "sc-ph none", "aria-hidden": "true", text: c.emoji }),
            h("div", { class: "sc-b" }, [
              h("div", { class: "sc-t" }, [h("b", { text: it.name }), it.partner ? h("span", { class: "sc-tag gold", text: "⭐️ Hamkor" }) : null]),
              h("div", { class: "sc-m", text: placeText(it.region, it.district) + (it.address ? " · " + it.address : "") }),
              (it.cats || []).length > 1 ? h("div", { class: "sc-m", text: "Yana: " + it.cats.filter(function (x) { return x !== cat; }).map(function (x) { var cc = (r.cats || []).find(function (y) { return y.id === x; }); return cc ? cc.emoji + " " + cc.name : x; }).join(", ") }) : null,
              h("div", { class: "sc-tags" }, [svcStatus(it), it.open && it.queue >= 0 ? h("span", { class: "sc-st q", text: it.queue ? "Navbat: " + it.queue : "Navbat yo'q" }) : null]),
              it.minPrice ? h("div", { class: "sc-p", text: som(it.minPrice) + "dan" }) : it.note ? h("div", { class: "sc-n", text: it.note }) : null,
            ]),
          ]));
        });
      });
    }
    load();
  }

  // 👁 Xizmat sahifasi (mijoz ko'radi): narxlarni belgilash → jami summa → bron / so'rov
  var svcCart = null; // { sid, items: [id], car }
  function svcPriceOf(x, car) { return x.prices && car && x.prices[car] ? x.prices[car] : x.price; }
  function svcTotal(items, sel, car) {
    var t = 0, from = false, n = 0;
    items.forEach(function (x) { if (!sel[x.id]) return; n++; var p = svcPriceOf(x, car); if (!p || x.from) from = true; t += p || 0; });
    return { total: t, from: from, n: n };
  }
  var SVC_CTA = { slot: "📅 Vaqt tanlash", now: "🆘 Chaqirish", ask: "❓ So'rov yuborish" };
  function screenSvcItem(m) {
    var id = Number(m[1]);
    app.appendChild(skeleton());
    api("/api/services/" + id).then(function (r) {
      app.innerHTML = "";
      if (!r.ok) return app.appendChild(messageScreen("Topilmadi", r.error || ""));
      var it = r.item, bk = flag("svcBook") && !r.own ? it.book : null;
      var hasCar = it.cars && it.items.some(function (x) { return x.prices; });
      var sel = {}, car = hasCar ? (svcCart && svcCart.sid === id && svcCart.car) || "car" : null;
      if (svcCart && svcCart.sid === id) svcCart.items.forEach(function (x) { sel[x] = true; });
      if (r.preview) app.appendChild(h("div", { class: "sc-alert", text: "👁 Bu — sizning ko'rinishingiz. Hozir xizmat mijozlarga ko'rinmaydi (tasdiq yoki tarif kutilmoqda)." }));
      if (it.photo) app.appendChild(h("img", { class: "sc-hero", src: it.photo.replace("w=480", "w=1080"), alt: it.name }));
      app.appendChild(h("h1", { class: "page", style: "margin-bottom:4px", text: it.name }));
      app.appendChild(h("div", { class: "sc-tags", style: "margin:0 2px 6px" }, [svcStatus(it), it.partner ? h("span", { class: "sc-tag gold", text: "⭐️ Hamkor" }) : null, it.open && it.queue >= 0 ? h("span", { class: "sc-st q", text: it.queue ? "Navbatda " + it.queue + " ta mashina" : "Navbat yo'q — hozir boring" }) : null]));
      app.appendChild(h("p", { class: "page-sub", text: "📍 " + placeText(it.region, it.district) + (it.address ? ", " + it.address : "") }));
      if (it.about || it.note) app.appendChild(h("div", { class: "sc-about", text: it.about || it.note }));
      var priceBox = h("div"), totBox = h("div");
      function drawPrices() {
        priceBox.innerHTML = "";
        if (!it.items.length) return;
        priceBox.appendChild(h("p", { class: "group-title", text: bk ? "Kerakli xizmatlarni belgilang" : "Narxlar" }));
        if (hasCar) priceBox.appendChild(h("div", { class: "seg", role: "tablist", "aria-label": "Mashina turi" }, it.cars.map(function (c) {
          return h("button", { type: "button", role: "tab", "aria-selected": car === c.id ? "true" : "false", text: c.name, onclick: function () { car = c.id; haptic("select"); drawPrices(); drawTotal(); } });
        })));
        priceBox.appendChild(h("div", { class: "sc-prices" + (bk ? " pick" : "") }, it.items.map(function (x) {
          var p = svcPriceOf(x, car);
          var row = h(bk ? "button" : "div", { type: bk ? "button" : null, class: "sc-pr" + (sel[x.id] ? " sel" : ""), "aria-pressed": bk ? (sel[x.id] ? "true" : "false") : null, onclick: bk ? function () { if (sel[x.id]) delete sel[x.id]; else sel[x.id] = true; haptic("select"); drawPrices(); drawTotal(); } : null }, [
            bk ? h("span", { class: "sc-ck", "aria-hidden": "true" }, [sel[x.id] ? icon("check") : null]) : null,
            h("span", null, [h("b", { text: x.name }), x.sub || x.dur ? h("small", { text: [x.sub, x.dur ? "~" + x.dur + " daq" : ""].filter(Boolean).join(" · ") }) : null]),
            h("span", { class: "v", text: p ? fmtNum(p) + (x.from ? " dan" : "") : "kelishiladi" }),
          ]);
          return row;
        })));
        if (it.updated) priceBox.appendChild(h("p", { class: "help", text: "Narxlar yangilangan: " + svcUpdated(it.updated) + " · so'mda" + (hasCar ? " · " + (it.cars.find(function (c) { return c.id === car; }) || {}).name + " uchun" : "") }));
      }
      function drawTotal() {
        totBox.innerHTML = "";
        if (!bk) return;
        var T = svcTotal(it.items, sel, car);
        if (T.n) totBox.appendChild(h("div", { class: "sc-sum" }, [h("span", { text: T.n + " ta xizmat" + (T.from ? " · taxminan" : "") }), h("b", { text: (T.from ? "~" : "") + som(T.total) })]));
        var label = SVC_CTA[bk.kind] + (T.n && T.total ? " · " + (T.from ? "~" : "") + fmtNum(T.total) + " so'm" : "");
        var can = bk.kind !== "slot" || T.n > 0;
        setMain(can ? label : "Xizmatni belgilang", function () {
          if (!can) { toast("Avval kerakli xizmatni belgilang"); return haptic("error"); }
          svcCart = { sid: id, items: Object.keys(sel).map(Number), car: car, kind: bk.kind, name: it.name, list: it.items };
          go("/svc-book/" + id);
        });
      }
      drawPrices(); app.appendChild(priceBox); app.appendChild(totBox); drawTotal();
      app.appendChild(h("div", { class: "svc-a", style: "margin-top:16px" }, [
        svcCallBtn(it, bk ? "secondary" : ""),
        it.map ? h("button", { type: "button", class: "btn secondary", onclick: function () { openLink(it.map); } }, [icon("pin"), "Xaritada"]) : null,
      ]));
      if (bk) app.appendChild(h("p", { class: "help", style: "text-align:center", text: bk.kind === "slot" ? "Bron bepul · to'lov joyida · egasi tasdiqlagach xabar keladi" : bk.kind === "now" ? "So'rov darhol egasiga boradi · to'lov joyida" : "So'rov egasiga boradi · javobni botda olasiz" }));
      if (r.own) app.appendChild(h("div", { class: "actions" }, [h("button", { type: "button", class: "btn ghost", text: "🏪 Kabinetda tahrirlash", onclick: function () { go("/svc-cab/" + it.id); } })]));
    });
  }

  // 📅 Bron / so'rov formasi
  function screenSvcBook(m) {
    var id = Number(m[1]);
    if (!svcCart || svcCart.sid !== id) { replaceTo("/svc-item/" + id); return; }
    var C = svcCart, kind = C.kind, st = { phone: "", note: "", addrFrom: "", addrTo: "", day: "", time: "" }, refs = {};
    var chosen = C.list.filter(function (x) { return C.items.indexOf(x.id) >= 0; });
    var T = svcTotal(C.list, C.items.reduce(function (o, x) { o[x] = true; return o; }, {}), C.car);
    app.appendChild(h("h1", { class: "page", style: "margin-bottom:2px", text: { slot: "Vaqt tanlash", now: "🆘 Evakuator chaqirish", ask: "So'rov yuborish" }[kind] }));
    app.appendChild(h("p", { class: "page-sub", text: C.name }));
    // Tanlanganlar
    if (chosen.length) app.appendChild(h("div", { class: "sc-prices" }, chosen.map(function (x) { var p = svcPriceOf(x, C.car); return h("div", { class: "sc-pr" }, [h("span", null, [h("b", { text: x.name })]), h("span", { class: "v", text: p ? fmtNum(p) + (x.from ? " dan" : "") : "kelishiladi" })]); })
      .concat([h("div", { class: "sc-pr tot" }, [h("span", null, [h("b", { text: "Jami" }), C.car ? h("small", { text: "🚗 " + ({ car: "Yengil", suv: "Krossover", van: "Minivan", truck: "Yuk" }[C.car] || "") }) : null]), h("span", { class: "v", text: (T.from ? "~" : "") + som(T.total) })])])));
    if (T.from) app.appendChild(h("p", { class: "help", text: "«~» — taxminiy: aniq narx mashinani ko'rgach aytiladi." }));
    var slotBox = h("div");
    if (kind === "slot") {
      app.appendChild(h("p", { class: "group-title", text: "Kun va vaqt" }));
      app.appendChild(slotBox);
      loadSlots("");
    } else if (kind === "now") {
      app.appendChild(h("div", { class: "group", style: "margin-top:12px" }, [
        field(refs, "addrFrom", "Qayerdasiz?", textInput(st, "addrFrom", { maxlength: "160", placeholder: "Masalan: Asaka, Navoiy ko'chasi, «Makro» oldi" })),
        field(refs, "addrTo", "Qayerga olib borish kerak? (ixtiyoriy)", textInput(st, "addrTo", { maxlength: "160", placeholder: "Masalan: Andijon sh., AutoMaster servisi" })),
      ]));
    }
    app.appendChild(h("div", { class: "group", style: "margin-top:12px" }, [
      field(refs, "phone", "Telefoningiz", textInput(st, "phone", { type: "tel", inputmode: "tel", maxlength: "40", placeholder: "90 123 45 67" })),
      field(refs, "note", kind === "ask" ? "Nima kerak? (mashina, model, yil)" : "Izoh (ixtiyoriy)", textInput(st, "note", { maxlength: "300", placeholder: kind === "ask" ? "Masalan: Nexia 3, 2019 — old amortizator" : kind === "now" ? "Masalan: g'ildirak aylanmayapti" : "Masalan: Cobalt, oq rang" })),
    ]));
    if (me && me.lastPhone) { st.phone = String(me.lastPhone).replace(/^998/, ""); var pi = document.getElementById("in-phone"); if (pi) pi.value = st.phone; }
    app.appendChild(h("p", { class: "help", text: "Raqamingiz faqat shu xizmat egasiga ko'rinadi. To'lov — joyida." }));
    function loadSlots(day) {
      slotBox.innerHTML = ""; slotBox.appendChild(skeleton());
      api("/api/services/" + id + "/slots?items=" + C.items.join(",") + (day ? "&day=" + day : "")).then(function (r) {
        slotBox.innerHTML = "";
        if (!r.ok) return slotBox.appendChild(h("div", { class: "sc-alert red", text: r.error || "Yuklab bo'lmadi" }));
        if (r.lastPhone && !st.phone) { st.phone = String(r.lastPhone).replace(/^\+?998/, ""); var pi = document.getElementById("in-phone"); if (pi) pi.value = st.phone; }
        st.day = r.day; if (!r.slots.some(function (x) { return x.t === st.time && x.free; })) st.time = "";
        slotBox.appendChild(h("div", { class: "sc-days" }, r.days.map(function (d) {
          return h("button", { type: "button", class: "sc-day" + (d.open ? "" : " off"), "aria-pressed": d.day === r.day ? "true" : "false", disabled: !d.open, onclick: function () { st.time = ""; loadSlots(d.day); } }, [h("small", { text: d.wd }), h("b", { text: String(d.d) })]);
        })));
        if (r.closed) return slotBox.appendChild(h("p", { class: "help", text: "Bu kun dam olish kuni." }));
        if (!r.slots.length) return slotBox.appendChild(h("p", { class: "help", text: "Bu kunga bo'sh vaqt qolmadi — boshqa kunni tanlang." }));
        var grid = h("div", { class: "sc-slots" });
        function drawGrid() {
          grid.innerHTML = "";
          r.slots.forEach(function (s) { grid.appendChild(h("button", { type: "button", class: "sc-slot", disabled: !s.free, "aria-pressed": st.time === s.t ? "true" : "false", "aria-label": s.t + (s.free ? "" : " — band"), text: s.t, onclick: function () { st.time = s.t; haptic("select"); drawGrid(); } })); });
        }
        drawGrid(); slotBox.appendChild(grid);
        slotBox.appendChild(h("p", { class: "help", text: "Taxminiy davomiylik: ~" + r.dur + " daqiqa · chizilgan vaqtlar band" }));
      });
    }
    setMain(kind === "slot" ? "Bron qilish" : kind === "now" ? "🆘 Chaqirish" : "So'rov yuborish", function () {
      if (kind === "slot" && !st.time) { toast("Vaqtni tanlang"); return haptic("error"); }
      mainBusy(true);
      api("/api/services/" + id + "/book", { json: { items: C.items, car: C.car, day: st.day, time: st.time, phone: st.phone, note: st.note, addrFrom: st.addrFrom, addrTo: st.addrTo } }).then(function (r) {
        mainBusy(false);
        if (!r.ok) { toast(r.error || "Xatolik"); if (kind === "slot") loadSlots(st.day); return; }
        haptic("success"); svcCart = null; setMain(null); app.innerHTML = "";
        var when = kind === "slot" ? st.day.split("-").reverse().slice(0, 2).join(".") + " · " + st.time : "";
        app.appendChild(messageScreen(kind === "slot" ? "Bron yuborildi ✅" : kind === "now" ? "Chaqiruv yuborildi 🆘" : "So'rov yuborildi ✅",
          (kind === "slot" ? when + " — egasi tasdiqlagach botda xabar keladi va 1 soat oldin eslatamiz." : kind === "now" ? "Evakuator egasi hozir javob beradi. Javob kelmasa — qo'ng'iroq qiling." : "Egasi javob berganda botda xabar keladi."),
          [h("button", { type: "button", class: "btn", text: "Mening bronlarim", onclick: function () { replaceTo("/svc-bookings"); } }), h("button", { type: "button", class: "btn ghost", text: "Xizmatlarga qaytish", onclick: function () { replaceTo("/services"); } })], kind === "slot" ? "BRON" : "YUBORILDI"));
      });
    });
  }

  // 📋 Mijoz: mening bronlarim
  var BK_ST = { pending: ["⏳ Javob kutilmoqda", "amber"], ok: ["✅ Tasdiqlandi", "green"], alt: ["🕐 Boshqa vaqt taklif qilindi", "blue"], no: ["❌ Rad etildi", "red"], cancel: ["🚫 Bekor qilingan", "gray"], expired: ["⌛️ Javobsiz qoldi", "gray"], done: ["✔️ Bajarildi", "gray"], noshow: ["Kelmadi", "gray"] };
  function bkWhen(b) { return b.kind === "slot" ? b.day.split("-").reverse().slice(0, 2).join(".") + " · " + b.time : b.kind === "now" ? "🆘 Chaqiruv" : "❓ So'rov"; }
  function screenSvcBookings() {
    var box = h("div"); app.appendChild(box);
    function load() {
      box.innerHTML = ""; box.appendChild(skeleton());
      api("/api/svc/bookings").then(function (r) {
        box.innerHTML = "";
        box.appendChild(h("h1", { class: "page", text: "Mening bronlarim" }));
        if (!r.ok || !r.items.length) return box.appendChild(emptyState("Hali bron yo'q", "Xizmat sahifasida kerakli xizmatlarni belgilab, vaqt tanlang.", "Xizmatlarga o'tish", function () { replaceTo("/services"); }, "calendar"));
        r.items.forEach(function (b) {
          var S = BK_ST[b.status] || [b.status, "gray"];
          var act = function (d, t, cls) { return h("button", { type: "button", class: "ap-mini" + (cls ? " " + cls : ""), text: t, onclick: function () { var f = function () { api("/api/svc/bookings/" + b.id, { json: { do: d } }).then(function (x) { toast(x.ok ? "✅" : x.error); load(); }); }; d === "cancel" ? confirmBox("Bron bekor qilinsinmi?", f) : f(); } }); };
          box.appendChild(h("div", { class: "sc-bk" }, [
            h("div", { class: "sc-bk-h" }, [h("b", { text: b.service.name }), h("span", { class: "sc-bs " + S[1], text: S[0] })]),
            h("div", { class: "sc-bk-w", text: bkWhen(b) + (b.status === "alt" ? " → " + b.altDay.split("-").reverse().slice(0, 2).join(".") + " · " + b.altTime : "") }),
            b.items.length ? h("div", { class: "sc-bk-i", text: b.items.map(function (i) { return i.n; }).join(", ") + " · " + (b.from ? "~" : "") + som(b.total) }) : null,
            b.reply ? h("div", { class: "sc-bk-i", text: "💬 " + b.reply }) : null,
            h("div", { class: "svc-a" }, [
              b.status === "alt" ? act("accept_alt", "✅ Roziman") : null, b.status === "alt" ? act("decline_alt", "❌ Yo'q") : null,
              h("a", { class: "ap-mini", href: svcTel(b.service.phone), text: "📞 Qo'ng'iroq" }),
              ["pending", "ok"].indexOf(b.status) >= 0 ? act("cancel", "Bekor qilish", "danger") : null,
            ]),
          ]));
        });
      });
    }
    load();
  }

  // 🛠 Xizmatni qo'shish arizasi
  // ===================================================================
  // 🔎 SO'ROV E'LONLARI — «Ijaraga olaman»
  // ===================================================================
  var WANT_POP = ["Cobalt", "Gentra", "Nexia 3", "Spark", "Lacetti", "Damas", "Malibu", "Tracker", "Onix", "Matiz"];
  var WANT_TERMS = [["day", "Kunlik"], ["week", "Haftalik"], ["month", "Oylik"], ["long", "Uzoq muddat"]];
  var WANT_PURP = [["personal", "Shaxsiy"], ["taxi", "Taksi"], ["cargo", "Yuk tashish"], ["other", "Boshqa"]];
  var WANT_FUELS = ["Benzin", "Metan", "Propan", "Benzin + metan", "Benzin + propan", "Elektr", "Gibrid", "Dizel", "Farqi yo'q"];
  var wantCount = null;
  // 🧭 E'lon turi: «Beraman» (sotaman / nasiyaga / ijaraga) va «Olaman» (ijaraga / nasiyaga olaman) — bitta joyda
  var WANT_KIND = { buy: { e: "🛒", s: "Sotib", t: "Sotib olaman" }, rent: { e: "🔎", s: "Ijaraga", t: "Ijaraga olaman" }, nasiya: { e: "💳", s: "Nasiyaga", t: "Nasiyaga olaman" } };
  var WANT_ALL_UZ = "Butun O'zbekiston";
  // Tur tugmasi: «🛒 Sotib / olaman» — to'liq yozuv, ikki qatorda
  function kindBtnTx(e, a, b) { return [h("span", { class: "kb-1", text: e + " " + a })].concat(b ? [h("span", { class: "kb-2", text: b })] : []); }
  var GIVE_TX = { sale: ["🏷", "Sotaman", ""], nasiya: ["💳", "Nasiyaga", "beraman"], rent: ["🔑", "Ijaraga", "beraman"] };
  var KP_GIVE = "Mashinam bor", KP_TAKE = "Menga mashina kerak";
  function wantKinds() { return [].concat(flag("wantedBuy") ? ["buy"] : []).concat(flag("wanted") ? ["rent"] : []).concat(flag("wantedNas") ? ["nasiya"] : []); }
  function wantNewPath(k) { return "/wanted/new" + (k ? "?kind=" + k : ""); }
  function olamanSeg(curKind) {
    var opts = wantKinds();
    if (!opts.length) return null;
    return h("div", { class: "kind-pick" }, [h("span", { class: "kp-l", text: KP_TAKE }), h("div", { class: "deal-seg form-seg" + (opts.length === 1 ? " seg1" : opts.length === 3 ? " seg3" : ""), role: "tablist", "aria-label": "Olaman e'loni" }, opts.map(function (k) {
      var on = curKind === k, K = WANT_KIND[k];
      return h("button", { type: "button", class: "seg-b" + (on ? " on" : "") + (k === "nasiya" ? " nas" : ""), role: "tab", "aria-selected": on ? "true" : "false", "aria-label": K.t, onclick: function () { if (on) return; haptic("select"); replaceTo(wantNewPath(k)); } }, kindBtnTx(K.e, K.s, "olaman"));
    }))]);
  }
  function beramanSeg() {
    var opts = [["sale", "🏷 Sotaman"]].concat(flag("nasiya") ? [["nasiya", "💳 Nasiyaga"]] : []).concat(rentOn() ? [["rent", "🔑 Ijaraga"]] : []);
    return h("div", { class: "kind-pick" }, [h("span", { class: "kp-l", text: KP_GIVE }), h("div", { class: "deal-seg form-seg" + (opts.length === 3 ? " seg3" : ""), role: "tablist" }, opts.map(function (k) {
      return h("button", { type: "button", class: "seg-b" + (k[0] === "nasiya" ? " nas" : ""), role: "tab", "aria-selected": "false", onclick: function () { haptic("select"); replaceTo("/new" + (k[0] === "sale" ? "" : "?deal=" + k[0])); } }, kindBtnTx.apply(null, GIVE_TX[k[0]]));
    }))]);
  }
  function wantCard(w, onChange) {
    var nas = w.kind === "nasiya", buy = w.kind === "buy", rent = !nas && !buy, WK = WANT_KIND[w.kind] || WANT_KIND.rent;
    var chips = (buy
      ? ["💰 " + w.budgetText, w.years !== "Farqi yo'q" ? "📅 " + w.years : "", w.transText ? "⚙️ " + w.transText : "", w.kmText ? "🛣 " + w.kmText : "", w.fuel ? "⛽ " + w.fuel : ""]
      : nas
      ? [w.years !== "Farqi yo'q" ? "📅 " + w.years : "", "💵 " + (w.down ? w.downText + " boshlang'ich" : "Boshlang'ichsiz"), "🗓 " + w.monthlyText, w.months ? "⏳ " + w.months + " oy" : ""]
      : [w.years !== "Farqi yo'q" ? "📅 " + w.years : "", w.fuel ? "⛽ " + w.fuel : "", w.termText ? "⏳ " + w.termText.replace(/ \(.*\)$/, "") : "", "💰 " + w.budgetText, w.purposeText ? "🎯 " + w.purposeText : ""]).filter(Boolean);
    var st = { active: ["🟢 Faol", "active"], pending: ["⏳ Tekshirilmoqda", "pending"], closed: ["✅ Topildi", "sold"], expired: ["⌛ Muddati tugadi", "sold"], rejected: ["❌ Rad etildi", "urgent"] }[w.status] || ["", ""];
    var acts = [];
    if (w.mine && (w.status === "active" || w.status === "pending")) acts.push(h("button", { type: "button", class: "btn secondary sm", text: "✅ Topdim — yopish", onclick: function () {
      confirmBox("E'lon yopilsinmi? Kanaldagi post «TOPILDI» deb belgilanadi.", function () { api("/api/wanted/" + w.id + "/close", { json: {} }).then(function (r) { if (!r.ok) return toast(r.error || "Xato"); haptic("success"); toast("✅ Yopildi. Omad!"); if (onChange) onChange(); }); });
    } }));
    if (!w.mine && w.phone) acts.push(h("button", { type: "button", class: "btn sm", onclick: function () { logEvent("want_call", { id: w.id }); openLink("tel:+" + w.phone); } }, [icon("phone"), " Qo'ng'iroq qilish"]));
    if (w.postUrl) acts.push(h("button", { type: "button", class: "btn ghost sm", text: "Kanalda", onclick: function () { openLink(w.postUrl); } }));
    return h("div", { class: "wn-card" + (w.mine ? " mine" : "") }, [
      h("div", { class: "wn-top" }, [h("span", { class: "wn-badge" + (rent ? "" : " " + w.kind), text: WK.e + " " + WK.t.toUpperCase() }), w.mine ? h("span", { class: "pill " + st[1], text: st[0] }) : h("span", { class: "wn-id", text: "S" + w.id })]),
      h("b", { class: "wn-car", text: w.car }),
      h("div", { class: "wn-chips" }, chips.map(function (c) { return h("span", { text: c }); })),
      (rent ? w.driver : w.extraText) || w.about ? h("p", { class: "wn-about", text: [!rent ? (w.extraText ? "✅ " + w.extraText : "") : w.driver ? "🪪 " + w.driver : "", w.about ? "💬 " + w.about : ""].filter(Boolean).join("\n") }) : null,
      h("div", { class: "wn-place" }, [icon("pin"), h("span", { text: w.place })]),
      w.mine && w.matches ? h("p", { class: "help", text: "🔑 " + w.matches + " ta " + (rent ? "mashina egasiga" : "sotuvchiga") + " xabar yuborildi" }) : null,
      w.mine && w.rejectReason ? h("p", { class: "help", text: "Sabab: " + w.rejectReason }) : null,
      acts.length ? h("div", { class: "wn-acts" }, acts) : null,
    ]);
  }
  function screenWanted(m, query) {
    var tab = query.get("tab") === "mine" ? "mine" : "all", region = "", kind = wantKinds().indexOf(query.get("kind")) >= 0 ? query.get("kind") : "";
    app.appendChild(h("h1", { class: "page", text: "🔎 Olaman e'lonlari" }));
    app.appendChild(h("p", { class: "page-sub", text: "Mashina izlayotganlarning e'lonlari: sotib, ijaraga yoki nasiyaga oladiganlar. Mashinangiz bo'lsa — qo'ng'iroq qiling. O'zingizga kerak bo'lsa — «Olaman» e'lonini bering." }));
    app.appendChild(h("button", { type: "button", class: "btn", style: "margin-bottom:14px", onclick: function () { go(wantNewPath(kind)); } }, [icon("plus"), " Olaman e'loni berish"]));
    var seg = h("div", { class: "seg", role: "tablist" }), regBox = h("div"), body = h("div", { class: "wn-list" });
    app.appendChild(seg); app.appendChild(regBox); app.appendChild(body);
    var data = null;
    function drawSeg() {
      seg.innerHTML = "";
      [["all", "Faol e'lonlar"], ["mine", "Mening e'lonlarim"]].forEach(function (t) {
        seg.appendChild(h("button", { type: "button", role: "tab", "aria-selected": tab === t[0] ? "true" : "false", text: t[1] + (data ? " · " + (t[0] === "all" ? data.items.length : data.mine.length) : ""), onclick: function () { if (tab === t[0]) return; tab = t[0]; drawSeg(); draw(); } }));
      });
    }
    function draw() {
      body.innerHTML = ""; regBox.innerHTML = "";
      if (!data) return body.appendChild(skeletonCards(3));
      if (!data.on) return body.appendChild(emptyState("Bo'lim yopiq", "Admin bu bo'limni hozircha o'chirib qo'ygan.", null, null, "search"));
      if (tab === "all") {
        if (wantKinds().length > 1) regBox.appendChild(chipGroup(null, function () { return [{ id: "", name: "Hammasi" }].concat(wantKinds().map(function (k) { return { id: k, name: WANT_KIND[k].e + " " + WANT_KIND[k].t }; })); }, function (x) { return kind === x.id; }, function (x) { kind = x.id; load(); }));
        var regs = [""].concat(catalog.options && catalog.options.regions || []);
        regBox.appendChild(chipGroup(null, function () { return regs.map(function (x) { return { id: x, name: x || "Barcha viloyatlar" }; }); }, function (x) { return region === x.id; }, function (x) { region = x.id; load(); }, { scroll: true }));
      }
      var list = tab === "all" ? data.items : data.mine;
      if (!list.length) return body.appendChild(tab === "all" ? emptyState("Hozircha e'lon yo'q", region ? region + " bo'yicha faol olaman e'loni yo'q." : "Birinchi bo'lib e'lon bering.", "Olaman e'loni berish", function () { go("/wanted/new"); }, "search") : emptyState("Olaman e'lonlaringiz yo'q", "Mashina kerak bo'lsa — e'lon bering, mosi chiqsa xabar beramiz.", "Olaman e'loni berish", function () { go("/wanted/new"); }, "search"));
      list.forEach(function (w) { body.appendChild(wantCard(w, load)); });
    }
    function load() { var qs = [region ? "region=" + encodeURIComponent(region) : "", kind ? "kind=" + kind : ""].filter(Boolean).join("&"); api("/api/wanted" + (qs ? "?" + qs : "")).then(function (r) { data = r.ok ? r : { on: true, items: [], mine: [] }; wantCount = null; drawSeg(); draw(); }); }
    drawSeg(); draw(); load();
  }
  function screenWantedNew(m, query) {
    var kinds = wantKinds(), kind = query && kinds.indexOf(query.get("kind")) >= 0 ? query.get("kind") : kinds[0];
    if (!kind) { app.appendChild(emptyState("Bo'lim yopiq", "Admin bu bo'limni hozircha o'chirib qo'ygan.", "Bozorga qaytish", function () { go("/"); }, "search")); return; }
    var nas = kind === "nasiya", buy = kind === "buy", rent = kind === "rent";
    var st = { trans: "", kmMax: "", down: "", monthly: "", months: "", cur: buy ? "USD" : "UZS", extra: [], models: [], other: "", any: false, yearFrom: "", yearTo: "", fuel: "", term: "", purpose: "", budget: "", budgetPer: "day", license: [], exp: "", about: "", region: (me && me.region) || "", district: "", phone: me && me.lastPhone ? String(me.lastPhone).replace(/^998/, "") : "" }, refs = {};
    app.appendChild(h("h1", { class: "page", text: "E'lon berish" }));
    app.appendChild(h("p", { class: "page-sub", text: buy ? "Qanday mashina va qanchagacha olishingizni yozing — admin tekshirgach kanalga chiqadi va mos sotuvchilarga o'zimiz xabar beramiz." : nas ? "Qanday mashina, qancha boshlang'ich to'lov va oyiga qancha to'lay olishingizni yozing — admin tekshirgach kanalga chiqadi va mos sotuvchilarga o'zimiz xabar beramiz." : "Qanday mashina kerakligini yozing — admin tekshirgach kanalga chiqadi va mos mashina egalariga o'zimiz xabar beramiz." }));
    app.appendChild(beramanSeg());
    var olR = olamanSeg(kind); if (olR) app.appendChild(olR);
    var yNow = new Date().getFullYear(), years = []; for (var y = yNow + 1; y >= 1995; y--) years.push(String(y));
    // 🚗 Marka → model (e'lon berishdagi bilan bir xil katalog). 1–3 ta tanlanadi; markaning o'zi ham bo'ladi («Chevrolet — istalgan model»)
    var pick = { brandId: null };
    var picked = h("div", { class: "wn-picked" }), brandBox = h("div"), modelBox = h("div");
    function drawPicked() {
      picked.innerHTML = "";
      if (st.any) return picked.appendChild(h("span", { class: "chip on-pick", text: "Istalgan mashina ✕", onclick: function () { st.any = false; drawPicked(); drawBrands(); } }));
      st.models.forEach(function (m, i) { picked.appendChild(h("button", { type: "button", class: "chip on-pick", onclick: function () { st.models.splice(i, 1); drawPicked(); drawModels(); } }, [m + " ✕"])); });
      if (!st.models.length) picked.appendChild(h("span", { class: "help", style: "margin:0", text: "Marka, keyin modelni tanlang (3 tagacha). Hammasi bo'laversa — «Farqi yo'q»." }));
    }
    function addModel(name) {
      if (st.models.indexOf(name) >= 0) { st.models.splice(st.models.indexOf(name), 1); }
      else if (st.models.length >= 3) { toast("Ko'pi bilan 3 ta"); return; }
      else { st.models.push(name); st.any = false; }
      setError(refs, "models", ""); drawPicked();
    }
    function drawBrands() {
      brandBox.innerHTML = "";
      brandBox.appendChild(chipGroup(null, function () { return [{ id: -2, name: "Farqi yo'q", dashed: true }].concat(brandsFor(catsOn() ? "car" : "")).concat([{ id: 0, name: "Boshqa marka", dashed: true }]); },
        function (b) { return b.id === -2 ? st.any : pick.brandId === b.id; },
        function (b) {
          if (b.id === -2) { st.any = !st.any; if (st.any) { st.models = []; pick.brandId = null; } setError(refs, "models", ""); drawPicked(); drawModels(); return; }
          st.any = false; pick.brandId = pick.brandId === b.id ? null : b.id; drawPicked(); drawModels();
        }, { collapse: 9 }));
    }
    function drawModels() {
      modelBox.innerHTML = "";
      if (pick.brandId === null || st.any) return;
      if (pick.brandId === 0) { modelBox.appendChild(h("div", { class: "wn-sub" }, [h("span", { class: "label", text: "Marka va model" }), textInput(st, "other", { maxlength: "40", placeholder: "Masalan: Changan UNI-V" })])); return; }
      var b = brandById(pick.brandId); if (!b) return;
      var any = b.name;
      modelBox.appendChild(h("div", { class: "wn-sub" }, [h("span", { class: "label", text: b.name + " — model" }), chipGroup(null, function () {
        return [{ id: "*", name: "Istalgan " + b.name, dashed: true }].concat(b.models.filter(function (m) { return !catsOn() || (m.category || "car") === "car"; }).map(function (m) { return { id: m.id, name: m.name }; }));
      }, function (x) { return st.models.indexOf(x.id === "*" ? any : b.name + " " + x.name) >= 0; }, function (x) { addModel(x.id === "*" ? any : b.name + " " + x.name); }, { collapse: 12 })]));
    }
    var modelChips = h("div", null, [picked, h("div", { class: "wn-sub" }, [h("span", { class: "label", text: "Marka" }), brandBox]), modelBox]);
    drawPicked(); drawBrands();
    var dist = districtField(st, "Tuman / shahar (ixtiyoriy)");
    var perSeg = h("div", { class: "deal-seg wn-per" });
    function drawPer() { perSeg.innerHTML = ""; [["day", "kuniga"], ["month", "oyiga"]].forEach(function (p) { perSeg.appendChild(h("button", { type: "button", class: "seg-b" + (st.budgetPer === p[0] ? " on" : ""), text: p[1], onclick: function () { st.budgetPer = p[0]; drawPer(); } })); }); }
    drawPer();
    app.appendChild(h("div", { class: "group" }, [
      field(refs, "models", "Qanday mashina kerak? (1–3 ta)", modelChips),
      field(refs, "years", "Yili", h("div", { class: "row2" }, [selectBox(st, "yearFrom", years, "dan"), selectBox(st, "yearTo", years, "gacha")])),
      field(refs, "fuel", "Yoqilg'i", chipGroup(null, function () { return WANT_FUELS.map(function (x) { return { id: x, name: x }; }); }, function (x) { return st.fuel === x.id; }, function (x) { st.fuel = st.fuel === x.id ? "" : x.id; }, { collapse: 5 })),
    ]));
    var curSeg = h("div", { class: "deal-seg wn-per" });
    if (nas || buy) {
      var drawCur = function () { curSeg.innerHTML = ""; (buy ? [["USD", "$"], ["UZS", "so'm"]] : [["UZS", "so'm"], ["USD", "$"]]).forEach(function (c) { curSeg.appendChild(h("button", { type: "button", class: "seg-b" + (st.cur === c[0] ? " on" : ""), text: c[1], onclick: function () { st.cur = c[0]; drawCur(); } })); }); };
      drawCur();
    }
    if (buy) app.appendChild(h("div", { class: "group" }, [
      field(refs, "budget", "Qanchagacha olasiz?", h("div", { class: "wn-budget" }, [textInput(st, "budget", { inputmode: "decimal", maxlength: "16", placeholder: "Masalan: 9 000" }), curSeg]), "So'mda «110 mln» deb yozsa bo'ladi. Bo'sh qoldirsangiz — «Kelishiladi»."),
      field(refs, "trans", "Korobka", chipGroup(null, function () { return [{ id: "", name: "Farqi yo'q" }, { id: "A", name: "Avtomat" }, { id: "M", name: "Mexanika" }]; }, function (x) { return st.trans === x.id; }, function (x) { st.trans = x.id; })),
      field(refs, "kmMax", "Probeg qanchagacha?", chipGroup(null, function () { return [{ id: "", name: "Farqi yo'q" }].concat([30, 50, 80, 100, 150, 200].map(function (x) { return { id: String(x * 1000), name: x + " ming" }; })); }, function (x) { return st.kmMax === x.id; }, function (x) { st.kmMax = x.id; })),
      field(refs, "extra", "To'lov (ixtiyoriy)", chipGroup(null, function () { return [{ id: "cash", name: "💵 Naqd to'layman" }, { id: "barter", name: "🔁 Barter ham bor" }]; }, function (x) { return st.extra.indexOf(x.id) >= 0; }, function (x) { var k = st.extra.indexOf(x.id); if (k >= 0) st.extra.splice(k, 1); else st.extra.push(x.id); })),
      field(refs, "about", "Qo'shimcha (ixtiyoriy)", textArea(st, "about", { maxlength: "300", rows: "3", placeholder: "Masalan: Kraskasi toza, bir qo'l bo'lsin." })),
    ]));
    if (nas) {
      app.appendChild(h("div", { class: "group" }, [
        field(refs, "down", "Boshlang'ich to'lovga qancha bor?", h("div", { class: "wn-budget" }, [textInput(st, "down", { inputmode: "decimal", maxlength: "16", placeholder: "Masalan: 40 mln (bo'sh — boshlang'ichsiz)" }), curSeg]), "So'mda «40 mln» yoki «40 000 000» deb yozsa bo'ladi."),
        field(refs, "monthly", "Oyiga qancha to'lay olasiz? (ixtiyoriy)", textInput(st, "monthly", { inputmode: "decimal", maxlength: "16", placeholder: "Masalan: 4 mln" })),
        field(refs, "months", "Necha oyga?", chipGroup(null, function () { return [3, 6, 12, 18, 24, 36, 48, 60].map(function (x) { return { id: String(x), name: x + " oy" }; }); }, function (x) { return st.months === x.id; }, function (x) { st.months = x.id; setError(refs, "months", ""); })),
        field(refs, "extra", "Sotuvchiga ishonch uchun (ixtiyoriy)", chipGroup(null, function () { return [{ id: "job", name: "💼 Rasmiy ish joyim bor" }, { id: "guarantor", name: "🤝 Kafil bor" }, { id: "passport", name: "🪪 Pasport bor" }]; }, function (x) { return st.extra.indexOf(x.id) >= 0; }, function (x) { var k = st.extra.indexOf(x.id); if (k >= 0) st.extra.splice(k, 1); else st.extra.push(x.id); })),
        field(refs, "about", "Qo'shimcha (ixtiyoriy)", textArea(st, "about", { maxlength: "300", rows: "3", placeholder: "Masalan: Probegi kam, kraskasi toza bo'lsin. Notarius orqali." })),
      ]));
    }
    if (rent) app.appendChild(h("div", { class: "group" }, [
      field(refs, "term", "Qancha muddatga?", chipGroup(null, function () { return WANT_TERMS.map(function (x) { return { id: x[0], name: x[1] }; }); }, function (x) { return st.term === x.id; }, function (x) { st.term = x.id; if (x.id === "month" || x.id === "long") { st.budgetPer = "month"; drawPer(); } else { st.budgetPer = "day"; drawPer(); } setError(refs, "term", ""); })),
      field(refs, "purpose", "Nima uchun? (ixtiyoriy)", chipGroup(null, function () { return WANT_PURP.map(function (x) { return { id: x[0], name: x[1] }; }); }, function (x) { return st.purpose === x.id; }, function (x) { st.purpose = st.purpose === x.id ? "" : x.id; })),
      field(refs, "budget", "Byudjet, so'm (ixtiyoriy)", h("div", { class: "wn-budget" }, [textInput(st, "budget", { inputmode: "numeric", maxlength: "14", placeholder: "Bo'sh qoldirsangiz — «Kelishiladi»" }), perSeg])),
    ]));
    if (rent) app.appendChild(h("div", { class: "group" }, [
      field(refs, "license", "Haydovchilik toifasi (ixtiyoriy)", chipGroup(null, function () { return ["B", "BC", "C", "D", "E"].map(function (x) { return { id: x, name: x }; }); }, function (x) { return st.license.indexOf(x.id) >= 0; }, function (x) { var k = st.license.indexOf(x.id); if (k >= 0) st.license.splice(k, 1); else st.license.push(x.id); })),
      field(refs, "exp", "Haydovchilik staji, yil (ixtiyoriy)", textInput(st, "exp", { inputmode: "numeric", maxlength: "2", placeholder: "Masalan: 10" })),
      field(refs, "about", "Qo'shimcha (ixtiyoriy)", textArea(st, "about", { maxlength: "300", rows: "3", placeholder: "Masalan: Xarajatsiz, tayyor mashina bo'lsin. Zalog bera olaman." })),
    ]));
    app.appendChild(h("div", { class: "group" }, [
      field(refs, "region", buy ? "Qayerdan qidiramiz?" : "Viloyat", chipGroup(null, function () { return (buy ? [WANT_ALL_UZ] : []).concat(catalog.options && catalog.options.regions || []).map(function (x) { return { id: x, name: x === WANT_ALL_UZ ? "🇺🇿 " + x : x }; }); }, function (x) { return st.region === x.id; }, function (x) { st.region = x.id; st.district = ""; dist.refresh(); setError(refs, "region", ""); }, { collapse: 6 })),
      dist.el,
      field(refs, "phone", "Telefon", textInput(st, "phone", { type: "tel", inputmode: "tel", maxlength: "40", placeholder: "90 123 45 67" }), !rent ? "Sotuvchilar shu raqamga qo'ng'iroq qiladi." : "Mashina egalari shu raqamga qo'ng'iroq qiladi."),
    ]));
    setMain("E'lonni yuborish", function () {
      var models = st.models.slice(); if (pick.brandId === 0 && st.other.trim() && models.length < 3) models.push(st.other.trim());
      if (!st.any && !models.length) { setError(refs, "models", "Model tanlang yoki «Farqi yo'q» ni bosing"); return refs.f_models.scrollIntoView({ behavior: "smooth", block: "center" }); }
      if (buy && st.any && !st.budget.trim()) { setError(refs, "budget", "«Farqi yo'q» tanlansa, narx chegarasini yozing"); return refs.f_budget.scrollIntoView({ behavior: "smooth", block: "center" }); }
      if (rent && !st.term) { setError(refs, "term", "Muddatni tanlang"); return refs.f_term.scrollIntoView({ behavior: "smooth", block: "center" }); }
      if (nas && !st.months) { setError(refs, "months", "Necha oyga kerakligini tanlang"); return refs.f_months.scrollIntoView({ behavior: "smooth", block: "center" }); }
      if (!st.region) { setError(refs, "region", "Viloyatni tanlang"); return refs.f_region.scrollIntoView({ behavior: "smooth", block: "center" }); }
      mainBusy(true);
      api("/api/wanted", { json: { kind: kind, trans: st.trans, kmMax: st.kmMax, down: st.down, monthly: st.monthly, months: st.months, cur: st.cur, extra: st.extra.join(","), any: st.any, models: models.slice(0, 3), yearFrom: st.yearFrom, yearTo: st.yearTo, fuel: st.fuel, term: st.term, purpose: st.purpose, budget: st.budget, budgetPer: st.budgetPer, license: st.license.join(","), exp: st.exp, about: st.about, region: st.region, district: st.district, phone: st.phone } }).then(function (r) {
        mainBusy(false);
        if (!r.ok) return toast(r.error || "Xatolik");
        haptic("success"); setMain(null); app.innerHTML = ""; wantCount = null;
        app.appendChild(messageScreen("E'lon yuborildi ✅", buy ? "Admin tekshirgach kanalga chiqadi va mos sotuvchilarga xabar boramiz. Yangi mos mashina sotuvga chiqsa — bot sizga darhol yozadi." : nas ? "Admin tekshirgach kanalga chiqadi va mos sotuvchilarga xabar boramiz. Yangi mos «Nasiyaga beraman» e'loni chiqsa — bot sizga darhol yozadi." : "Admin tekshirgach kanalga chiqadi va mos mashina egalariga xabar boramiz. Yangi mos «Ijaraga beraman» e'loni chiqsa — bot sizga darhol yozadi.",
          [h("button", { type: "button", class: "btn", text: "Mening olaman e'lonlarim", onclick: function () { go("/wanted?tab=mine"); } }), h("button", { type: "button", class: "btn secondary", text: "Bozorga qaytish", onclick: function () { go("/"); } })]));
      });
    });
  }
  // Ijara egasi: o'z e'loniga mos so'rovlar (e'lon sahifasida)
  function wantForAdBlock(ad) {
    var box = h("div");
    api("/api/wanted/for-ad/" + ad.id).then(function (r) {
      if (!r.ok || !r.items || !r.items.length) return;
      box.appendChild(h("h3", { class: "sec-title", text: "🔎 Sizning mashinangizni izlayotganlar · " + r.items.length }));
      box.appendChild(h("p", { class: "help", style: "margin:-4px 2px 10px", text: "Bu odamlar aynan shunday mashinani " + (ad.rent ? "ijaraga" : ad.nas && !flag("wantedBuy") ? "nasiyaga" : ad.nas ? "sotib yoki nasiyaga" : "sotib") + " olmoqchi — qo'ng'iroq qiling." }));
      r.items.slice(0, 5).forEach(function (w) { box.appendChild(wantCard(w)); });
    });
    return box;
  }
  function screenSvcAdd() {
    var st = { cats: [], name: "", region: "", district: "", address: "", phone: "", hours: "", map: "", note: "" }, refs = {};
    app.appendChild(h("h1", { class: "page", text: "Xizmatimni qo'shish" }));
    app.appendChild(h("p", { class: "page-sub", text: "Avtoservis, moyka, ehtiyot qismlar do'koni, evakuator yoki boshqa avto biznesingiz bo'lsa — katalogga qo'shing. Admin tekshirgach, mijozlar sizni shu yerdan topadi." }));
    var regBox = h("div"), catBox = h("div");
    app.appendChild(regBox);
    var reg = null;
    function drawReg() {
      regBox.innerHTML = "";
      if (!reg) return;
      if (reg.mode !== "paid") return regBox.appendChild(h("div", { class: "sc-free", text: "🎉 Hozir ro'yxatdan o'tish bepul!" + (reg.cabinet ? " Kabinet, narxlar va ochiq/yopiq holati — to'liq ochiq." : "") }));
      var pc = st.cats[0] || "";
      var p = pc ? (reg.prices.find(function (x) { return x.id === pc; }) || {}).price : null;
      regBox.appendChild(h("div", { class: "sc-alert", text: pc ? (p ? "💳 Bu tur uchun: " + som(p) + " / oy" + (reg.trial ? " · birinchi " + reg.trial + " kun bepul" : "") : "🆓 Bu tur uchun joylashtirish bepul") : "💳 Joylashtirish pullik" + (reg.trial ? ", birinchi " + reg.trial + " kun bepul" : "") + ". Narx xizmat turiga bog'liq — turini tanlang." }));
    }
    api("/api/services").then(function (r) {
      reg = r.reg || null; drawReg();
      // 🧩 Bir nechta tur tanlash mumkin (masalan: servis + diagnostika + shina). Birinchi tanlangani — asosiy
      var catHelp = h("p", { class: "help", style: "margin:6px 2px 0" });
      function drawCatHelp() {
        var first = (r.cats || []).find(function (c) { return c.id === st.cats[0]; });
        catHelp.textContent = st.cats.length ? (st.cats.length + " ta tur tanlandi · asosiysi: " + (first ? first.emoji + " " + first.name : "") + (reg && reg.mode === "paid" ? " (tarif shu bo'yicha)" : "")) : "Bir nechta tanlash mumkin — mijozlar sizni har bir tur bo'limida topadi.";
      }
      var catChips = chipGroup(null, function () { return (r.cats || []).map(function (c) { return { id: c.id, name: c.emoji + " " + c.name }; }); }, function (x) { return st.cats.indexOf(x.id) >= 0; }, function (x) {
        var k = st.cats.indexOf(x.id);
        if (k >= 0) st.cats.splice(k, 1);
        else if (st.cats.length >= 5) { toast("Ko'pi bilan 5 ta tur"); return; }
        else st.cats.push(x.id);
        drawCatHelp(); drawReg();
      });
      drawCatHelp();
      catBox.appendChild(field(refs, "cat", "Xizmat turlari", h("div", null, [catChips, catHelp])));
    });
    var dist = districtField(st, "Tuman tanlang (ixtiyoriy)");
    app.appendChild(h("div", { class: "group" }, [
      catBox,
      field(refs, "name", "Nomi", textInput(st, "name", { maxlength: "80", placeholder: "Masalan: «Aqua Wash» avtomoykasi" })),
      field(refs, "region", "Viloyat", chipGroup(null, function () { return (catalog.options && catalog.options.regions || []).map(function (x) { return { id: x, name: x }; }); }, function (x) { return st.region === x.id; }, function (x) { st.region = x.id; dist.refresh(); }, { scroll: true })),
      dist.el,
      field(refs, "address", "Manzil", textInput(st, "address", { maxlength: "160", placeholder: "Ko'cha, uy, mo'ljal" })),
      field(refs, "phone", "Telefon", textInput(st, "phone", { type: "tel", inputmode: "tel", maxlength: "40", placeholder: "90 123 45 67" })),
      field(refs, "hours", "Ish vaqti (ixtiyoriy)", textInput(st, "hours", { maxlength: "60", placeholder: "08:00–20:00, yakshanba dam" })),
      field(refs, "map", "Xarita havolasi (ixtiyoriy)", textInput(st, "map", { maxlength: "300", placeholder: "Google yoki Yandex xarita havolasi" })),
      field(refs, "note", "Qisqacha (ixtiyoriy)", textInput(st, "note", { maxlength: "300", placeholder: "Masalan: Chevrolet bo'yicha mutaxassis" })),
    ]));
    setMain("Ariza yuborish", function () {
      mainBusy(true);
      api("/api/services/apply", { json: { cat: st.cats[0] || "", cats: st.cats, name: st.name, region: st.region, district: st.district, address: st.address, phone: st.phone, hours: st.hours, map_url: st.map, note: st.note } }).then(function (r) {
        mainBusy(false);
        if (!r.ok) return toast(r.error || "Xatolik");
        haptic("success"); setMain(null); app.innerHTML = "";
        app.appendChild(messageScreen("Ariza yuborildi ✅", "Admin tekshirgach, xizmatingiz katalogda chiqadi va bot sizga xabar beradi." + (reg && reg.cabinet ? " Keyin «Mening xizmatim» bo'limida narxlar, ish vaqti va rasmni o'zingiz to'ldirasiz." : ""), [h("button", { type: "button", class: "btn", text: "Xizmatlarga qaytish", onclick: function () { replaceTo("/services"); } })]));
      });
    });
  }

  // 🏪 Mening xizmatlarim
  function screenSvcMine() {
    app.appendChild(skeleton());
    api("/api/svc/mine").then(function (r) {
      app.innerHTML = "";
      if (!r.ok || !r.on) return app.appendChild(messageScreen("Kabinet", "Xizmat egasi kabineti vaqtincha o'chirilgan."));
      if (r.items.length === 1) return replaceTo("/svc-cab/" + r.items[0].id);
      app.appendChild(h("h1", { class: "page", text: "Mening xizmatlarim" }));
      if (!r.items.length) return app.appendChild(emptyState("Hali xizmatingiz yo'q", "Avto biznesingizni katalogga qo'shing — tasdiqlangach shu yerda kabinet ochiladi.", "➕ Xizmatimni qo'shish", function () { go("/svc-add"); }, "building"));
      app.appendChild(h("div", { class: "list" }, r.items.map(function (it) {
        return listItem({ icon: "building", color: it.status === "active" ? "#34c759" : "#ff9500", title: it.name, sub: it.status === "pending" ? "⏳ Admin tekshiruvida" : it.status === "paused" ? "⏸ To'xtatilgan" : it.billing.active ? (it.billing.free ? "🆓 Bepul" : "💳 " + svcDate(it.billing.until) + " gacha") : "⛔️ Tarif tugagan", onclick: function () { go("/svc-cab/" + it.id); } });
      })));
    });
  }

  // 🏪 Xizmat egasi kabineti
  function screenSvcCab(m, query) {
    var id = Number(m[1]), tab = (query && query.get("tab")) || "home", data = null, payCode = null, payPct = 0, payMonths = 1;
    var root = h("div"); app.appendChild(root);
    function post(body) { return api("/api/svc/cab/" + id, { json: body }); }
    function load() { return api("/api/svc/cab/" + id).then(function (r) { data = r; draw(); }); }
    root.appendChild(skeleton());
    load();
    function draw() {
      root.innerHTML = ""; setMain(null);
      if (!data.ok) return root.appendChild(messageScreen("Kabinet", data.error || ""));
      var it = data.item, b = data.billing;
      root.appendChild(h("h1", { class: "page", style: "margin-bottom:2px", text: it.name }));
      root.appendChild(h("p", { class: "page-sub", text: it.catEmoji + " " + it.catName + " · " + placeText(it.region, it.district) }));
      if (it.status === "pending") root.appendChild(h("div", { class: "sc-alert", text: "⏳ Arizangiz admin tekshiruvida. Hozirdan narxlar va profilni to'ldirib qo'ying — tasdiqlangach darhol ko'rinadi." }));
      else if (it.status === "paused") root.appendChild(h("div", { class: "sc-alert red", text: "⏸ Xizmatingiz admin tomonidan vaqtincha to'xtatilgan." }));
      else if (!data.visible) root.appendChild(h("div", { class: "sc-alert red" }, ["⛔️ Tarif muddati tugagan — mijozlar sizni ko'rmayapti. ", h("button", { type: "button", class: "link", text: "To'lash →", onclick: function () { tab = "tarif"; draw(); } })]));
      var tabs = [["home", "Bosh"], ["prices", "Narxlar"]].concat(data.book ? [["book", it.kind === "slot" ? "Bron" : "So'rov"]] : [], [["profile", "Profil"], ["tarif", "Tarif"]]);
      if (tab === "book" && !data.book) tab = "home";
      root.appendChild(h("div", { class: "seg", role: "tablist" }, tabs.map(function (t) {
        return h("button", { type: "button", role: "tab", "aria-selected": tab === t[0] ? "true" : "false", text: t[1], onclick: function () { tab = t[0]; draw(); } });
      })));
      var body = h("div"); root.appendChild(body);
      ({ home: drawHome, prices: drawPrices, book: drawBook, profile: drawProfile, tarif: drawTarif })[tab](body, it, b);
    }
    // 📅 Egasi: bronlar / so'rovlar va jadval sozlamalari
    function drawBook(box, it) {
      var day = null;
      var inner = h("div"); box.appendChild(inner);
      function loadB(d) {
        inner.innerHTML = ""; inner.appendChild(skeleton());
        api("/api/svc/cab/" + id + "/book" + (d ? "?day=" + d : "")).then(function (r) {
          inner.innerHTML = "";
          if (!r.ok) return inner.appendChild(h("div", { class: "sc-alert red", text: r.error || "Yuklab bo'lmadi" }));
          day = r.day;
          if (!r.cfg.on) inner.appendChild(h("div", { class: "sc-alert", text: "⏸ Onlayn bron o'chiq — mijozlar faqat qo'ng'iroq qiladi. Pastdagi sozlamalarda yoqing." }));
          if (r.kind === "slot") {
            inner.appendChild(h("div", { class: "sc-days" }, r.days.map(function (x) {
              return h("button", { type: "button", class: "sc-day" + (x.open ? "" : " off"), "aria-pressed": x.day === r.day ? "true" : "false", onclick: function () { loadB(x.day); } }, [h("small", { text: x.wd }), h("b", { text: String(x.d) }), x.n ? h("i", { text: String(x.n) }) : null]);
            })));
            inner.appendChild(h("div", { class: "sc-tags", style: "margin:0 2px 10px" }, [h("span", { class: "sc-st q", text: r.items.filter(function (b) { return b.status === "ok"; }).length + " bron" }), h("span", { class: "sc-st on", text: r.free.length + " bo'sh vaqt" }), r.pending ? h("span", { class: "sc-tag gold", text: r.pending + " javob kutmoqda" }) : null]));
          } else inner.appendChild(h("p", { class: "help", style: "margin:0 2px 10px", text: (r.kind === "now" ? "🆘 Chaqiruvlar" : "❓ So'rovlar") + " · oxirgi 14 kun" + (r.pending ? " · " + r.pending + " ta javob kutmoqda" : "") }));
          if (!r.items.length) inner.appendChild(h("p", { class: "help", style: "padding:6px 2px 12px", text: r.kind === "slot" ? "Bu kunga bron yo'q." : "Hali so'rov kelmagan." }));
          r.items.forEach(function (b) {
            var S = BK_ST[b.status] || [b.status, "gray"];
            var act = function (d, t, cls, extra) { return h("button", { type: "button", class: "ap-mini" + (cls ? " " + cls : ""), text: t, onclick: function () { post(Object.assign({ action: "bk", bid: b.id, do: d }, extra || {})).then(function (x) { toast(x.ok ? "✅ Mijozga xabar yuborildi" : x.error); if (x.ok) haptic("success"); loadB(day); }); } }); };
            var altBtn = h("button", { type: "button", class: "ap-mini", text: "🕐 Boshqa vaqt", onclick: function () {
              if (!r.free.length) return toast("Bu kunda bo'sh vaqt yo'q — boshqa kunni oching");
              openSheet("Boshqa vaqt taklif qilish", [h("p", { class: "help", text: r.day.split("-").reverse().slice(0, 2).join(".") + " — bo'sh vaqtlar. Mijoz rozi bo'lsa, bron shu vaqtga o'tadi." }),
                h("div", { class: "sc-slots" }, r.free.map(function (t) { return h("button", { type: "button", class: "sc-slot", text: t, onclick: function () { closeSheet(); post({ action: "bk", bid: b.id, do: "alt", day: r.day, time: t }).then(function (x) { toast(x.ok ? "✅ Taklif yuborildi" : x.error); loadB(day); }); } }); }))]);
            } });
            inner.appendChild(h("div", { class: "sc-bk" + (b.status === "pending" ? " new" : "") }, [
              h("div", { class: "sc-bk-h" }, [h("b", { text: (r.kind === "slot" ? (b.status === "alt" && b.altDay === r.day ? b.altTime : b.time) + " · " : "") + (b.name || "Mijoz") }), h("span", { class: "sc-bs " + S[1], text: S[0] })]),
              r.kind === "now" ? h("div", { class: "sc-bk-w", text: "📍 " + b.addrFrom + (b.addrTo ? " → " + b.addrTo : "") }) : null,
              b.items.length ? h("div", { class: "sc-bk-i", text: b.items.map(function (i) { return i.n; }).join(", ") + " · " + (b.from ? "~" : "") + som(b.total) + (b.car ? " · 🚗 " + ({ car: "Yengil", suv: "Krossover", van: "Minivan", truck: "Yuk" }[b.car] || "") : "") }) : null,
              b.note ? h("div", { class: "sc-bk-i", text: "💬 " + b.note }) : null,
              b.status === "alt" ? h("div", { class: "sc-bk-i", text: "Taklif: " + b.altDay.split("-").reverse().slice(0, 2).join(".") + " · " + b.altTime + " — mijoz javobi kutilmoqda" }) : null,
              h("div", { class: "svc-a" }, [
                b.status === "pending" ? act("ok", r.kind === "slot" ? "✅ Qabul" : r.kind === "now" ? "✅ Boraman" : "✅ Bor") : null,
                b.status === "pending" ? act("no", r.kind === "slot" ? "❌ Rad" : r.kind === "now" ? "❌ Band" : "❌ Yo'q", "danger") : null,
                b.status === "pending" && r.kind === "slot" ? altBtn : null,
                b.status === "ok" && r.kind === "slot" ? act("done", "✔️ Keldi") : null,
                b.status === "ok" && r.kind === "slot" ? act("noshow", "Kelmadi") : null,
                h("a", { class: "ap-mini", href: svcTel(b.phone), text: "📞 " + b.phone }),
              ]),
            ]));
          });
          // ⚙️ Sozlamalar
          var c = r.cfg, cs = { on: c.on, days: c.days.slice(), from: c.from, to: c.to, step: String(c.step), cap: String(c.cap), lunch: c.lunch, ahead: String(c.ahead) };
          var sBox = h("div", { class: "group" });
          sBox.appendChild(h("div", { class: "field" }, [switchRow(cs, "on", r.kind === "slot" ? "Onlayn bron qabul qilish" : "Onlayn so'rov qabul qilish", "O'chirsangiz — faqat qo'ng'iroq tugmasi qoladi")]));
          if (r.kind === "slot") {
            var dayChips = chipGroup(null, function () { return ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"].map(function (n, i) { return { id: i + 1, name: n }; }); }, function (x) { return cs.days.indexOf(x.id) >= 0; }, function (x) { var k = cs.days.indexOf(x.id); if (k >= 0) cs.days.splice(k, 1); else cs.days.push(x.id); });
            sBox.appendChild(field({}, "bdays", "Ish kunlari", dayChips));
            sBox.appendChild(h("div", { class: "field sc-2" }, [h("label", null, [h("span", { class: "label", text: "Ochiladi" }), textInput(cs, "from", { type: "time" })]), h("label", null, [h("span", { class: "label", text: "Yopiladi" }), textInput(cs, "to", { type: "time" })])]));
            sBox.appendChild(field({}, "lunch", "Tushlik (ixtiyoriy)", textInput(cs, "lunch", { maxlength: "11", placeholder: "13:00-14:00" })));
            sBox.appendChild(field({}, "step", "Vaqt oralig'i", chipGroup(null, function () { return [15, 20, 30, 45, 60, 90, 120].map(function (n) { return { id: String(n), name: n < 60 ? n + " daq" : n / 60 + " soat" }; }); }, function (x) { return cs.step === x.id; }, function (x) { cs.step = x.id; }), "Har bir xizmatning davomiyligini «Narxlar» bo'limida yozsangiz, bron shuncha vaqtni egallaydi."));
            sBox.appendChild(field({}, "cap", "Bir vaqtda nechta mashina (boks, usta soni)", textInput(cs, "cap", { inputmode: "numeric", maxlength: "2" })));
            sBox.appendChild(field({}, "ahead", "Necha kun oldin bron qilish mumkin", textInput(cs, "ahead", { inputmode: "numeric", maxlength: "2" })));
          }
          inner.appendChild(h("p", { class: "group-title", text: "⚙️ Sozlamalar" }));
          inner.appendChild(sBox);
          inner.appendChild(h("div", { class: "actions" }, [h("button", { type: "button", class: "btn secondary", text: "Sozlamalarni saqlash", onclick: function () {
            post({ action: "book_cfg", on: cs.on, days: cs.days, from: cs.from, to: cs.to, step: cs.step, cap: cs.cap, lunch: cs.lunch, ahead: cs.ahead }).then(function (x) { toast(x.ok ? "✅ Saqlandi" : x.error); if (x.ok) loadB(day); });
          } })]));
        });
      }
      loadB(null);
    }
    function drawHome(box, it, b) {
      var st = { open: it.open };
      box.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [switchRow(st, "open", st.open ? "🟢 Hozir ochiq" : "🔴 Hozir yopiq", it.hours ? "Ish vaqti: " + it.hours : "Mijozlar ro'yxatda holatingizni ko'radi", function (v) {
        post({ action: "open", value: v }).then(function (r) { if (!r.ok) return toast(r.error); it.open = v; haptic("success"); draw(); });
      })])]));
      // 🚗 Jonli navbat
      var q = it.queue;
      var qBox = h("div", { class: "sc-q" });
      function setQ(v) { post({ action: "queue", value: v }).then(function (r) { if (!r.ok) return toast(r.error); it.queue = r.queue; q = r.queue; haptic("select"); drawQ(); }); }
      function drawQ() {
        qBox.innerHTML = "";
        qBox.appendChild(h("div", { class: "sc-q-h" }, [h("b", { text: "Jonli navbat" }), q >= 0 ? h("button", { type: "button", class: "link", text: "Yashirish", onclick: function () { setQ(-1); } }) : null]));
        if (q < 0) {
          qBox.appendChild(h("p", { class: "help", style: "margin:4px 0 10px", text: "Moyka, shinomontaj va servislar uchun: mijozlar hozir nechta mashina kutayotganini ko'radi." }));
          qBox.appendChild(h("button", { type: "button", class: "btn secondary", text: "Navbatni ko'rsatish", onclick: function () { setQ(0); } }));
          return;
        }
        qBox.appendChild(h("div", { class: "sc-q-row" }, [
          h("button", { type: "button", class: "sc-q-b", "aria-label": "Kamaytirish", text: "−", disabled: q <= 0, onclick: function () { setQ(q - 1); } }),
          h("span", { class: "sc-q-n" }, [h("b", { text: String(q) }), h("small", { text: q ? "mashina kutmoqda" : "navbat yo'q" })]),
          h("button", { type: "button", class: "sc-q-b plus", "aria-label": "Ko'paytirish", text: "+", onclick: function () { setQ(q + 1); } }),
        ]));
      }
      drawQ();
      box.appendChild(qBox);
      var tile = function (v, t) { return h("div", { class: "stat" }, [h("b", { text: v }), h("span", { text: t })]); };
      box.appendChild(h("div", { class: "stat-row stat-4", style: "margin-top:12px" }, [
        tile(fmtNum(it.views) || "0", "sahifa ko'rildi"), tile(String(it.calls || 0), "qo'ng'iroq bosildi"),
        tile(String(data.items.filter(function (x) { return !x.hidden; }).length), "narx ro'yxatda"),
        tile(b.free ? "Bepul" : b.daysLeft != null && b.daysLeft > 0 ? b.daysLeft + " kun" : "Tugagan", b.free ? "tarif" : "tarif qoldi"),
      ]));
      var tips = [];
      if (!data.items.length) tips.push(["💰 Narxlarni kiriting — narxi ko'rsatilgan xizmatlarga ko'proq qo'ng'iroq qilishadi.", "prices"]);
      if (!it.photo) tips.push(["🖼 Rasm qo'shing — rasmli xizmatlar ro'yxatda ko'zga tashlanadi.", "profile"]);
      if (!it.hours) tips.push(["🕘 Ish vaqtini yozing.", "profile"]);
      tips.forEach(function (t) { box.appendChild(h("button", { type: "button", class: "sc-tip", text: t[0], onclick: function () { tab = t[1]; draw(); } })); });
      // 🔗 Shaxsiy havola: reklama postlariga qo'yiladi — bosgan odamga shu xizmat sahifasi ochiladi
      if (it.link) {
        var shareText = it.name + (it.district || it.region ? " — " + placeText(it.region, it.district) : "") + ". Narxlar va onlayn bron 👇";
        box.appendChild(h("p", { class: "group-title", text: "🔗 Xizmatingiz havolasi" }));
        box.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [
          h("p", { class: "help", style: "margin:0 0 8px", text: "Telegram kanalingiz, Instagram, guruhlardagi reklama postlaringizga qo'ying. Bosgan odamga to'g'ridan-to'g'ri sizning sahifangiz ochiladi: narxlar, joy band qilish, qo'ng'iroq." }),
          h("div", { class: "copy-box" }, [h("code", { text: it.link }), h("button", { type: "button", text: "Nusxa", onclick: function () { copyText(it.link, "Havola nusxalandi"); } })]),
          h("div", { class: "svc-a" }, [h("button", { type: "button", class: "btn", onclick: function () { openLink("https://t.me/share/url?url=" + encodeURIComponent(it.link) + "&text=" + encodeURIComponent(shareText)); } }, [icon("share"), "Ulashish"])]),
          it.status !== "active" || !data.visible ? h("p", { class: "help", text: "⚠️ Havola xizmatingiz tasdiqlangach va faol bo'lganda mijozlarga ochiladi." }) : null,
        ])]));
      }
      box.appendChild(h("div", { class: "actions" }, [h("button", { type: "button", class: "btn ghost", text: "👁 Mijozlar qanday ko'radi", onclick: function () { go("/svc-item/" + id); } })]));
    }
    function drawPrices(box) {
      var items = data.items;
      box.appendChild(h("p", { class: "help", style: "margin:0 2px 10px", text: "Xizmat yoki mahsulotlaringiz va narxlari. Narxni bo'sh qoldirsangiz — «kelishiladi» deb chiqadi." }));
      var list = h("div", { class: "sc-prices edit" });
      items.forEach(function (x, i) {
        list.appendChild(h("div", { class: "sc-pr" + (x.hidden ? " hid" : ""), role: "button", tabindex: "0", onclick: function () { editItem(x); } }, [
          h("span", null, [h("b", { text: x.name }), h("small", { text: [x.sub, x.hidden ? "yashirilgan" : ""].filter(Boolean).join(" · ") })]),
          h("span", { class: "v", text: x.prices ? fmtNum(Math.min.apply(null, Object.values(x.prices))) + "–" + fmtNum(Math.max.apply(null, Object.values(x.prices))) : x.price ? fmtNum(x.price) + (x.from ? " dan" : "") : "—" }),
          h("span", { class: "sc-mv" }, [
            h("button", { type: "button", "aria-label": "Yuqoriga", text: "↑", disabled: i === 0, onclick: function (e) { e.stopPropagation(); post({ action: "item_move", id: x.id, dir: -1 }).then(load); } }),
            h("button", { type: "button", "aria-label": "Pastga", text: "↓", disabled: i === items.length - 1, onclick: function (e) { e.stopPropagation(); post({ action: "item_move", id: x.id, dir: 1 }).then(load); } }),
          ]),
        ]));
      });
      if (!items.length) list.appendChild(h("p", { class: "help", style: "padding:14px", text: "Hali narx qo'shilmagan." }));
      box.appendChild(list);
      box.appendChild(h("div", { class: "actions" }, [h("button", { type: "button", class: "btn secondary", text: "＋ Xizmat / mahsulot qo'shish", onclick: function () { editItem(null); } })]));
      if (items.some(function (x) { return x.price > 0; })) {
        box.appendChild(h("p", { class: "group-title", text: "⚡ Tez o'zgartirish" }));
        box.appendChild(h("p", { class: "help", style: "margin:-4px 2px 8px", text: "Barcha narxlarni bir yo'la oshirish yoki tushirish (1 000 so'mgacha yaxlitlanadi)." }));
        box.appendChild(h("div", { class: "chips" }, [-10, -5, 5, 10].map(function (p) {
          return h("button", { type: "button", class: "chip", text: (p > 0 ? "+" : "−") + Math.abs(p) + "%", onclick: function () {
            confirmBox("Barcha narxlar " + (p > 0 ? "+" : "−") + Math.abs(p) + "% o'zgarsinmi?", function () { post({ action: "pct", value: p }).then(function (r) { if (!r.ok) return toast(r.error); toast("✅ Narxlar yangilandi"); load(); }); });
          } });
        })));
      }
    }
    function editItem(x) {
      var st = x ? { name: x.name, sub: x.sub, price: x.price ? fmtNum(x.price) : "", from: x.from, hidden: x.hidden, dur: x.dur ? String(x.dur) : "", byCar: !!x.prices } : { name: "", sub: "", price: "", from: false, hidden: false, dur: "", byCar: false };
      var refs = {}, cars = data.book && data.book.cars, cp = {};
      (cars || []).forEach(function (c) { cp[c.id] = x && x.prices && x.prices[c.id] ? fmtNum(x.prices[c.id]) : ""; });
      var money = function (obj, key, ph) { var el = textInput(obj, key, { inputmode: "numeric", maxlength: "13", placeholder: ph || "Masalan: 70 000" }); el.addEventListener("input", function () { var v = fmtNum(el.value); el.value = v; obj[key] = v; }); return el; };
      var pr = money(st, "price");
      var carBox = h("div");
      function drawCars() {
        carBox.innerHTML = "";
        if (!cars) return;
        carBox.appendChild(h("div", { class: "field" }, [switchRow(st, "byCar", "🚗 Mashina turiga qarab narx", "Yengil, krossover, minivan, yuk — alohida", drawCars)]));
        if (st.byCar) carBox.appendChild(h("div", { class: "field sc-cars" }, cars.map(function (c) { return h("label", null, [h("span", { class: "label", text: c.name }), money(cp, c.id, "so'm")]); })));
        pf.hidden = !!st.byCar;
      }
      var pf;
      openSheet(x ? "Tahrirlash" : "Yangi xizmat / mahsulot", [
        h("div", { class: "group" }, [
          field(refs, "name", "Nomi", textInput(st, "name", { maxlength: "80", placeholder: "Masalan: Kompleks yuvish" })),
          field(refs, "sub", "Izoh (ixtiyoriy)", textInput(st, "sub", { maxlength: "120", placeholder: "kuzov + salon · 40 daqiqa" })),
          (pf = field(refs, "price", "Narx, so'm", pr)),
          carBox,
          data.item.kind === "slot" && data.book ? field(refs, "dur", "Davomiyligi, daqiqa (bron uchun)", textInput(st, "dur", { inputmode: "numeric", maxlength: "3", placeholder: "Masalan: 40" })) : null,
          h("div", { class: "field" }, [switchRow(st, "from", "«…dan» deb ko'rsatish", "Narx mashinaga qarab o'zgarsa")]),
          h("div", { class: "field" }, [switchRow(st, "hidden", "Vaqtincha yashirish", "Mijozlar ko'rmaydi, o'chmaydi")]),
        ]),
        h("div", { class: "actions" }, [
          h("button", { type: "button", class: "btn", text: "Saqlash", onclick: function () {
            var prices = null; if (cars && st.byCar) { prices = {}; cars.forEach(function (c) { prices[c.id] = digits(cp[c.id]); }); }
            post({ action: "item", item: { id: x ? x.id : null, name: st.name, sub: st.sub, price: st.byCar ? "" : digits(st.price), prices: prices, dur: digits(st.dur), from: st.from, hidden: st.hidden } }).then(function (r) { if (!r.ok) return toast(r.error); closeSheet(); haptic("success"); load(); });
          } }),
          x ? h("button", { type: "button", class: "btn ghost danger", text: "O'chirish", onclick: function () { confirmBox("«" + x.name + "» o'chirilsinmi?", function () { post({ action: "item_del", id: x.id }).then(function () { closeSheet(); load(); }); }); } }) : null,
        ]),
      ]);
      drawCars();
    }
    function drawProfile(box, it) {
      var st = { name: it.name, phone: it.phone, region: it.region, district: it.district || "", address: it.address || "", hours: it.hours || "", map: it.map || "", note: it.note || "", about: it.about || "", cats: (it.cats || [it.cat]).slice() }, refs = {};
      var photo = { url: it.photo, token: null, remove: false, status: null };
      var phBox = h("div", { class: "photos" });
      var input = h("input", { type: "file", accept: "image/*", class: "file-input", "aria-label": "Rasm" });
      input.addEventListener("change", function () {
        var f = input.files[0]; input.value = ""; if (!f) return;
        photo = { url: URL.createObjectURL(f), token: null, remove: false, status: "uploading" }; drawPh();
        compressImage(f).then(function (bl) { return upload("photo", bl); }).then(function (r) {
          if (r.ok) { photo.token = r.token; photo.status = null; } else { photo.status = "error"; toast(r.error || "Yuklanmadi"); }
          drawPh();
        });
      });
      function drawPh() {
        phBox.innerHTML = "";
        if (photo.url) phBox.appendChild(h("div", { class: "thumb" }, [h("img", { src: photo.url, alt: "Rasm" }),
          photo.status === "uploading" ? h("div", { class: "veil" }, ["Yuklanmoqda"]) : photo.status === "error" ? h("div", { class: "veil" }, ["Yuklanmadi"]) : null,
          h("button", { type: "button", class: "remove", "aria-label": "Rasmni olib tashlash", text: "×", onclick: function () { photo = { url: null, token: null, remove: true }; drawPh(); } })]));
        else phBox.appendChild(h("button", { type: "button", class: "add-tile", onclick: function () { input.click(); } }, [h("b", { text: "+" }), "Asosiy rasm"]));
      }
      drawPh();
      var dist = districtField(st, "Tuman tanlang (ixtiyoriy)");
      box.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [h("span", { class: "label", text: "Rasm (bino, ish joyi)" }), phBox, input])]));
      box.appendChild(h("div", { class: "group", style: "margin-top:12px" }, [
        field(refs, "name", "Nomi", textInput(st, "name", { maxlength: "80" })),
        field(refs, "cats", "Xizmat turlari", h("div", null, [chipGroup(null, function () { return (it.allCats || []).map(function (c) { return { id: c.id, name: c.emoji + " " + c.name + (c.id === it.cat ? " · asosiy" : "") }; }); },
          function (x) { return st.cats.indexOf(x.id) >= 0; },
          function (x) {
            if (x.id === it.cat) { toast("Asosiy turni o'zgartirish — admin orqali"); return; }
            var k = st.cats.indexOf(x.id);
            if (k >= 0) st.cats.splice(k, 1); else if (st.cats.length >= 5) { toast("Ko'pi bilan 5 ta tur"); return; } else st.cats.push(x.id);
          }), h("p", { class: "help", style: "margin:6px 2px 0", text: "Mijozlar sizni tanlangan har bir tur bo'limida topadi." })])),
        field(refs, "phone", "Telefon", textInput(st, "phone", { type: "tel", inputmode: "tel", maxlength: "40" })),
        field(refs, "hours", "Ish vaqti", textInput(st, "hours", { maxlength: "60", placeholder: "08:00–20:00, yakshanba dam" })),
        field(refs, "region", "Viloyat", selectBox(st, "region", (catalog.options && catalog.options.regions) || [], "Tanlang", function () { st.district = ""; dist.refresh(); })),
        dist.el,
        field(refs, "address", "Manzil", textInput(st, "address", { maxlength: "160", placeholder: "Ko'cha, uy, mo'ljal" })),
        field(refs, "map", "Xarita havolasi", textInput(st, "map", { maxlength: "300", placeholder: "Google yoki Yandex xarita" })),
        field(refs, "note", "Qisqa tavsif (ro'yxatda ko'rinadi)", textInput(st, "note", { maxlength: "300", placeholder: "Chevrolet bo'yicha mutaxassis" })),
        field(refs, "about", "Batafsil (xizmat sahifasida)", textArea(st, "about", { maxlength: "600", rows: "4", placeholder: "Nimalar qilasiz, qanday kafolat berasiz, qulayliklar (kutish zali, Wi-Fi…)" })),
      ]));
      setMain("Saqlash", function () {
        if (photo.status === "uploading") return toast("Rasm yuklanmoqda…");
        mainBusy(true);
        post({ action: "profile", cats: st.cats, name: st.name, phone: st.phone, hours: st.hours, region: st.region, district: st.district, address: st.address, map_url: st.map, note: st.note, about: st.about, photoToken: photo.token || null, removePhoto: photo.remove }).then(function (r) {
          mainBusy(false);
          if (!r.ok) return toast(r.error || "Xatolik");
          haptic("success"); toast("✅ Saqlandi"); load();
        });
      });
    }
    function drawTarif(box, it, b) {
      if (b.free) {
        box.appendChild(h("div", { class: "sc-free big" }, [h("b", { text: "🆓 Joylashtirish bepul" }), h("span", { text: b.feeMode === "free" ? "Admin sizga alohida bepul tarif bergan." : "Hozir barcha xizmatlar uchun bepul." }), b.note ? h("span", { text: "💬 " + b.note }) : null]));
        return;
      }
      var left = b.daysLeft;
      box.appendChild(h("div", { class: "sc-bill" + (b.active ? "" : " off") }, [
        h("div", { class: "row" }, [h("span", { text: "Oylik narx" }), h("b", { text: som(b.fee) })]),
        h("div", { class: "row" }, [h("span", { text: "Amal qiladi" }), h("b", { text: b.until ? svcDate(b.until) + " gacha" : "—" })]),
        h("div", { class: "row" }, [h("span", { text: "Holat" }), h("b", { text: b.active ? "✅ Faol · " + left + " kun qoldi" : "⛔️ Tugagan — ko'rinmayapti" })]),
        b.note ? h("p", { class: "help", text: "💬 " + b.note }) : null,
      ]));
      if (data.pendingPay) {
        box.appendChild(h("div", { class: "sc-alert", text: "⏳ " + data.pendingPay.months + " oylik to'lovingiz (" + som(data.pendingPay.amount) + ") admin tekshiruvida. Tasdiqlangach bot xabar beradi." }));
        return;
      }
      box.appendChild(h("p", { class: "group-title", text: "Uzaytirish" }));
      var opts = h("div", { class: "sc-opts" });
      function drawOpts() {
        opts.innerHTML = "";
        b.options.forEach(function (o) {
          var amount = o.amount, pct = o.pct;
          if (payPct) { pct = Math.min(95, o.pct + payPct); amount = Math.round(b.fee * o.months * (100 - pct) / 100 / 1000) * 1000; }
          opts.appendChild(h("button", { type: "button", class: "sc-opt", "aria-pressed": payMonths === o.months ? "true" : "false", onclick: function () { payMonths = o.months; haptic("select"); drawOpts(); } }, [
            h("b", { text: o.months + " oy" }), h("span", { text: fmtNum(amount) }), pct ? h("small", { text: "−" + pct + "%" }) : null,
          ]));
        });
      }
      drawOpts(); box.appendChild(opts);
      var cst = { code: payCode || "" };
      box.appendChild(h("div", { class: "sc-code" }, [textInput(cst, "code", { maxlength: "24", placeholder: "Aksiya kodi (bo'lsa)", autocapitalize: "characters" }),
        h("button", { type: "button", class: "btn secondary", text: "Qo'llash", onclick: function () {
          post({ action: "code", code: cst.code }).then(function (r) {
            if (!r.ok) return toast(r.error);
            if (r.applied) { haptic("success"); toast("🎉 +" + r.months + " oy bepul qo'shildi"); return load(); }
            payCode = r.code; payPct = r.pct; toast("✅ Qo'shimcha −" + r.pct + "% chegirma"); draw();
          });
        } })]));
      if (b.card) {
        box.appendChild(h("p", { class: "group-title", text: "To'lov" }));
        box.appendChild(h("div", { class: "copy-box" }, [h("code", { text: b.card.number }), h("button", { type: "button", text: "Nusxa", onclick: function () { copyText(String(b.card.number).replace(/\s/g, ""), "Karta raqami nusxalandi"); } })]));
        if (b.card.name) box.appendChild(h("p", { class: "help", text: "Karta egasi: " + b.card.name }));
        box.appendChild(h("p", { class: "help", text: "Tanlangan summani kartaga o'tkazing va «To'lov qildim» ni bosing. Admin tekshirib tasdiqlaydi — muddat avtomatik uzayadi." }));
      }
      setMain("✅ To'lov qildim", function () {
        confirmBox(payMonths + " oylik to'lovni kartaga o'tkazdingizmi?", function () {
          mainBusy(true);
          post({ action: "pay", months: payMonths, code: payCode }).then(function (r) {
            mainBusy(false);
            if (!r.ok) return toast(r.error);
            haptic("success"); toast("✅ Adminga yuborildi"); load();
          });
        });
      });
    }
  }
  // 🏢 Avtosalon kabineti
  function screenCabinet() {
    app.appendChild(skeleton());
    Promise.all([api("/api/cabinet"), api("/api/my/ads")]).then(function (res) {
      var c = res[0], my = res[1];
      app.innerHTML = "";
      if (!c.ok) return app.appendChild(messageScreen("Kabinet", c.error || ""));
      var K = c.kpi;
      app.appendChild(h("h1", { class: "page", text: "🏢 " + (c.name || "Avtosalon") }));
      app.appendChild(h("p", { class: "page-sub", text: c.paused ? "⏸ Salon vaqtincha to'xtatilgan" : "Avtosalon kabineti · oxirgi 30 kun" }));
      var tile = function (v, t) { return h("div", { class: "stat" }, [h("b", { text: v }), h("span", { text: t })]); };
      app.appendChild(h("div", { class: "stat-row stat-4" }, [tile(String(K.active), "faol e'lon"), tile(fmtNum(K.views), "ko'rish"), tile(String(K.contacts), "qo'ng'iroq"), tile(String(K.saves), "saqlagan")]));
      app.appendChild(h("div", { class: "stat-row stat-4", style: "margin-top:8px" }, [tile(String(K.sold30), "sotildi (30 kun)"), tile(K.sellDays != null ? K.sellDays + " kun" : "—", "o'rtacha sotilish"), tile(String(K.offers30), "narx taklifi"), tile(String(K.quickOffers30), "tez sotishga taklif")]));
      var items = (my.items || []).filter(function (a) { return a.status === "active"; });
      var sel = {};
      var bar = h("div", { class: "cab-bar" });
      function drawBar() {
        var n = Object.keys(sel).length; bar.innerHTML = "";
        bar.appendChild(h("b", { text: n ? n + " ta tanlandi" : "E'lonlarni belgilang" }));
        if (!n) return;
        var act = function (action, value, label) { return h("button", { type: "button", class: "chip", text: label, onclick: function () {
          confirmBox(n + " ta e'lon: " + label + "?", function () {
            toast("⏳ Bajarilmoqda...");
            api("/api/cabinet/bulk", { json: { ids: Object.keys(sel).map(Number), action: action, value: value } }).then(function (r) {
              if (!r.ok) return toast(r.error || "Xatolik");
              toast("✅ " + r.done + " ta bajarildi" + (r.errors && r.errors.length ? " · " + r.errors.length + " ta xato" : "")); haptic("success"); go("/cabinet");
            });
          });
        } }); };
        bar.appendChild(h("div", { class: "chips" }, [act("price_pct", 3, "📉 −3%"), act("price_pct", 5, "📉 −5%"), act("price_pct", 10, "📉 −10%"), act("sold", 0, "💰 Sotildi"), act("rent_free", 0, "🟢 Bo'sh"), act("rent_busy", 0, "🔴 Band")]));
      }
      drawBar();
      app.appendChild(h("p", { class: "group-title", text: "E'lonlar (" + items.length + ")" }));
      app.appendChild(bar);
      var tbl = h("div", { class: "cab-list" });
      items.forEach(function (it) {
        var st = it.stats || {};
        var cb = h("input", { type: "checkbox", "aria-label": "Tanlash: " + it.title });
        cb.addEventListener("change", function () { if (cb.checked) sel[it.id] = 1; else delete sel[it.id]; drawBar(); });
        tbl.appendChild(h("label", { class: "cab-row" }, [cb,
          it.photo ? h("img", { src: it.photo, alt: "" }) : h("span", { class: "noimg" }),
          h("span", { class: "cab-b" }, [h("b", { text: it.title + (it.year ? ", " + it.year : "") }), h("span", { class: "p", text: adPrice(it) + (it.rent ? " · " + it.rent.statusText : "") }),
            h("span", { class: "cab-s", text: "👁 " + fmtNum(st.views || 0) + " · 📞 " + (st.contacts || 0) + " · ❤️ " + (st.saves || 0) + (st.offers ? " · 💬 " + st.offers : "") })]),
          h("button", { type: "button", class: "icon-btn", "aria-label": "Boshqarish", onclick: function (e) { e.preventDefault(); go("/my/ad/" + it.id); } }, [icon("chev")]),
        ]));
      });
      if (!items.length) tbl.appendChild(h("p", { class: "help", text: "Faol e'lon yo'q." }));
      app.appendChild(tbl);
      app.appendChild(h("p", { class: "help", style: "margin-top:12px", text: "Narx tushirilganda kanaldagi postlar yangilanadi va e'lonni saqlaganlarga xabar boradi. «Sotildi» — admin tasdig'idan keyin." }));
    });
  }
  // 🖥 Admin: xizmatlar katalogi
  function screenAdminServices() {
    var box = h("div"); app.appendChild(box);
    var openFee = null;
    function svcAdm(body) { return api("/api/admin/services", { json: body }); }
    function load() {
      box.innerHTML = ""; box.appendChild(skeleton());
      api("/api/admin/services").then(function (r) {
        box.innerHTML = "";
        if (!r || !r.ok) return box.appendChild(messageScreen("Xizmatlar", (r && r.error) || "Yuklab bo'lmadi"));
        box.appendChild(h("h1", { class: "page", text: "🛠 Avto xizmatlar" }));
        box.appendChild(h("p", { class: "page-sub", text: "Arizalarni tasdiqlang yoki o'zingiz qo'shing. ⭐️ Hamkorlar ro'yxat tepasida turadi. «🔍 Tekshirilgan mashina» belgisi: botda /tekshirildi ID Servis nomi" }));
        box.appendChild(h("div", { class: "list" }, [listItem({ icon: "tag", color: "#5856d6", title: "💳 Ro'yxatdan o'tish narxi", sub: "Bepul / pullik, tur bo'yicha narx, aksiya kodlari", onclick: function () { go("/admin/svc-pricing"); } })]));
        var cats = r.cats || [], catName = function (id) { var c = cats.find(function (x) { return x.id === id; }); return c ? c.emoji + " " + c.name : id; };
        var pend = r.items.filter(function (x) { return x.status === "pending"; }), act = r.items.filter(function (x) { return x.status !== "pending"; });
        function billTxt(b, st) {
          if (st === "paused") return "⏸ To'xtatilgan";
          if (b.free) return b.feeMode === "free" ? "🆓 Bepul (alohida)" : "🆓 Bepul";
          return (b.feeMode === "custom" ? "💳 Alohida: " : "💳 ") + fmtNum(b.fee) + " so'm/oy · " + (b.active ? svcDate(b.until) + " gacha" : "⛔️ tugagan");
        }
        function feeEditor(it) {
          var st = { mode: it.billing.feeMode, custom: it.billing.feeMode === "custom" ? fmtNum(it.billing.fee) : "", months: 0, note: it.billing.note || "", uid: it.owner ? String(it.owner) : "" };
          var wrap = h("div", { class: "sc-fee" });
          function drawF() {
            wrap.innerHTML = "";
            wrap.appendChild(h("span", { class: "label", text: "Tarif" }));
            wrap.appendChild(chipGroup(null, function () { return [{ id: "auto", name: "Umumiy narx" }, { id: "free", name: "🆓 Shu xizmatga bepul" }, { id: "custom", name: "Alohida narx" }]; }, function (x) { return st.mode === x.id; }, function (x) { st.mode = x.id; drawF(); }));
            if (st.mode === "custom") { var ci = textInput(st, "custom", { inputmode: "numeric", placeholder: "so'm / oy, masalan 30 000" }); ci.addEventListener("input", function () { ci.value = fmtNum(ci.value); st.custom = ci.value; }); wrap.appendChild(ci); }
            wrap.appendChild(h("span", { class: "label", text: "Muddatni uzaytirish" }));
            wrap.appendChild(chipGroup(null, function () { return [{ id: 0, name: "O'zgarmasin" }, { id: 1, name: "+1 oy" }, { id: 3, name: "+3 oy" }, { id: 6, name: "+6 oy" }, { id: 12, name: "+12 oy" }]; }, function (x) { return st.months === x.id; }, function (x) { st.months = x.id; }));
            wrap.appendChild(textInput(st, "note", { maxlength: "120", placeholder: "Izoh egasiga (ixtiyoriy): «Birinchi 20 xizmat — hamkor»" }));
            wrap.appendChild(h("div", { class: "svc-a" }, [
              h("button", { type: "button", class: "btn", text: "Qo'llash · egaga xabar", onclick: function () { svcAdm({ id: it.id, action: "fee", fee_mode: st.mode, fee_custom: digits(st.custom), months: st.months, note: st.note }).then(function (x) { toast(x.ok ? "✅ Saqlandi" : x.error); if (x.ok) { openFee = null; load(); } }); } }),
              h("button", { type: "button", class: "btn secondary", text: "Bekor", onclick: function () { openFee = null; load(); } }),
            ]));
            wrap.appendChild(h("span", { class: "label", text: "Egasining Telegram ID" }));
            wrap.appendChild(h("div", { class: "sc-code" }, [textInput(st, "uid", { inputmode: "numeric", placeholder: "Masalan 123456789" }), h("button", { type: "button", class: "btn secondary", text: "Biriktirish", onclick: function () { svcAdm({ id: it.id, action: "owner", uid: st.uid }).then(function (x) { toast(x.ok ? "✅ Egasi biriktirildi" : x.error); }); } })]));
          }
          drawF();
          return wrap;
        }
        function row(it) {
          var a = function (action, t, cls) { return h("button", { type: "button", class: "ap-mini" + (cls ? " " + cls : ""), text: t, onclick: function () { if (action === "delete") return confirmBox("«" + it.name + "» butunlay o'chirilsinmi?", function () { svcAdm({ id: it.id, action: action }).then(function (x) { toast(x.ok ? "✅" : x.error); load(); }); }); svcAdm({ id: it.id, action: action }).then(function (x) { toast(x.ok ? "✅" : x.error); load(); }); } }); };
          return h("div", { class: "svc-card" + (it.partner ? " partner" : "") }, [
            h("div", { class: "svc-h" }, [h("b", { text: "#" + it.id + " " + it.name }), h("span", { class: "svc-pt", text: (it.cats || [it.cat]).map(catName).join(" · ") })]),
            h("div", { class: "svc-m", text: "🚩 " + placeText(it.region, it.district) + (it.address ? ", " + it.address : "") + " · 📞 " + it.phone }),
            h("div", { class: "svc-m", text: billTxt(it.billing, it.status) + " · 👁 " + (it.views || 0) + " · 📞 " + (it.calls || 0) + (it.owner ? " · 👤 " + it.owner : " · egasi yo'q") }),
            it.note ? h("p", { class: "svc-n", text: it.note }) : null,
            h("div", { class: "svc-a" }, it.status === "pending" ? [a("approve", "✅ Tasdiqlash"), a("approve_free", "🆓 Bepul tasdiqlash"), a("partner", "⭐️ Hamkor"), a("reject", "❌ Rad")]
              : [h("button", { type: "button", class: "ap-mini", text: "💳 Tarif", onclick: function () { openFee = openFee === it.id ? null : it.id; load(); } }),
                 a("partner", it.partner ? "☆ Hamkorlikdan olish" : "⭐️ Hamkor"), it.status === "paused" ? a("resume", "▶️ Qayta yoqish") : a("pause", "⏸ To'xtatish"),
                 h("button", { type: "button", class: "ap-mini", text: "👁", "aria-label": "Ko'rish", onclick: function () { go("/svc-item/" + it.id); } }),
                 it.link ? h("button", { type: "button", class: "ap-mini", text: "🔗 Havola", onclick: function () { copyText(it.link, "Havola nusxalandi: " + it.link); } }) : null, a("delete", "🗑")]),
            openFee === it.id ? feeEditor(it) : null,
          ]);
        }
        box.appendChild(h("p", { class: "group-title", text: "⏳ Arizalar (" + pend.length + ")" }));
        if (!pend.length) box.appendChild(h("p", { class: "help", text: "Yangi ariza yo'q." }));
        pend.forEach(function (x) { box.appendChild(row(x)); });
        box.appendChild(h("p", { class: "group-title", text: "✅ Katalogda (" + act.length + ")" }));
        act.forEach(function (x) { box.appendChild(row(x)); });
        box.appendChild(h("div", { class: "actions" }, [h("button", { type: "button", class: "btn", text: "➕ Xizmat qo'shish", onclick: function () { go("/svc-add"); } })]));
      });
    }
    load();
  }

  // 💳 Admin: xizmatlar ro'yxatdan o'tish narxi — bepul/pullik faqat admin hal qiladi
  function screenAdminSvcPricing() {
    var box = h("div"); app.appendChild(box);
    function load() {
      box.innerHTML = ""; box.appendChild(skeleton()); setMain(null);
      api("/api/admin/svc-pricing").then(function (r) {
        box.innerHTML = "";
        if (!r || !r.ok) return box.appendChild(messageScreen("Xizmatlar narxi", (r && r.error) || "Yuklab bo'lmadi"));
        var st = { mode: r.mode, trial: String(r.trial), d3: String(r.disc[3] || 0), d6: String(r.disc[6] || 0), d12: String(r.disc[12] || 0), prices: {} };
        r.cats.forEach(function (c) { st.prices[c.id] = c.price ? fmtNum(c.price) : "0"; });
        box.appendChild(h("h1", { class: "page", text: "💳 Xizmatlar narxi" }));
        box.appendChild(h("p", { class: "page-sub", text: "Ro'yxatdan o'tish bepul yoki pullik — faqat siz hal qilasiz va istalgan payt o'zgartirasiz." }));
        var S = r.stats, tile = function (v, t) { return h("div", { class: "stat" }, [h("b", { text: String(v) }), h("span", { text: t })]); };
        box.appendChild(h("div", { class: "stat-row stat-4" }, [tile(S.active, "katalogda"), tile(S.free, "bepul"), tile(S.paying, "pullik"), tile(S.expired, "muddati tugagan")]));
        if (S.pendingPays) box.appendChild(h("div", { class: "sc-alert", style: "margin-top:10px", text: "💳 " + S.pendingPays + " ta to'lov tasdiqlashni kutmoqda — botdagi xabarlarda «✅ Tushdi» ni bosing." }));
        if (!r.cabinet) box.appendChild(h("div", { class: "sc-alert", style: "margin-top:10px", text: "ℹ️ «Xizmat egasi kabineti» o'chiq — egalari to'lovni ilovadan qila olmaydi. Imkoniyatlar → Tizim bo'limida yoqing." }));
        // Umumiy rejim
        box.appendChild(h("p", { class: "group-title", text: "Umumiy rejim" }));
        var note = h("div", { class: "sc-alert" });
        function drawNote() {
          note.textContent = st.mode === "free" ? "🆓 Hozir bepul: yangi xizmatlar to'lovsiz ro'yxatdan o'tadi, hech kim to'lamaydi." :
            r.mode === "free" ? "⚠️ Pullikka o'tkazilsa: mavjud xizmatlar darhol yopilmaydi — " + Math.max(7, Number(st.trial) || 0) + " kun bepul davom etadi va egalariga xabar boradi." : "💳 Pullik: yangi xizmat " + (Number(st.trial) ? st.trial + " kun bepul sinovdan" : "tasdiqlangandan") + " keyin to'lov qilishi kerak. Muddat tugasa — ma'lumot o'chmaydi, faqat mijozlarga ko'rinmaydi.";
        }
        var seg = h("div", { class: "seg", role: "tablist" });
        function drawSeg() { seg.innerHTML = ""; [["free", "🆓 Bepul"], ["paid", "💳 Pullik"]].forEach(function (t) { seg.appendChild(h("button", { type: "button", role: "tab", "aria-selected": st.mode === t[0] ? "true" : "false", text: t[1], onclick: function () { st.mode = t[0]; drawSeg(); drawNote(); } })); }); }
        drawSeg(); drawNote();
        box.appendChild(seg); box.appendChild(note);
        // Sinov davri
        box.appendChild(h("p", { class: "group-title", text: "Yangi xizmatga bepul sinov davri" }));
        var trialIn = textInput(st, "trial", { inputmode: "numeric", maxlength: "3" }, drawNote);
        box.appendChild(chipGroup(null, function () { return [0, 7, 14, 30, 60, 90].map(function (d) { return { id: String(d), name: d ? d + " kun" : "Yo'q" }; }); }, function (x) { return st.trial === x.id; }, function (x) { st.trial = x.id; trialIn.value = x.id; drawNote(); }));
        box.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [h("span", { class: "label", text: "Yoki aniq kun soni" }), trialIn])]));
        // Tur bo'yicha narx
        box.appendChild(h("p", { class: "group-title", text: "Tur bo'yicha oylik narx" }));
        box.appendChild(h("p", { class: "help", style: "margin:-4px 2px 8px", text: "0 — shu tur uchun bepul (masalan, evakuatorlar ko'paysin desangiz). Faqat «Pullik» rejimda amal qiladi." }));
        box.appendChild(h("div", { class: "group" }, r.cats.map(function (c) {
          var inp = h("input", { class: "input sc-pin", inputmode: "numeric", maxlength: "11", "aria-label": c.name + " narxi" });
          inp.value = st.prices[c.id];
          inp.addEventListener("input", function () { inp.value = fmtNum(inp.value) || (inp.value === "" ? "" : "0"); st.prices[c.id] = inp.value; });
          return h("label", { class: "sc-prow" }, [h("span", null, [h("b", { text: c.emoji + " " + c.name }), h("small", { text: c.count + " ta katalogda" })]), inp, h("span", { class: "u", text: "so'm" })]);
        })));
        // Chegirmalar
        box.appendChild(h("p", { class: "group-title", text: "Uzoq muddatga chegirma, %" }));
        box.appendChild(h("div", { class: "sc-disc" }, [["d3", "3 oy"], ["d6", "6 oy"], ["d12", "12 oy"]].map(function (d) { return h("label", null, [h("span", { text: d[1] }), textInput(st, d[0], { inputmode: "numeric", maxlength: "2" })]); })));
        setMain("Saqlash", function () {
          var go2 = function () {
            mainBusy(true);
            var prices = {}; Object.keys(st.prices).forEach(function (k) { prices[k] = digits(st.prices[k]) || "0"; });
            api("/api/admin/svc-pricing", { json: { mode: st.mode, trial: digits(st.trial) || "0", prices: prices, disc: { 3: digits(st.d3) || 0, 6: digits(st.d6) || 0, 12: digits(st.d12) || 0 } } }).then(function (x) {
              mainBusy(false);
              if (!x.ok) return toast(x.error || "Xatolik");
              haptic("success"); toast(x.granted ? "✅ Saqlandi · " + x.granted + " ta xizmatga bepul davr berildi" : "✅ Saqlandi"); load();
            });
          };
          if (r.mode === "free" && st.mode === "paid") confirmBox("Pullik rejim yoqilsinmi? Mavjud xizmatlarga " + Math.max(7, Number(digits(st.trial)) || 0) + " kun bepul davr beriladi va egalariga xabar boradi.", go2);
          else go2();
        });
        // 🎟 Aksiya kodlari
        box.appendChild(h("p", { class: "group-title", text: "🎟 Aksiya kodlari" }));
        var codes = h("div", { class: "sc-prices" });
        r.codes.forEach(function (c) {
          codes.appendChild(h("div", { class: "sc-pr" + (c.active ? "" : " hid") }, [
            h("span", null, [h("b", { text: c.code }), h("small", { text: (c.kind === "free" ? c.value + " oy bepul" : "−" + c.value + "%") + " · " + c.used + (c.max ? " / " + c.max : "") + " ishlatildi" + (c.until ? " · " + c.until + " gacha" : "") })]),
            h("span", { class: "sc-mv" }, [
              h("button", { type: "button", text: c.active ? "⏸" : "▶️", "aria-label": c.active ? "O'chirish" : "Yoqish", onclick: function () { api("/api/admin/svc-codes", { json: { code: c.code, action: "toggle" } }).then(load); } }),
              h("button", { type: "button", text: "🗑", "aria-label": "O'chirish", onclick: function () { confirmBox(c.code + " kodi o'chirilsinmi?", function () { api("/api/admin/svc-codes", { json: { code: c.code, action: "delete" } }).then(load); }); } }),
            ]),
          ]));
        });
        if (!r.codes.length) codes.appendChild(h("p", { class: "help", style: "padding:12px 14px", text: "Hali kod yo'q." }));
        box.appendChild(codes);
        var cs = { code: "", kind: "free", value: "3", max: "50", until: "" }, refs = {};
        box.appendChild(h("div", { class: "group", style: "margin-top:12px" }, [
          field(refs, "code", "Yangi kod", textInput(cs, "code", { maxlength: "24", placeholder: "ASAKA2027", autocapitalize: "characters" })),
          field(refs, "kind", "Turi", chipGroup(null, function () { return [{ id: "free", name: "N oy bepul" }, { id: "pct", name: "−N% chegirma" }]; }, function (x) { return cs.kind === x.id; }, function (x) { cs.kind = x.id; })),
          field(refs, "value", "Qiymati (oy yoki %)", textInput(cs, "value", { inputmode: "numeric", maxlength: "2" })),
          field(refs, "max", "Necha marta ishlatish mumkin (0 — cheksiz)", textInput(cs, "max", { inputmode: "numeric", maxlength: "5" })),
          field(refs, "until", "Amal qilish muddati (ixtiyoriy)", textInput(cs, "until", { type: "date" })),
        ]));
        box.appendChild(h("div", { class: "actions" }, [h("button", { type: "button", class: "btn secondary", text: "＋ Kod yaratish", onclick: function () {
          api("/api/admin/svc-codes", { json: cs }).then(function (x) { if (!x.ok) return toast(x.error); toast("✅ Kod yaratildi"); load(); });
        } })]));
      });
    }
    load();
  }

  // ---------- Baholash ----------
  function screenEvaluate() {
    var st = { brandId: null, modelId: null, text: "", year: "", trans: "" };
    var refs = {};
    app.appendChild(h("h1", { class: "page", text: "Mashina narxini aniqlash" }));
    app.appendChild(h("p", { class: "page-sub", text: "Shu model, yil va karobkadagi faol va sotilgan e'lonlar asosida bozor narxini hisoblaymiz." }));
    var TRANS = [{ id: "Avtomat", name: "Avtomat" }, { id: "Mexanika", name: "Mexanika" }, { id: "", name: "Farqi yo'q" }];
    var modelBox = h("div", { class: "slot" });
    var resultBox = h("div");
    function renderModels() {
      modelBox.innerHTML = "";
      if (st.brandId === null) return;
      if (st.brandId === 0) { modelBox.appendChild(field(refs, "model", "Marka va model", textInput(st, "text", { placeholder: "Masalan: Changan UNI-V", maxlength: "60", "aria-labelledby": "lbl-model" }))); return; }
      var b = brandById(st.brandId);
      modelBox.appendChild(field(refs, "model", "Model", chipGroup("lbl-model", function () { return b.models; }, function (x) { return st.modelId === x.id; }, function (x) { st.modelId = x.id; setError(refs, "model", ""); }, { collapse: 12 })));
    }
    app.appendChild(h("div", { class: "group", style: "margin-top:12px" }, [
      field(refs, "brand", "Marka", chipGroup("lbl-brand", function () { return catalog.brands.concat([{ id: 0, name: "Boshqa marka", dashed: true }]); }, function (b) { return st.brandId === b.id; }, function (b) { st.brandId = b.id; st.modelId = null; setError(refs, "brand", ""); renderModels(); }, { collapse: 9 })),
      modelBox,
      field(refs, "year", "Yili", selectBox(st, "year", yearOptions(), "Tanlang", function () { setError(refs, "year", ""); })),
      field(refs, "trans", "Karobka", chipGroup("lbl-trans", function () { return TRANS; }, function (x) { return st.trans === x.id; }, function (x) { st.trans = x.id; })),
    ]));
    app.appendChild(resultBox);
    var busy = false;
    setMain("Narxini aniqlash", function () {
      if (busy) return;
      if (st.brandId === null) return setError(refs, "brand", "Markani tanlang.");
      if (st.brandId > 0 && !st.modelId) return setError(refs, "model", "Modelni tanlang.");
      if (st.brandId === 0 && st.text.trim().length < 2) return setError(refs, "model", "Marka va modelni yozing.");
      if (!st.year) return setError(refs, "year", "Yilini tanlang.");
      busy = true; mainBusy(true, "Hisoblanmoqda...");
      api("/api/evaluate", { json: { modelId: st.modelId, text: st.text, year: st.year, transmission: st.trans } }).then(function (r) {
        busy = false; mainBusy(false);
        resultBox.innerHTML = "";
        if (!r.ok) return toast(r.error || "Xatolik");
        if (!r.found) {
          resultBox.appendChild(h("div", { class: "result" }, [h("b", { text: r.year + " yil " + r.title }), h("p", { class: "lbl", text: "Bazamizda bu mashina uchun hali yetarli ma'lumot yo'q. Narx holatiga qarab turlicha bo'lishi mumkin." })]));
        } else {
          resultBox.appendChild(h("div", { class: "result" }, [
            h("div", { class: "lbl", text: r.year + " yil " + r.title + (r.transmission ? ", " + r.transmission.toLowerCase() : "") + " — bozor narxi" }),
            h("div", { class: "tag-price", text: "~" + fmtNum(r.median || r.minPrice) + " $" }),
            h("p", { class: "lbl", text: "Ko'pchiligi " + fmtNum(r.minPrice) + " – " + fmtNum(r.maxPrice) + " $ oralig'ida." }),
            h("p", { class: "lbl", text: (r.label || r.count + " ta e'lon") + "." + (r.confident === false ? " O'xshash e'lonlar kam — baho taxminiy." : "") + " Aniq narx kraska, probeg va umumiy holatga qarab o'zgaradi." }),
            st.modelId && r.confident && flag("valueCard") ? h("button", { type: "button", class: "btn", style: "margin-top:10px", text: "📤 Do'stlarga ko'rsatish", onclick: function () { makeCard({ kind: "v", modelId: st.modelId, year: r.year, transmission: r.transmission }, this, "Mashinam qancha turadi?"); } }) : null,
            st.modelId ? h("button", { type: "button", class: "btn secondary", style: "margin-top:10px", text: "Shu mashinani sotish", onclick: function () {
              var mm = modelById(st.modelId); go("/new?brandId=" + mm.brand.id + "&modelId=" + mm.id + "&year=" + st.year);
            } }) : null,
          ]));
        }
        resultBox.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  // ---------- 🎴 KARTALAR: yasash → ko'rish → do'stlarga yuborish ----------
  function makeCard(json, btn, title) {
    btn.disabled = true; btn.classList.add("busy");
    return api("/api/cards", { json: json }).then(function (r) {
      btn.disabled = false; btn.classList.remove("busy");
      if (!r.ok) return toast(r.error || "Karta yasab bo'lmadi");
      haptic("success"); cardSheet(r, title);
    });
  }
  function cardSheet(r, title) {
    var canInline = !isNativeApp && (canShareMsg() || (r.inline && tg && tg.switchInlineQuery && (!tg.isVersionAtLeast || tg.isVersionAtLeast("6.7"))));
    function toChat(btn) {
      btn.disabled = true;
      api("/api/cards/" + r.id + "/chat", { json: {} }).then(function (q) { btn.disabled = false; if (!q.ok) return toast(q.error || "Xatolik"); haptic("success"); closeSheet(); toast(q.inline ? "✅ Karta botdagi chatingizga yuborildi" : "✅ Karta botdagi chatingizda. Uni guruhga yo'naltiring"); });
    }
    openSheet(title, [
      h("img", { class: "card-prev", src: r.img, alt: title }),
      h("div", { class: "actions" }, [
        h("button", { type: "button", class: "btn", text: "📤 Do'stlarga yuborish", onclick: function () {
          var b = this; if (!canInline) return toChat(b); b.disabled = true;
          api("/api/share/prepare", { json: { card: r.id } }).then(function (q) { b.disabled = false; if (!q.ok || !sendVia(q, function () { haptic("success"); toast("✅ Yuborildi"); })) toChat(b); });
        } }),
        canInline ? h("button", { type: "button", class: "btn ghost", text: "Botdagi chatimga olish", onclick: function () { toChat(this); } }) : null,
      ]),
    ]);
  }
  // 🤔 Qaysi birini olay? — saqlanganlardan 2–3 tasini belgilash
  function screenCompare() {
    app.appendChild(h("h1", { class: "page", text: "Qaysi birini olay?" }));
    app.appendChild(h("p", { class: "page-sub", text: "2 yoki 3 ta mashinani belgilang. Rasmli solishtirma tayyorlaymiz, guruhingizdagilar ovoz beradi." }));
    var body = h("div"), sel = [], alive = true; body.appendChild(skeletonCards(3)); app.appendChild(body);
    if (!flag("compare")) { body.innerHTML = ""; body.appendChild(emptyState("Bo'lim yopiq", "Admin bu bo'limni hozircha o'chirib qo'ygan.", null, null, "search")); return; }
    function main() { setMain(sel.length < 2 ? "Kamida 2 tasini belgilang" : "📤 Maslahat so'rash (" + sel.length + " ta)", function () {
      if (sel.length < 2) return toast("Kamida 2 ta mashinani belgilang");
      mainBusy(true, "Tayyorlanmoqda...");
      api("/api/cards", { json: { kind: "c", ids: sel } }).then(function (r) { mainBusy(false); if (!r.ok) return toast(r.error || "Xatolik"); haptic("success"); cardSheet(r, "Qaysi birini olay?"); });
    }); }
    api("/api/favorites").then(function (r) {
      if (!alive) return; body.innerHTML = "";
      var items = (r.items || []).filter(function (it) { return it.status === "active"; });
      if (items.length < 2) return body.appendChild(emptyState("Kamida 2 ta mashina saqlang", "Bozorda yoqqan mashinangizda ♡ ni bosing, keyin shu yerda solishtirasiz.", "Bozorga o'tish", function () { go("/"); }, "heart"));
      var list = h("div", { class: "list cmp-list" });
      items.forEach(function (it) {
        var num = h("span", { class: "cmp-n", "aria-hidden": "true" });
        var row = h("button", { type: "button", class: "my-row", role: "checkbox", "aria-checked": "false", onclick: function () {
          var i = sel.indexOf(it.id); if (i >= 0) sel.splice(i, 1); else if (sel.length >= 3) return toast("Ko'pi bilan 3 ta"); else sel.push(it.id);
          haptic("select"); Array.prototype.forEach.call(list.children, function (el) { el._upd(); }); main();
        } }, [it.photo ? h("img", { src: it.photo, alt: "" }) : h("span", { class: "noimg" }), h("span", { class: "body" }, [h("div", { class: "t", text: it.title + (it.year ? ", " + it.year : "") }), h("div", { class: "p", text: adPrice(it) }), h("div", { class: "s", text: it.region || "" })]), num]);
        row._upd = function () { var i = sel.indexOf(it.id); row.setAttribute("aria-checked", i >= 0 ? "true" : "false"); num.textContent = i >= 0 ? String(i + 1) : ""; };
        list.appendChild(row);
      });
      body.appendChild(list); main();
    });
    return function () { alive = false; };
  }
  // Do'st yuborgan solishtirma: ovoz berish va e'lonlarni ko'rish
  function screenCmp(m) {
    var id = Number(m[1]), body = h("div"), alive = true; body.appendChild(skeletonCards(2));
    app.appendChild(h("h1", { class: "page", text: "Qaysi birini olay?" })); app.appendChild(body);
    api("/api/cmp/" + id).then(function (r) {
      if (!alive) return; body.innerHTML = "";
      if (!r.ok) return body.appendChild(emptyState("Topilmadi", r.error || "", "Bozorga o'tish", function () { go("/"); }, "search"));
      body.appendChild(h("p", { class: "page-sub", text: r.owner ? "Do'stlaringiz ovozi shu yerda ko'rinadi." : "Do'stingiz maslahat so'rayapti. Mashinalarni ko'ring va ovoz bering." }));
      var box = h("div"); body.appendChild(box);
      function draw() {
        box.innerHTML = ""; var total = 0; Object.keys(r.votes).forEach(function (k) { total += r.votes[k]; });
        function vote(n) { api("/api/cmp/" + id, { json: { choice: n } }).then(function (q) { if (!q.ok) return toast(q.error || "Xatolik"); r.votes = q.votes; r.mine = n; haptic("success"); draw(); }); }
        function bar(n) { var c = r.votes[n] || 0, p = total ? Math.round((c / total) * 100) : 0; return h("div", { class: "cmp-bar" }, [h("i", { style: "width:" + p + "%" }), h("span", { text: p + "% · " + c + " ovoz" })]); }
        function vbtn(n, t) { var on = r.mine === n; return h("button", { type: "button", class: "btn sm" + (on ? "" : " secondary"), "aria-pressed": on ? "true" : "false", text: on ? "✅ Ovozingiz" : t, onclick: function () { if (!on) vote(n); } }); }
        r.items.forEach(function (x) {
          var a = x.ad;
          box.appendChild(h("div", { class: "group cmp-c" }, [
            a ? h("button", { type: "button", class: "my-row", onclick: function () { go("/ad/" + a.id); } }, [a.photo ? h("img", { src: a.photo, alt: "" }) : h("span", { class: "noimg" }), h("span", { class: "body" }, [h("div", { class: "t", text: x.n + ". " + a.title + (a.year ? ", " + a.year : "") }), h("div", { class: "p", text: adPrice(a) }), h("div", { class: "s", text: a.status === "sold" ? "Sotilgan" : a.region || "" })]), h("span", { class: "chev" }, [icon("chev")])])
              : h("p", { class: "help", text: x.n + ". " + x.name + " — e'lon o'chirilgan" }),
            bar(x.n), vbtn(x.n, "Shuni olsin"),
          ]));
        });
        box.appendChild(h("div", { class: "group cmp-c" }, [h("b", { text: "Boshqasini qidirsin" }), bar(0), vbtn(0, "Boshqasini qidirsin")]));
      }
      draw();
    });
    return function () { alive = false; };
  }
  // 🎉 Yangi mashina muborak! — tabrik kartasi
  function screenGreet(m, query) {
    var styles = String(catalog.flags && catalog.flags.greetStyles || "ABC").split(""), NM = { A: "Qizil lenta", B: "Guvohnoma", C: "«Oq yo'l!» belgisi" };
    var st = { name: "", car: "", year: "", v: styles.indexOf("C") >= 0 ? "C" : styles[0], token: null }, refs = {};
    app.appendChild(h("h1", { class: "page", text: "Yangi mashina muborak!" }));
    if (!flag("greet")) { app.appendChild(emptyState("Bo'lim yopiq", "Admin bu bo'limni hozircha o'chirib qo'ygan.", null, null, "gift")); return; }
    app.appendChild(h("p", { class: "page-sub", text: "O'zingizga yoki do'stingizga tabrik kartasi yasang va yuboring." }));
    var carIn = textInput(st, "car", { maxlength: "40", placeholder: "Masalan: Chevrolet Cobalt" }), photoF = h("div");
    var file = h("input", { type: "file", accept: "image/*", hidden: true }), pv = h("div", { class: "gr-ph" });
    function drawPhoto(url, pct) {
      pv.innerHTML = "";
      if (url) pv.appendChild(h("img", { src: url, alt: "Mashina rasmi" }));
      pv.appendChild(h("button", { type: "button", class: "btn secondary sm", text: pct != null ? "Yuklanmoqda... " + pct + "%" : url ? "Rasmni almashtirish" : "📷 Rasm tanlash", disabled: pct != null, onclick: function () { file.click(); } }));
    }
    var curUrl = null;
    file.addEventListener("change", function () {
      var f = file.files && file.files[0]; file.value = ""; if (!f) return;
      if (curUrl) URL.revokeObjectURL(curUrl); curUrl = URL.createObjectURL(f); st.token = null; drawPhoto(curUrl, 0);
      compressImage(f).then(function (b) { return upload("photo", b, function (p) { drawPhoto(curUrl, Math.round(p * 100)); }); }).then(function (r) { if (!r.ok) { curUrl = null; drawPhoto(null); return toast(r.error || "Rasm yuklanmadi"); } st.token = r.token; setError(refs, "photo", ""); drawPhoto(curUrl); });
    });
    drawPhoto(null);
    function syncPhoto() { photoF.style.display = st.v === "C" ? "none" : ""; }
    photoF.appendChild(field(refs, "photo", "Mashina rasmi", h("div", null, [pv, file])));
    app.appendChild(h("div", { class: "group" }, [
      field(refs, "v", "Ko'rinishi", chipGroup(null, function () { return styles.map(function (k) { return { id: k, name: NM[k] }; }); }, function (x) { return st.v === x.id; }, function (x) { st.v = x.id; syncPhoto(); })),
      field(refs, "name", "Kimni tabriklaymiz?", textInput(st, "name", { maxlength: "24", placeholder: "Ismi, masalan: Akmal" }, function () { setError(refs, "name", ""); })),
      field(refs, "car", "Qanday mashina?", carIn),
      field(refs, "year", "Yili (ixtiyoriy)", selectBox(st, "year", yearOptions(), "Tanlanmagan")),
      photoF,
    ]));
    syncPhoto();
    var from = Number(query && query.get("ad")) || 0;
    if (from) api("/api/ads/" + from).then(function (r) { if (r.ok && r.ad && !st.car) { st.car = r.ad.title; carIn.value = r.ad.title; } });
    setMain("🎉 Karta yasash", function () {
      if (st.name.trim().length < 2) return setError(refs, "name", "Ismini yozing.");
      if (st.car.trim().length < 2) return setError(refs, "car", "Mashina nomini yozing.");
      if (st.v !== "C" && !st.token) return setError(refs, "photo", "Shu ko'rinish uchun mashina rasmini tanlang.");
      setError(refs, "car", ""); mainBusy(true, "Tayyorlanmoqda...");
      api("/api/cards", { json: { kind: "g", name: st.name, car: st.car, year: st.year, v: st.v, photoToken: st.v === "C" ? null : st.token } }).then(function (r) { mainBusy(false); if (!r.ok) return toast(r.error || "Xatolik"); haptic("success"); cardSheet(r, "Karta tayyor"); });
    });
  }

  // ---------- Kredit kalkulyatori (botdagi formulalar bilan bir xil) ----------
  function screenCredit() {
    var st = { cur: "usd", price: "", down: "", months: "12", rate: "0" };
    app.appendChild(h("h1", { class: "page", text: "Bo'lib to'lash kalkulyatori" }));
    var curSeg = h("div", { class: "seg", role: "tablist", "aria-label": "Valyuta" });
    function renderCur() {
      curSeg.innerHTML = "";
      [["usd", "Dollar ($)"], ["uzs", "So'm"]].forEach(function (c) {
        curSeg.appendChild(h("button", { type: "button", role: "tab", "aria-selected": st.cur === c[0] ? "true" : "false", text: c[1], onclick: function () { st.cur = c[0]; renderCur(); calc(); } }));
      });
      if (refs.priceSuffix) { refs.priceSuffix.textContent = sign(); refs.downSuffix.textContent = sign(); }
    }
    var refs = {};
    function sign() { return st.cur === "uzs" ? "so'm" : "$"; }
    app.appendChild(curSeg);
    refs.priceSuffix = h("span", { text: sign() }); refs.downSuffix = h("span", { text: sign() });
    renderCur();
    var monthsChips = chipGroup("lbl-months", function () { return ["6", "12", "18", "24", "36", "48", "60"].map(function (n) { return { name: n + " oy", v: n }; }); }, function (x) { return st.months === x.v; }, function (x) { st.months = x.v; monthsInput.value = x.v; calc(); });
    var monthsInput = textInput(st, "months", { inputmode: "numeric", maxlength: "3", "aria-label": "Oylar soni" }, function () { monthsChips.rerender(); calc(); });
    app.appendChild(h("div", { class: "group" }, [
      h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-price", text: "Mashina narxi" }), h("div", { class: "input-suffix" }, [textInput(st, "price", { inputmode: "numeric", placeholder: "12000" }, calc), refs.priceSuffix])]),
      h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-down", text: "Boshlang'ich to'lov" }), h("div", { class: "input-suffix" }, [textInput(st, "down", { inputmode: "numeric", placeholder: "0" }, calc), refs.downSuffix])]),
      h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-months", text: "Muddat" }), monthsChips, h("div", { class: "reveal" }, [h("div", { class: "input-suffix" }, [monthsInput, h("span", { text: "oy" })])])]),
      h("div", { class: "field" }, [h("span", { class: "label", id: "lbl-rate", text: "Yillik foiz" }), h("div", { class: "input-suffix" }, [textInput(st, "rate", { inputmode: "decimal", placeholder: "0" }, calc), h("span", { text: "%" })]), h("p", { class: "help", text: "Sotuvchi foizsiz bersa 0 qoldiring. Bankdan olsangiz, bank foizini yozing." })]),
    ]));
    var out = h("div", { class: "result", "aria-live": "polite" });
    app.appendChild(out);
    function fmt(n) { var r = Math.round(n); return r.toLocaleString("en-US").replace(/,/g, " "); }
    var lastCalc = null; // sahifadan chiqqanda oxirgi hisob logga yoziladi
    function calc() {
      out.innerHTML = "";
      lastCalc = null;
      var price = Number(digits(st.price)), down = Number(digits(st.down)), months = Number(digits(st.months));
      var rate = parseFloat(String(st.rate).replace(",", ".").replace(/[^\d.]/g, "")) || 0;
      if (!price) { out.appendChild(h("p", { class: "lbl", text: "Narx, boshlang'ich to'lov va muddatni kiriting — natija shu yerda chiqadi." })); return; }
      if (down >= price) { out.appendChild(h("p", { class: "lbl", text: "Boshlang'ich to'lov mashina narxidan kam bo'lishi kerak." })); return; }
      if (!months || months > 120) { out.appendChild(h("p", { class: "lbl", text: "Muddat 1 dan 120 oygacha bo'lishi kerak." })); return; }
      var loan = price - down, monthly, total;
      if (rate === 0) { monthly = loan / months; total = loan; }
      else { var r = rate / 100 / 12; monthly = (loan * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1); total = monthly * months; }
      var s = sign();
      out.appendChild(h("div", { class: "lbl", text: "Oylik to'lov" }));
      out.appendChild(h("div", { class: "big", text: fmt(monthly) + " " + s }));
      var dl = h("dl", { class: "specs" });
      [["Kreditga olinadi", fmt(loan) + " " + s], ["Muddat", months + " oy"], ["Yillik foiz", rate + "%"]].concat(rate > 0
        ? [["Ustama (foiz)", fmt(total - loan) + " " + s], ["Jami to'lanadi", fmt(total + down) + " " + s]]
        : [["Ustama", "Yo'q, foizsiz"]]).forEach(function (row) { dl.appendChild(h("dt", { text: row[0] })); dl.appendChild(h("dd", { text: row[1] })); });
      out.appendChild(dl);
      out.appendChild(h("p", { class: "help", text: "Bu taxminiy hisob. Aniq shartlarni bank yoki sotuvchi bilan aniqlashtiring." }));
      lastCalc = { cur: st.cur, price: price, down: down, months: months, rate: rate };
    }
    calc();
    return function () { if (lastCalc) logEvent("credit", lastCalc); };
  }

  // ---------- Referal ----------
  // 🎁 Do'st taklif qilish: N ta do'st (kanal + bot obunasi) → D kunlik bepul VIP
  function screenReferral() {
    var body = h("div"); body.appendChild(skeleton()); app.appendChild(body);
    api("/api/referral").then(function (r) {
      body.innerHTML = "";
      if (!r.ok) return body.appendChild(emptyState("Yuklab bo'lmadi", r.error || ""));
      if (r.on === false) return body.appendChild(emptyState("Aksiya to'xtatilgan", "Do'st taklif qilish aksiyasi hozircha o'chirilgan. Tez orada qaytadi!"));
      var N = r.need, cur = r.rewards ? N : r.done % N;
      body.appendChild(h("div", { class: "ref-hero" }, [
        h("div", { class: "ref-gift", "aria-hidden": "true", text: "🎁" }),
        h("h1", { class: "page", text: N + " ta do'st = " + r.days + " kun bepul VIP" }),
        h("p", { class: "page-sub", text: "Do'stlaringizni taklif qiling — e'loningiz kanalda yangi post bo'lib chiqadi, tepada qadaladi va «VIP» belgisi bilan turadi." }),
      ]));
      var dots = h("div", { class: "ref-dots", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(N), "aria-valuenow": String(cur), "aria-label": cur + " / " + N + " do'st" });
      for (var i = 0; i < Math.min(N, 12); i++) dots.appendChild(h("span", { class: "rd" + (i < cur ? " on" : ""), text: i < cur ? "✓" : String(i + 1) }));
      body.appendChild(h("div", { class: "result ref-prog" }, [
        h("div", { class: "lbl", text: r.rewards ? "🎉 Bonus tayyor! " + r.rewards + " ta VIP olishingiz mumkin" : "Bonusgacha yana " + r.left + " ta do'st" }),
        dots,
        h("div", { class: "stat-row" }, [
          h("div", { class: "stat" }, [h("b", { text: String(r.done) }), h("span", { text: "shartni bajargan" })]),
          h("div", { class: "stat" }, [h("b", { text: String(r.pending) }), h("span", { text: "obuna kutilmoqda" })]),
          h("div", { class: "stat" }, [h("b", { text: String(r.used || 0) }), h("span", { text: "bonusga ishlatilgan" })]),
        ]),
        r.rewards ? h("button", { type: "button", class: "btn ref-claim", text: "🎁 " + r.days + " kunlik VIP olish", onclick: function () { refClaimSheet(r); } }) : null,
      ]));
      body.appendChild(h("p", { class: "sec-title", text: "Qanday ishlaydi?" }));
      body.appendChild(h("ol", { class: "ref-steps" }, [
        h("li", null, [h("b", { text: "Havolani yuboring. " }), "«Do'stlarga yuborish» tugmasi bilan shaxsiy havolangizni do'stlaringizga va guruhlarga tarqating."]),
        h("li", null, [h("b", { text: "Do'stingiz botga kiradi va kanalga obuna bo'ladi. " }), "Shundan keyingina u hisobingizga qo'shiladi — bot sizga xabar beradi."]),
        h("li", null, [h("b", { text: N + " ta do'st yig'ilgach " }), "«VIP olish» tugmasi chiqadi: e'loningizni tanlaysiz va " + r.days + " kunlik VIP darhol yoqiladi."]),
      ]));
      body.appendChild(h("p", { class: "sec-title", text: "Taklif havolangiz" }));
      body.appendChild(h("div", { class: "copy-box" }, [h("code", { text: r.refLink }), h("button", { type: "button", text: "Nusxa", onclick: function () { copyText(r.refLink, "Havola nusxalandi"); } })]));
      body.appendChild(h("details", { class: "ref-rules" }, [
        h("summary", { text: "⚠️ Shartlar (o'qing)" }),
        h("ul", null, [
          "Do'stingiz botga birinchi marta aynan sizning havolangiz orqali kirgan bo'lishi kerak.",
          "Do'stingiz kanalga ham, botga ham obuna bo'lib turishi kerak (botni bloklamagan bo'lsin).",
          "Siz ham kanalimizga obuna bo'lishingiz shart.",
          "Bonus olinayotganda hammasi qayta tekshiriladi — chiqib ketgan do'stlar hisobdan o'chadi.",
          "Soxta akkauntlar aniqlansa, bonus berilmaydi.",
          "Bonus kanalda turgan faol e'loningizga ishlatiladi. E'loningiz bo'lmasa — bonus saqlanib turadi.",
        ].map(function (t) { return h("li", { text: t }); })),
      ]));
      if (r.freeUps > 0) body.appendChild(h("div", { class: "notice" }, [h("span", { text: "🚀" }), h("div", null, [h("b", { text: r.freeUps + " ta eski bepul UP bonusingiz ham bor" }), h("span", { class: "s", text: "Mening e'lonlarim → e'lon → «Bepul UP»." })])]));
      setMain("📤 Do'stlarga yuborish", function () { logEvent("share_ref"); openLink(r.shareUrl); });
    });
  }
  function refClaimSheet(r) {
    api("/api/my/ads").then(function (res) {
      var list = ((res && res.items) || []).filter(function (a) { return a.status === "active"; });
      if (!list.length) return toast("Kanalda turgan e'loningiz yo'q. Avval e'lon bering — bonus saqlanib turadi.");
      openSheet("Qaysi e'longa VIP yoqamiz?", [h("div", { class: "group" }, list.map(function (a) {
        return listItem({ icon: "star", color: "#ff9500", title: a.title || a.carDetails || ("#" + a.id), sub: adPrice(a) + " · #" + a.id, onclick: function () {
          toast("⏳ Do'stlaringiz obunasi tekshirilmoqda...");
          api("/api/referral/claim", { json: { adId: a.id } }).then(function (x) {
            if (!x.ok) return toast(x.error || "Xatolik");
            closeSheet(); haptic("success"); toast("🎉 " + x.days + " kunlik VIP yoqildi! E'lon kanalda qayta chiqdi."); go("/referral");
          });
        } });
      }))]);
    });
  }

  // ---------- Avtosalon bo'lish ----------
  function screenDealer() {
    app.appendChild(h("h1", { class: "page", text: "Avtosalon bo'lish" }));
    if (me.isDealer) {
      app.appendChild(messageScreen("Siz tasdiqlangan avtosalonsiz", (me.dealerName || "") + " nomi e'lonlaringizda «Ishonchli sotuvchi» belgisi bilan chiqadi. Cheksiz e'lon berishingiz va salon reklamasi joylashingiz mumkin" + (me.salonPaid ? " (pullik, " + fmtNum(me.salonPrice) + " so'mdan)." : "."),
        [h("button", { type: "button", class: "btn", text: "Salon reklamasi berish", onclick: function () { go("/salon-ad"); } })]));
      return;
    }
    var refs = {};
    var st = { name: me.dealerName || "", phone: me.dealerPhone ? String(me.dealerPhone).replace(/^998/, "") : (me.lastPhone ? String(me.lastPhone).replace(/^998/, "") : "") };
    if (me.dealerPending) app.appendChild(h("div", { class: "notice" }, [h("span", { text: "⏳" }), h("div", null, [h("b", { text: "Arizangiz ko'rib chiqilmoqda" }), h("span", { class: "s", text: "Tasdiqlangach bot sizga xabar beradi. Ma'lumot o'zgargan bo'lsa, qayta yuborishingiz mumkin." })])]));
    app.appendChild(h("div", { class: "result", style: "margin-top:8px" }, [
      h("b", { text: "Avtosalon maqomi — bepul" }),
      h("ul", { class: "steps" }, [
        h("li", { text: "E'lonlarda «Ishonchli sotuvchi» belgisi" }),
        h("li", { text: "Cheksiz e'lon" + (me.paidAds ? " (har bir e'lon " + fmtNum(me.adPrice) + " so'm)" : (me.adLimit ? " (oddiy foydalanuvchiga " + me.adLimit + " ta)" : "")) }),
        h("li", { text: "Aksiya va kredit takliflari uchun alohida maydon" }),
        h("li", { text: "Kanalda salon reklamasi joylash huquqi" }),
      ]),
    ]));
    app.appendChild(h("div", { class: "notice", style: "margin-top:12px" }, [h("span", { text: me.salonPaid ? "💳" : "🎁" }), h("div", null, [
      h("b", { text: me.salonPaid ? "Salon reklamasi pullik" : "Salon reklamasi hozircha bepul" }),
      h("span", { class: "s", text: me.salonPaid
        ? "1 ta post " + fmtNum(me.salonPrice) + " so'mdan, kuniga " + (me.salonLimit || 2) + " tagacha. 5 ta post paketi va tepaga qadash ham bor."
        : "Kuniga " + (me.salonLimit || 2) + " tagacha reklama joylashingiz mumkin." }),
    ])]));
    app.appendChild(h("div", { class: "group", style: "margin-top:16px" }, [
      field(refs, "name", "Salon yoki biznes nomi", textInput(st, "name", { placeholder: "Masalan: Avto Lider", maxlength: "80" }, function () { setError(refs, "name", ""); })),
      field(refs, "phone", "Bog'lanish uchun telefon", textInput(st, "phone", { type: "tel", inputmode: "tel", placeholder: "90 123 45 67", maxlength: "28" }, function () { setError(refs, "phone", ""); })),
    ]));
    var busy = false;
    setMain("Ariza yuborish", function () {
      if (busy) return;
      if (st.name.trim().length < 2) return setError(refs, "name", "Nomni yozing.");
      var ph = phone9(st.phone);
      if (ph.length !== 9) return setError(refs, "phone", "Raqamni to'liq yozing, masalan 90 123 45 67.");
      busy = true; mainBusy(true);
      api("/api/dealer", { json: st }).then(function (r) {
        busy = false; mainBusy(false);
        if (!r.ok) return toast(r.error || "Xatolik");
        haptic("success"); setMain(null); me.dealerPending = true; me.dealerName = st.name;
        app.innerHTML = "";
        app.appendChild(messageScreen("Ariza adminga yuborildi", "Tez orada ko'rib chiqamiz. Tasdiqlangach bot sizga xabar beradi va barcha imkoniyatlar ochiladi.", [h("button", { type: "button", class: "btn", text: "Xizmatlarga qaytish", onclick: function () { replaceTo("/services"); } })], "YUBORILDI"));
      });
    });
  }

  // ---------- Salon reklamasi ----------
  // 💰 Salon reklamasi narxlari: kartalar ro'yxati (tanlanadigan yoki faqat ma'lumot uchun)
  function salonPriceCards(r, opts) {
    var list = (r.priceList || []).slice();
    var byKey = {}; list.forEach(function (p) { byKey[p.key] = p; });
    var save = byKey.single && byKey.app && byKey.both ? byKey.single.price + byKey.app.price - byKey.both.price : 0;
    var rows = [];
    if (opts.credits > 0) rows.push({ key: "credit", title: "🎟 Paketdan", price: 0, desc: "Paketingizda " + opts.credits + " ta post bor — to'lovsiz, kanalga chiqadi" });
    list.forEach(function (p) {
      var d = p.desc || "";
      if (p.app) d += " (" + (r.appDays || 7) + " kun)";
      if (p.key === "pack5") d += " · har biri " + fmtNum(Math.round(p.price / 5)) + " so'm";
      rows.push({ key: p.key, title: p.title, price: p.price, desc: d, best: p.key === "both" && save > 0 ? "Tejaysiz " + fmtNum(save) + " so'm" : "" });
    });
    return h("div", { class: "tariffs", role: opts.onPick ? "radiogroup" : null, "aria-label": "Salon reklamasi narxlari" }, rows.map(function (t) {
      var on = opts.selected === t.key;
      var kids = [
        h("div", { class: "t-main" }, [h("b", { text: t.title }), t.best ? h("span", { class: "t-best", text: t.best }) : null, h("span", { class: "t-desc", text: t.desc })]),
        h("div", { class: "t-price", text: t.key === "credit" ? "0" : fmtNum(t.price) }, [h("small", { text: " so'm" })]),
      ];
      if (!opts.onPick) return h("div", { class: "tariff" + (t.best ? " best" : "") }, kids);
      return h("button", { type: "button", class: "tariff" + (on ? " on" : "") + (t.best ? " best" : ""), role: "radio", "aria-checked": on ? "true" : "false", onclick: function () { haptic("select"); opts.onPick(t.key); } }, kids);
    }));
  }
  function screenSalonAd() {
    app.appendChild(h("h1", { class: "page", text: "Salon reklamasi" }));
    var body = h("div"); body.appendChild(skeleton()); app.appendChild(body);
    var alive = true;
    api("/api/salon-ad").then(function (r) {
      if (!alive) return;
      body.innerHTML = "";
      if (!r.ok) return body.appendChild(emptyState("Yuklab bo'lmadi", r.error || ""));
      if (!r.allowed) {
        body.appendChild(messageScreen(r.code === "limit" ? "Bugungi limit tugadi" : "Faqat avtosalonlar uchun", r.message,
          r.code === "not_dealer" ? [h("button", { type: "button", class: "btn", text: "Avtosalon bo'lish", onclick: function () { replaceTo("/dealer"); } })] : []));
        if (r.salonPaidMode && r.priceList && r.priceList.length) {
          body.appendChild(h("p", { class: "sec-title", text: "Narxlar" }));
          body.appendChild(salonPriceCards(r, {}));
        }
        return;
      }
      var refs = {};
      var L = Object.assign({ text: 650, textMin: 10, location: 120, phone: 60, preview: 100, videoMb: 49, videoSec: 60 }, r.limits || {});
      var st = { text: "", location: "", phone: r.dealerPhone ? ("+" + r.dealerPhone).slice(0, L.phone) : "" };
      var media = null;
      body.appendChild(h("p", { class: "page-sub", text: (r.dealerName || "Saloningiz") + " — bugun yana " + ((r.dailyLimit || 2) - r.todayCount) + " ta reklama bera olasiz. Admin tasdiqlagach tanlagan joyingizda chiqadi." }));
      if (r.credits > 0) body.appendChild(h("div", { class: "notice", style: "margin-bottom:12px" }, [h("span", { text: "🎟" }), h("div", null, [
        h("b", { text: "Paketingizda " + r.credits + " ta post qoldi" }),
        h("span", { class: "s", text: "«Paketdan» tanlangan — to'lov kerak emas. Kanalga chiqadi." }),
      ])]));
      var tariffSlot = h("div"); body.appendChild(tariffSlot); // narxlar ro'yxati — sahifa boshida
      var mediaBox = h("div", { class: "photos" });
      var input = h("input", { type: "file", accept: "image/*,video/*", class: "file-input", "aria-label": "Rasm yoki video" });
      input.addEventListener("change", function () {
        var file = input.files[0]; input.value = "";
        if (!file) return;
        var isVideo = /^video\//.test(file.type);
        if (isVideo && file.size > L.videoMb * 1024 * 1024) return toast("Video " + L.videoMb + " MB dan katta.");
        media = { url: URL.createObjectURL(file), isVideo: isVideo, status: "uploading", warn: [] };
        renderMedia(); setError(refs, "media", "");
        checkMedia(media);
        (isVideo ? Promise.resolve(file) : compressImage(file)).then(function (b) { return upload(isVideo ? "video" : "photo", b); }).then(function (res) {
          if (!media) return;
          if (res.ok) { media.status = "done"; media.token = res.token; } else { media.status = "error"; toast(res.error || "Yuklanmadi"); }
          renderMedia();
        });
      });
      // 📐 O'lchamni tekshirish (to'xtatmaydi — maslahat beradi) va ilovadagi ko'rinishini oldindan ko'rsatish
      var mediaWarn = h("div", { class: "sa-warn", hidden: true, "aria-live": "polite" });
      var preview = h("div", { class: "sa-preview", hidden: true });
      function checkMedia(m) {
        function done(w, hh, sec) {
          if (m !== media) return;
          var out = [];
          if (w && hh) {
            if (hh > w) out.push((m.isVideo ? "Video" : "Rasm") + " tik (" + w + "×" + hh + ") — ilovada tepa va pasti kesiladi. Gorizontal 16:9 tavsiya etiladi.");
            else if (w / hh < 1.45) out.push((m.isVideo ? "Video" : "Rasm") + " kvadratga yaqin (" + w + "×" + hh + ") — ilovada biroz kesiladi. 16:9 eng yaxshi.");
            if (Math.max(w, hh) < 1000) out.push("O'lcham kichik (" + w + "×" + hh + ") — xira ko'rinishi mumkin. Kamida 1280×720 px.");
          }
          if (m.isVideo && sec > L.videoSec) out.push("Video uzun (" + Math.round(sec) + " soniya) — " + L.videoSec + " soniyagacha bo'lsa, oxirigacha ko'rishadi.");
          m.size = w && hh ? w + "×" + hh : ""; m.warn = out; renderWarn();
        }
        if (m.isVideo) { var v = document.createElement("video"); v.preload = "metadata"; v.muted = true; v.onloadedmetadata = function () { done(v.videoWidth, v.videoHeight, v.duration); }; v.onerror = function () { done(0, 0, 0); }; v.src = m.url; }
        else { var im = new Image(); im.onload = function () { done(im.naturalWidth, im.naturalHeight, 0); }; im.onerror = function () { done(0, 0, 0); }; im.src = m.url; }
      }
      function renderWarn() {
        mediaWarn.innerHTML = ""; mediaWarn.hidden = !(media && media.warn && media.warn.length);
        if (!mediaWarn.hidden) { mediaWarn.appendChild(h("b", { text: "⚠️ Maslahat" })); media.warn.forEach(function (t) { mediaWarn.appendChild(h("span", { text: t })); }); mediaWarn.appendChild(h("small", { text: "Shu holicha ham yuborish mumkin." })); }
        renderPreview();
      }
      function renderPreview() {
        preview.innerHTML = ""; preview.hidden = !media && !st.text.trim();
        if (preview.parentNode) preview.parentNode.hidden = preview.hidden;
        if (preview.hidden) return;
        var med = h("div", { class: "s-media" }, [media ? (media.isVideo ? h("video", { src: media.url, muted: true, playsinline: true, preload: "metadata" }) : h("img", { src: media.url, alt: "" })) : null]);
        preview.appendChild(h("span", { class: "label", text: "👁 Ilovada shunday ko'rinadi" }));
        preview.appendChild(h("div", { class: "s-card sa-prev-card" }, [med, h("div", { class: "s-body" }, [salonWho({ salonName: r.dealerName || "Saloningiz" }), h("p", { class: "s-txt", text: st.text.replace(/\s+/g, " ").trim() || "Reklama matni shu yerda ko'rinadi" })])]));
        preview.appendChild(h("p", { class: "help", text: "Ilova kartasida matnning faqat boshi (~" + L.preview + " belgi) va rasmning o'rtasi ko'rinadi. Kanalda to'liq chiqadi." }));
      }
      function renderMedia() {
        mediaBox.innerHTML = "";
        if (media) {
          mediaBox.appendChild(h("div", { class: "thumb" }, [media.isVideo ? h("video", { src: media.url, muted: true, playsinline: true, preload: "metadata" }) : h("img", { src: media.url, alt: "" }),
            media.status === "uploading" ? h("div", { class: "veil" }, ["Yuklanmoqda"]) : null,
            media.status === "error" ? h("div", { class: "veil" }, ["Yuklanmadi"]) : null,
            media.size ? h("span", { class: "sa-size", text: media.size }) : null,
            h("button", { type: "button", class: "remove", "aria-label": "O'chirish", text: "×", onclick: function () { media = null; renderMedia(); renderWarn(); } })]));
        } else mediaBox.appendChild(h("button", { type: "button", class: "add-tile", onclick: function () { input.click(); } }, [h("b", { text: "+" }), "Rasm yoki video"]));
      }
      renderMedia();
      // 💳 Tarif (pullik rejimda)
      var plan = null, receipt = null;
      var planBox = h("div");
      var receiptBox = h("div", { class: "photos" });
      var receiptInput = h("input", { type: "file", accept: "image/*", class: "file-input", "aria-label": "To'lov cheki" });
      receiptInput.addEventListener("change", function () {
        var file = receiptInput.files[0]; receiptInput.value = "";
        if (!file) return;
        var rc = receipt = { url: URL.createObjectURL(file), status: "uploading" };
        setError(refs, "receipt", ""); renderPay();
        compressImage(file).then(function (b) { return upload("photo", b); }).then(function (res) {
          if (receipt !== rc) return;
          if (res.ok) { rc.status = "done"; rc.token = res.token; } else { rc.status = "error"; toast(res.error || "Chek yuklanmadi"); }
          renderPay();
        });
      });
      var planOpts = (r.credits > 0 ? [{ key: "credit", name: "Paketdan (" + r.credits + " ta qoldi)" }] : [])
        .concat((r.plans || []).map(function (p) { return { key: p.key, name: p.title + " — " + fmtNum(p.price) + " so'm", price: p.price }; }));
      if (r.credits > 0) plan = "credit";
      // Tarif tanlash — sahifa boshida (narxlar ro'yxati)
      var tariffBox = h("div", { class: "group", style: "margin-bottom:18px" });
      tariffSlot.appendChild(tariffBox);
      function renderTariffs() {
        tariffBox.innerHTML = "";
        if (!r.paid) {
          // To'lovsiz (admin yoki bepul rejim): faqat joyni tanlaydi, narxlar ma'lumot uchun
          var d = r.appDays || 7;
          var free = [
            { key: "free_single", title: "📢 Faqat kanalda", desc: "kanalga alohida post bo'lib chiqadi" },
            { key: "free_app", title: "📱 Faqat ilovada", desc: "bozor tepasidagi lenta, e'lonlar orasida va saloningiz sahifasi (" + d + " kun)" },
            { key: "free_both", title: "📢📱 Kanal + ilova", desc: "ikkalasida ham (" + d + " kun)" },
          ];
          if (!plan) plan = "free_both";
          tariffBox.appendChild(field(refs, "plan", "1. Qayerda chiqsin", h("div", { class: "tariffs", role: "radiogroup", "aria-label": "Qayerda chiqsin" }, free.map(function (t) {
            var on = plan === t.key;
            return h("button", { type: "button", class: "tariff" + (on ? " on" : ""), role: "radio", "aria-checked": on ? "true" : "false", onclick: function () { haptic("select"); plan = t.key; renderTariffs(); } }, [
              h("div", { class: "t-main" }, [h("b", { text: t.title }), h("span", { class: "t-desc", text: t.desc })]),
              h("div", { class: "t-price free", text: "Bepul" }),
            ]);
          })), r.isAdmin ? "Siz adminsiz — reklamangiz to'lovsiz joylanadi." : "Hozir salon reklamasi bepul."));
          if (r.isAdmin && r.salonPaidMode && r.priceList && r.priceList.length) {
            tariffBox.appendChild(h("div", { class: "field" }, [h("span", { class: "label", text: "Salonlar uchun narxlar (ular shunday ko'radi)" }), salonPriceCards(r, {})]));
          }
          return;
        }
        tariffBox.appendChild(field(refs, "plan", "1. Qayerda chiqsin — tarifni tanlang", salonPriceCards(r, { selected: plan, credits: r.credits, onPick: function (k) { plan = k; setError(refs, "plan", ""); renderTariffs(); renderPay(); } }),
          "📢 Kanal — alohida post. 📱 Ilova — bozor tepasidagi «Avtosalonlar takliflari» lentasi, e'lonlar orasidagi karta va saloningiz sahifasi."));
      }
      function renderPay() {
        planBox.innerHTML = "";
        if (!r.paid) return;
        if (plan && plan !== "credit") {
          var sel = planOpts.filter(function (x) { return x.key === plan; })[0];
          receiptBox.innerHTML = "";
          if (receipt) {
            receiptBox.appendChild(h("div", { class: "thumb" }, [h("img", { src: receipt.url, alt: "To'lov cheki" }),
              receipt.status === "uploading" ? h("div", { class: "veil" }, ["Yuklanmoqda"]) : null,
              receipt.status === "error" ? h("div", { class: "veil" }, ["Yuklanmadi"]) : null,
              h("button", { type: "button", class: "remove", "aria-label": "Chekni o'chirish", text: "×", onclick: function () { receipt = null; renderPay(); } })]));
          } else receiptBox.appendChild(h("button", { type: "button", class: "add-tile", onclick: function () { receiptInput.click(); } }, [h("b", { text: "+" }), "Chek rasmi"]));
          planBox.appendChild(h("div", { class: "field" }, [
            h("span", { class: "label", text: "To'lov · " + sel.name.replace(/ — .*$/, "") }),
            h("div", { class: "pay-sum", text: fmtNum(sel.price) + " so'm" }),
            h("div", { class: "copy-box", style: "margin-top:10px" }, [h("code", { text: r.card }), h("button", { type: "button", text: "Nusxa", onclick: function () { copyText(String(r.card).replace(/\s/g, ""), "Karta raqami nusxalandi"); } })]),
            h("p", { class: "help", text: "Karta egasi: " + r.cardName + ". O'tkazgach, chek skrinshotini yuklang." }),
          ]));
          planBox.appendChild(field(refs, "receipt", "To'lov cheki", h("div", null, [receiptBox, receiptInput])));
        }
      }
      // 🔢 Belgi hisoblagichi: «245 / 650»; chegaraga yaqinlashsa — sariq, oshsa — qizil
      function counter(key, max, extra) {
        var c = h("span", { class: "cnt" });
        function upd() { var n = (st[key] || "").length; c.textContent = n + " / " + max; c.className = "cnt" + (n > max ? " over" : n > max * 0.9 ? " near" : ""); }
        upd(); counter.fns[key] = upd;
        return h("div", { class: "help cnt-row" }, [h("span", { text: extra || "" }), c]);
      }
      counter.fns = {};
      var onType = function (key) { return function () { setError(refs, key, ""); if (counter.fns[key]) counter.fns[key](); if (key === "text") renderPreview(); }; };
      // 📐 Talablar — forma boshida, bir qarashda
      body.appendChild(h("div", { class: "sa-req" }, [
        h("b", { text: "📐 Reklama talablari" }),
        h("ul", null, [
          h("li", null, [h("b", { text: "Rasm: " }), "gorizontal 16:9, kamida 1280×720 px (JPG yoki PNG). Muhim yozuv va logotip markazda bo'lsin — ilova kartasida chetlari kesilishi mumkin."]),
          h("li", null, [h("b", { text: "Video: " }), "MP4, gorizontal 16:9, " + L.videoSec + " soniyagacha, " + L.videoMb + " MB gacha."]),
          h("li", null, [h("b", { text: "Matn: " }), L.textMin + "–" + L.text + " belgi. Ilovada faqat boshi (~" + L.preview + " belgi) ko'rinadi — asosiy taklifni 1-qatorga yozing."]),
          h("li", null, [h("b", { text: "Manzil: " }), L.location + " belgigacha · ", h("b", { text: "Telefon: " }), L.phone + " belgigacha."]),
        ]),
      ]));
      body.appendChild(h("div", { class: "group" }, [
        (function () { var f = field(refs, "text", "Reklama matni", textArea(st, "text", { placeholder: "🔥 Kia Sportage — 60 oygacha 0% bo'lib to'lash!\nBoshlang'ich 25%, oyiga 2 300 000 so'mdan. Bonus: qishki shinalar.", maxlength: String(L.text), rows: "5" }, onType("text"))); f.insertBefore(counter("text", L.text, "1-qatorga asosiy taklif"), f.querySelector(".error")); return f; })(),
        field(refs, "media", "Video yoki rasm", h("div", null, [mediaBox, input, mediaWarn]), "1 ta video yoki 1 ta rasm. Video ko'proq e'tibor tortadi."),
        h("div", { class: "field sa-prev-field" }, [preview]),
        (function () { var f = field(refs, "location", "Salon manzili", textInput(st, "location", { placeholder: "Masalan: Samarqand, Gazli shossesi 1-uy", maxlength: String(L.location) }, onType("location"))); f.insertBefore(counter("location", L.location, "Shahar, ko'cha, mo'ljal"), f.querySelector(".error")); return f; })(),
        (function () { var f = field(refs, "phone", "Telefon", textInput(st, "phone", { placeholder: "+998 90 123 45 67", maxlength: String(L.phone), type: "tel", inputmode: "tel" }, onType("phone"))); f.insertBefore(counter("phone", L.phone, "Bir nechta raqam — vergul bilan"), f.querySelector(".error")); return f; })(),
      ]));
      renderPreview();
      var payTitle = h("p", { class: "group-title", text: "To'lov" }), payGroup = h("div", { class: "group" }, [planBox]);
      if (r.paid) { body.appendChild(payTitle); body.appendChild(payGroup); }
      var _renderPay = renderPay;
      renderPay = function () {
        _renderPay();
        // Pullik rejimda tarif hali tanlanmagan bo'lsa — to'lov joyida ko'rsatma (bosilsa tepaga, tariflarga)
        if (r.paid && !plan) {
          planBox.appendChild(h("div", { class: "field" }, [
            h("span", { class: "label", text: "To'lov" }),
            h("p", { class: "help", style: "margin:0 0 10px", text: "Summa va karta raqami tarifni tanlaganingizdan keyin shu yerda chiqadi." }),
            h("button", { type: "button", class: "btn secondary", text: "↑ Avval tepadan tarifni tanlang", onclick: function () { tariffBox.scrollIntoView({ behavior: "smooth", block: "start" }); } }),
          ]));
        }
        var show = r.paid && plan !== "credit"; payTitle.hidden = payGroup.hidden = !show;
      };
      renderTariffs(); renderPay();
      var busy = false;
      setMain("Reklamani yuborish", function () {
        if (busy) return;
        if (st.text.trim().length < L.textMin) return setError(refs, "text", "Matn juda qisqa — kamida " + L.textMin + " belgi.");
        if (st.text.length > L.text) return setError(refs, "text", "Matn uzun: " + st.text.length + " / " + L.text + " belgi.");
        if (!media) return setError(refs, "media", "Rasm yoki video qo'shing.");
        if (media.status !== "done") return toast(media.status === "uploading" ? "Fayl yuklanmoqda, biroz kuting" : "Faylni qayta yuklang");
        if (r.paid) {
          if (!plan) { setError(refs, "plan", "Tarifni tanlang."); return; }
          if (plan !== "credit") {
            if (!receipt || receipt.status === "error") { setError(refs, "receipt", "To'lov chekini yuklang."); return; }
            if (receipt.status !== "done") return toast("Chek yuklanmoqda, biroz kuting");
          }
        }
        busy = true; mainBusy(true);
        api("/api/salon-ad", { json: { text: st.text, location: st.location, phone: st.phone, media: media.token, plan: plan, receipt: receipt && plan !== "credit" ? receipt.token : null } }).then(function (res) {
          busy = false; mainBusy(false);
          if (!res.ok) return toast(res.error || "Xatolik");
          haptic("success"); setMain(null); app.innerHTML = "";
          app.appendChild(messageScreen("Reklama adminga yuborildi", "Tekshiruvdan so'ng kanalga joylanadi.", [h("button", { type: "button", class: "btn", text: "Xizmatlarga qaytish", onclick: function () { replaceTo("/services"); } })], "YUBORILDI"));
        });
      });
    });
    return function () { alive = false; };
  }

  // =====================================================================
  // 🖥 ADMIN PANELI (faqat admin uchun ko'rinadi). Botdagi har bir admin tugmasi shu yerdan ham
  // ishlaydi: server botning o'sha handlerini ishga tushiradi, natija (matn + tugmalar) shu yerda chiziladi.
  // =====================================================================
  var Q_TYPES = [
    { key: "ads", title: "Yangi e'lonlar", short: "E'lonlar", icon: "car", color: "#007aff" },
    { key: "wanted", title: "Olaman e'lonlari", short: "Olaman", icon: "search", color: "#6a3df0" },
    { key: "payments", title: "To'lov cheklari", short: "To'lovlar", icon: "card", color: "#34c759" },
    { key: "edits", title: "Tahrirlar", short: "Tahrirlar", icon: "edit", color: "#5856d6" },
    { key: "bumps", title: "UP so'rovlari", short: "UP", icon: "up", color: "#ff9500" },
    { key: "sold", title: "«Sotildi» so'rovlari", short: "Sotildi", icon: "check", color: "#30b0c7" },
    { key: "salons", title: "Salon reklamalari", short: "Salon", icon: "megaphone", color: "#ff2d55" },
    { key: "dealers", title: "Avtosalon arizalari", short: "Arizalar", icon: "building", color: "#af52de" },
  ];
  // Botdagi admin bo'limlari (tugma ma'lumoti → bot handleri). Barchasi botdagi bilan bir xil ishlaydi.
  var ADMIN_SECTIONS = [
    { title: "Boshqaruv", items: [
      { t: "Foydalanuvchilar", s: "Qidirish, bloklash, xabar yozish", icon: "user", color: "#007aff", path: "/admin/users" },
      { t: "Rassilka", s: "Barcha foydalanuvchilarga xabar", icon: "send", color: "#2aabee", path: "/admin/broadcast" },
      { t: "Kanalga post yaratish", s: "Chiroyli rasmli post, hozir yoki belgilangan vaqtda", icon: "edit", color: "#af52de", path: "/admin/post" },
      { t: "Avtosalonlar", s: "Ro'yxat, to'xtatish, paket postlari", icon: "building", color: "#af52de", data: "admin_dealers" },
      { t: "Salon reklamalari", s: "Faollar, ilovadan olish, o'chirish", icon: "megaphone", color: "#ff2d55", data: "admin_salon_ads" },
      { t: "Statuslar", s: "VIP, TOP, Shoshilinch, Premium — hisobot", icon: "star", color: "#ffb300", data: "admin_vip" },
    ] },
    { title: "Sozlash", items: [
      { t: "Narxlar va to'lovlar", s: "Statuslar, salon tariflari, pullik rejim", icon: "tag", color: "#34c759", data: "admin_prices" },
      { t: "Sozlamalar", s: "Karta, havola, TOP vaqti, limitlar, ko'rishlar", icon: "gear", color: "#8e8e93", data: "admin_settings" },
      { t: "Katalog", s: "Marka, model, kraska, korobka, probeg", icon: "car", color: "#5856d6", data: "admin_catalog" },
      { t: "E'lon limiti", s: "Bitta foydalanuvchiga nechta faol e'lon", icon: "gauge", color: "#ff9500", data: "admin_adlimit" },
      { t: "Avto-xabarlar", s: "Bot o'zi yuboradigan xabarlar", icon: "clock", color: "#30b0c7", data: "admin_autoposts" },
    ] },
    { title: "Tahlil va kanal", items: [
      { t: "Statistika", s: "Foydalanuvchilar, e'lonlar, kanal", icon: "gauge", color: "#007aff", data: "admin_stats" },
      { t: "Konkurs (Top-10)", s: "Taklif qilganlar reytingi", icon: "gift", color: "#ff9500", data: "admin_top" },
      { t: "Top qidiruvlar", s: "Nimani ko'p qidirishyapti", icon: "search", color: "#34c759", data: "admin_topsearch" },
      { t: "Eng ko'p ko'rilganlar", s: "Ko'rishlar va qo'ng'iroqlar reytingi", icon: "eye", color: "#ff9500", data: "admin_top_views" },
      { t: "Jonli panel (widget)", s: "Botdagi chatingizga yangilanib turadigan karta", icon: "gauge", color: "#5856d6", data: "admin_dash" },
      { t: "Narx grafigi", s: "Kanalga grafik yuborish", icon: "calc", color: "#5856d6", data: "admin_chart", confirm: "Narx grafigi kanalga yuboriladi. Davom etasizmi?" },
      { t: "Haftalik analitika", s: "Kanalga yuborish", icon: "calendar", color: "#30b0c7", data: "admin_test_analytics", confirm: "Haftalik analitika kanalga yuboriladi. Davom etasizmi?" },
      { t: "Kunlik TOP-5", s: "Kanalga yuborish", icon: "star", color: "#ffb300", data: "admin_test_top5", confirm: "Kunlik TOP-5 kanalga yuboriladi. Davom etasizmi?" },
      { t: "7 kunlik UP xabari", s: "Sotuvchilarga eslatma yuborish", icon: "bell", color: "#ff2d55", data: "admin_send_7day", confirm: "Sotuvchilarga 7 kunlik UP xabari yuboriladi. Davom etasizmi?" },
    ] },
    { title: "Qo'shimcha", items: [
      { t: "Buyruqlar", s: "/up, /ban, /unban, /xabar, /top va boshqalar", icon: "edit", color: "#8e8e93", path: "/admin/cmd" },
      { t: "Qo'llanma", s: "Barcha admin buyruqlari tavsifi", icon: "check", color: "#8e8e93", data: "admin_help" },
    ] },
  ];
  // 🛠 Texnik ishlar: botni foydalanuvchilar uchun vaqtincha o'chirish / qayta yoqish
  function maintCard(mt) {
    var since = "";
    if (mt.on && mt.since) { var d = new Date(mt.since); since = " · " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2) + " dan beri"; }
    var btn = h("button", { type: "button", class: "btn" + (mt.on ? " a-m-on" : " danger"), text: mt.on ? "🟢 Botni yoqish" : "🛠 Texnik ishlarni boshlash" });
    btn.onclick = function () {
      var msg = mt.on
        ? "Bot hamma uchun yoqilsinmi? Kanalga «✅ Bot yana ishlayapti» xabari ketadi va shu vaqtda botga yozganlarga xabar boradi."
        : "Texnik ishlar boshlansinmi? Kanalga «🛠 Texnik ishlar» xabari ketadi, foydalanuvchilar bot va ilovadan foydalana olmaydi (siz odatdagidek ishlaysiz).";
      confirmBox(msg, function () {
        btn.disabled = true; btn.textContent = "Bajarilmoqda…";
        api("/api/admin/maintenance", { json: { on: !mt.on } }).then(function (r) {
          if (!r || !r.ok) { btn.disabled = false; btn.textContent = mt.on ? "🟢 Botni yoqish" : "🛠 Texnik ishlarni boshlash"; toast((r && r.error) || "Bajarib bo'lmadi"); return; }
          haptic("success");
          toast(r.on ? "🛠 Texnik ishlar yoqildi" + (r.channelOk === false ? " (kanalga yuborilmadi!)" : "") : "✅ Bot yoqildi" + (r.notified ? " · " + r.notified + " kishiga xabar" : ""));
          loadAdminSummary().then(function () { render(); });
        });
      });
    };
    return h("div", { class: "a-maint" + (mt.on ? " on" : "") }, [
      h("div", { class: "a-m-head" }, [
        h("span", { class: "a-m-dot", "aria-hidden": "true" }),
        h("div", null, [
          h("b", { text: mt.on ? "Texnik ishlar yoqilgan" : "Bot ishlayapti" }),
          h("span", { text: mt.on ? "Foydalanuvchilar bot va ilovadan foydalana olmaydi" + since : "Hamma foydalanuvchilar uchun ochiq" }),
        ]),
      ]),
      btn,
    ]);
  }
  var adminSum = null;
  function loadAdminSummary() {
    return api("/api/admin/summary").then(function (r) { if (r && r.ok) adminSum = r; return r; });
  }
  // Telegram HTML (bot matni) → xavfsiz DOM: faqat b/i/u/s/code/pre/a/br; tg://user havolasi → foydalanuvchi kartasi
  function safeHtml(html) {
    var box = h("div", { class: "bot-text" });
    var doc;
    try { doc = new DOMParser().parseFromString("<div>" + String(html || "").replace(/\n/g, "<br>") + "</div>", "text/html"); } catch (e) { box.textContent = String(html || ""); return box; }
    var MAP = { b: "b", strong: "b", i: "i", em: "i", u: "u", ins: "u", s: "s", strike: "s", del: "s", code: "code", pre: "pre", blockquote: "blockquote", br: "br" };
    function walk(src, dst) {
      Array.prototype.forEach.call(src.childNodes, function (n) {
        if (n.nodeType === 3) { dst.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName.toLowerCase();
        if (tag === "a") {
          var href = n.getAttribute("href") || "";
          var um = /^tg:\/\/user\?id=(\d+)/.exec(href);
          var a = h("a", { href: "#", class: "bot-link" });
          if (um) a.addEventListener("click", function (e) { e.preventDefault(); go("/admin/user/" + um[1]); });
          else if (/^https?:\/\//.test(href)) a.addEventListener("click", function (e) { e.preventDefault(); openLink(href); });
          walk(n, a); dst.appendChild(a); return;
        }
        if (MAP[tag]) { var el = document.createElement(MAP[tag]); if (tag !== "br") walk(n, el); dst.appendChild(el); return; }
        walk(n, dst); // noma'lum teg — faqat ichidagi matn
      });
    }
    walk(doc.body.firstChild || doc.body, box);
    return box;
  }
  function stripHtml(html) { var d = safeHtml(html); return (d.textContent || "").trim(); }
  // Inline tugmalar: callback → bot handleri, url → havola
  function botKeyboard(kb, onPress) {
    var rows = (kb && kb.inline_keyboard) || [];
    if (!rows.length) return null;
    return h("div", { class: "bot-kb" }, rows.map(function (row) {
      return h("div", { class: "bot-row" }, row.map(function (b) {
        return h("button", { type: "button", class: "bot-btn" + (/^(❌|🗑)/.test(b.text) ? " danger" : /^(✅|🟢)/.test(b.text) ? " ok" : ""), text: b.text, onclick: function () {
          if (b.url) return openLink(b.url);
          if (b.web_app && b.web_app.url) return openLink(b.web_app.url);
          if (b.callback_data) onPress(b.callback_data, this);
        } });
      }));
    }));
  }
  function adminTile(label, value, sub) {
    return h("div", { class: "a-tile" }, [h("span", { class: "a-lbl", text: label }), h("b", { text: value }), sub ? h("span", { class: "a-sub", text: sub }) : null]);
  }

  // =====================================================================
  // 🧭 YANGI ADMIN PANEL: yon menyu (katta ekranda), ☰ menyu + tablar (telefonda),
  // boshqaruv paneli (dashboard) va «Imkoniyatlar» — har bir funksiyani yoqish / o'chirish
  // =====================================================================
  var ADMIN_NAV = [
    { title: null, items: [{ t: "Boshqaruv paneli", icon: "gauge", path: "/admin" }] },
    { title: "E'lonlar", items: [
      { t: "Moderatsiya", icon: "check", path: "/admin/queue", badge: function () { return adminSum && adminSum.queue ? adminSum.queue.total : 0; } },
      { t: "Statuslar va to'lovlar", icon: "star", data: "admin_vip" },
      { t: "Narxlar va tariflar", icon: "tag", data: "admin_prices" },
      { t: "Avtosalonlar", icon: "building", data: "admin_dealers" },
      { t: "Salon reklamalari", icon: "megaphone", data: "admin_salon_ads" },
    ] },
    { title: "Avto xizmatlar", items: [
      { t: "Yoqish / o'chirish", icon: "gear", path: "/admin/svc-settings" },
      { t: "Xizmatlar ro'yxati", icon: "building", path: "/admin/services" },
      { t: "Ro'yxat narxi", icon: "tag", path: "/admin/svc-pricing" },
    ] },
    { title: "Kanal", items: [
      { t: "Imkoniyatlar", icon: "clock", path: "/admin/features" },
      { t: "Ulashish", icon: "send", path: "/admin/share" },
      { t: "Post yaratish", icon: "edit", path: "/admin/post" },
      { t: "Statistika", icon: "gauge", data: "admin_stats" },
      { t: "Top qidiruvlar", icon: "search", data: "admin_topsearch" },
      { t: "Eng ko'p ko'rilganlar", icon: "eye", data: "admin_top_views" },
      { t: "Konkurs (Top-10)", icon: "gift", data: "admin_top" },
    ] },
    { title: "Foydalanuvchilar", items: [
      { t: "Foydalanuvchilar", icon: "user", path: "/admin/users" },
      { t: "Rassilka", icon: "send", path: "/admin/broadcast" },
    ] },
    { title: "Tizim", items: [
      { t: "Sozlamalar", icon: "gear", data: "admin_settings" },
      { t: "Katalog", icon: "car", data: "admin_catalog" },
      { t: "E'lon limiti", icon: "gauge", data: "admin_adlimit" },
      { t: "Jonli panel (widget)", icon: "gauge", data: "admin_dash" },
      { t: "Buyruqlar", icon: "edit", path: "/admin/cmd" },
      { t: "Qo'llanma", icon: "check", data: "admin_help" },
    ] },
  ];
  var ADMIN_TABS = [
    { t: "Bosh", path: "/admin" }, { t: "Moderatsiya", path: "/admin/queue", badge: true }, { t: "Imkoniyatlar", path: "/admin/features" },
    { t: "Ulashish", path: "/admin/share" }, { t: "Post", path: "/admin/post" }, { t: "Odamlar", path: "/admin/users" }, { t: "Rassilka", path: "/admin/broadcast" },
  ];
  function navOpen(it) { if (it.path) return replaceTo(it.path); go("/admin/bot?d=" + encodeURIComponent(it.data) + "&t=" + encodeURIComponent(it.t)); }
  function navActive(it, path, query) {
    if (it.path) return it.path === path || (it.path === "/admin/users" && path.indexOf("/admin/user/") === 0);
    return path === "/admin/bot" && query && query.get("d") === it.data;
  }
  function adminNavList(path, query, after) {
    var box = h("div", { class: "ap-nav" });
    ADMIN_NAV.forEach(function (sec) {
      if (sec.title) box.appendChild(h("div", { class: "ap-sec", text: sec.title }));
      sec.items.forEach(function (it) {
        var n = it.badge ? it.badge() : 0;
        box.appendChild(h("button", { type: "button", class: "ap-nv" + (navActive(it, path, query) ? " on" : ""), "aria-current": navActive(it, path, query) ? "page" : null, onclick: function () { if (after) after(); navOpen(it); } }, [
          icon(it.icon), h("span", { text: it.t }), n ? h("b", { text: n > 99 ? "99+" : String(n) }) : null,
        ]));
      });
    });
    return box;
  }
  function navTitle(path, query) {
    for (var i = 0; i < ADMIN_NAV.length; i++) for (var j = 0; j < ADMIN_NAV[i].items.length; j++) if (navActive(ADMIN_NAV[i].items[j], path, query)) return ADMIN_NAV[i].items[j].t;
    if (path === "/admin/bot") return (query && query.get("t")) || "Bo'lim";
    return "Admin panel";
  }
  var apSide = null;
  function burgerIcon() { var s = icon("filter"); s.innerHTML = '<path d="M4 7h16M4 12h16M4 17h16"/>'; return s; }
  function openAdminDrawer(path, query) {
    closeSheet();
    var panel = h("div", { class: "ap-drawer", role: "dialog", "aria-modal": "true", "aria-label": "Admin menyu" }, [
      h("div", { class: "ap-logo" }, [h("i", null, [icon("car")]), h("b", null, ["Avto", h("span", { text: "Bozor" })]), h("em", { text: "admin" })]),
      adminNavList(path, query, closeSheet),
      h("button", { type: "button", class: "ap-nv ap-exit", onclick: function () { closeSheet(); replaceTo("/"); } }, [icon("chev"), h("span", { text: "Ilovaga qaytish" })]),
    ]);
    sheetEl = h("div", { class: "ap-drawer-back", onclick: function (e) { if (e.target === sheetEl) closeSheet(); } }, [panel]);
    document.body.appendChild(sheetEl);
  }
  // render() har bir admin sahifasidan oldin chaqiradi
  function adminChrome(path, query) {
    if (!apSide) { apSide = h("nav", { class: "ap-side", "aria-label": "Admin menyu" }); document.body.appendChild(apSide); }
    apSide.innerHTML = "";
    apSide.appendChild(h("div", { class: "ap-logo" }, [h("i", null, [icon("car")]), h("b", null, ["Avto", h("span", { text: "Bozor" })]), h("em", { text: "admin" })]));
    apSide.appendChild(adminNavList(path, query));
    apSide.appendChild(h("button", { type: "button", class: "ap-nv ap-exit", onclick: function () { replaceTo("/"); } }, [icon("chev"), h("span", { text: "Ilovaga qaytish" })]));
    var mt = adminSum && adminSum.maintenance && adminSum.maintenance.on;
    var q = h("input", { class: "ap-q", type: "search", placeholder: "Foydalanuvchi: ism, ID yoki telefon…", "aria-label": "Foydalanuvchi qidirish" });
    q.addEventListener("keydown", function (e) { if (e.key === "Enter" && q.value.trim()) go("/admin/users?q=" + encodeURIComponent(q.value.trim())); });
    var bar = h("div", { class: "ap-top" }, [
      h("button", { type: "button", class: "ap-burger", "aria-label": "Menyu", onclick: function () { openAdminDrawer(path, query); } }, [burgerIcon()]),
      h("div", { class: "ap-crumb" }, [h("span", { text: "Admin" }), h("b", { text: navTitle(path, query) })]),
      h("span", { class: "ap-status" + (mt ? " off" : "") }, [h("i"), mt ? "Texnik ishlar" : "Bot ishlayapti"]),
      h("div", { class: "ap-search" }, [icon("search"), q]),
    ]);
    var qn = adminSum && adminSum.queue ? adminSum.queue.total : 0;
    var tabs = h("div", { class: "ap-tabs", role: "tablist" }, ADMIN_TABS.map(function (t) {
      var on = t.path === path || (t.path === "/admin/users" && path.indexOf("/admin/user/") === 0);
      return h("button", { type: "button", role: "tab", class: on ? "on" : "", "aria-selected": on ? "true" : "false", onclick: function () { if (!on) replaceTo(t.path); } }, [t.t, t.badge && qn ? h("b", { text: String(qn) }) : null]);
    }));
    return [bar, tabs];
  }

  // ---------- Kichik yordamchilar ----------
  function ago(iso) {
    var t = typeof iso === "number" ? iso : Date.parse(iso || ""); if (!t) return "";
    var m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return "hozirgina"; if (m < 60) return m + " daqiqa oldin";
    var hh = Math.round(m / 60); if (hh < 24) return hh + " soat oldin";
    return relDay(new Date(t).toISOString());
  }
  function shortMoney(n) {
    n = Number(n) || 0;
    if (n >= 1e9) return (n / 1e9).toFixed(1).replace(".", ",").replace(",0", "") + " mlrd";
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(".", ",").replace(",0", "") + " mln";
    return fmtNum(n) || "0";
  }
  function warnChips(ws) {
    ws = (ws || []);
    if (!ws.length) return null;
    return h("div", { class: "ap-chips" }, ws.map(function (w) { return h("span", { class: "ap-chip " + (w.level === "bad" ? "bad" : w.level === "warn" ? "warn" : "ok"), text: (w.level === "ok" ? "" : "⚠️ ") + w.text }); }));
  }
  function apSwitch(on, label, onChange) {
    var cb = h("input", { type: "checkbox", role: "switch", "aria-label": label });
    cb.checked = !!on;
    cb.addEventListener("change", function () { onChange(cb.checked, cb); });
    return h("span", { class: "switch sm" }, [cb, h("span", { class: "track" })]);
  }
  function setFeature(key, on, cb, title) {
    if (cb) cb.disabled = true;
    return api("/api/admin/features", { json: { key: key, on: on } }).then(function (r) {
      if (cb) cb.disabled = false;
      if (!r || !r.ok) { if (cb) cb.checked = !on; toast((r && r.error) || "Saqlab bo'lmadi"); return false; }
      haptic("success"); toast((on ? "✅ Yoqildi: " : "⛔️ O'chirildi: ") + (title || key)); return true;
    });
  }
  function toggleMaintenance(mt, after) {
    var msg = mt.on
      ? "Bot hamma uchun yoqilsinmi? Kanalga «✅ Bot yana ishlayapti» xabari ketadi va shu vaqtda botga yozganlarga xabar boradi."
      : "Texnik ishlar boshlansinmi? Kanalga «🛠 Texnik ishlar» xabari ketadi, foydalanuvchilar bot va ilovadan foydalana olmaydi (siz odatdagidek ishlaysiz).";
    confirmBox(msg, function () {
      api("/api/admin/maintenance", { json: { on: !mt.on } }).then(function (r) {
        if (!r || !r.ok) { toast((r && r.error) || "Bajarib bo'lmadi"); if (after) after(); return; }
        haptic("success");
        toast(r.on ? "🛠 Texnik ishlar yoqildi" + (r.channelOk === false ? " (kanalga yuborilmadi!)" : "") : "✅ Bot yoqildi" + (r.notified ? " · " + r.notified + " kishiga xabar" : ""));
        loadAdminSummary().then(function () { render(); });
      });
    }, after);
  }
  function apCard(title, iconName, link, children, cls) {
    return h("section", { class: "ap-card" + (cls ? " " + cls : "") }, [
      h("h3", null, [iconName ? icon(iconName) : null, h("span", { text: title }), link ? h("button", { type: "button", class: "ap-more", text: link.t + " →", onclick: link.go }) : null]),
    ].concat(children));
  }

  // ---------- 📊 BOSHQARUV PANELI ----------
  function screenAdminHome() {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    var alive = true, dash = null;
    var body = h("div", { class: "ap-dash" }); body.appendChild(skeletonCards(4)); app.appendChild(body);
    function load() {
      return Promise.all([loadAdminSummary(), api("/api/admin/dashboard")]).then(function (rs) { if (!alive) return; dash = rs[1]; draw(); });
    }
    function kpi(label, value, sub, tone, onclick) {
      return h(onclick ? "button" : "div", { type: onclick ? "button" : null, class: "ap-kpi", onclick: onclick || null }, [h("span", { class: "l", text: label }), h("b", { text: String(value) }), sub ? h("span", { class: "d " + (tone || ""), text: sub }) : null]);
    }
    function draw() {
      body.innerHTML = "";
      var r = adminSum, d = dash;
      if (!r || !r.ok || !d || !d.ok) { body.appendChild(emptyState("Yuklab bo'lmadi", (d && d.error) || (r && r.error) || "", "Qayta urinish", load, "gear")); return; }
      var k = d.kpi;
      if (r.maintenance && r.maintenance.on) body.appendChild(maintCard(r.maintenance));
      if (r.broadcast && r.broadcast.running) body.appendChild(h("button", { type: "button", class: "notice a-bc-run", onclick: function () { go("/admin/broadcast"); } }, [h("span", { text: "📢" }), h("div", null, [h("b", { text: "Rassilka ketyapti" }), h("span", { class: "s", text: (r.broadcast.success + r.broadcast.failed) + " / " + r.broadcast.total })])]));
      if (r.awaitingInput) body.appendChild(h("button", { type: "button", class: "notice", style: "width:100%;text-align:left;margin-bottom:12px", onclick: function () { go("/admin/bot?d=admin_back&wait=1"); } }, [h("span", { text: "✍️" }), h("div", null, [h("b", { text: "Bot sizdan javob kutyapti" }), h("span", { class: "s", text: "Oxirgi boshlangan o'zgartirish yakunlanmagan. Bosing — yozish yoki bekor qilish." })])]));
      var subsTxt = k.subsWeek != null ? (k.subsWeek >= 0 ? "+" : "−") + fmtNum(Math.abs(k.subsWeek)) + " shu hafta" : "";
      body.appendChild(h("div", { class: "ap-kpis" }, [
        kpi("Faol e'lonlar", fmtNum(k.activeAds) || "0", k.adsToday ? "+" + k.adsToday + " bugun" : "bugun yangi yo'q", k.adsToday ? "up" : ""),
        kpi("Tekshiruvda", r.queue.total, k.warnAds ? k.warnAds + " tasida ogohlantirish" : (k.queued ? k.queued + " ta navbatda" : "hammasi toza"), k.warnAds ? "warn" : "up", function () { replaceTo("/admin/queue"); }),
        kpi("Obunachilar", k.subs != null ? fmtNum(k.subs) : "—", subsTxt, k.subsWeek < 0 ? "down" : "up"),
        kpi("Daromad · 30 kun", shortMoney(k.income30), "so'm · " + (k.payCount30 || 0) + " ta to'lov", "up"),
      ]));
      var grid = h("div", { class: "ap-grid" });
      // ⏳ Moderatsiya
      var modRows = d.moderation.length ? d.moderation.map(function (a) {
        var row = h("div", { class: "ap-row" }, [
          a.thumb ? h("img", { class: "ap-th", src: a.thumb, alt: "", loading: "lazy" }) : h("span", { class: "ap-th" }),
          h("div", { class: "ap-rt" }, [
            h("b", { text: a.title + (a.year ? ", " + a.year : "") + " · " + fmtNum(a.price) + "$" }),
            h("small", { text: [a.region, a.source === "miniapp" ? "Ilova orqali" : "Bot orqali", ago(a.at)].filter(Boolean).join(" · ") }),
            warnChips(a.warnings),
          ]),
          h("div", { class: "ap-acts" }, [
            h("button", { type: "button", class: "ap-ok", "aria-label": "Qabul qilish", title: "Qabul qilish", onclick: function () {
              var b = this; b.disabled = true;
              api("/api/admin/action", { json: { data: "approve:" + a.id } }).then(function (res) {
                if (!res || res.ok === false) { b.disabled = false; toast((res && res.error) || "Bajarib bo'lmadi"); return; }
                haptic("success"); toast("✅ " + a.title + " — qabul qilindi"); load();
              });
            } }, [icon("check")]),
            h("button", { type: "button", class: "ap-no", "aria-label": "Rad etish", title: "Rad etish", onclick: function () { rejectSheet(a.id, false, load); } }, [h("span", { text: "✕" })]),
          ]),
        ]);
        return row;
      }) : [h("p", { class: "ap-empty", text: "Yangi e'lon yo'q — hammasi ko'rib chiqilgan 👍" })];
      grid.appendChild(apCard("Moderatsiya", "check", { t: "Hammasi (" + r.queue.total + ")", go: function () { replaceTo("/admin/queue"); } }, modRows, "w2"));
      // 📈 14 kunlik diagramma
      var max = Math.max.apply(null, d.series.map(function (x) { return x.c; }).concat([1]));
      var bars = h("div", { class: "ap-bars", role: "img", "aria-label": "Oxirgi 14 kundagi yangi e'lonlar" }, d.series.map(function (x, i) {
        return h("i", { class: i === d.series.length - 1 ? "h" : "", style: "height:" + Math.max(3, Math.round((x.c / max) * 100)) + "%", title: x.day + "-kun: " + x.c + " ta" }, [h("em", { text: String(x.c) })]);
      }));
      var axis = h("div", { class: "ap-ax" }, d.series.map(function (x, i) { return h("span", { text: i === d.series.length - 1 ? "Bugun" : (i % 2 === 0 ? String(x.day) : "") }); }));
      var wk = h("div", { class: "ap-wk" }, [
        h("div", null, [h("b", { text: String(d.week.sold) }), h("small", { text: "sotildi (7 kun)" })]),
        h("div", null, [h("b", { text: String(d.week.drops) }), h("small", { text: "narx tushirdi" })]),
        h("div", null, [h("b", { text: String(d.week.offers) }), h("small", { text: "narx taklifi" })]),
        h("div", null, [h("b", { text: fmtNum(k.users) }), h("small", { text: "foydalanuvchi" + (k.usersToday ? " (+" + k.usersToday + ")" : "") })]),
      ]);
      grid.appendChild(apCard("Yangi e'lonlar · 14 kun", "calendar", { t: "Statistika", go: function () { go("/admin/bot?d=admin_stats&t=Statistika"); } }, [bars, axis, wk], "w2"));
      // 🗓 Bugun kanalda
      var tl = d.timeline.length ? d.timeline.map(function (x) {
        return h("div", { class: "ap-tl" + (x.on ? "" : " off") }, [h("time", { text: x.time }), h("i"), h("span", { text: x.title + (x.on ? "" : " (o'chiq)") + (x.admin ? " · sizga" : "") })]);
      }) : [h("p", { class: "ap-empty", text: "Bugun rejalashtirilgan post yo'q." })];
      grid.appendChild(apCard("Bugun kanalda", "clock", { t: "Sozlash", go: function () { replaceTo("/admin/features"); } }, tl));
      // ⚡ Tez sozlamalar
      var mt = r.maintenance || { on: false };
      var quick = [h("div", { class: "ap-tg" }, [h("span", { text: "🛠 Texnik ishlar" }), apSwitch(mt.on, "Texnik ishlar", function (on, cb) { cb.checked = !on; toggleMaintenance(mt); })])];
      d.quick.forEach(function (q) { quick.push(h("div", { class: "ap-tg" }, [h("span", { text: q.title }), apSwitch(q.on, q.title, function (on, cb) { setFeature(q.key, on, cb, q.title); })])); });
      quick.push(h("button", { type: "button", class: "ap-tg link", onclick: function () { replaceTo("/admin/features"); } }, [h("span", { text: "🎨 Post ko'rinishi" }), h("b", { text: d.postLookName ? d.postLookName.replace(/🖼 |📝 /g, "") : (d.postStyle != null && STYLE_NAMES[d.postStyle]) || "—" })]));
      quick.push(h("button", { type: "button", class: "ap-tg link", onclick: function () { uiThemeSheet(draw); } }, [h("span", { text: "🖌 Ilova dizayni" }), h("b", { text: uiMode === "v2" ? "Yangi" : "Klassik" })]));
      grid.appendChild(apCard("Tez sozlamalar", "gear", { t: "Hammasi", go: function () { replaceTo("/admin/features"); } }, quick));
      // 🕒 So'nggi harakatlar
      var feed = d.feed.length ? d.feed.map(function (f) {
        return h("button", { type: "button", class: "ap-fd", onclick: function () { go("/admin/user/" + f.id); } }, [h("b", { text: f.name }), " " + f.action.replace(/^\S+\s/, "") + " · ", h("small", { text: ago(f.at) })]);
      }) : [h("p", { class: "ap-empty", text: "Hozircha harakat yo'q (bot qayta ishga tushganidan beri)." })];
      grid.appendChild(apCard("So'nggi harakatlar", "eye", null, feed, "w2"));
      // Tez amallar (telefon uchun qulay)
      grid.appendChild(apCard("Tez amallar", "plus", null, [h("div", { class: "ap-qa" }, [
        [ "🎨", "Post yaratish", function () { go("/admin/post"); } ], [ "📢", "Rassilka", function () { go("/admin/broadcast"); } ],
        [ "⚙️", "Imkoniyatlar", function () { replaceTo("/admin/features"); } ], [ "👥", "Odamlar", function () { replaceTo("/admin/users"); } ],
      ].map(function (x) { return h("button", { type: "button", onclick: x[2] }, [h("em", { text: x[0] }), x[1]]); }))], "w2"));
      body.appendChild(grid);
    }
    if (adminSum && dash) draw();
    load();
    return function () { alive = false; };
  }
  // 🖌 Mini App dizayni: Klassik (hozirgi) ↔ Yangi. Hamma foydalanuvchilarda keyingi ochilishda almashadi
  function uiThemeSheet(after) {
    function prev(v2) {
      return h("div", { class: "uit-prev" + (v2 ? " v2" : "") }, [
        h("i", { class: "uit-top" }, [h("i", { class: "uit-logo" }), h("i", { class: "uit-search" })]),
        h("i", { class: "uit-grid" }, [h("i"), h("i"), h("i"), h("i")]),
        h("i", { class: "uit-bar" }, [h("i"), h("i"), h("i", { class: "fab" }), h("i"), h("i")]),
      ]);
    }
    function opt(mode, title, sub) {
      var on = uiMode === mode;
      return h("button", { type: "button", class: "uit-opt" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false", onclick: function () {
        if (on) return closeSheet();
        api("/api/admin/features", { json: { key: "ui_v2", on: mode === "v2" } }).then(function (r) {
          if (!r || !r.ok) return toast((r && r.error) || "Saqlab bo'lmadi");
          if (catalog && catalog.flags) catalog.flags.uiV2 = mode === "v2";
          setUi(mode); haptic("success"); closeSheet();
          toast(mode === "v2" ? "🖌 Yangi dizayn yoqildi" : "🖌 Klassik dizaynga qaytildi");
          render(); // sahifa yangi dizaynda qayta chiziladi (Telegram sarlavhasi rangi ham)
        });
      } }, [prev(mode === "v2"), h("b", { text: title }), h("small", { text: sub }), h("span", { class: "uit-check", text: on ? "✓ Tanlangan" : "Tanlash" })]);
    }
    openSheet("🖌 Ilova dizayni", [
      h("div", { class: "uit-row" }, [opt("v1", "Klassik", "Hozirgi ko'rinish"), opt("v2", "Yangi", "Ko'k sarlavha, yangi kartalar")]),
      h("p", { class: "help", style: "margin:12px 2px 0", text: "Tanlov barcha foydalanuvchilarga qo'llanadi (ilovani keyingi ochishda). Istalgan payt shu yerdan qaytarasiz. Imkoniyatlar → ⚙️ Tizim → «Yangi dizayn» bilan ham bir xil." }),
    ]);
  }
  var STYLE_NAMES = { "0": "Hozirgidek", "1": "Kartochka", "2": "Yangi matn", "3": "Jadval (ramkali)", "4": "Jadval (yengil)" };

  // ---------- 📤 ULASHISH: yoqish / o'chirish, ko'rinishni ko'rib tanlash, sonlar ----------
  function screenAdminShare() {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    var alive = true, D = null;
    app.appendChild(h("h1", { class: "page", text: "Ulashish" }));
    app.appendChild(h("p", { class: "page-sub", text: "Sotuvchi e'lonini guruhlarga yuborishi uchun. Har birini alohida yoqing, ko'rinishini rasmiga qarab tanlang. Namunalar oxirgi faol e'lon bilan, raqamlar misol." }));
    var body = h("div"); body.appendChild(skeletonCards(3)); app.appendChild(body);
    function load() { api("/api/admin/share").then(function (r) { if (!alive) return; D = r; draw(); }); }
    function post(json, btn) { if (btn) btn.disabled = true; return api("/api/admin/share", { json: json }).then(function (r) { if (btn) btn.disabled = false; if (!r || !r.ok) { toast((r && r.error) || "Saqlab bo'lmadi"); return null; } return r; }); }
    // Telegram xabariga o'xshash namuna
    function mock(x) {
      var bub = h("div", { class: "tgm" }, [x.img ? h("img", { src: x.img, alt: x.name, onerror: function () { this.remove(); } }) : null]);
      var tx = h("div", { class: "tgm-t" }); tx.appendChild(safeHtml(x.html)); bub.appendChild(tx);
      return h("div", { class: "tgp" }, [bub, x.btns.length ? h("div", { class: "tgk" }, x.btns.map(function (b) { return h("span", { text: b }); })) : null,
        x.app ? h("div", { class: "tga" }, [h("small", { text: "+ ilovada, «Mening e'lonlarim»" }), shareProgress({ reward: { cur: Math.round(need() * 0.7), need: need(), ups: 1 } })]) : null]);
    }
    function need() { return D.nums.filter(function (x) { return x.key === "need"; })[0].val; }
    function part(P) {
      var row = h("div", { class: "shv-list" });
      function drawList() {
        row.innerHTML = "";
        P.list.forEach(function (x) {
          var on = P.fixed ? false : P.multi ? P.cur.indexOf(x.k) >= 0 : P.cur === x.k;
          row.appendChild(h("div", { class: "shv" + (on ? " on" : "") }, [
            h("div", { class: "shv-h" }, [h("i", { text: P.n + x.k }), h("b", { text: x.name })]), mock(x),
            h("div", { class: "shv-a" }, [
              P.fixed ? null : h("button", { type: "button", class: "btn sm" + (on ? "" : " secondary"), "aria-pressed": on ? "true" : "false", text: P.multi ? (on ? "✅ Yoqilgan" : "Yoqish") : on ? "✅ Tanlangan" : "Tanlash", onclick: function () { if (!P.multi && P.cur === x.k) return; post({ part: P.n, v: x.k }, this).then(function (r) { if (!r) return; P.cur = r.cur || x.k; haptic("success"); toast(P.multi ? "✅ Saqlandi" : "✅ " + P.n + x.k + " tanlandi"); drawList(); }); } }),
              h("button", { type: "button", class: "btn ghost sm", text: "👁 Botda ko'rish", onclick: function () { post({ sample: P.n, v: x.k }, this).then(function (r) { if (r) toast("👁 Namuna botdagi chatingizga yuborildi"); }); } }),
            ]),
          ]));
        });
        var sel = row.querySelector(".shv.on"); if (sel) setTimeout(function () { row.scrollLeft = Math.max(0, sel.offsetLeft - row.offsetLeft - 16); }, 0);
      }
      drawList();
      var sw = h("div", { class: "ap-frow" + (P.on ? " on" : "") }, [h("div", { class: "ap-ftxt" }, [h("span", { text: P.sub })]), h("div", { class: "ap-fact" }, [apSwitch(P.on, P.title, function (on, cb) { setFeature(P.key, on, cb, P.title).then(function (ok) { if (ok) { P.on = on; sw.classList.toggle("on", on); row.classList.toggle("off", !on); if (P.key === "shr_link" || P.key === "shr_reward" || P.key === "shr_poster") load(); } }); })])]);
      if (!P.on) row.classList.add("off");
      var kids = [sw];
      if (P.n === 2 && !D.inline) kids.push(h("div", { class: "notice" }, [h("span", { text: "⚠️" }), h("div", null, [h("b", { text: "2B uchun inline rejim yoqilmagan" }), h("span", { class: "s", text: "@BotFather → /setinline → botni tanlang → istalgan matn yozing (masalan: E'lon). Yoqilguncha 2A yuboriladi. Yoqib bo'lgach, shu sahifani qayta oching." })])]));
      if (P.n === 3) kids.push(numRow("hour"));
      if (P.n === 5) kids.push(numRow("gap"));
      if (P.n === 4) { kids.push(numRow("need")); kids.push(numRow("ups")); kids.push(numRow("max")); }
      if (D.adId) kids.push(h("p", { class: "help shv-hint", text: P.fixed ? "Ko'rinish mashinalar soniga qarab o'zi tanlanadi" : P.multi ? "Yoqilganlari odamga taklif qilinadi, u o'zi tanlaydi" : "Ko'rinishi · " + P.list.length + " xil, yonga suring" }));
      kids.push(D.adId ? row : h("p", { class: "help", text: "Namuna ko'rsatish uchun kamida bitta faol e'lon kerak." }));
      // 🖨 Yangi e'lon xabaridagi QR eslatma qatori
      if (P.n === 6 && P.on) kids.push(h("div", { class: "ap-frow" + (D.qrtip ? " on" : ""), style: "margin-top:12px" }, [h("div", { class: "ap-ftxt" }, [h("span", { text: "Yangi e'lon xabarida «Mashina oynasiga QR qog'oz yopishtiring» eslatmasi" })]),
        h("div", { class: "ap-fact" }, [apSwitch(D.qrtip, "QR qog'oz eslatmasi", function (on, cb) { setFeature("shr_qrtip", on, cb, "QR eslatmasi").then(function (ok) { if (ok) load(); }); })])]));
      return apCard(P.n + ". " + P.title, null, null, kids, "w2");
    }
    // Son: − / + yoki to'g'ridan-to'g'ri yozish
    function numRow(key) {
      var N = D.nums.filter(function (x) { return x.key === key; })[0];
      var inp = h("input", { class: "input shn", type: "text", inputmode: "numeric", maxlength: "4", value: String(N.val), "aria-label": N.label });
      function save(n) {
        n = Math.max(N.min, Math.min(N.max, n));
        if (n === N.val) { inp.value = String(N.val); return; }
        post({ num: key, val: n }).then(function (r) { if (!r) { inp.value = String(N.val); return; } N.val = r.val; inp.value = String(r.val); haptic("success"); toast("✅ Saqlandi: " + r.val + (key === "hour" ? ":00" : " " + N.unit)); if (key === "need" || key === "ups") load(); });
      }
      inp.addEventListener("change", function () { var n = parseInt(inp.value.replace(/\D/g, ""), 10); if (!n) { inp.value = String(N.val); return; } save(n); });
      return h("div", { class: "ap-tg ap-step" }, [h("span", { text: N.label }), h("div", { class: "ap-stepper" }, [
        h("button", { type: "button", class: "ap-mini", "aria-label": N.label + " kamaytirish", text: "−", onclick: function () { save(N.val - 1); } }), inp, h("small", { text: key === "hour" ? ":00" : N.unit }),
        h("button", { type: "button", class: "ap-mini", "aria-label": N.label + " ko'paytirish", text: "+", onclick: function () { save(N.val + 1); } })])]);
    }
    function statCard() {
      var S = D.stats; if (!S) return null;
      var cell = function (b, t) { return h("div", { class: "stat" }, [h("b", { text: b }), h("span", { text: t })]); };
      var kids = [h("div", { class: "stat-row stat-4" }, [cell(fmtNum(S.sent) || "0", "xabar ketdi"), cell(fmtNum(S.ads) || "0", "e'lon ulashildi"), cell(fmtNum(S.visits) || "0", "kishi kirdi"), cell(fmtNum(S.rewards) || "0", "mukofot")])];
      kids.push(h("p", { class: "help", style: "margin-top:12px", text: "🖨 QR qog'oz: " + (S.posters || 0) + " marta olindi, 30 kunda QR dan " + (S.scans || 0) + " kishi kirdi." }));
      if (S.cards) kids.push(h("p", { class: "help", text: "🎴 Kartalar, 30 kun: " + [["c", "Qaysi birini olay?"], ["g", "Muborak"], ["v", "Baholash"]].map(function (x) { return x[1] + " " + S.cards[x[0]].made + " ta, " + S.cards[x[0]].came + " kishi kirdi"; }).join(" · ") + "." }));
      if (S.shared.c >= 5 && S.other.c >= 5) kids.push(h("p", { class: "help", style: "margin-top:12px", text: "Ilovada o'rtacha ko'rish: ulashilgan e'lonlar " + S.shared.views + " (" + S.shared.c + " ta), ulashilmaganlar " + S.other.views + " (" + S.other.c + " ta). Raqamni ochganlar: " + S.shared.contacts + " va " + S.other.contacts + "." }));
      else kids.push(h("p", { class: "help", style: "margin-top:12px", text: "Ulashilgan va ulashilmagan e'lonlar solishtiruvi har birida 5 tadan e'lon yig'ilganda shu yerda chiqadi." }));
      return apCard("Natija · 30 kun", "gauge", null, kids, "w2");
    }
    function draw() {
      var y = window.scrollY; body.innerHTML = "";
      if (!D || !D.ok) { body.appendChild(emptyState("Yuklab bo'lmadi", (D && D.error) || "", "Qayta urinish", load, "send")); return; }
      var grid = h("div", { class: "ap-grid" }), sc = statCard(); if (sc) grid.appendChild(sc);
      // 👁 Ilovadagi ko'rishlar soni: UP va ertasiga eslatma xabarlarida
      grid.appendChild(apCard("Ilovadagi ko'rishlar soni", null, null, [h("div", { class: "ap-frow" + (D.views ? " on" : "") }, [h("div", { class: "ap-ftxt" }, [h("span", { text: "Sotuvchiga boradigan UP va eslatma xabarida «ilovada N kishi ko'rdi» chiqsinmi. Ilovada odam ko'payguncha o'chiq turgani ma'qul." })]),
        h("div", { class: "ap-fact" }, [apSwitch(D.views, "Ilovadagi ko'rishlar soni", function (on, cb) { setFeature("shr_views", on, cb, "Ko'rishlar soni").then(function (ok) { if (ok) load(); }); })])])], "w2"));
      D.parts.forEach(function (P) { grid.appendChild(part(P)); });
      body.appendChild(grid); window.scrollTo(0, y);
    }
    load();
    return function () { alive = false; };
  }

  // ---------- ⚙️ IMKONIYATLAR: har bir funksiyani yoqish / o'chirish ----------
  var FEAT_GROUP_INFO = {
    kanal: ["Kanal — jadval bo'yicha", "Bot belgilangan vaqtda kanalga o'zi yuboradi"],
    yangi: ["Kanal — yangi postlar", "O'yin, dayjest, maslahatlar, mundarija, story"],
    voqea: ["Kanal — voqea bo'lganda", "Narx tushganda, mashina sotilganda"],
    post: ["E'lon postining o'zida", "Tugmalar, belgilar, holat ramkalari"],
    sotuvchi: ["Sotuvchilarga", "Shaxsiy eslatmalar va narx takliflari"],
    tizim: ["Kanal tizimi va moderatsiya", "Navbat, izohlar, pullik postlar, viloyat kanallari"],
    ulash: ["📤 Ulashish", "Sotuvchi e'lonini guruhlarga yuboradi. Ko'rinish va sonlar: «Ulashish» menyusida"],
    sorov: ["🔎 Olaman e'lonlari", "«Sotib», «Ijaraga» va «Nasiyaga olaman»: kanal posti, jamlanma, mos egalarga xabar"],
  };
  var FEAT_ORDER = ["ulash", "sorov", "yangi", "kanal", "voqea", "tizim", "post", "sotuvchi"];
  function screenAdminFeatures(m, query) {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    var alive = true, data = null, filter = query.get("g") || "all", search = "";
    app.appendChild(h("h1", { class: "page", text: "Imkoniyatlar" }));
    app.appendChild(h("p", { class: "page-sub", text: "Har bir imkoniyatni alohida yoqing yoki o'chiring — o'zgarish darhol kuchga kiradi. Botdagi «⏰ Avto-xabarlar» bilan bir xil." }));
    var tools = h("div", { class: "ap-ftools" });
    var body = h("div"); body.appendChild(skeletonCards(3));
    app.appendChild(tools); app.appendChild(body);
    function load() { return api("/api/admin/features").then(function (r) { if (!alive) return; data = r; draw(); }); }
    function runFeature(it, mode) {
      var go2 = function () {
        api("/api/admin/features/run", { json: { key: it.key, mode: mode } }).then(function (r) {
          if (!r || !r.ok) { toast((r && r.error) || "Bajarib bo'lmadi"); return; }
          haptic("success"); toast(r.text || "Bajarildi");
        });
      };
      if (mode === "run") confirmBox("«" + it.btn + "» hozir kanalga yuborilsinmi?", go2); else { toast("⏳ Tayyorlanmoqda…"); go2(); }
    }
    function featRow(it) {
      var row = h("div", { class: "ap-frow" + (it.on ? " on" : "") }, [
        h("div", { class: "ap-ftxt" }, [h("b", { text: it.btn }), h("span", { text: it.title.replace(/^\S+\s/, "") }), h("small", { text: "🕒 " + it.when })]),
        h("div", { class: "ap-fact" }, [
          it.preview ? h("button", { type: "button", class: "ap-mini", title: "Namuna (botga yuboriladi)", onclick: function () { runFeature(it, "preview"); } }, [icon("eye"), "Namuna"]) : null,
          it.run ? h("button", { type: "button", class: "ap-mini", title: "Hozir kanalga yuborish", onclick: function () { runFeature(it, "run"); } }, [icon("play"), "Hozir"]) : null,
          apSwitch(it.on, it.btn, function (on, cb) { setFeature(it.key, on, cb, it.btn).then(function (ok) { if (ok) { it.on = on; row.classList.toggle("on", on); } }); }),
        ]),
      ]);
      return row;
    }
    // 📝 E'lon berish usuli: Telegram ichidagi forma / chat (savol-javob)
    function adModeCard() {
      var src = data.adSources || { app: 0, bot: 0 }, total = src.app + src.bot, pct = total ? Math.round((src.app / total) * 100) : 0;
      var desc = { app: "«E'lon berish» bosilganda Telegram ichidagi forma taklif qilinadi, ostida kichik «chatda to'ldirish» tugmasi qoladi. Tavsiya etiladi.", only: "Faqat forma. Forma ochilmasa, foydalanuvchi /chatda buyrug'i bilan eski usulda to'ldiradi.", both: "Forma va chat ikkalasi teng tanlov sifatida chiqadi (avvalgidek)." };
      var chips = h("div", { class: "chips" }, ["app", "only", "both"].map(function (k) {
        return h("button", { type: "button", class: "chip" + (k === data.adMode ? " on" : ""), text: data.adModes[k], onclick: function () {
          api("/api/admin/features", { json: { adMode: k } }).then(function (r) { if (!r || !r.ok) return toast((r && r.error) || "Saqlab bo'lmadi"); data.adMode = k; haptic("success"); toast("📝 " + data.adModes[k]); drawList(); });
        } });
      }));
      return apCard("E'lon berish usuli", "plus", null, [
        h("p", { class: "help", text: desc[data.adMode] + " Kanaldagi «E'lon berish» tugmalari ham shunga qarab ochiladi." }), chips,
        h("div", { class: "ap-share" }, [
          h("div", { class: "ap-share-bar", role: "img", "aria-label": "Oxirgi 14 kun: formadan " + pct + "%" }, [h("i", { style: "width:" + pct + "%" })]),
          h("small", { text: total ? "Oxirgi 14 kun: formadan " + src.app + " ta (" + pct + "%), chatdan " + src.bot + " ta" : "Oxirgi 14 kunda e'lon yo'q" }),
        ]),
      ], "w2");
    }
    // 🎨 Post ko'rinishi: tepadagi RASM va pastdagi MATN alohida tanlanadi
    var IMG_DESC = { "0": "Rasmlar kollaji, ustida faqat holat belgilari", k: "Rasm + oq panelda nom, narx, viloyat raqami", p: "Rasm butun kvadratda, qorong'i panel, oltin narx", m: "4 ta belgili katak va «arzon — qimmat» shkalasi", b: "Ko'k brend fon, yumaloq rasm, katta oq narx" };
    var CAP_DESC = { "0": "Eski ro'yxat ko'rinishi", "1": "Qisqa, 2 qatorli ma'lumot", "2": "Chiziqlar bilan bo'limlarga ajratilgan", "3": "Jadval, ramkali", "4": "Jadval, nuqtali", A: "Eng qisqa, ogohlantirish yig'ilgan", B: "Bozor narx oralig'i va bahosi bilan", C: "✅ ro'yxat va sotuvchi izohi" };
    function styleCard() {
      var L = data.look;
      if (!L) return h("div");
      function picker(kind, map, cur, desc) {
        return h("div", { class: "look-grid" }, Object.keys(map).map(function (k) {
          return h("button", { type: "button", class: "look-opt" + (k === cur ? " on" : ""), "aria-pressed": k === cur ? "true" : "false", onclick: function () {
            if (k === cur) return;
            var body = {}; body[kind === "img" ? "postImg" : "postCap"] = k;
            api("/api/admin/features", { json: body }).then(function (r) { if (!r || !r.ok) return toast((r && r.error) || "Bajarib bo'lmadi"); data.look = r.look; haptic("select"); toast("🎨 " + r.look.name); draw(); });
          } }, [h("b", { text: map[k] }), h("small", { text: desc[k] || "" })]);
        }));
      }
      return apCard("E'lon posti ko'rinishi", "edit", null, [
        L.running ? h("div", { class: "notice" }, [h("span", { text: "⏳" }), h("div", null, [h("b", { text: "Faol e'lonlar hozir yangi ko'rinishga o'tkazilmoqda" }), h("span", { class: "s", text: "Jarayon botda ko'rinadi. To'xtatish — pastdagi «⏹» tugmasi." })])]) : null,
        h("p", { class: "help", text: "Post ikki qismdan iborat — har birini alohida tanlang. Yangi e'lonlar shu ko'rinishda chiqadi; kanaldagi faol e'lonlarni ham o'tkazish uchun — «Faol e'lonlarga qo'llash»." }),
        h("p", { class: "look-h", text: "🖼 Tepadagi rasm" }), picker("img", L.imgStyles, L.img, IMG_DESC),
        h("p", { class: "look-h", text: "📝 Pastdagi matn" }), picker("cap", L.capStyles, L.cap, CAP_DESC),
        h("div", { class: "ap-btns" }, [
          h("button", { type: "button", class: "btn secondary", text: "👁 Namuna", onclick: function () { go("/admin/bot?d=ps_prev&t=" + encodeURIComponent("Post ko'rinishi")); } }),
          L.running
            ? h("button", { type: "button", class: "btn danger", text: "⏹ O'tkazishni to'xtatish", onclick: function () { confirmBox("E'lonlarni yangi ko'rinishga o'tkazish to'xtatilsinmi? Qolganlarini keyinroq «Faol e'lonlarga qo'llash» bilan davom ettirasiz.", function () { go("/admin/bot?d=ps_stop&t=" + encodeURIComponent("Post ko'rinishi")); }); } })
            : h("button", { type: "button", class: "btn secondary", text: "🔄 Faol e'lonlarga qo'llash", onclick: function () { confirmBox("Kanaldagi barcha faol e'lonlar «" + L.name + "» ko'rinishiga o'tkazilsinmi? Bu bir necha daqiqa davom etadi, to'xtatish mumkin.", function () { go("/admin/bot?d=ps_bulk&t=" + encodeURIComponent("Post ko'rinishi")); }); } }),
        ]),
      ], "w2");
    }
    // 🎉 «Sotildi» tabrik xabari: rasm va matn alohida, eski xabarlarni yangilash (⏹ to'xtatish bilan)
    var SOLD_IMG_DESC = { "0": "Faqat matn, rasmsiz (hozirgidek)", t: "Yashil fon, konfetti, ramkali rasm, katta «SOTILDI!»", s: "To'liq rasm, qizil dumaloq muhr, oltin narx", h: "Rasm + 3 katak (kun, narx, hudud) + «joylandi → sotildi»" };
    var SOLD_CAP_DESC = { "0": "Hozirgi «Yana bitta moshina sotildi!»", A: "3 qator: narx, kun, hudud + chaqiriq", B: "«Dekabr oyidagi 27-sotuv!» + haftalik son", C: "«Kalit topshirildi» + 3 qadam + 2 tugma" };
    function soldCard() {
      var L = data.soldLook;
      function picker(kind, map, cur, desc) {
        return h("div", { class: "look-grid" }, Object.keys(map).map(function (k) {
          return h("button", { type: "button", class: "look-opt" + (k === cur ? " on" : ""), "aria-pressed": k === cur ? "true" : "false", onclick: function () {
            if (k === cur) return;
            var b = {}; b[kind === "img" ? "soldImg" : "soldCap"] = k;
            api("/api/admin/features", { json: b }).then(function (r) { if (!r || !r.ok) return toast((r && r.error) || "Bajarib bo'lmadi"); data.soldLook = r.soldLook; haptic("select"); toast("🎉 " + r.soldLook.name); draw(); });
          } }, [h("b", { text: map[k] }), h("small", { text: desc[k] || "" })]);
        }));
      }
      var T = "«Sotildi» xabari";
      var stat = L.running
        ? h("div", { class: "notice" }, [h("span", { text: "⏳" }), h("div", null, [h("b", { text: "Eski «Sotildi» xabarlari yangilanmoqda" + (L.progress ? " — " + L.progress.done + "/" + L.progress.total : "") }), h("span", { class: "s", text: "To'xtatish — pastdagi «⏹» tugmasi. Qolganlari keyin davom ettiriladi." })])])
        : h("p", { class: "help", style: "margin-top:10px", text: "Kanalda: " + L.known + " ta xabar botga tanish" + (L.todo ? " (" + L.todo + " tasi hali eski ko'rinishda)" : "") + "." + (L.unknown ? " " + L.unknown + " ta eski xabarni bot hali tanimaydi — ularni kanaldan belgilab, botga forward qiling (bir yo'la 100 tagacha), keyin «Eski xabarlarni yangilash»." : "") });
      return apCard("«Sotildi» xabari ko'rinishi", "check", null, [
        h("p", { class: "help", text: "Mashina sotilganda kanalda e'longa javob sifatida chiqadigan tabrik. Rasm va matnni alohida tanlang. Ko'rishlar soni hech qayerda ko'rsatilmaydi." }),
        h("p", { class: "look-h", text: "🖼 Rasm" }), picker("img", L.imgStyles, L.img, SOLD_IMG_DESC),
        h("p", { class: "look-h", text: "📝 Matn" }), picker("cap", L.capStyles, L.cap, SOLD_CAP_DESC),
        stat,
        h("div", { class: "ap-btns" }, [
          h("button", { type: "button", class: "btn secondary", text: "👁 Namuna", onclick: function () { go("/admin/bot?d=sl_prev&t=" + encodeURIComponent(T)); } }),
          L.running
            ? h("button", { type: "button", class: "btn danger", text: "⏹ Yangilashni to'xtatish", onclick: function () { confirmBox("Eski «Sotildi» xabarlarini yangilash to'xtatilsinmi? Qolganlarini keyin davom ettirish mumkin.", function () { go("/admin/bot?d=sl_stop&t=" + encodeURIComponent(T)); }); } })
            : h("button", { type: "button", class: "btn secondary", text: "🔄 Eski xabarlarni yangilash", onclick: function () { confirmBox("Kanaldagi eski «Sotildi» xabarlari «" + L.name + "» ko'rinishiga o'tkazilsinmi? Xabarlar joyida qoladi, kanalga yangi post chiqmaydi. To'xtatish mumkin.", function () { go("/admin/bot?d=sl_bulk&t=" + encodeURIComponent(T)); }); } }),
        ]),
      ], "w2");
    }
    function systemExtras() {
      var K = data.kanal || {}, out = [];
      // ⏱ Navbat
      var gaps = h("div", { class: "chips" }, [3, 5, 7, 10, 15, 30].map(function (n) {
        return h("button", { type: "button", class: "chip" + (n === K.smoothGap ? " on" : ""), text: n + " daqiqa", onclick: function () { api("/api/admin/features", { json: { gap: n } }).then(function (r) { if (!r.ok) return toast(r.error); K.smoothGap = n; toast("⏱ Oraliq: " + n + " daqiqa"); draw(); }); } });
      }));
      var ql = data.queue.length ? h("div", { class: "ap-qlist" }, data.queue.map(function (x, i) { return h("div", null, [h("b", { text: (i + 1) + ". #" + x.id + " " + x.title }), h("span", { text: fmtNum(x.price) + "$ · ~" + x.eta })]); })) : h("p", { class: "help", text: "Navbat bo'sh." });
      out.push(apCard("Postlar navbati", "clock", null, [h("p", { class: "help", text: "«Postlarni tekis tarqatish» yoqilganda tasdiqlangan e'lonlar shu oraliq bilan chiqadi. 23:00–07:00 da tasdiqlanganlari 07:00 dan boshlab." }), gaps, ql,
        data.queue.length ? h("button", { type: "button", class: "btn secondary", style: "margin-top:10px", text: "🚀 Hammasini hozir chiqarish", onclick: function () { confirmBox("Navbatdagi " + data.queue.length + " ta e'lon hozir kanalga chiqarilsinmi?", function () { api("/api/admin/features/run", { json: { mode: "flush" } }).then(function (r) { toast(r.text || r.error || ""); load(); }); }); } }) : null]));
      // 💬 Izohlar va DM holati
      out.push(apCard("Kanal ulanishlari", "shield", null, [
        h("div", { class: "ap-tg" }, [h("span", { text: "💬 Muhokama guruhi (izohlar)" }), h("b", { class: K.discussion ? "okc" : "noc", text: K.discussion ? "ulangan" : "ulanmagan" })]),
        h("div", { class: "ap-tg" }, [h("span", { text: "💸 Kanal DM (pullik takliflar)" }), h("b", { class: K.dm ? "okc" : "noc", text: K.dm ? "aniqlandi" : "hali xabar kelmagan" })]),
        K.stats ? h("p", { class: "help", text: "Bot ishga tushganidan beri: " + K.stats.spamDeleted + " ta spam o'chirildi, " + K.stats.commentsNotified + " ta izoh haqida sotuvchiga xabar berildi." }) : null,
        h("p", { class: "help", text: "Izohlar uchun: Kanal → Tahrirlash → Muhokama → guruh ulang va botni o'sha guruhga admin qiling (xabarlarni o'chirish huquqi bilan). Pullik postlar uchun: Kanal → Tahrirlash → «Xabarlar» (DM) ni yoqing va narx belgilang; botga «Xabarlarni boshqarish» huquqini bering." }),
      ]));
      // 🎁 Do'st taklif qilish
      if (data.refInfo) {
        var RI = data.refInfo;
        var numCtl = function (label, key, val, min, max, unit) {
          var v = h("b", { class: "ap-num", text: val + " " + unit });
          var setv = function (n) { n = Math.max(min, Math.min(max, n)); var body = {}; body[key] = n; api("/api/admin/features", { json: body }).then(function (r) { if (!r || !r.ok) return toast((r && r.error) || "Xato"); RI.need = r.need; RI.days = r.days; v.textContent = (key === "refNeed" ? r.need : r.days) + " " + unit; toast("✅ Saqlandi: " + r.need + " ta do'st = " + r.days + " kun VIP"); }); };
          return h("div", { class: "ap-tg ap-step" }, [h("span", { text: label }), h("div", { class: "ap-stepper" }, [
            h("button", { type: "button", class: "ap-mini", "aria-label": label + " kamaytirish", text: "−", onclick: function () { setv((key === "refNeed" ? RI.need : RI.days) - 1); } }), v,
            h("button", { type: "button", class: "ap-mini", "aria-label": label + " ko'paytirish", text: "+", onclick: function () { setv((key === "refNeed" ? RI.need : RI.days) + 1); } })])]);
        };
        var st = RI.stats || {};
        out.push(apCard("Do'st taklif qilish → bepul VIP" + (RI.on ? "" : " (o'chiq)"), "gift", null, [
          h("p", { class: "help", text: "Foydalanuvchi shuncha do'stini taklif qilsa (do'stlar kanal va botga obuna bo'lishi shart), e'loniga bepul VIP oladi. Yoqish/o'chirish — «Tizim» guruhidagi «Do'st taklif qilish» tugmasi." }),
          numCtl("👥 Kerakli do'stlar", "refNeed", RI.need, 1, 50, "ta"),
          numCtl("⭐️ VIP muddati", "refDays", RI.days, 1, 30, "kun"),
          h("p", { class: "help", style: "margin-top:8px", text: "Jami: " + (st.total || 0) + " · ✅ " + (st.ok || 0) + " · ⏳ " + (st.pending || 0) + " · 🎁 ishlatilgan " + (st.used || 0) + " · 🚪 chiqib ketgan " + (st.gone || 0) }),
        ]));
      }
      // 📥 Import (forward)
      if (data.importInfo) {
        var II = data.importInfo;
        var dchips = h("div", { class: "chips" }, [3, 5, 7, 10, 14, 0].map(function (n) {
          return h("button", { type: "button", class: "chip" + (n === II.days ? " on" : ""), text: n ? n + " kun" : "Cheksiz", onclick: function () { api("/api/admin/features", { json: { importDays: n } }).then(function (r) { if (!r || !r.ok) return toast((r && r.error) || "Xato"); II.days = n; toast("⏳ Saqlandi"); drawList(); }); } });
        }));
        var ist = II.stats && II.stats.length ? h("div", { class: "ap-qlist" }, II.stats.map(function (x) { return h("div", null, [h("b", { text: x.src || "—" }), h("span", { text: x.total + " ta · bugun " + x.today + " · faol " + x.active })]); })) : h("p", { class: "help", text: "Hali import qilinmagan." });
        out.push(apCard("Import (boshqa kanaldan)", "send", null, [
          h("p", { class: "help", text: "Boshqa kanaldagi e'lonni botga forward qiling (albom bo'lsa — hammasini birga). Bot matnni o'qib, tekshiruv kartasini yuboradi: «✅ Kanalga joylash» yoki «✏️ Tuzatish». Egasi botda yo'q, shuning uchun e'lon belgilangan muddatdan keyin kanaldan o'zi o'chadi:" }),
          dchips, h("p", { class: "help", style: "margin:12px 0 4px", text: "Oxirgi 30 kun:" }), ist,
        ]));
      }
      // 🗺 Viloyat kanallari
      var rows = (data.regionsList || []).map(function (rg) {
        var inp = h("input", { class: "input", placeholder: "@kanal yoki -100…", value: (K.regions || {})[rg] || "", "aria-label": rg + " kanali" });
        return h("div", { class: "ap-reg" }, [h("span", { text: rg }), inp, h("button", { type: "button", class: "ap-mini", text: "Saqlash", onclick: function () {
          api("/api/admin/features", { json: { region: rg, channel: inp.value.trim() || "-" } }).then(function (r) { toast(r && r.ok ? (r.removed ? "▫️ " + rg + " uzildi" : "✅ " + rg + " ulandi") : (r && r.error) || "Xato"); });
        } })]);
      });
      out.push(apCard("Viloyat kanallari", "pin", null, [h("p", { class: "help", text: "E'lon o'z viloyati kanaliga ham nusxalanadi (sotilsa — o'chiriladi). Bot o'sha kanalda admin bo'lishi kerak. Bo'sh qoldirib saqlasangiz — uziladi." })].concat(rows), "w2"));
      return out;
    }
    function draw() {
      if (!data || !data.ok) { body.innerHTML = ""; body.appendChild(emptyState("Yuklab bo'lmadi", (data && data.error) || "", "Qayta urinish", load, "gear")); return; }
      tools.innerHTML = "";
      var s = h("input", { class: "input", type: "search", placeholder: "Qidirish: dayjest, tugma, izoh…", value: search, "aria-label": "Imkoniyat qidirish" });
      s.addEventListener("input", function () { search = s.value.trim().toLowerCase(); drawList(); });
      var onN = data.items.filter(function (x) { return x.on; }).length;
      tools.appendChild(h("div", { class: "ap-fsum" }, [h("b", { text: onN + " / " + data.items.length }), " yoqilgan"]));
      tools.appendChild(h("div", { class: "search-box" }, [icon("search"), s]));
      tools.appendChild(h("div", { class: "chips scroll" }, [["all", "Hammasi"]].concat(FEAT_ORDER.map(function (g) { var t = FEAT_GROUP_INFO[g][0].replace(/^Kanal — /, ""); return [g, t.charAt(0).toUpperCase() + t.slice(1)]; })).map(function (g) {
        return h("button", { type: "button", class: "chip" + (filter === g[0] ? " on" : ""), text: g[1], onclick: function () { filter = g[0]; draw(); } });
      })));
      drawList();
    }
    function drawList() {
      body.innerHTML = "";
      var grid = h("div", { class: "ap-grid" });
      if (!search && (filter === "all" || filter === "post") && data.hasWebApp) grid.appendChild(adModeCard());
      if (!search && (filter === "all" || filter === "post")) grid.appendChild(styleCard());
      if (!search && (filter === "all" || filter === "voqea") && data.soldLook) grid.appendChild(soldCard());
      FEAT_ORDER.forEach(function (g) {
        if (filter !== "all" && filter !== g) return;
        var items = data.items.filter(function (x) { return x.group === g && (!search || (x.btn + " " + x.title + " " + x.when).toLowerCase().indexOf(search) !== -1); });
        if (!items.length) return;
        var info = FEAT_GROUP_INFO[g] || [g, ""];
        grid.appendChild(apCard(info[0], null, null, [h("p", { class: "help", text: info[1] })].concat(items.map(featRow)), "w2 ap-fgroup"));
        if (g === "tizim" && !search) systemExtras().forEach(function (c) { grid.appendChild(c); });
      });
      if (!search && filter === "all") {
        grid.appendChild(apCard("Qo'lda yuborish", "send", null, ADMIN_SECTIONS[2].items.filter(function (it) { return it.confirm; }).map(function (it) {
          return listItem({ icon: it.icon, color: it.color, title: it.t, sub: it.s, onclick: function () { confirmBox(it.confirm, function () { go("/admin/bot?d=" + encodeURIComponent(it.data) + "&t=" + encodeURIComponent(it.t)); }); } });
        }), "w2"));
        grid.appendChild(apCard("Hammasini birdan", "gear", null, [h("p", { class: "help", text: "Barcha avto-xabar va imkoniyatlarni birdaniga yoqish yoki o'chirish («TOP-3 eski ko'rinishda» bundan mustasno)." }), h("div", { class: "ap-btns" }, [
          h("button", { type: "button", class: "btn secondary", text: "✅ Hammasini yoqish", onclick: function () { confirmBox("Hamma imkoniyatlar yoqilsinmi?", function () { api("/api/admin/features", { json: { all: true } }).then(function () { toast("✅ Hammasi yoqildi"); load(); }); }); } }),
          h("button", { type: "button", class: "btn danger secondary", text: "⛔️ Hammasini o'chirish", onclick: function () { confirmBox("Hamma imkoniyatlar o'chirilsinmi? Bot kanalga o'zi hech narsa yubormaydi.", function () { api("/api/admin/features", { json: { all: false } }).then(function () { toast("⛔️ Hammasi o'chirildi"); load(); }); }); } }),
        ])], "w2"));
      }
      if (!grid.childNodes.length) grid.appendChild(emptyState("Topilmadi", "Boshqa so'z bilan qidiring.", null, null, "search"));
      body.appendChild(grid);
    }
    load();
    return function () { alive = false; };
  }

  // ---------- Kutayotganlar (moderatsiya) ----------
  function gallery(urls, cls) {
    urls = (urls || []).filter(Boolean);
    if (!urls.length) return null;
    return h("div", { class: "a-gal" + (cls ? " " + cls : "") }, urls.map(function (u, i) {
      return h("button", { type: "button", class: "a-ph", "aria-label": "Rasm " + (i + 1), onclick: function () { viewImage(urls, i); } }, [h("img", { src: u, alt: "", loading: "lazy", decoding: "async" })]);
    }));
  }
  function viewImage(urls, i) {
    var idx = i || 0;
    var img = h("img", { src: urls[idx], alt: "" });
    var counter = h("span", { class: "lb-n", text: (idx + 1) + " / " + urls.length });
    var box = h("div", { class: "lightbox", role: "dialog", "aria-label": "Rasm", onclick: function (e) { if (e.target === box || e.target === img) close(); } }, [
      img, urls.length > 1 ? counter : null,
      urls.length > 1 ? h("button", { type: "button", class: "lb-nav prev", "aria-label": "Oldingi", text: "‹", onclick: function () { step(-1); } }) : null,
      urls.length > 1 ? h("button", { type: "button", class: "lb-nav next", "aria-label": "Keyingi", text: "›", onclick: function () { step(1); } }) : null,
      h("button", { type: "button", class: "lb-x", "aria-label": "Yopish", text: "✕", onclick: function () { close(); } }),
    ]);
    function step(d) { idx = (idx + d + urls.length) % urls.length; img.src = urls[idx]; counter.textContent = (idx + 1) + " / " + urls.length; }
    function close() { box.remove(); }
    document.body.appendChild(box);
  }
  function kv(rows) {
    return h("div", { class: "a-kv" }, rows.filter(function (r) { return r && r[1]; }).map(function (r) { return h("div", null, [h("span", { text: r[0] }), h("b", { text: String(r[1]) })]); }));
  }
  function whoLine(u, extra) {
    if (!u) return null;
    return h("button", { type: "button", class: "a-who", onclick: function () { go("/admin/user/" + u.id); } }, [
      h("span", { class: "s-ava", text: initials(u.name) }), h("span", { class: "nm", text: u.name + (u.username ? " · " + u.username : "") + (u.dealer ? " · 🏢 " + u.dealer : "") }),
      extra ? h("span", { class: "a-when", text: extra }) : null, icon("chev"),
    ]);
  }
  function adFacts(a) {
    return kv([["Narx", a.price ? fmtNum(a.price) + " $" : ""], ["Yili", a.year], ["Probeg", fmtKm(a.probeg)], ["Kraska", a.paint], ["Rang", a.color], ["Korobka", a.transmission], ["Yoqilg'i", a.fuel], ["Hudud", a.region], ["Telefon", a.phone ? fmtPhone(a.phone) : ""],
      ["Tarixi", a.history && a.history !== "Ko'rsatilmagan" ? a.history : ""], ["Barter", a.barter && a.barter !== "Yo'q" ? a.barter : ""], ["Nasiya", a.nasiya && a.nasiya !== "Yo'q" ? a.nasiya : ""]]);
  }
  // ✏️ Admin: kutayotgan e'lonni tasdiqlashdan oldin tuzatish
  function adminEditSheet(it, isEdit, done) {
    var kind = isEdit === "active" ? "active" : isEdit ? "edits" : "ads"; isEdit = kind === "edits";
    var O = (catalog && catalog.options) || {};
    var init = {}, inputs = {};
    function opt(list, v) {
      var arr = (list || []).slice(); if (v && arr.indexOf(v) < 0) arr.unshift(v);
      return arr.map(function (x) { var o = h("option", { value: x, text: x }); if (x === v) o.selected = true; return o; });
    }
    function row(label, el) { return h("label", { class: "ae-f" }, [h("span", { text: label }), el]); }
    function inp(key, val, attrs) { init[key] = val == null ? "" : String(val); var el = h("input", Object.assign({ class: "input", value: init[key] }, attrs || {})); inputs[key] = el; return el; }
    function sel(key, list, val) { init[key] = val == null ? "" : String(val); var el = h("select", { class: "input" }, opt(list, init[key])); inputs[key] = el; return el; }
    var colorList = h("datalist", { id: "ae-colors" }, (O.colors || []).map(function (c) { return h("option", { value: c }); }));
    var cur = it.priceUzs ? "UZS" : "USD";
    var curSel = h("select", { class: "input ae-cur", "aria-label": "Valyuta" }, [h("option", { value: "USD", text: "$" }), h("option", { value: "UZS", text: "so'm" })]);
    curSel.value = cur;
    var priceEl = inp("price", it.priceUzs || it.price, { inputmode: "numeric", disabled: !!it.priceLocked });
    var notify = h("input", { type: "checkbox", checked: true });
    var helpP = h("p", { class: "help", text: "Faqat o'zgartirgan maydonlaringiz saqlanadi. Keyin «Qabul qilish»ni bossangiz, kanalga tuzatilgan holda chiqadi." });
    var btn = h("button", { type: "button", class: "btn", text: "💾 Saqlash", onclick: save });
    var form = [
      row("Mashina (marka va model)", inp("carDetails", it.title)),
      h("div", { class: "ae-row" }, [row("Yili", inp("year", it.year, { inputmode: "numeric", maxlength: 4 })), row("Probeg (km yoki «Salon»)", inp("probeg", it.probeg))]),
      h("div", { class: "ae-row" }, [row("Kraska", sel("paint", O.paints, it.paint)), row("Rangi", inp("color", it.color, { list: "ae-colors" }))]),
      h("div", { class: "ae-row" }, [row("Korobka", sel("transmission", O.transmissions, it.transmission)), row("Yoqilg'i", sel("fuel", O.fuels, it.fuel))]),
      h("div", { class: "ae-row" }, [row(it.priceLocked ? "Narxi (ijara/nasiya — o'zgarmaydi)" : "Narxi", priceEl), row("Valyuta", curSel)]),
      h("div", { class: "ae-row" }, [row("Viloyat", sel("region", O.regions, it.region)), row("Telefon", inp("phone", it.phone, { inputmode: "tel" }))]),
      row("Tarixi", inp("history", it.history)),
      h("div", { class: "ae-row" }, [row("Barter", inp("barter", it.barter)), row("Nasiya", inp("nasiya", it.nasiya))]),
      colorList,
      h("label", { class: "ae-chk" }, [notify, h("span", { text: "Sotuvchiga nima o'zgarganini yuborish" })]),
      helpP,
      h("div", { class: "actions" }, [btn]),
    ];
    curSel.disabled = !!it.priceLocked;
    function save() {
      var f = {}, n = 0;
      Object.keys(inputs).forEach(function (k) {
        var v = String(inputs[k].value || "").trim();
        if (v !== init[k]) { f[k] = v; n++; }
      });
      if (curSel.value !== cur && !it.priceLocked) { f.price = String(inputs.price.value || "").trim(); if (!("price" in f)) n++; }
      if ("price" in f) f.currency = curSel.value;
      if (it.priceLocked) delete f.price;
      if (!Object.keys(f).length) { toast("Hech narsa o'zgarmadi"); return; }
      btn.disabled = true; btn.classList.add("busy");
      api("/api/admin/ad-edit", { json: { kind: kind, id: isEdit ? it.editId : it.id, f: f, notify: notify.checked } }).then(function (r) {
        btn.disabled = false; btn.classList.remove("busy");
        if (!r.ok) { toast(r.error || "Xato"); return; }
        closeSheet(); haptic("success"); toast(r.text || "Saqlandi"); if (done) done();
      });
    }
    openSheet(isEdit ? "Tahrirni tuzatish · e'lon #" + it.oldAdId : "E'lonni tuzatish · #" + it.id, form);
    if (kind === "active" && it.status === "active") helpP.textContent = "Faqat o'zgartirgan maydonlaringiz saqlanadi. Kanaldagi post (rasm va matn) ham darhol yangilanadi.";
  }
  function rejectSheet(id, isEdit, done) {
    var reasons = ["Rasmlar sifatsiz yoki xiralashgan", "Narx noto'g'ri (masalan, so'mda yozilgan)", "Ma'lumotlar to'liq emas yoki xato", "Bu mashina allaqachon sotilgan", "Takroriy e'lon"];
    var ta = h("textarea", { class: "input", rows: 3, placeholder: "Yoki sababni o'zingiz yozing...", "aria-label": "Rad etish sababi" });
    var btn = h("button", { type: "button", class: "btn danger", text: "Rad etish va sababini yuborish", onclick: function () { send(ta.value); } });
    function send(reason) {
      reason = String(reason || "").trim();
      if (!reason) { toast("Sababni tanlang yoki yozing"); return; }
      btn.disabled = true;
      api("/api/admin/reject", { json: { id: id, isEdit: isEdit, reason: reason } }).then(function (r) {
        btn.disabled = false;
        if (!r.ok) { toast(r.error || "Xato"); return; }
        closeSheet(); haptic("success"); toast("❌ Rad etildi, sotuvchiga sabab yuborildi"); done();
      });
    }
    openSheet(isEdit ? "Tahrirni rad etish" : "E'lonni rad etish", [
      h("div", { class: "a-reasons" }, reasons.map(function (t) { return h("button", { type: "button", class: "chip", text: t, onclick: function () { ta.value = t; } }); })),
      ta, h("p", { class: "help", text: "Sabab sotuvchiga bot orqali yuboriladi." }), btn,
    ]);
  }
  // 🔎 «Olaman» e'loni: rad etish sababi va tuzatish
  function wantAdmin(json, btn, okText, done) {
    if (btn) { btn.disabled = true; btn.classList.add("busy"); }
    api("/api/admin/wanted", { json: json }).then(function (r) {
      if (btn) { btn.disabled = false; btn.classList.remove("busy"); }
      if (!r.ok) return toast(stripHtml(r.error || "Xato"));
      haptic("success"); closeSheet(); toast(typeof okText === "function" ? okText(r) : okText); done();
    });
  }
  function wantRejectSheet(it, done) {
    var ta = h("textarea", { class: "input", rows: 3, placeholder: "Yoki sababni o'zingiz yozing...", "aria-label": "Rad etish sababi" });
    openSheet("E'lonni rad etish · S" + it.id, [
      h("div", { class: "a-reasons" }, ["Ma'lumot to'liq emas", "Narx real emas", "Telefon raqam noto'g'ri", "Takroriy e'lon", "Reklama yoki boshqa mavzu"].map(function (t) { return h("button", { type: "button", class: "chip", text: t, onclick: function () { ta.value = t; } }); })),
      ta, h("p", { class: "help", text: "Sabab e'lon egasiga bot orqali yuboriladi." }),
      h("button", { type: "button", class: "btn danger", text: "Rad etish", onclick: function () { var v = ta.value.trim(); if (!v) return toast("Sababni tanlang yoki yozing"); wantAdmin({ id: it.id, action: "no", reason: v }, this, "❌ Rad etildi", done); } }),
    ]);
  }
  function wantEditSheet(it, done) {
    var init = {}, inputs = {};
    function row(key, label, val, attrs) { init[key] = val == null ? "" : String(val); inputs[key] = h("input", Object.assign({ class: "input", value: init[key] }, attrs || {})); return h("label", { class: "ae-f" }, [h("span", { text: label }), inputs[key]]); }
    var regs = (it.kind === "buy" ? [WANT_ALL_UZ] : []).concat(catalog.options && catalog.options.regions || []);
    init.region = it.region; inputs.region = h("select", { class: "input" }, regs.map(function (x) { return h("option", { value: x, text: x }); })); inputs.region.value = it.region;
    var curT = it.cur === "USD" ? "$" : "so'm";
    openSheet("Tuzatish · S" + it.id, [
      row("models", "Mashina (vergul bilan; bo'sh — istalgan)", it.modelsText),
      h("div", { class: "ae-row" }, [row("yearFrom", "Yili, dan", it.yearFrom, { inputmode: "numeric", maxlength: 4 }), row("yearTo", "gacha", it.yearTo, { inputmode: "numeric", maxlength: 4 })]),
      it.kind === "nasiya" ? h("div", { class: "ae-row" }, [row("down", "Boshlang'ich, " + curT, it.down || "", { inputmode: "numeric" }), row("monthly", "Oyiga, " + curT, it.monthly || "", { inputmode: "numeric" })])
        : row("budget", (it.kind === "buy" ? "Narxi gacha, " : "Byudjet, ") + (it.kind === "buy" ? curT : "so'm"), it.budget || "", { inputmode: "numeric" }),
      h("div", { class: "ae-row" }, [h("label", { class: "ae-f" }, [h("span", { text: "Viloyat" }), inputs.region]), row("phone", "Telefon", it.phone, { inputmode: "tel" })]),
      row("about", "Izoh", it.about, { maxlength: 300 }),
      h("div", { class: "actions" }, [h("button", { type: "button", class: "btn", text: "💾 Saqlash", onclick: function () {
        var f = {}; Object.keys(inputs).forEach(function (k) { var v = String(inputs[k].value || "").trim(); if (v !== init[k]) f[k] = v; });
        if (!Object.keys(f).length) return toast("Hech narsa o'zgarmadi");
        wantAdmin({ id: it.id, action: "edit", f: f }, this, "✅ Tuzatildi", done);
      } })]),
    ]);
  }
  // Bot tugmasini (callback) bajarish — natijani qisqa xabar qilib ko'rsatamiz
  function runAction(data, btn, done) {
    if (btn) { btn.disabled = true; btn.classList.add("busy"); }
    return api("/api/admin/action", { json: { data: data } }).then(function (r) {
      if (btn) { btn.disabled = false; btn.classList.remove("busy"); }
      var msg = (r.alerts && r.alerts.filter(function (x) { return !/^⏳/.test(x); }).pop()) || (r.view && stripHtml(r.view.text)) || (r.messages && r.messages[0] && stripHtml(r.messages[0].text)) || r.error || "";
      if (!r.ok) { toast(msg || "Xato yuz berdi"); return r; }
      haptic("success");
      if (msg) toast(msg.length > 140 ? msg.slice(0, 140) + "…" : msg);
      if (done) done(r);
      return r;
    });
  }
  function actBtn(text, cls, onclick) { return h("button", { type: "button", class: "btn " + (cls || ""), text: text, onclick: onclick }); }

  function screenAdminQueue(m, query) {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    var alive = true, data = null, cur = query.get("t") || null;
    app.appendChild(h("h1", { class: "page", text: "Kutayotganlar" }));
    var tabs = h("div", { class: "chips scroll a-tabs", role: "tablist", "aria-label": "Turi" });
    var list = h("div"); list.appendChild(skeleton());
    app.appendChild(tabs); app.appendChild(list);
    function load() {
      return api("/api/admin/queue").then(function (r) {
        if (!alive) return;
        data = r;
        if (!r.ok) { list.innerHTML = ""; list.appendChild(emptyState("Yuklab bo'lmadi", r.error || "", null, null, "gear")); return; }
        if (!cur || !(data[cur] && data[cur].length)) { var f = Q_TYPES.find(function (t) { return data[t.key] && data[t.key].length; }); cur = f ? f.key : (cur || "ads"); }
        draw();
      });
    }
    function removeItem(key, pred) { data[key] = (data[key] || []).filter(function (x) { return !pred(x); }); adminSum = null; draw(); }
    function draw() {
      tabs.innerHTML = "";
      Q_TYPES.forEach(function (t) {
        var n = (data[t.key] || []).length;
        tabs.appendChild(h("button", { type: "button", role: "tab", class: "chip" + (cur === t.key ? " on" : ""), "aria-selected": cur === t.key ? "true" : "false", onclick: function () { cur = t.key; draw(); } }, [t.short, n ? h("span", { class: "a-badge", text: String(n) }) : null]));
      });
      list.innerHTML = "";
      var items = data[cur] || [];
      var T = Q_TYPES.find(function (t) { return t.key === cur; });
      if (!items.length) { list.appendChild(emptyState(T.title + " yo'q", "Hammasi ko'rib chiqilgan 👍", null, null, T.icon)); return; }
      items.forEach(function (it) { list.appendChild(queueCard(cur, it)); });
    }
    function queueCard(kind, it) {
      var el;
      if (kind === "ads" || kind === "edits") {
        var isEdit = kind === "edits";
        var canEdit = !(catalog && catalog.flags && catalog.flags.adminEdit === false);
        el = h("article", { class: "a-card" }, [
          gallery(it.photos),
          h("div", { class: "a-body" }, [
            h("div", { class: "a-title" }, [h("b", { text: it.title }), h("span", { class: "a-id", text: isEdit ? "Tahrir · e'lon #" + it.oldAdId : "#" + it.id })]),
            isEdit ? null : warnChips(it.warnings),
            it.urgent ? h("span", { class: "tag tag-urgent a-tag", text: "🔥 Qaynoq narx so'ralgan" }) : null,
            it.hasVideo ? h("span", { class: "a-note", text: "🎬 Video ham bor (botda ko'rinadi)" }) : null,
            adFacts(it),
            it.offer ? h("p", { class: "a-note", text: "🎁 " + it.offer }) : null,
            it.paid ? h("div", { class: "a-pay" }, [h("span", { text: "💳 Pullik e'lon: " + fmtNum(it.paid) + " so'm" }), it.receipt ? h("button", { type: "button", class: "a-rc", onclick: function () { viewImage([it.receipt], 0); } }, [h("img", { src: it.receipt, alt: "To'lov cheki" }), "Chekni ko'rish"]) : null]) : null,
            whoLine(it.user, relDay(it.createdAt)),
          ]),
          h("div", { class: "a-actions" }, isEdit ? [
            actBtn("✅ Tasdiqlash", "", function () { runAction("approve_edit:" + it.editId, this, function () { removeItem("edits", function (x) { return x.editId === it.editId; }); }); }),
            actBtn("❌ Rad etish", "danger secondary", function () { rejectSheet(it.editId, true, function () { removeItem("edits", function (x) { return x.editId === it.editId; }); }); }),
            canEdit ? actBtn("✏️ Tuzatish", "secondary", function () { adminEditSheet(it, true, load); }) : null,
          ] : [
            actBtn("✅ Qabul qilish", "", function () { runAction("approve:" + it.id, this, function () { removeItem("ads", function (x) { return x.id === it.id; }); }); }),
            actBtn("🔥 Qaynoq narxda", "secondary", function () { runAction("approve_hot:" + it.id, this, function () { removeItem("ads", function (x) { return x.id === it.id; }); }); }),
            actBtn("❌ Rad etish", "danger secondary", function () { rejectSheet(it.id, false, function () { removeItem("ads", function (x) { return x.id === it.id; }); }); }),
            canEdit ? actBtn("✏️ Tuzatish", "secondary", function () { adminEditSheet(it, false, load); }) : null,
          ]),
        ]);
      } else if (kind === "wanted") {
        var gone = function () { removeItem("wanted", function (x) { return x.id === it.id; }); };
        el = h("article", { class: "a-card" }, [
          h("div", { class: "a-body" }, [
            h("span", { class: "wn-badge" + (it.kind === "rent" ? "" : " " + it.kind), text: it.emoji + " " + it.kindName.toUpperCase() }),
            h("div", { class: "a-title" }, [h("b", { text: it.car }), h("span", { class: "a-id", text: "S" + it.id })]),
            h("div", { class: "wn-chips" }, it.rows.map(function (t) { return h("span", { text: t }); })),
            it.aboutMe || it.about ? h("p", { class: "wn-about", text: [it.aboutMe ? "👤 " + it.aboutMe : "", it.about ? "💬 " + it.about : ""].filter(Boolean).join("\n") }) : null,
            kv([["Joyi", it.place], ["Telefon", fmtPhone(it.phone)]]),
            whoLine(it.user, relDay(it.at)),
          ]),
          h("div", { class: "a-actions" }, [
            actBtn("✅ Qabul qilish", "", function () { wantAdmin({ id: it.id, action: "ok" }, this, function (r) { return "✅ Tasdiqlandi" + (r.matched ? " · " + r.matched + " ta egaga xabar ketdi" : ""); }, gone); }),
            actBtn("✏️ Tuzatish", "secondary", function () { wantEditSheet(it, load); }),
            actBtn("❌ Rad etish", "danger secondary", function () { wantRejectSheet(it, gone); }),
          ]),
        ]);
      } else if (kind === "bumps" || kind === "sold") {
        var sold = kind === "sold";
        el = h("article", { class: "a-card row" }, [
          it.photos[0] ? h("button", { type: "button", class: "a-thumb", onclick: function () { viewImage(it.photos, 0); } }, [h("img", { src: it.photos[0], alt: "" })]) : null,
          h("div", { class: "a-body" }, [
            h("div", { class: "a-title" }, [h("b", { text: it.title }), h("span", { class: "a-id", text: "#" + it.id })]),
            h("span", { class: "a-note", text: sold ? (it.soldPrice ? "💰 Sotuv narxi: " + fmtNum(it.soldPrice) + " $" : "💰 Sotuv narxi aytilmagan") + " · e'londa " + fmtNum(it.price) + " $" : "🚀 Kanalda tepaga ko'tarishni so'radi · " + fmtNum(it.price) + " $" }),
            whoLine(it.user, relDay(it.at)),
          ]),
          h("div", { class: "a-actions" }, sold ? [
            actBtn("✅ Kanalda «Sotildi» deb belgilash", "", function () { runAction("confirm_sold:" + it.id, this, function () { removeItem("sold", function (x) { return x.id === it.id; }); }); }),
            actBtn("Yopish", "secondary", function () { api("/api/admin/dismiss", { json: { kind: "sold", id: it.id } }).then(function () { removeItem("sold", function (x) { return x.id === it.id; }); }); }),
          ] : [
            actBtn("✅ UP qilish", "", function () { runAction("approve_bump:" + it.id, this, function () { removeItem("bumps", function (x) { return x.id === it.id; }); }); }),
            actBtn("❌ Rad etish", "danger secondary", function () { runAction("reject_bump:" + it.id, this, function () { removeItem("bumps", function (x) { return x.id === it.id; }); }); }),
          ]),
        ]);
      } else if (kind === "payments") {
        el = h("article", { class: "a-card" }, [
          it.receipt ? h("button", { type: "button", class: "a-receipt", onclick: function () { viewImage([it.receipt], 0); } }, [h("img", { src: it.receipt, alt: "To'lov cheki" }), h("span", { text: "Chekni kattalashtirish" })]) : null,
          h("div", { class: "a-body" }, [
            h("div", { class: "a-title" }, [h("b", { text: it.title + " · " + fmtNum(it.amount) + " so'm" }), it.adId ? h("span", { class: "a-id", text: "#" + it.adId }) : null]),
            h("button", { type: "button", class: "a-adlink", onclick: function () { if (it.adId) go("/ad/" + it.adId); } }, [it.photo ? h("img", { src: it.photo, alt: "" }) : null, h("span", { text: it.car + (it.adStatus && it.adStatus !== "active" ? " (faol emas)" : "") })]),
            whoLine(it.user, relDay(it.at)),
          ]),
          h("div", { class: "a-actions" }, [
            actBtn("✅ To'lovni tasdiqlash", "", function () { runAction("vip_approve:" + it.reqId, this, function () { removeItem("payments", function (x) { return x.reqId === it.reqId; }); }); }),
            actBtn("❌ Rad etish", "danger secondary", function () { var b = this; confirmBox("To'lov rad etilsinmi? Sotuvchiga xabar boradi.", function () { runAction("vip_reject:" + it.reqId, b, function () { removeItem("payments", function (x) { return x.reqId === it.reqId; }); }); }); }),
          ]),
        ]);
      } else if (kind === "salons") {
        el = h("article", { class: "a-card" }, [
          it.media ? h("button", { type: "button", class: "a-receipt wide", onclick: function () { viewImage([it.media], 0); } }, [h("img", { src: it.media, alt: "" }), it.mediaType === "video" ? h("span", { text: "🎬 Video (muqovasi)" }) : null]) : null,
          h("div", { class: "a-body" }, [
            h("div", { class: "a-title" }, [h("b", { text: it.salonName }), h("span", { class: "a-id", text: "#" + it.id })]),
            h("div", { class: "a-place" }, [it.channel ? h("span", { text: "📢 Kanal" }) : null, it.app ? h("span", { text: "📱 Ilova" }) : null, h("span", { text: it.planTitle + (it.price ? " · " + fmtNum(it.price) + " so'm" : "") })]),
            h("p", { class: "s-text a-txt", text: it.text }),
            kv([["Manzil", it.location], ["Telefon", it.phone]]),
            it.receipt ? h("button", { type: "button", class: "a-rc", onclick: function () { viewImage([it.receipt], 0); } }, [h("img", { src: it.receipt, alt: "To'lov cheki" }), "Chekni ko'rish"]) : null,
            whoLine(it.user, relDay(it.at)),
          ]),
          h("div", { class: "a-actions" }, [
            actBtn("✅ Joylash", "", function () { runAction("salon_approve:" + it.id, this, function () { removeItem("salons", function (x) { return x.id === it.id; }); }); }),
            actBtn("❌ Rad etish", "danger secondary", function () { var b = this; confirmBox("Salon reklamasi rad etilsinmi?", function () { runAction("salon_reject:" + it.id, b, function () { removeItem("salons", function (x) { return x.id === it.id; }); }); }); }),
          ]),
        ]);
      } else if (kind === "dealers") {
        el = h("article", { class: "a-card" }, [
          h("div", { class: "a-body" }, [
            h("div", { class: "a-title" }, [h("b", { text: "🏢 " + it.name })]),
            kv([["Telefon", fmtPhone(it.phone)], ["ID", it.id]]),
            whoLine(it.user, null),
          ]),
          h("div", { class: "a-actions" }, [
            actBtn("✅ Avtosalon qilish", "", function () { runAction("dealer_approve:" + it.id, this, function () { removeItem("dealers", function (x) { return x.id === it.id; }); }); }),
            actBtn("❌ Rad etish", "danger secondary", function () { runAction("dealer_reject:" + it.id, this, function () { removeItem("dealers", function (x) { return x.id === it.id; }); }); }),
          ]),
        ]);
      }
      return el;
    }
    load();
    return function () { alive = false; };
  }

  // ---------- Botdagi admin menyusi (har qanday bo'lim) ----------
  function screenAdminBot(m, query) {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    var alive = true, first = query.get("d") || "admin_back", title = query.get("t") || "";
    if (title) app.appendChild(h("h1", { class: "page", text: title }));
    var viewBox = h("div", { class: "bot-view" });
    var feed = h("div", { class: "bot-feed" });
    var inputBar = h("div", { class: "bot-input", hidden: true });
    app.appendChild(viewBox); app.appendChild(feed); app.appendChild(inputBar);
    function press(data, btn) {
      if (data === "admin_close" || (data === "admin_back" && first !== "admin_back")) { replaceTo("/admin"); return; }
      if (data === "admin_broadcast") { go("/admin/broadcast"); return; }
      if (data === "admin_pending") { go("/admin/queue"); return; }
      if (data === "ignore") return;
      if (btn) { btn.disabled = true; btn.classList.add("busy"); }
      api("/api/admin/action", { json: { data: data } }).then(function (r) { if (btn) { btn.disabled = false; btn.classList.remove("busy"); } show(r, true); });
    }
    function botBubble(msg) {
      return h("div", { class: "bot-msg" }, [
        msg.url && msg.type === "photo" ? h("button", { type: "button", class: "bot-img", onclick: function () { viewImage([msg.url], 0); } }, [h("img", { src: msg.url, alt: "" })]) : null,
        msg.type === "video" ? h("p", { class: "help", text: "🎬 Video — botdagi xabarda ko'rinadi." }) : null,
        msg.text ? safeHtml(msg.text) : null,
        botKeyboard(msg.kb, press),
      ]);
    }
    function show(r, fromPress) {
      if (!alive) return;
      if (!r.ok) {
        if (r.inBotOnly) { toast(r.error); return; }
        toast(r.error || "Xato"); return;
      }
      (r.alerts || []).filter(function (a) { return !/^⏳/.test(a); }).forEach(function (a) { toast(a); });
      if (r.closed && !r.view && !(r.messages || []).length) { replaceTo("/admin"); return; }
      if (r.view) {
        viewBox.innerHTML = "";
        viewBox.appendChild(h("div", { class: "bot-card" }, [safeHtml(r.view.text), botKeyboard(r.view.kb, press)]));
        if (fromPress) feed.innerHTML = "";
      }
      if ((r.messages || []).length) {
        if (!r.view && fromPress && !r.awaitingInput) feed.innerHTML = "";
        r.messages.forEach(function (msg) { feed.appendChild(botBubble(msg)); });
        if (!r.view && !viewBox.childNodes.length && r.messages.length) { /* faqat xabarlar — feed yetarli */ }
        setTimeout(function () { (feed.lastChild || viewBox).scrollIntoView({ behavior: "smooth", block: "nearest" }); }, 30);
      }
      setInput(!!r.awaitingInput);
    }
    var ta = h("textarea", { class: "input", rows: 1, placeholder: "Javobni yozing...", "aria-label": "Botga javob" });
    var sendBtn = h("button", { type: "button", class: "btn", text: "Yuborish", onclick: sendText });
    var cancelBtn = h("button", { type: "button", class: "btn secondary", text: "Bekor qilish", onclick: function () { api("/api/admin/cancel", { json: {} }).then(function () { setInput(false); toast("Bekor qilindi"); }); } });
    inputBar.appendChild(h("p", { class: "help", style: "margin:0 0 8px", text: "✍️ Bot sizdan javob kutyapti — yuqoridagi so'rovga javob yozing." }));
    inputBar.appendChild(ta); inputBar.appendChild(h("div", { class: "bot-input-btns" }, [cancelBtn, sendBtn]));
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendText(); } });
    function setInput(on) { inputBar.hidden = !on; if (on) setTimeout(function () { ta.focus(); }, 60); }
    function sendText() {
      var t = ta.value.trim(); if (!t) return;
      sendBtn.disabled = true;
      feed.appendChild(h("div", { class: "bot-msg mine", text: t }));
      api("/api/admin/text", { json: { text: t } }).then(function (r) {
        sendBtn.disabled = false; ta.value = "";
        if (r.ok && r.unhandled) { toast("Hozir bot javob kutmayapti."); setInput(false); return; }
        show(r, false);
      });
    }
    viewBox.appendChild(skeleton());
    api("/api/admin/action", { json: { data: first } }).then(function (r) {
      viewBox.innerHTML = "";
      show(r, false);
      if (query.get("wait")) setInput(true);
    });
    return function () { alive = false; };
  }

  // ---------- Foydalanuvchilar ----------
  function screenAdminUsers(m, query) {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    var alive = true, timer = null;
    app.appendChild(h("h1", { class: "page", text: "Foydalanuvchilar" }));
    var inp = h("input", { class: "input", type: "search", placeholder: "Ism, @username, ID yoki telefon", "aria-label": "Foydalanuvchi qidirish", value: query.get("q") || "" });
    var list = h("div", { class: "list" });
    app.appendChild(h("div", { class: "search-box", style: "margin-bottom:12px" }, [icon("search"), inp]));
    app.appendChild(list);
    function load() {
      var q = inp.value.trim();
      api("/api/admin/users?q=" + encodeURIComponent(q)).then(function (r) {
        if (!alive) return;
        list.innerHTML = "";
        if (!r.ok || !r.items.length) { list.appendChild(h("p", { class: "help", style: "padding:16px", text: q ? "Hech kim topilmadi." : "Foydalanuvchilar yo'q." })); return; }
        r.items.forEach(function (u) {
          list.appendChild(listItem({ icon: u.dealer ? "building" : "user", color: u.banned ? "#ff3b30" : u.dealer ? "#af52de" : "#007aff",
            title: u.name + (u.username ? " · " + u.username : ""), sub: "ID " + u.id + (u.dealer ? " · 🏢 " + u.dealer : "") + (u.banned ? " · 🚫 bloklangan" : "") + " · " + relDay(u.joined),
            onclick: function () { go("/admin/user/" + u.id); } }));
        });
      });
    }
    inp.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(load, 350); });
    load();
    return function () { alive = false; clearTimeout(timer); };
  }
  function runCommand(line, btn, done) {
    if (btn) btn.disabled = true;
    return api("/api/admin/command", { json: { line: line } }).then(function (r) {
      if (btn) btn.disabled = false;
      var msg = r.ok ? ((r.messages && r.messages[0] && stripHtml(r.messages[0].text)) || (r.alerts && r.alerts[0]) || "Bajarildi") : (r.error || "Xato");
      toast(msg.length > 160 ? msg.slice(0, 160) + "…" : msg);
      if (r.ok) haptic("success");
      if (done) done(r);
      return r;
    });
  }
  function screenAdminUser(m) {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    var id = Number(m[1]), alive = true;
    var body = h("div"); body.appendChild(skeleton()); app.appendChild(body);
    function load() {
      api("/api/admin/users/" + id).then(function (r) {
        if (!alive) return;
        body.innerHTML = "";
        if (!r.ok) { body.appendChild(emptyState("Topilmadi", r.error || "", null, null, "user")); return; }
        var u = r.user;
        body.appendChild(h("div", { class: "s-title" }, [h("span", { class: "s-ava big", text: initials(u.name) }), h("div", { style: "min-width:0" }, [
          h("h1", { class: "page s-name", text: u.name }),
          h("span", { class: "help", text: (u.username ? u.username + " · " : "") + "ID " + u.id + " · " + relDay(u.joined) }),
        ])]));
        var tags = [];
        if (u.banned) tags.push(h("span", { class: "badge urgent", text: "🚫 Bloklangan" }));
        if (u.dealer) tags.push(h("span", { class: "badge trust" }, [icon("shield"), "Avtosalon: " + u.dealer.name + (u.dealer.paused ? " (to'xtatilgan)" : "")]));
        if (tags.length) body.appendChild(h("div", { class: "badges", style: "margin-bottom:12px" }, tags));
        body.appendChild(h("div", { class: "a-tiles" }, [
          adminTile("E'lonlar", String(r.ads.length), r.ads.filter(function (a) { return a.status === "active"; }).length + " ta faol"),
          adminTile("Bepul UP", String(u.freeUps), "do'st taklifi: " + u.referrals),
          u.dealer ? adminTile("Paket postlari", String(u.dealer.credits), "salon reklamasi") : adminTile("Konkurs bali", String(u.contest), "Top-10"),
        ]));
        var acts = [
          listItem({ icon: "send", color: "#2aabee", title: "Xabar yozish", sub: "Bot orqali shu foydalanuvchiga", onclick: function () { msgSheet(); } }),
          u.banned
            ? listItem({ icon: "check", color: "#34c759", title: "Blokdan chiqarish", onclick: function () { runCommand("/unban " + u.id, null, load); } })
            : listItem({ icon: "trash", color: "#ff3b30", title: "Bloklash", sub: "Botdan foydalana olmaydi", danger: true, onclick: function () { confirmBox(u.name + " bloklansinmi?", function () { runCommand("/ban " + u.id, null, load); }); } }),
        ];
        if (u.dealer) {
          acts.push(listItem({ icon: "building", color: "#af52de", title: "Avtosalonni boshqarish", sub: "To'xtatish, paket postlari, o'chirish", onclick: function () { go("/admin/bot?d=" + encodeURIComponent("dealer_manage:" + u.id) + "&t=" + encodeURIComponent(u.dealer.name)); } }));
        }
        body.appendChild(h("div", { class: "list", style: "margin-top:12px" }, acts));
        if (r.payments.length) {
          body.appendChild(h("p", { class: "group-title", text: "To'lovlari" }));
          body.appendChild(h("div", { class: "list" }, r.payments.map(function (p) {
            return listItem({ icon: "card", color: p.status === "approved" ? "#34c759" : p.status === "pending" ? "#ff9500" : "#8e8e93", title: p.title + " · " + fmtNum(p.amount) + " so'm", sub: { approved: "✅ tasdiqlangan", pending: "⏳ kutilmoqda", rejected: "❌ rad etilgan" }[p.status] + " · " + relDay(p.at), chev: false });
          })));
        }
        body.appendChild(h("p", { class: "sec-title", text: "E'lonlari · " + r.ads.length }));
        if (r.ads.length) body.appendChild(h("div", { class: "cards" }, r.ads.map(function (it) { return adCard(it); })));
        else body.appendChild(h("p", { class: "help", text: "E'lonlari yo'q." }));
        function msgSheet() {
          var ta = h("textarea", { class: "input", rows: 4, placeholder: "Xabar matni", "aria-label": "Xabar matni" });
          var b = h("button", { type: "button", class: "btn", text: "Yuborish", onclick: function () {
            var t = ta.value.trim(); if (!t) return toast("Matn yozing");
            runCommand("/xabar " + u.id + " " + t, b, function (res) { if (res.ok) closeSheet(); });
          } });
          openSheet("Xabar: " + u.name, [ta, h("p", { class: "help", text: "Xabar bot nomidan yuboriladi." }), b]);
        }
      });
    }
    load();
    return function () { alive = false; };
  }

  // ---------- Rassilka ----------
  function screenAdminBroadcast() {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    var alive = true, photo = null, poll = null;
    app.appendChild(h("h1", { class: "page", text: "Rassilka" }));
    var info = h("p", { class: "page-sub", text: "Xabar botdan foydalangan hammaga yuboriladi." });
    app.appendChild(info);
    var ta = h("textarea", { class: "input", rows: 6, placeholder: "Xabar matni. <b>qalin</b>, <i>kursiv</i>, havolalar ishlaydi.", "aria-label": "Rassilka matni" });
    var preview = h("div", { class: "bot-msg a-preview" });
    var photoInput = h("input", { type: "file", accept: "image/*", class: "file-input", "aria-label": "Rasm qo'shish" });
    var photoBox = h("div", { class: "a-photo-pick" });
    var progress = h("div", { class: "a-progress", hidden: true });
    var sendBtn = h("button", { type: "button", class: "btn", text: "Hammaga yuborish", onclick: send });
    function drawPhoto() {
      photoBox.innerHTML = "";
      if (photo && photo.url) photoBox.appendChild(h("div", { class: "a-ph-sel" }, [h("img", { src: photo.url, alt: "" }), photo.status === "loading" ? h("span", { text: "Yuklanmoqda..." }) : null,
        h("button", { type: "button", class: "lb-x", "aria-label": "Rasmni olib tashlash", text: "✕", onclick: function () { photo = null; drawPhoto(); drawPreview(); } })]));
      else photoBox.appendChild(h("label", { class: "add-tile a-add" }, [photoInput, icon("camera"), "Rasm qo'shish (ixtiyoriy)"]));
    }
    function drawPreview() {
      preview.innerHTML = "";
      if (photo && photo.url) preview.appendChild(h("img", { src: photo.url, alt: "", class: "a-prev-img" }));
      preview.appendChild(ta.value.trim() ? safeHtml(ta.value) : h("span", { class: "help", text: "Ko'rinishi shu yerda chiqadi" }));
    }
    photoInput.addEventListener("change", function () {
      var f = photoInput.files && photoInput.files[0]; if (!f) return;
      photo = { url: URL.createObjectURL(f), status: "loading" }; drawPhoto(); drawPreview();
      var mine = photo;
      compressImage(f).then(function (b) { return upload("photo", b); }).then(function (r) {
        if (photo !== mine) return;
        if (!r.ok) { toast(r.error || "Rasmni yuklab bo'lmadi"); photo = null; } else { photo.token = r.token; photo.status = "ok"; }
        drawPhoto(); drawPreview();
      });
    });
    ta.addEventListener("input", drawPreview);
    app.appendChild(h("div", { class: "group" }, [h("div", { class: "field" }, [h("span", { class: "label", text: "Xabar" }), ta]), h("div", { class: "field" }, [photoBox])]));
    app.appendChild(h("p", { class: "group-title", text: "Ko'rinishi" }));
    app.appendChild(preview);
    app.appendChild(progress);
    app.appendChild(h("div", { style: "margin-top:14px" }, [sendBtn]));
    drawPhoto(); drawPreview();
    function drawJob(r) {
      if (!alive || !r || !r.ok) return;
      if (r.users) info.textContent = "Xabar " + fmtNum(r.users) + " ta foydalanuvchiga yuboriladi. Botni bloklaganlarga yetib bormaydi.";
      var j = r.job;
      if (!j) { progress.hidden = true; return; }
      var done = j.success + j.failed, pct = j.total ? Math.round(done / j.total * 100) : 100;
      progress.hidden = false;
      progress.innerHTML = "";
      progress.appendChild(h("div", { class: "a-bar" }, [h("i", { style: "width:" + pct + "%" })]));
      progress.appendChild(h("p", { class: "help", text: (j.running ? "⏳ Yuborilmoqda: " : "✅ Oxirgi rassilka tugagan: ") + done + " / " + j.total + " · yetkazildi " + j.success + " · xato " + j.failed }));
      sendBtn.disabled = !!j.running;
      if (j.running && !poll) poll = setInterval(function () { api("/api/admin/broadcast").then(drawJob); }, 1500);
      if (!j.running && poll) { clearInterval(poll); poll = null; }
    }
    function send() {
      var t = ta.value.trim();
      if (!t && !(photo && photo.token)) return toast("Matn yozing yoki rasm qo'shing");
      if (photo && photo.status === "loading") return toast("Rasm yuklanmoqda, kuting");
      confirmBox("Xabar hamma foydalanuvchilarga yuborilsinmi? Buni qaytarib bo'lmaydi.", function () {
        sendBtn.disabled = true;
        api("/api/admin/broadcast", { json: { text: t, photo: photo && photo.token } }).then(function (r) {
          if (!r.ok) { sendBtn.disabled = false; toast(r.error || "Xato"); return; }
          haptic("success"); toast("📢 Rassilka boshlandi");
          api("/api/admin/broadcast").then(drawJob);
        });
      });
    }
    api("/api/admin/broadcast").then(drawJob);
    return function () { alive = false; if (poll) clearInterval(poll); };
  }

  // ---------- 🎨 Kanalga post yaratish ----------
  function screenAdminPost() {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    var alive = true, photo = null, timer = null;
    var S = { tpl: "news", color: "blue", tag: "", title: "", subtitle: "", items: "", body: "", icon: "info", caption: "", buttons: "", presets: ["sell", "app"], pin: false, footerOff: false, footerTitle: "", footerBtn: "", when: "" };
    var TPLS = [{ id: "news", name: "📣 Yangilik" }, { id: "promo", name: "🏷 Aksiya" }, { id: "notice", name: "⚠️ E'lon" }, { id: "own", name: "🖼 O'z rasmim" }, { id: "text", name: "📝 Faqat matn" }];
    var COLORS = [{ id: "blue", name: "🔵 Ko'k" }, { id: "green", name: "🟢 Yashil" }, { id: "orange", name: "🟠 To'q sariq" }, { id: "dark", name: "⚫ Qora" }];
    var ICONS = [{ id: "info", name: "ℹ️" }, { id: "alert", name: "⚠️" }, { id: "shield", name: "🛡" }, { id: "bell", name: "🔔" }, { id: "gift", name: "🎁" }, { id: "star", name: "⭐" }, { id: "fire", name: "🔥" }, { id: "car", name: "🚗" }];
    var PRESETS = [{ id: "sell", name: "🚗 E'lon berish" }, { id: "app", name: "📱 Ilova" }, { id: "channel", name: "📢 Obuna" }, { id: "deal", name: "🔥 Arzonlar" }];
    app.appendChild(h("h1", { class: "page", text: "Kanalga post" }));
    app.appendChild(h("p", { class: "page-sub", text: "Shablonni tanlang, matnni yozing — bot chiroyli rasm yasaydi. Hozir yoki belgilangan vaqtda kanalga chiqadi." }));
    var form = h("div"), preview = h("div", { class: "pm-prev" }), listBox = h("div");
    app.appendChild(form);
    app.appendChild(h("p", { class: "group-title", text: "Ko'rinishi" }));
    app.appendChild(preview);
    var actions = h("div", { class: "pm-actions" });
    app.appendChild(actions);
    app.appendChild(listBox);
    var photoInput = h("input", { type: "file", accept: "image/*", class: "file-input", "aria-label": "Rasm" });
    photoInput.addEventListener("change", function () {
      var f = photoInput.files && photoInput.files[0]; if (!f) return;
      photo = { url: URL.createObjectURL(f), status: "loading" }; draw();
      var mine = photo;
      compressImage(f).then(function (b) { return upload("photo", b); }).then(function (r) {
        if (photo !== mine) return;
        if (!r.ok) { toast(r.error || "Rasmni yuklab bo'lmadi"); photo = null; } else { photo.token = r.token; photo.status = "ok"; }
        draw(); schedule();
      });
    });
    function fld(label, el, help) { return h("div", { class: "field" }, [h("span", { class: "label", text: label }), el, help ? h("p", { class: "help", text: help }) : null]); }
    function draw() {
      form.innerHTML = "";
      var t = S.tpl, rich = t === "news" || t === "promo" || t === "notice";
      form.appendChild(h("div", { class: "group" }, [
        fld("Shablon", chipGroup(null, function () { return TPLS; }, function (x) { return x.id === S.tpl; }, function (x) { S.tpl = x.id; draw(); schedule(true); }, { ariaLabel: "Shablon" })),
        rich ? fld("Rang", chipGroup(null, function () { return COLORS; }, function (x) { return x.id === S.color; }, function (x) { S.color = x.id; schedule(true); }, { ariaLabel: "Rang" })) : null,
      ]));
      var g = [];
      if (t === "promo" || t === "own" || t === "news") {
        var pb = h("div", { class: "a-photo-pick" });
        if (photo && photo.url) pb.appendChild(h("div", { class: "a-ph-sel" }, [h("img", { src: photo.url, alt: "" }), photo.status === "loading" ? h("span", { text: "Yuklanmoqda..." }) : null,
          h("button", { type: "button", class: "lb-x", "aria-label": "Olib tashlash", text: "✕", onclick: function () { photo = null; draw(); schedule(); } })]));
        else pb.appendChild(h("label", { class: "add-tile a-add" }, [photoInput, icon("camera"), "Rasm tanlash"]));
        g.push(fld(t === "news" ? "Rasm (ixtiyoriy)" : "Fon rasmi", pb, t === "news" ? "Chap tomonda qiyshiq kartochka bo'lib chiqadi, punktlar o'ngga o'tadi" : null));
      }
      if (rich) {
        g.push(fld("Yorliq (o'ng tepada)", textInput(S, "tag", { maxlength: 18, placeholder: t === "promo" ? "Aksiya" : t === "notice" ? "E'lon" : "Yangilik" }, schedule)));
        g.push(fld("Sarlavha", textArea(S, "title", { rows: 2, maxlength: 120, placeholder: "E'lonlar endi\nyanada qulay" }, schedule), "2-qatorga yozilgani rangli bo'ladi"));
      }
      if (t === "news" || t === "promo") g.push(fld("Qisqa izoh", textInput(S, "subtitle", { maxlength: 160, placeholder: "Sarlavha ostidagi 1–2 jumla" }, schedule)));
      if (t === "news") g.push(fld("Punktlar (6 tagacha)", textArea(S, "items", { rows: 6, placeholder: "🔥 Sarlavha — qisqa izoh\n🔔 Ikkinchi punkt — izoh" }, schedule), "Har qatorga bittadan. Emoji rasmda chiziqli belgiga aylanadi"));
      if (t === "notice") {
        g.push(fld("Belgi", chipGroup(null, function () { return ICONS; }, function (x) { return x.id === S.icon; }, function (x) { S.icon = x.id; schedule(); }, { ariaLabel: "Belgi" })));
        g.push(fld("Matn", textArea(S, "body", { rows: 4, maxlength: 600, placeholder: "Asosiy matn — rasmda chiqadi" }, schedule)));
      }
      if (rich) {
        g.push(h("div", { class: "field" }, [switchRow({ v: !S.footerOff }, "v", "Pastki panel", "«E'lon berish — bepul» va tugma ko'rinishidagi blok", function (v) { S.footerOff = !v; draw(); schedule(); })]));
        if (!S.footerOff) g.push(h("div", { class: "field row2" }, [textInput(S, "footerTitle", { maxlength: 40, placeholder: "E'lon berish — bepul", "aria-label": "Panel matni" }, schedule), textInput(S, "footerBtn", { maxlength: 24, placeholder: "Hoziroq sinang →", "aria-label": "Panel tugmasi" }, schedule)]));
      }
      if (g.length) form.appendChild(h("div", { class: "group", style: "margin-top:12px" }, g));
      form.appendChild(h("div", { class: "group", style: "margin-top:12px" }, [
        fld(t === "text" ? "Post matni" : "Rasm ostidagi matn", textArea(S, "caption", { rows: 6, maxlength: 4000, placeholder: "**qalin**, __kursiv__, [havola](https://...)" }, schedule), t === "text" ? "4000 belgigacha" : "1024 belgigacha. **qalin**, __kursiv__, ~~chizilgan~~, [matn](https://...)"),
        fld("Tugmalar", chipGroup(null, function () { return PRESETS; }, function (x) { return S.presets.indexOf(x.id) >= 0; }, function (x) { var i = S.presets.indexOf(x.id); if (i >= 0) S.presets.splice(i, 1); else S.presets.push(x.id); schedule(); }, { ariaLabel: "Tugmalar" })),
        fld("O'z tugmalaringiz", textArea(S, "buttons", { rows: 2, placeholder: "Avtosalonimiz | https://t.me/misol" }, schedule), "Har qatorga bittadan: Matn | havola"),
        h("div", { class: "field" }, [switchRow(S, "pin", "📌 Kanal tepasiga qadash", null, null)]),
      ]));
    }
    function payload() { return Object.assign({}, S, { photo: photo && photo.token }); }
    function schedule(now) { clearTimeout(timer); timer = setTimeout(doPreview, now ? 50 : 1100); }
    function doPreview() {
      if (!alive) return;
      if (photo && photo.status === "loading") return;
      if ((S.tpl === "promo" || S.tpl === "own") && !(photo && photo.token)) { preview.innerHTML = ""; preview.appendChild(h("p", { class: "help", text: "Avval rasm tanlang." })); return; }
      preview.classList.add("busy");
      api("/api/admin/post/preview", { json: payload() }).then(function (r) {
        if (!alive) return;
        preview.classList.remove("busy"); preview.innerHTML = "";
        if (!r.ok) { preview.appendChild(h("p", { class: "help", text: r.error || "Ko'rinishni tayyorlab bo'lmadi" })); return; }
        var bub = h("div", { class: "pm-bubble" });
        if (r.image) bub.appendChild(h("img", { src: r.image, alt: "Post rasmi" }));
        if (r.caption) bub.appendChild(safeHtml(r.caption));
        preview.appendChild(bub);
        var btns = S.presets.map(function (k) { return PRESETS.filter(function (p) { return p.id === k; })[0].name; })
          .concat(S.buttons.split("\n").map(function (l) { return (/^(.{1,40}?)\s*[|—–-]\s*https?:\/\//.exec(l.trim()) || [])[1]; }).filter(Boolean));
        if (btns.length) preview.appendChild(h("div", { class: "pm-kb" }, btns.map(function (b) { return h("span", { text: b }); })));
        if (r.warning) preview.appendChild(h("p", { class: "help", style: "color:var(--danger)", text: "⚠️ " + r.warning }));
      });
    }
    var whenInp = textInput(S, "when", { placeholder: "18:30 yoki 25.11 09:00", "aria-label": "Vaqt" });
    function send(withTime) {
      if (photo && photo.status === "loading") return toast("Rasm yuklanmoqda, kuting");
      if (withTime && !S.when.trim()) return toast("Vaqtni yozing: 18:30 yoki 25.11 09:00");
      var go2 = function () {
        api("/api/admin/post/send", { json: Object.assign(payload(), { when: withTime ? S.when.trim() : "" }) }).then(function (r) {
          if (!r.ok) return toast(r.error || "Xato");
          haptic("success");
          toast(withTime ? "⏰ Rejalashtirildi: " + fmtDateTime(r.runAt) : "✅ Post kanalga chiqdi");
          loadList();
        });
      };
      if (withTime) go2(); else confirmBox("Post hozir kanalga chiqsinmi?", go2);
    }
    actions.appendChild(h("button", { type: "button", class: "btn", text: "📤 Hozir yuborish", onclick: function () { send(false); } }));
    actions.appendChild(h("div", { class: "group", style: "margin-top:12px" }, [h("div", { class: "field" }, [h("span", { class: "label", text: "⏰ Belgilangan vaqtda (Toshkent)" }), h("div", { class: "pm-when" }, [whenInp, h("button", { type: "button", class: "btn sm", text: "Rejalashtirish", onclick: function () { send(true); } })])])]));
    function loadList() {
      api("/api/admin/post/list").then(function (r) {
        if (!alive) return;
        listBox.innerHTML = "";
        if (!r.ok || !r.items.length) return;
        listBox.appendChild(h("p", { class: "group-title", text: "🗓 Rejadagi postlar" }));
        listBox.appendChild(h("div", { class: "list" }, r.items.map(function (p) {
          return listItem({ icon: "clock", color: "#af52de", title: p.title || "Post", sub: fmtDateTime(p.runAt), chev: false, end: "Bekor", onclick: function () {
            confirmBox("Bu post bekor qilinsinmi?", function () { api("/api/admin/post/" + p.id + "/cancel", { json: {} }).then(function () { toast("Bekor qilindi"); loadList(); }); });
          } });
        })));
      });
    }
    draw(); schedule(true); loadList();
    return function () { alive = false; clearTimeout(timer); };
  }

  // ---------- Buyruqlar ----------
  var ADMIN_COMMANDS = [
    { c: "/up ", t: "E'lonni kanalda ko'tarish", hint: "/up 735" },
    { c: "/ban ", t: "Foydalanuvchini bloklash", hint: "/ban 123456789" },
    { c: "/unban ", t: "Blokdan chiqarish", hint: "/unban 123456789" },
    { c: "/xabar ", t: "Foydalanuvchiga xabar", hint: "/xabar 123456789 Matn" },
    { c: "/top", t: "Konkurs reytingi" },
    { c: "/reset_contest", t: "Konkursni nolga qaytarish", confirm: true },
    { c: "/tugmalar", t: "Kanal postlari tugmalarini yangilash", confirm: true },
    { c: "/katalog", t: "Katalog holati" },
    { c: "/model_qosh ", t: "Model qo'shish", hint: "/model_qosh Chevrolet | Captiva" },
    { c: "/test_top3", t: "Sinov: TOP-3 posti", confirm: true },
    { c: "/test_analytics", t: "Sinov: analitika", confirm: true },
    { c: "/test_chart", t: "Sinov: narx grafigi", confirm: true },
    { c: "/test_topsearch", t: "Sinov: top qidiruvlar", confirm: true },
    { c: "/test_sellcall", t: "Sinov: «Sotyapsizmi?» posti", confirm: true },
    { c: "/test_newbump", t: "Sinov: UP eslatmasi", confirm: true },
    { c: "/test_up", t: "Sinov: UP", confirm: true },
  ];
  function screenAdminCmd() {
    if (!me || !me.isAdmin) { replaceTo("/"); return; }
    app.appendChild(h("h1", { class: "page", text: "Buyruqlar" }));
    app.appendChild(h("p", { class: "page-sub", text: "Botdagi admin buyruqlari — xuddi botda yozgandek ishlaydi." }));
    var inp = h("input", { class: "input", placeholder: "/buyruq ...", "aria-label": "Buyruq", autocapitalize: "off", autocomplete: "off" });
    var feed = h("div", { class: "bot-feed" });
    var btn = h("button", { type: "button", class: "btn", text: "Bajarish", onclick: run });
    function run() {
      var line = inp.value.trim(); if (!line) return;
      if (line[0] !== "/") line = "/" + line;
      var c = ADMIN_COMMANDS.find(function (x) { return line.indexOf(x.c.trim()) === 0; });
      var go2 = function () {
        feed.insertBefore(h("div", { class: "bot-msg mine", text: line }), feed.firstChild);
        btn.disabled = true;
        api("/api/admin/command", { json: { line: line } }).then(function (r) {
          btn.disabled = false;
          var box = h("div", { class: "bot-msg" });
          if (!r.ok) box.appendChild(h("p", { text: r.error || "Xato" }));
          (r.alerts || []).forEach(function (a) { box.appendChild(h("p", { text: a })); });
          (r.messages || []).forEach(function (msg) {
            if (msg.url && msg.type === "photo") box.appendChild(h("button", { type: "button", class: "bot-img", onclick: function () { viewImage([msg.url], 0); } }, [h("img", { src: msg.url, alt: "" })]));
            if (msg.text) box.appendChild(safeHtml(msg.text));
          });
          if (r.ok && !(r.messages || []).length && !(r.alerts || []).length) box.appendChild(h("p", { text: "✅ Bajarildi" }));
          feed.insertBefore(box, feed.children[1] || null);
        });
      };
      if (c && c.confirm) confirmBox(line + " bajarilsinmi? Kanalga yoki foydalanuvchilarga xabar ketishi mumkin.", go2); else go2();
    }
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });
    app.appendChild(h("div", { class: "a-cmd" }, [inp, btn]));
    app.appendChild(h("div", { class: "chips a-cmd-chips" }, ADMIN_COMMANDS.map(function (c) {
      return h("button", { type: "button", class: "chip", title: c.t, onclick: function () { inp.value = c.hint ? c.c : c.c; inp.focus(); if (c.hint) toast("Masalan: " + c.hint); } }, [c.c.trim(), h("small", { text: " · " + c.t })]);
    })));
    app.appendChild(feed);
  }

  // =====================================================================
  // Navigatsiya
  // =====================================================================
  var TABS = [
    { key: "market", path: "/", label: "Bozor", icon: "search" },
    { key: "saved", path: "/saved", label: "Saqlangan", icon: "heart" },
    { key: "sell", path: "/new", label: "E'lon berish", icon: "plus", sell: true },
    { key: "my", path: "/my", label: "Mening", icon: "user" },
    { key: "services", path: "/services", label: "Xizmatlar", icon: "grid" },
  ];
  function renderTabbar(activeKey) {
    tabbar.innerHTML = "";
    var inner = h("div", { class: "tabbar-in" });
    var tabs = TABS.slice();
    if (me && me.isAdmin) tabs.push({ key: "admin", path: "/admin", label: "Admin", icon: "shield", badge: adminSum && adminSum.queue ? adminSum.queue.total : 0 });
    tabs.forEach(function (t) {
      inner.appendChild(h("button", { type: "button", class: "tab" + (t.sell ? " sell" : ""), "aria-current": t.key === activeKey ? "page" : null, onclick: function () {
        if (t.key === activeKey) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
        haptic("select");
        if (t.sell) go(t.path); else replaceTo(t.path);
      } }, [t.sell ? h("span", { class: "dot" }, [icon(t.icon)]) : icon(t.icon), t.label, t.badge ? h("span", { class: "tab-badge", text: t.badge > 99 ? "99+" : String(t.badge) }) : null]));
    });
    tabbar.appendChild(inner);
  }

  var ROUTES = [
    [/^\/$/, screenMarket, { tab: "market" }],
    [/^\/ad\/(\d+)$/, screenAd, { parent: "/" }],
    [/^\/new$/, screenNew, { parent: "/" }],
    [/^\/my$/, screenMy, { tab: "my" }],
    [/^\/saved$/, screenSaved, { tab: "saved" }],
    [/^\/welcome$/, screenWelcome, { parent: "/" }],
    [/^\/my\/ad\/(\d+)$/, screenManage, { parent: "/my" }],
    [/^\/edit\/(\d+)$/, screenEdit, { parent: "/my" }],
    [/^\/vip\/(\d+)$/, screenVip, { parent: "/my" }],
    [/^\/promo\/(urgent|top|vip|premium)\/(\d+)$/, screenPromoRoute, { parent: "/my" }],
    [/^\/services$/, screenServices, { tab: "services" }],
    [/^\/share\/(\d+)$/, screenShare, { parent: "/my" }],
    [/^\/send\/(\d+)$/, function (m, q) { return screenShare(m, q, true); }, { parent: "/" }],
    [/^\/compare$/, screenCompare, { parent: "/saved" }],
    [/^\/cmp\/(\d+)$/, screenCmp, { parent: "/" }],
    [/^\/muborak$/, screenGreet, { parent: "/services" }],
    [/^\/evaluate$/, screenEvaluate, { parent: "/services" }],
    [/^\/credit$/, screenCredit, { parent: "/services" }],
    [/^\/referral$/, screenReferral, { parent: "/services" }],
    [/^\/qs\/(\d+)$/, screenQuickOffer, { parent: "/" }],
    [/^\/svc\/(\w+)$/, screenSvcList, { parent: "/services" }],
    [/^\/svc-add$/, screenSvcAdd, { parent: "/services" }],
    [/^\/wanted$/, screenWanted, { parent: "/" }],
    [/^\/wanted\/new$/, screenWantedNew, { parent: "/wanted" }],
    [/^\/svc-item\/(\d+)$/, screenSvcItem, { parent: "/services" }],
    [/^\/svc-book\/(\d+)$/, screenSvcBook, { parent: "/services" }],
    [/^\/svc-bookings$/, screenSvcBookings, { parent: "/services" }],
    [/^\/svc-mine$/, screenSvcMine, { parent: "/services" }],
    [/^\/svc-cab\/(\d+)$/, screenSvcCab, { parent: "/services" }],
    [/^\/cabinet$/, screenCabinet, { parent: "/services" }],
    [/^\/admin\/services$/, screenAdminServices, { parent: "/admin" }],
    [/^\/admin\/svc-pricing$/, screenAdminSvcPricing, { parent: "/admin/services" }],
    [/^\/admin\/svc-settings$/, screenAdminSvcSettings, { parent: "/admin" }],
    [/^\/dealer$/, screenDealer, { parent: "/services" }],
    [/^\/salon-ad$/, screenSalonAd, { parent: "/services" }],
    [/^\/salon\/(\d+)$/, screenSalon, { parent: "/" }],
    // 🖥 Admin
    [/^\/admin$/, screenAdminHome, { tab: "admin" }],
    [/^\/admin\/queue$/, screenAdminQueue, { parent: "/admin" }],
    [/^\/admin\/bot$/, screenAdminBot, { parent: "/admin" }],
    [/^\/admin\/users$/, screenAdminUsers, { parent: "/admin" }],
    [/^\/admin\/user\/(\d+)$/, screenAdminUser, { parent: "/admin/users" }],
    [/^\/admin\/broadcast$/, screenAdminBroadcast, { parent: "/admin" }],
    [/^\/admin\/post$/, screenAdminPost, { parent: "/admin" }],
    [/^\/admin\/cmd$/, screenAdminCmd, { parent: "/admin" }],
    [/^\/admin\/share$/, screenAdminShare, { parent: "/admin" }],
    [/^\/admin\/features$/, screenAdminFeatures, { parent: "/admin" }],
  ];
  var cleanup = null, currentTab = null;
  function render() {
    var raw = location.hash.slice(1) || "/";
    var qi = raw.indexOf("?");
    var path = qi === -1 ? raw : raw.slice(0, qi);
    var query = new URLSearchParams(qi === -1 ? "" : raw.slice(qi + 1));
    if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
    hideActionBar();
    closeSheet();
    if (maintMode) { showMaintenance(); return; }
    setMain(null);
    var route = null, match = null;
    for (var i = 0; i < ROUTES.length; i++) { match = path.match(ROUTES[i][0]); if (match) { route = ROUTES[i]; break; } }
    if (!route) { replaceTo("/"); return; }
    var meta = route[2];
    currentParent = meta.parent || "/";
    var isTab = !!meta.tab;
    document.body.classList.toggle("has-tabbar", isTab);
    tabbar.hidden = !isTab;
    currentTab = isTab ? meta.tab : null;
    if (isTab) renderTabbar(meta.tab);
    if (inTelegram && tg.BackButton) { if (isTab) tg.BackButton.hide(); else tg.BackButton.show(); }
    app.innerHTML = "";
    // 🧭 Admin sahifalari: yon menyu (katta ekran) / ☰ + tablar (telefon)
    var isAdminPage = path.indexOf("/admin") === 0 && me && me.isAdmin;
    document.body.classList.toggle("admin-mode", !!isAdminPage);
    if (isAdminPage) adminChrome(path, query).forEach(function (el) { app.appendChild(el); });
    if (route[1] !== screenMarket) window.scrollTo(0, 0);
    setHeaderBlue(route[1] === screenMarket || route[1] === screenMy || !!isAdminPage);
    cleanup = route[1](match, query) || null;
  }

  // =====================================================================
  // Ishga tushirish
  // =====================================================================
  function gate(title, text, actions) {
    tabbar.hidden = true; document.body.classList.remove("has-tabbar");
    if (inTelegram && tg.BackButton) tg.BackButton.hide();
    setMain(null);
    app.innerHTML = "";
    app.appendChild(messageScreen(title, text, actions));
  }
  var openLogged = false; // "Ilovani ochdi" logga faqat bir marta yozilsin
  // Kanal postidagi havola: t.me/arzonida_bot?startapp=ad_634 → ilova shu e'lonni ochadi
  var startParam = "";
  try { startParam = String((tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || new URLSearchParams(location.search).get("tgWebAppStartParam") || ""); } catch (e) {}
  if (!/^[a-z0-9_]{1,40}$/i.test(startParam)) startParam = "";
  var startApplied = false;
  var pendingOfferAd = null, pendingRentAd = null;
  function startRoute(p) {
    var m = /^ad_(\d+)$/.exec(p);
    if (m) return "/ad/" + m[1];
    m = /^cmp_(\d+)$/.exec(p); if (m) return "/cmp/" + m[1]; // 🤔 do'sti maslahat so'ragan
    m = /^muborak_(\d+)$/.exec(p); if (m) return "/muborak?ad=" + m[1];
    if (p === "muborak" || /^gr_\d+$/.test(p)) return "/muborak";
    if (/^ev_\d+$/.test(p)) return "/evaluate";
    m = /^(?:sh|qr)_(\d+)$/.exec(p); if (m) return "/ad/" + m[1]; // 📤 sotuvchi guruhga ulashgan havola
    // Kanal postidagi «💬 Narx taklif» — e'lon ochiladi va taklif oynasi o'zi chiqadi
    m = /^of_(\d+)$/.exec(p);
    if (m) { pendingOfferAd = Number(m[1]); return "/ad/" + m[1]; }
    // Kanaldagi ijara postidagi «🔑 Ijaraga so'rov» — e'lon ochiladi va so'rov oynasi chiqadi
    m = /^svc_(\d+)$/.exec(p) || /^[a-z0-9-]{1,48}_s(\d+)$/.exec(p); if (m) return "/svc-item/" + m[1]; // 🛠 xizmat sahifasi (aqua-wash_s12)
    m = /^svcb_(\d+)$/.exec(p); if (m) return "/svc-cab/" + m[1] + "?tab=book"; // 📅 egasi: bronlar
    m = /^qs_(\d+)$/.exec(p); if (m) return "/qs/" + m[1]; // ⚡ salon: narx taklifi
    m = /^qsm_(\d+)$/.exec(p); if (m) return "/my/ad/" + m[1]; // ⚡ sotuvchi: takliflar
    m = /^rq_(\d+)$/.exec(p);
    if (m) { pendingRentAd = Number(m[1]); return "/ad/" + m[1]; }
    if (p === "rent") { market.f.dealType = "rent"; market.loaded = false; return "/"; }
    if (p === "want") return "/wanted";
    if (p === "want_add") return "/wanted/new?kind=rent";
    if (p === "want_nas") return "/wanted/new?kind=nasiya";
    if (p === "want_buy") return "/wanted/new?kind=buy";
    if (p === "want_mine") return "/wanted?tab=mine";
    if (p === "alerts") return "/my?tab=alerts";
    // Kanaldagi 📌 mundarija: t.me/bot?startapp=m_12 → bozor shu model bo'yicha
    m = /^m_(\d+)$/.exec(p);
    if (m) { var md = modelById(m[1]); if (md) { market.f.brandId = md.brand.id; market.f.modelId = md.id; market.loaded = false; } return "/"; }
    // Kanaldagi haftalik hisobotdan: «🔥 Arzon e'lonlar»
    if (p === "deal") { market.f.deal = true; market.loaded = false; return "/"; }
    return { "new": "/new", evaluate: "/evaluate", my: "/my", services: "/services", svc_mine: "/svc-mine", svc_bookings: "/svc-bookings", svc_add: "/svc-add", xizmat: "/svc-add", credit: "/credit", admin: "/admin", admin_queue: "/admin/queue", admin_features: "/admin/features" }[p] || null;
  }
  // 📱 Android ilova: «Telegram orqali kirish» — botda «✅ Kirish» bosilgach, ilova o'zi kiradi
  var loginPoll = null, loginCheck = null;
  function appLogin() {
    if (loginPoll) { clearInterval(loginPoll); loginPoll = null; }
    var status = h("p", { class: "help", style: "text-align:center;margin-top:12px" });
    var nonce = null, until = 0;
    function check() {
      if (!nonce) return;
      if (Date.now() > until) { clearInterval(loginPoll); loginPoll = null; nonce = null; status.textContent = "⌛️ Vaqt tugadi. Qayta bosing."; return; }
      fetch("/api/app/login/poll?nonce=" + nonce).then(function (r) { return r.json(); }).then(function (r) {
        if (r && r.token) {
          clearInterval(loginPoll); loginPoll = null; nonce = null;
          appToken = r.token; try { localStorage.setItem("appToken", r.token); } catch (e) {}
          boot();
        } else if (r && (r.status === "no" || r.status === "expired" || r.status === "used")) { clearInterval(loginPoll); loginPoll = null; nonce = null; status.textContent = r.error || "Qayta urinib ko'ring."; }
      }).catch(function () {});
    }
    loginCheck = check;
    function startLogin() {
      status.textContent = "Bog'lanmoqda…";
      fetch("/api/app/login/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ device: (navigator.userAgent.match(/Android [\d.]+;[^;)]*/) || ["Android"])[0].slice(0, 80) }) })
        .then(function (r) { return r.json(); }).then(function (r) {
          if (!r || !r.ok) { status.textContent = (r && r.error) || "Xatolik. Qayta urinib ko'ring."; return; }
          nonce = r.nonce; until = Date.now() + (r.ttl || 600) * 1000;
          status.textContent = "Telegram'da «✅ Kirish» ni bosing va shu yerga qayting…";
          if (loginPoll) clearInterval(loginPoll);
          loginPoll = setInterval(check, 2500);
          location.href = r.url;
        }).catch(function () { status.textContent = "Internet aloqasini tekshiring."; });
    }
    gate("Avto Bozor'ga xush kelibsiz", "E'lonlar, avto xizmatlar va kabinetingiz — Telegram'dagi hisobingiz bilan bir xil. Kirish uchun Telegram'da bitta tugmani bosasiz.", [
      h("button", { type: "button", class: "btn", text: "✈️ Telegram orqali kirish", onclick: startLogin }),
      status,
    ]);
  }
  // Telegram'dan ilovaga qaytganda — kutmasdan darhol tekshiramiz
  document.addEventListener("visibilitychange", function () { if (!document.hidden && loginPoll && loginCheck) loginCheck(); });
  function appLogout() {
    confirmBox("Ilovadan chiqasizmi? Keyin Telegram orqali qayta kirasiz.", function () {
      api("/api/app/logout", { json: {} }).then(function () { appToken = null; try { localStorage.removeItem("appToken"); } catch (e) {} boot(); });
    });
  }
  function boot() {
    app.innerHTML = ""; app.appendChild(skeleton());
    if (isNativeApp && !appToken) return appLogin();
    if (!inTelegram && !isNativeApp) {
      gate("Ilovani Telegramda oching", "Bu sahifa @arzonida_bot ichida ishlaydi. Botga kiring va pastdagi «📱 Ilova» tugmasini bosing.");
      return;
    }
    var mePath = openLogged ? "/api/me" : "/api/me?open=1" + (startParam ? "&src=" + encodeURIComponent(startParam) : "");
    openLogged = true;
    // Bosh sahifadan ochilayotgan bo'lsa — e'lonlar ro'yxatini ham hozirdan so'raymiz
    var h0 = location.hash.slice(1);
    if (!startParam && (!h0 || h0 === "/" || h0.charAt(0) !== "/") && market && market.f && !market.items.length) {
      try { prefetch("/api/ads?" + marketParams(1)); loadSalonAds(); } catch (e) {}
    }
    Promise.all([api("/api/catalog"), api(mePath)]).then(function (res) {
      var c = res[0], m = res[1];
      if (m && m.ok === false && m.maintenance === true) { showMaintenance(m); return; }
      if (!c.ok || !m.ok) { gate("Ma'lumotni yuklab bo'lmadi", (m && m.error) || (c && c.error) || "Qayta urinib ko'ring.", [h("button", { type: "button", class: "btn", text: "Qayta urinish", onclick: boot })]); return; }
      catalog = c; me = m;
      setUi(c.flags && c.flags.uiV2 ? "v2" : "v1");
      if (!m.subscribed) {
        gate("Avval kanalga obuna bo'ling", "Botdan foydalanish uchun Avto Bozor kanaliga obuna bo'ling — barcha e'lonlar shu yerda chiqadi.", [
          h("button", { type: "button", class: "btn", text: "Kanalga obuna bo'lish", onclick: function () { openLink(m.channelUrl); } }),
          h("button", { type: "button", class: "btn ghost", text: "Obuna bo'ldim, tekshirish", onclick: boot }),
        ]);
        return;
      }
      // Havola orqali ochilgan bo'lsa — kerakli sahifaga (faqat bir marta, bosh sahifada turgan bo'lsa)
      if (!startApplied) {
        startApplied = true;
        var target = startRoute(startParam);
        // Telegram ilovani ochganda manzilga «#tgWebAppData=…» qo'shadi — bu ham bosh sahifa hisoblanadi
        // (avval faqat «/» tekshirilardi, shuning uchun kanal postidagi «Ilovada ochish» e'lonni ochmay, bosh sahifaga tushardi)
        var curHash = location.hash.slice(1);
        var atHome = !curHash || curHash === "/" || curHash.charAt(0) !== "/";
        if (target && atHome) location.replace("#" + target);
        // Birinchi marta: kim sifatida keldi (sotib olaman / sotaman) — bir marta so'raladi
        else if (!target && !m.role && !m.isAdmin && atHome) location.replace("#/welcome");
      }
      if (!window.__routerOn) { window.__routerOn = true; window.addEventListener("hashchange", render); }
      render();
      // Admin: pastki menyudagi «Admin» yonida kutayotganlar soni
      if (m.isAdmin) loadAdminSummary().then(function () { if (!tabbar.hidden && currentTab) renderTabbar(currentTab); });
    });
  }
  boot();
})();
