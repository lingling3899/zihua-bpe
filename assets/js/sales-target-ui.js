/* 每日營業目標：職員後台可改；產品計數顯示今日實付進度（HK 日曆＋累計桶） */
(function () {
  "use strict";

  var LS_TARGET = "zihua_bpe_daily_target_v1";
  var LS_SALES = "zihua_bpe_daily_sales_v1";
  var LS_PREORDERS = "zihua_bpe_preorders_v1";

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function money(n) {
    if (n == null || n === "" || isNaN(n)) return "—";
    var x = Math.round(Number(n) * 100) / 100;
    return (x % 1 === 0) ? String(x) : x.toFixed(2);
  }
  function isAdmin() {
    if (window.ZihuaStaffAuth && window.ZihuaStaffAuth.isAdmin) {
      return !!window.ZihuaStaffAuth.isAdmin();
    }
    var a = window.ZihuaAdminAuth;
    return !!(a && a.isLoggedIn && a.isLoggedIn());
  }
  function canOperate() {
    if (window.ZihuaStaffAuth && window.ZihuaStaffAuth.canOperate) {
      return !!window.ZihuaStaffAuth.canOperate();
    }
    return isAdmin();
  }

  /** Asia/Hong_Kong calendar date as YYYY-MM-DD */
  function hkDateKey(d) {
    var date = d instanceof Date ? d : new Date();
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Hong_Kong",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(date);
    } catch (e) {
      var y = date.getFullYear();
      var m = String(date.getMonth() + 1).padStart(2, "0");
      var day = String(date.getDate()).padStart(2, "0");
      return y + "-" + m + "-" + day;
    }
  }

  function round2(n) {
    return Math.round(Number(n) * 100) / 100;
  }

  function loadTarget() {
    try {
      var raw = localStorage.getItem(LS_TARGET);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o !== "object") return null;
      var amt = Number(o.amount);
      if (isNaN(amt) || amt < 0) return null;
      return { amount: round2(amt), updatedAt: o.updatedAt || "" };
    } catch (e) {
      return null;
    }
  }

  function saveTarget(amount) {
    if (!isAdmin()) return { ok: false, error: "請先職員登入" };
    var n = Number(amount);
    if (isNaN(n) || n < 0) return { ok: false, error: "請輸入 ≥ 0 嘅金額" };
    n = round2(n);
    var payload = { amount: n, updatedAt: new Date().toISOString() };
    try {
      localStorage.setItem(LS_TARGET, JSON.stringify(payload));
      return { ok: true, target: payload };
    } catch (e) {
      return { ok: false, error: "無法儲存（瀏覽器可能限制本機儲存）" };
    }
  }

  function loadSalesMap() {
    try {
      var raw = localStorage.getItem(LS_SALES);
      if (!raw) return {};
      var o = JSON.parse(raw);
      if (!o || typeof o !== "object") return {};
      return o;
    } catch (e) {
      return {};
    }
  }

  function saveSalesMap(map) {
    try {
      localStorage.setItem(LS_SALES, JSON.stringify(map || {}));
    } catch (e) { /* private mode */ }
  }

  function clearSales() {
    try { localStorage.removeItem(LS_SALES); } catch (e) {}
  }

  function orderHkDate(order) {
    if (!order || !order.t) return "";
    var d = new Date(order.t);
    if (isNaN(d.getTime())) return "";
    return hkDateKey(d);
  }

  /** Fallback: sum payable of that HK date's non-voided saved orders */
  function sumTodayFromPreorders(dateKey) {
    var key = dateKey || hkDateKey();
    var total = 0;
    var count = 0;
    try {
      var raw = localStorage.getItem(LS_PREORDERS);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return { total: 0, count: 0 };
      list.forEach(function (o) {
        if (!o || o.voided) return;
        if (orderHkDate(o) !== key) return;
        var p = Number(o.payable);
        if (isNaN(p)) return;
        total += p;
        count += 1;
      });
    } catch (e) {}
    return { total: round2(total), count: count };
  }

  function getTodayBucket(dateKey) {
    var key = dateKey || hkDateKey();
    var map = loadSalesMap();
    var b = map[key];
    if (b && typeof b === "object" && !isNaN(Number(b.total))) {
      return {
        total: round2(Number(b.total) || 0),
        count: Math.max(0, Math.floor(Number(b.count) || 0)),
        fromAccumulator: true
      };
    }
    var fb = sumTodayFromPreorders(key);
    return { total: fb.total, count: fb.count, fromAccumulator: false };
  }

  function addSale(payable, when) {
    var amt = Number(payable);
    if (isNaN(amt)) return getTodayBucket();
    amt = round2(amt);
    var key = hkDateKey(when instanceof Date ? when : (when ? new Date(when) : new Date()));
    var map = loadSalesMap();
    var cur = map[key];
    if (!cur || typeof cur !== "object") {
      // Seed from today's preorders (saveSettle writes the order first, so seed
      // already includes this sale). Do not add amt again or the first order
      // of each day would be counted twice.
      var seed = sumTodayFromPreorders(key);
      if (seed.count > 0) {
        cur = { total: seed.total, count: seed.count };
      } else {
        cur = { total: amt, count: 1 };
      }
      map[key] = cur;
      saveSalesMap(map);
      return { total: cur.total, count: cur.count, fromAccumulator: true, dateKey: key };
    }
    cur.total = round2((Number(cur.total) || 0) + amt);
    cur.count = Math.max(0, Math.floor(Number(cur.count) || 0) + 1);
    map[key] = cur;
    saveSalesMap(map);
    return { total: cur.total, count: cur.count, fromAccumulator: true, dateKey: key };
  }

  /** Undo a voided order's payable on that HK date. Total / count never go below 0. */
  function removeSale(payable, when) {
    var amt = Number(payable);
    if (isNaN(amt)) amt = 0;
    amt = round2(amt);
    var whenDate = when instanceof Date ? when : (when ? new Date(when) : new Date());
    var key = hkDateKey(isNaN(whenDate.getTime()) ? new Date() : whenDate);
    var map = loadSalesMap();
    var cur = map[key];
    if (!cur || typeof cur !== "object") {
      var seed = sumTodayFromPreorders(key);
      map[key] = { total: seed.total, count: seed.count };
      saveSalesMap(map);
      return { total: seed.total, count: seed.count, fromAccumulator: true, dateKey: key };
    }
    cur.total = Math.max(0, round2((Number(cur.total) || 0) - amt));
    cur.count = Math.max(0, Math.floor(Number(cur.count) || 0) - 1);
    map[key] = cur;
    saveSalesMap(map);
    return { total: cur.total, count: cur.count, fromAccumulator: true, dateKey: key };
  }

  function progressPct(sold, target) {
    if (!target || target <= 0) return 0;
    var p = (sold / target) * 100;
    if (p < 0) p = 0;
    return Math.min(100, Math.round(p * 10) / 10);
  }

  var SUGGEST_AFTER_HOUR = 17;
  var SUGGEST_MAX_UNITS = 40;
  var SUGGEST_COUNT_MIN = 5;
  var SUGGEST_COUNT_MAX = 6;
  var CALENDAR_CODES = {
    "CUPAL-B083": 1,
    "CUPAL-B087": 1,
    "CPW021-B027": 1
  };
  var LIMIT_STOCK = { C0013: "ZA081", C0014: "ZA094" };
  var SET_COMPONENT_FALLBACK = {
    Z0008A: { ZE08: 3 },
    Z0008B: { ZE08: 6 },
    JO002: { CMPL: 1, CMPS: 2 },
    L0024: { CMPL: 24 }
  };

  function hkTimeParts(d) {
    var date = d instanceof Date ? d : (d ? new Date(d) : new Date());
    if (isNaN(date.getTime())) date = new Date();
    try {
      var parts = {};
      new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Hong_Kong",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }).formatToParts(date).forEach(function (p) {
        parts[p.type] = p.value;
      });
      return {
        hour: Number(parts.hour),
        minute: Number(parts.minute),
        dateKey: parts.year + "-" + parts.month + "-" + parts.day
      };
    } catch (e) {
      return { hour: date.getHours(), minute: date.getMinutes(), dateKey: hkDateKey(date) };
    }
  }

  /** 香港時間當日 17:00 起（含 17:00）先顯示補數建議 */
  function isCatchupSuggestTime(d) {
    return hkTimeParts(d).hour >= SUGGEST_AFTER_HOUR;
  }

  function qtyToCover(gap, price) {
    var g = Number(gap);
    var p = Number(price);
    if (!(g > 0) || !(p > 0)) return 0;
    return Math.ceil(g / p);
  }

  function itemUnitPrice(it) {
    if (!it) return null;
    if (it.special != null && it.special !== "" && !isNaN(Number(it.special))) return Number(it.special);
    if (it.orig != null && it.orig !== "" && !isNaN(Number(it.orig))) return Number(it.orig);
    if (it.setPrice != null && it.setPrice !== "" && !isNaN(Number(it.setPrice))) return Number(it.setPrice);
    return null;
  }

  function isExcludedOffer(code, name, category) {
    var c = String(code || "").trim().toUpperCase();
    var nm = String(name || "");
    var cat = String(category || "");
    if (/^R000\d*/i.test(c)) return true;
    if (CALENDAR_CODES[c]) return true;
    if (cat === "禮品" || cat === "試用裝") return true;
    if (/試用裝|試食裝/.test(nm)) return true;
    if (/S1$/.test(c) && /試用|試食/.test(nm + cat)) return true;
    return false;
  }

  function stockCodeOf(code) {
    var c = String(code || "").trim();
    return LIMIT_STOCK[c] || c;
  }

  function familyOf(sheet, sec, kind) {
    var sid = String((sheet && sheet.id) || "");
    var secId = String((sec && sec.id) || "");
    if (sid === "zihua") {
      if (/^(z-oil-set|z-pack|z-ointment-set|z-scent)$/.test(secId)) return "zihua-set";
      return "zihua-single";
    }
    if (sid === "dingding") return "dingding";
    if (sid === "cupal-health") return "cupal-health";
    if (sid === "angong-nmn" || sid === "cupal-patch") return "cupal-other";
    return "other";
  }

  function requiredFamily(family) {
    return family === "zihua-set" || family === "cupal-health" || family === "dingding";
  }

  function sectionItemCodes(sec) {
    return ((sec && sec.items) || []).filter(function (it) {
      return it && it.code && !isExcludedOffer(it.code, it.name, "");
    }).map(function (it) { return it.code; });
  }

  function sectionBundleBeatsItem(sec, price) {
    var p = Number(price);
    if (!(p > 0)) return false;
    return ((sec && sec.bundles) || []).some(function (b) {
      if (!b || b.useItemPrices) return false;
      var sp = Number(b.setPrice);
      return sp > 0 && sp <= p;
    });
  }

  function callGetQty(code, getQtyFn) {
    if (typeof getQtyFn === "function") return getQtyFn(code);
    if (window.BPE_Stock && typeof window.BPE_Stock.getQty === "function") {
      return window.BPE_Stock.getQty(code);
    }
    return null;
  }

  function catalogHasSeed(code) {
    if (window.BPE_Stock && typeof window.BPE_Stock.getSeedQty === "function") {
      var q = window.BPE_Stock.getSeedQty(code);
      return q != null;
    }
    return false;
  }

  /**
   * 剩餘可賣套／件。null = 庫存未知，唔擋。
   * 套裝碼唔在存貨表時，用點心紙組合對應嘅散件剩餘（唔發明總預）。
   */
  function offerRemaining(offer, getQtyFn) {
    var i, code, need, have, n;
    if (offer.perSku) {
      var max = Infinity;
      var known = false;
      var keys = Object.keys(offer.perSku);
      for (i = 0; i < keys.length; i++) {
        code = stockCodeOf(keys[i]);
        need = Math.max(1, Math.floor(Number(offer.perSku[keys[i]]) || 1));
        have = callGetQty(code, getQtyFn);
        if (have == null) continue;
        known = true;
        n = Math.floor(Number(have) / need);
        if (n < max) max = n;
      }
      if (!known) return null;
      return Math.max(0, max === Infinity ? 0 : max);
    }
    if (offer.pool && offer.perSet) {
      var sum = 0;
      var any = false;
      var codes = offer.pool;
      for (i = 0; i < codes.length; i++) {
        have = callGetQty(stockCodeOf(codes[i]), getQtyFn);
        if (have == null) continue;
        any = true;
        sum += Math.max(0, Math.floor(Number(have) || 0));
      }
      if (!any) return null;
      return Math.max(0, Math.floor(sum / Math.max(1, Math.floor(Number(offer.perSet) || 1))));
    }
    if (offer.stockCode) {
      have = callGetQty(offer.stockCode, getQtyFn);
      if (have != null && Number(have) <= 0 && !catalogHasSeed(offer.stockCode) && SET_COMPONENT_FALLBACK[offer.stockCode]) {
        return offerRemaining({ perSku: SET_COMPONENT_FALLBACK[offer.stockCode] }, getQtyFn);
      }
      return have;
    }
    return null;
  }

  function todaySoldByCode() {
    var map = {};
    try {
      if (!window.BPE_OrderLedger || !window.BPE_OrderLedger.loadAllOrders) return map;
      var key = hkDateKey();
      var list = window.BPE_OrderLedger.loadAllOrders() || [];
      list.forEach(function (o) {
        if (!o || o.voided) return;
        var when = o.t ? new Date(o.t) : null;
        if (!when || isNaN(when.getTime()) || hkDateKey(when) !== key) return;
        var lines = window.BPE_OrderLedger.expandSetPickLines
          ? window.BPE_OrderLedger.expandSetPickLines(o.lines || [])
          : (o.lines || []);
        lines.forEach(function (ln) {
          if (!ln || ln.kind === "gift" || ln.kind === "discount" || ln.kind === "set-note" || ln.kind === "set-pick-missing") return;
          var c = String(ln.code || "").trim();
          if (!c) return;
          var q = Math.max(0, Math.floor(Number(ln.qty) || 0));
          if (!q) q = 1;
          map[c] = (map[c] || 0) + q;
        });
      });
    } catch (e) {}
    return map;
  }

  function collectCatchupOffers() {
    var data = window.BPE_DIMSUM_ORDER || {};
    var offers = [];
    function add(o) {
      if (!o || !o.name || !(Number(o.unitPrice) > 0)) return;
      if (isExcludedOffer(o.code || o.stockCode || "", o.name, o.category || "")) return;
      offers.push(o);
    }
    (data.sheets || []).forEach(function (sheet) {
      (sheet.sections || []).forEach(function (sec) {
        (sec.bundles || []).forEach(function (b) {
          if (!b) return;
          if (b.useItemPrices) return;
          var price = Number(b.setPrice);
          if (!(price > 0)) return;
          var setSize = Math.max(1, Math.floor(Number(b.setSize) || 1));
          var codes = sectionItemCodes(sec);
          var stockCode = String(b.code || "").trim();
          add({
            id: "bundle:" + (b.id || stockCode || b.label),
            code: stockCode || (b.id || ""),
            name: b.label || stockCode,
            unit: "套",
            unitPrice: price,
            family: familyOf(sheet, sec, "set"),
            cluster: "bundle:" + (stockCode || b.id || b.label).replace(/[ABC]$/, ""),
            isSet: true,
            stockCode: stockCode || "",
            pool: codes,
            perSet: setSize
          });
        });
        var hasBogo = (sec.bundles || []).some(function (b) { return b && b.useItemPrices; });
        (sec.items || []).forEach(function (it) {
          if (!it || it.displayOnly || !it.code) return;
          if (isExcludedOffer(it.code, it.name, "")) return;
          var price = itemUnitPrice(it);
          if (it.packQty && it.packPrice && Number(it.packPrice) > 0 && Number(it.packQty) > 0) {
            var pq = Math.floor(Number(it.packQty));
            var mapped = stockCodeOf(it.code);
            add({
              id: "pack:" + it.code,
              code: it.code,
              name: it.name + "（" + pq + (it.unit || "件") + "）",
              unit: "套",
              unitPrice: Number(it.packPrice),
              family: familyOf(sheet, sec, "item"),
              cluster: "pack:" + it.code,
              isSet: true,
              perSku: (function () { var o = {}; o[mapped] = pq; return o; })()
            });
            if (price != null && Number(price) === Number(it.packPrice)) return;
          }
          if (hasBogo && price != null) {
            add({
              id: "bogo:" + it.code,
              code: it.code,
              name: it.name + " 買3送1",
              unit: "套",
              unitPrice: round2(3 * Number(price)),
              family: familyOf(sheet, sec, "set"),
              cluster: "bogo",
              isSet: true,
              perSku: (function () { var o = {}; o[it.code] = 4; return o; })()
            });
          }
          if (price == null || !(Number(price) > 0)) return;
          if (sectionBundleBeatsItem(sec, price)) return;
          var fam = familyOf(sheet, sec, "item");
          var unit = it.unit || "件";
          var officialSet = fam === "zihua-set" || unit === "套" || unit === "箱";
          add({
            id: "item:" + it.code,
            code: it.code,
            name: it.name,
            unit: unit,
            unitPrice: Number(price),
            family: fam,
            cluster: officialSet
              ? ("setitem:" + it.code)
              : ("item:" + fam + ":" + String(Math.round(Number(price) / 20) * 20)),
            isSet: officialSet,
            stockCode: stockCodeOf(it.code)
          });
        });
      });
    });
    return offers;
  }

  function scoreOffer(offer, gap, qty, todaySold) {
    var amt = round2(qty * offer.unitPrice);
    var cover = amt >= gap ? 1 : (amt / gap);
    var overshoot = Math.max(0, amt - gap) / Math.max(gap, 1);
    var sold = todaySold && offer.code ? (Number(todaySold[offer.code]) || 0) : 0;
    var exact = amt >= gap && (amt - gap) < 0.005 ? 0.45 : 0;
    var near = (!exact && amt >= gap && (amt - gap) <= Math.max(5, gap * 0.03)) ? 0.18 : 0;
    return (
      cover * 2 -
      overshoot * 0.45 -
      (qty / SUGGEST_MAX_UNITS) * 0.35 +
      Math.min(1, sold / 5) * 0.2 +
      (offer.isSet ? 0.08 : 0) +
      exact +
      near
    );
  }

  function isMeaningfulPartial(gap, amt) {
    if (!(amt > 0) || !(gap > 0)) return false;
    return amt + 0.0001 >= gap || amt >= Math.max(80, gap * 0.35);
  }

  /**
   * 由尚欠金額產生 5–6 條互為替代嘅建議。opts: { getQty, now, todaySold, offers }
   */
  function buildCatchupSuggestions(sold, target, opts) {
    opts = opts || {};
    var tgt = Number(target);
    var done = Number(sold) || 0;
    if (!(tgt > 0) || done >= tgt) return null;
    if (!isCatchupSuggestTime(opts.now)) return null;
    var gap = round2(tgt - done);
    var offers = opts.offers || collectCatchupOffers();
    var todaySold = opts.todaySold || todaySoldByCode();
    var getQtyFn = opts.getQty;
    var ranked = [];
    offers.forEach(function (offer) {
      var price = Number(offer.unitPrice);
      if (!(price > 0)) return;
      var need = qtyToCover(gap, price);
      if (need <= 0 || need > SUGGEST_MAX_UNITS) return;
      var left = offerRemaining(offer, getQtyFn);
      var qty = need;
      var partial = false;
      if (left != null) {
        left = Math.max(0, Math.floor(Number(left) || 0));
        if (left <= 0) return;
        if (left < need) {
          qty = left;
          partial = true;
        }
      }
      var amt = round2(qty * price);
      if (partial && !isMeaningfulPartial(gap, amt)) return;
      ranked.push({
        offer: offer,
        qty: qty,
        amount: amt,
        partial: partial,
        gap: gap,
        score: scoreOffer(offer, gap, qty, todaySold)
      });
    });
    ranked.sort(function (a, b) { return b.score - a.score; });

    var picked = [];
    var usedId = {};
    var usedCluster = {};
    var familyCount = {};
    function tryPick(pred, familyLimit) {
      var i;
      for (i = 0; i < ranked.length && picked.length < SUGGEST_COUNT_MAX; i++) {
        var row = ranked[i];
        var o = row.offer;
        if (usedId[o.id] || usedCluster[o.cluster]) continue;
        if (typeof pred === "function" && !pred(o, row)) continue;
        if (familyLimit != null && (familyCount[o.family] || 0) >= familyLimit) continue;
        usedId[o.id] = true;
        usedCluster[o.cluster] = true;
        familyCount[o.family] = (familyCount[o.family] || 0) + 1;
        picked.push(row);
      }
    }
    tryPick(function (o) { return o.family === "zihua-set"; }, 1);
    tryPick(function (o) { return o.family === "cupal-health"; }, 1);
    tryPick(function (o) { return o.family === "dingding"; }, 1);
    tryPick(null, 2);
    if (picked.length < SUGGEST_COUNT_MIN) tryPick(null, 3);

    if (!picked.length) return { gap: gap, items: [] };
    return { gap: gap, items: picked };
  }

  function suggestLineText(row) {
    var o = row.offer;
    var codeBit = o.code && String(o.name).indexOf(o.code) < 0 ? (o.code + " ") : "";
    var label = codeBit + o.name;
    var unit = o.unit || "件";
    if (row.partial) {
      return "再賣「" + label + "」最多可賣 " + row.qty + " " + unit + "，約 $" + money(row.amount) + "，仍未補夠";
    }
    return "再賣「" + label + "」" + row.qty + " " + unit + "，約 $" + money(row.amount) + "，可補尚欠";
  }

  function renderCatchupHtml(sold, target, opts) {
    var rec = buildCatchupSuggestions(sold, target, opts);
    if (!rec) return "";
    var gapTxt = "尚欠 $" + money(rec.gap);
    if (!rec.items.length) {
      return (
        '<div class="pc-st-suggest" id="pcStSuggest">' +
          '<p class="pc-st-short">' + esc(gapTxt) + "</p>" +
          '<p class="pc-st-suggest-empty">暫時未有足夠庫存或合適貨品可列出補數建議。</p>' +
          '<p class="pc-st-suggest-note">按會場特價估算，未計優惠券、滿115減15、關節85折、銀髮95折。</p>' +
        "</div>"
      );
    }
    var lis = rec.items.map(function (row) {
      return (
        '<li class="pc-st-suggest-item' + (row.partial ? " is-partial" : "") + '">' +
          esc(suggestLineText(row)) +
        "</li>"
      );
    }).join("");
    return (
      '<div class="pc-st-suggest" id="pcStSuggest">' +
        '<p class="pc-st-short">' + esc(gapTxt) + "</p>" +
        '<p class="pc-st-suggest-lead">下午 5 點後仍未達標，以下任揀一條推（互為替代，唔使全部都做）：</p>' +
        '<ul class="pc-st-suggest-list">' + lis + "</ul>" +
        '<p class="pc-st-suggest-note">按會場特價估算，未計優惠券、滿115減15、關節85折、銀髮95折。</p>' +
      "</div>"
    );
  }

  function renderProgressHtml() {
    if (!canOperate()) return "";
    var tgt = loadTarget();
    var bucket = getTodayBucket();
    var sold = bucket.total;
    if (!tgt) {
      return (
        '<div class="pc-sales-target" id="pcSalesTarget">' +
          '<div class="pc-st-head"><strong>今日營業</strong><span class="pc-st-amt">$' + esc(money(sold)) + "</span></div>" +
          '<p class="pc-st-hint muted">尚未設定今日目標' + (isAdmin() ? ' · 職員選單 → 營業目標' : '') + '</p>' +
        "</div>"
      );
    }
    var pct = progressPct(sold, tgt.amount);
    var hit = sold >= tgt.amount && tgt.amount > 0;
    return (
      '<div class="pc-sales-target" id="pcSalesTarget">' +
        '<div class="pc-st-head">' +
          "<strong>今日營業</strong>" +
          '<span class="pc-st-amt">$' + esc(money(sold)) + " / 目標 $" + esc(money(tgt.amount)) + "</span>" +
        "</div>" +
        '<div class="pc-st-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + esc(String(pct)) + '">' +
          '<div class="pc-st-fill" style="width:' + esc(String(pct)) + '%"></div>' +
        "</div>" +
        '<p class="pc-st-meta">' +
          (hit ? '<span class="pc-st-hit">已達標</span> · ' : "") +
          "進度 " + esc(String(pct)) + "%" +
          (bucket.count ? (" · " + esc(String(bucket.count)) + " 單") : "") +
        "</p>" +
        renderCatchupHtml(sold, tgt.amount) +
      "</div>"
    );
  }

  function ensureDrawer() {
    var el = $("targetDrawer");
    if (el) return el;
    el = document.createElement("div");
    el.id = "targetDrawer";
    el.className = "drawer hidden";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.innerHTML =
      '<div class="drawer-panel target-panel">' +
        '<div class="drawer-head">' +
          "<h3>每日營業目標</h3>" +
          '<button type="button" class="btn-ghost" id="btnCloseTarget">關閉</button>' +
        "</div>" +
        '<div id="targetRoot"></div>' +
      "</div>";
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      if (e.target === el) closePanel();
    });
    return el;
  }

  function refreshOrderUi() {
    if (window.BPE_DimsumOrderUI && window.BPE_DimsumOrderUI.render) {
      window.BPE_DimsumOrderUI.render();
    }
  }

  function renderPanel(statusText) {
    ensureDrawer();
    var root = $("targetRoot");
    if (!root) return;
    if (!isAdmin()) {
      root.innerHTML = '<p class="muted">請先職員登入後先可以改營業目標。</p>';
      return;
    }
    var tgt = loadTarget();
    var bucket = getTodayBucket();
    var sold = bucket.total;
    var amountVal = tgt ? String(tgt.amount) : "";
    var recap;
    if (!tgt) {
      recap = "今日已做 $" + money(sold) + " · 尚未設定目標";
    } else {
      var pct = progressPct(sold, tgt.amount);
      recap =
        "今日已做 $" + money(sold) +
        " · 目標 $" + money(tgt.amount) +
        " · 進度 " + pct + "%" +
        (sold >= tgt.amount && tgt.amount > 0 ? " · 已達標" : "");
    }
    root.innerHTML =
      '<p class="target-note muted">以本機已結算實付合計。同一部機嘅 POS1／POS2 會一齊計入今日額。</p>' +
      '<label class="field" for="targetAmountInput">今日目標金額（$）' +
        '<input type="number" id="targetAmountInput" min="0" step="0.01" inputmode="decimal" placeholder="未設定" value="' + esc(amountVal) + '" />' +
      "</label>" +
      '<div class="btn-row">' +
        '<button type="button" class="admin-btn" id="btnSaveTarget">儲存</button>' +
      "</div>" +
      (statusText ? ('<p class="admin-msg" id="targetStatus" role="status">' + esc(statusText) + "</p>") : '<p class="admin-msg hidden" id="targetStatus" role="status"></p>') +
      '<div class="target-recap">' +
        "<h4>今日進度</h4>" +
        "<p>" + esc(recap) + "</p>" +
        '<p class="muted target-date">日期（香港）' + esc(hkDateKey()) + "</p>" +
      "</div>";

    var saveBtn = $("btnSaveTarget");
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        var inp = $("targetAmountInput");
        var raw = inp ? String(inp.value || "").trim() : "";
        if (raw === "") {
          renderPanel("請輸入目標金額（可填 0）");
          return;
        }
        var res = saveTarget(raw);
        if (!res.ok) {
          renderPanel(res.error || "儲存失敗");
          return;
        }
        renderPanel("已儲存今日目標 $" + money(res.target.amount));
        refreshOrderUi();
      });
    }
  }

  function openPanel() {
    if (!isAdmin()) {
      if (window.BPE_Shell && window.BPE_Shell.openLogin) window.BPE_Shell.openLogin();
      return;
    }
    var d = ensureDrawer();
    d.classList.remove("hidden");
    renderPanel("");
  }

  function closePanel() {
    var d = $("targetDrawer");
    if (d) d.classList.add("hidden");
  }

  function bindOnce() {
    if (document._salesTargetBound) return;
    document._salesTargetBound = true;
    document.addEventListener("click", function (e) {
      if (e.target && e.target.id === "btnCloseTarget") {
        closePanel();
      }
    });
  }

  bindOnce();

  window.BPE_SalesTarget = {
    hkDateKey: hkDateKey,
    loadTarget: loadTarget,
    saveTarget: saveTarget,
    getTodayBucket: getTodayBucket,
    addSale: addSale,
    removeSale: removeSale,
    clearSales: clearSales,
    renderProgressHtml: renderProgressHtml,
    canOperate: canOperate,
    isCatchupSuggestTime: isCatchupSuggestTime,
    qtyToCover: qtyToCover,
    collectCatchupOffers: collectCatchupOffers,
    buildCatchupSuggestions: buildCatchupSuggestions,
    offerRemaining: offerRemaining,
    openPanel: openPanel,
    closePanel: closePanel,
    renderPanel: renderPanel
  };
})();
