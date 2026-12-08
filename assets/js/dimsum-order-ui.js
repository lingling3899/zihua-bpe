/* 產品計數 · 結算 — 必揀付款；線金額（可含正價9折）→合計→減券→滿$115減$15→關節滿$1200享85折→銀髮95折→膠袋$1；口服保健滿$1200送NMN、肌肉關節滿$1200享85折達標自動跳亦可手動；買6支散裝26ml送12ml／買5支散裝10ml送杯墊達標先自動開結算並扣庫存 */
(function () {
  "use strict";

  var LS_KEY = "zihua_bpe_dimsum_order_v1";
  var LS_PREORDERS = "zihua_bpe_preorders_v1";
  var LS_WIPE_FLAG = "zihua_bpe_test_orders_wiped_20261106h";
  var activeSheet = "zihua";
  var searchQ = "";
  var floatOpen = false;

  var PAY_METHODS = [
    { id: "octopus", label: "八達通" },
    { id: "cash", label: "現金港幣" },
    { id: "alipay", label: "Alipay" },
    { id: "wechat", label: "WeChat Pay" },
    { id: "payme", label: "PayMe" },
    { id: "visa", label: "VISA" },
    { id: "mastercard", label: "Mastercard" },
    { id: "unionpay", label: "銀聯" }
  ];

  var COUPON_CHIPS = [0, 15, 20, 50];

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function displayHandler(s) {
    if (window.ZihuaAdminAuth && window.ZihuaAdminAuth.displayName) {
      return window.ZihuaAdminAuth.displayName(s);
    }
    return s == null ? "" : String(s);
  }
  function money(n) {
    if (n == null || n === "" || isNaN(n)) return "—";
    var x = Math.round(Number(n) * 100) / 100;
    return (x % 1 === 0) ? String(x) : x.toFixed(2);
  }
  function payLabel(id) {
    for (var i = 0; i < PAY_METHODS.length; i++) {
      if (PAY_METHODS[i].id === id) return PAY_METHODS[i].label;
    }
    return id || "";
  }
  function isKnownPayId(id) {
    for (var i = 0; i < PAY_METHODS.length; i++) {
      if (PAY_METHODS[i].id === id) return true;
    }
    return false;
  }
  function normalizePaymentSplits(o) {
    o = o || {};
    var raw = Array.isArray(o.paymentSplits) ? o.paymentSplits : [];
    var out = [];
    var seen = {};
    raw.forEach(function (part) {
      if (!part || !part.id || seen[part.id] || !isKnownPayId(part.id)) return;
      seen[part.id] = true;
      var amt = part.amount;
      if (amt == null || amt === "") amt = null;
      else {
        amt = round2(amt);
        if (isNaN(amt) || amt < 0) amt = null;
      }
      out.push({ id: part.id, amount: amt });
    });
    if (!out.length && o.paymentMethod && isKnownPayId(o.paymentMethod)) {
      out.push({ id: o.paymentMethod, amount: null });
    }
    return out;
  }
  function syncPaymentMethod(st) {
    st.paymentSplits = normalizePaymentSplits(st);
    st.paymentMethod = st.paymentSplits.length ? st.paymentSplits[0].id : "";
    return st;
  }
  function togglePayMethod(st, id) {
    if (!isKnownPayId(id)) return st;
    var splits = (st.paymentSplits || []).slice();
    var idx = -1;
    for (var i = 0; i < splits.length; i++) {
      if (splits[i].id === id) { idx = i; break; }
    }
    if (idx >= 0) splits.splice(idx, 1);
    else splits.push({ id: id, amount: null });
    st.paymentSplits = splits;
    return syncPaymentMethod(st);
  }
  function setPaySplitAmount(st, id, amount) {
    var splits = (st.paymentSplits || []).slice();
    for (var i = 0; i < splits.length; i++) {
      if (splits[i].id === id) {
        if (amount == null || amount === "") splits[i].amount = null;
        else {
          var n = round2(amount);
          splits[i].amount = (isNaN(n) || n < 0) ? null : n;
        }
        break;
      }
    }
    st.paymentSplits = splits;
    return syncPaymentMethod(st);
  }
  function resolvedSplits(st, payable) {
    var splits = (st && st.paymentSplits) || [];
    payable = round2(payable);
    if (!splits.length) return [];
    if (splits.length === 1) {
      return [{ id: splits[0].id, label: payLabel(splits[0].id), amount: payable }];
    }
    var assigned = 0;
    var out = [];
    var last = splits.length - 1;
    for (var i = 0; i < last; i++) {
      var amt = splits[i].amount;
      if (amt == null || amt === "" || isNaN(amt)) amt = null;
      else amt = round2(Math.max(0, amt));
      out.push({ id: splits[i].id, label: payLabel(splits[i].id), amount: amt });
      if (amt != null) assigned = round2(assigned + amt);
    }
    var firstFilled = out.every(function (p) { return p.amount != null; });
    var rest = firstFilled ? round2(payable - assigned) : null;
    out.push({ id: splits[last].id, label: payLabel(splits[last].id), amount: rest });
    return out;
  }
  function formatPayLabel(parts) {
    if (!parts || !parts.length) return "";
    if (parts.length === 1) return parts[0].label || payLabel(parts[0].id);
    return parts.map(function (p) {
      var name = p.label || payLabel(p.id);
      return p.amount == null ? name : (name + " $" + money(p.amount));
    }).join("＋");
  }
  function orderPayText(order) {
    if (!order) return "";
    if (Array.isArray(order.payments) && order.payments.length) return formatPayLabel(order.payments);
    return order.paymentLabel || payLabel(order.paymentMethod) || order.paymentMethod || "";
  }
  function splitsReady(st, payable) {
    var parts = resolvedSplits(st, payable);
    if (!parts.length) return false;
    if (parts.length === 1) return true;
    var sum = 0;
    for (var i = 0; i < parts.length; i++) {
      var a = parts[i].amount;
      if (a == null || isNaN(a) || a <= 0) return false;
      sum = round2(sum + a);
    }
    return sum === round2(payable);
  }
  function payStatusLine(st, payable) {
    var parts = resolvedSplits(st, payable);
    if (!parts.length) return { ok: false, text: "尚未揀付款方式" };
    if (parts.length === 1) {
      return { ok: true, text: "已揀：" + (parts[0].label || "") + "（全數 $" + money(payable) + "）" };
    }
    if (!splitsReady(st, payable)) {
      var last = parts[parts.length - 1];
      if (parts.slice(0, -1).some(function (p) { return p.amount == null; })) {
        return { ok: false, text: "請填前面金額，餘額會自動補到「" + (last.label || "") + "」" };
      }
      if (last.amount != null && last.amount < 0) {
        return { ok: false, text: "已多填 $" + money(-last.amount) + "，請改前面金額" };
      }
      if (last.amount === 0) {
        return { ok: false, text: "餘額 $0，唔使加「" + (last.label || "") + "」，或改前面金額" };
      }
      return { ok: false, text: "分批金額要剛剛付滿實付 $" + money(payable) };
    }
    return { ok: true, text: "已付滿： " + formatPayLabel(parts) };
  }
  function normalizeState(o) {
    o = o || {};
    var st0 = {
      items: o.items || {},
      sets: o.sets || {},
      setPicks: o.setPicks || {},
      overrides: o.overrides || {},
      senior: !!o.senior,
      promo115: !!o.promo115,
      cupal85: !!o.cupal85,
      angong80: !!o.angong80,
      cupal9: !!o.cupal9,
      plasticBag: !!o.plasticBag,
      nmnGift: !!o.nmnGift,
      cupal85OffByUser: !!o.cupal85OffByUser,
      nmnGiftOffByUser: !!o.nmnGiftOffByUser,
      paymentMethod: o.paymentMethod || "",
      paymentSplits: o.paymentSplits || [],
      couponAmount: Math.max(0, Number(o.couponAmount) || 0)
    };
    return syncPaymentMethod(st0);
  }
  function loadState() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) return normalizeState(JSON.parse(raw));
    } catch (e) {}
    return normalizeState({});
  }
  function saveState(st) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(st)); } catch (e) {}
  }
  /** 達標自動開開關；職員手動關後只要仍達標就保持關。跌穿門檻就清除手動關旗，下次達標再自動開。 */
  function applyAutoPromoToggles(st) {
    st = st || loadState();
    var calc = calcTotals(st);
    var jointOk = (calc.jointQual || 0) >= 1200;
    var oralOk = (calc.oralQual || 0) >= 1200;
    var changed = false;
    if (!jointOk) {
      if (st.cupal85OffByUser) {
        st.cupal85OffByUser = false;
        changed = true;
      }
    } else if (!st.cupal85OffByUser && !st.cupal85) {
      st.cupal85 = true;
      changed = true;
    }
    if (!oralOk) {
      if (st.nmnGiftOffByUser) {
        st.nmnGiftOffByUser = false;
        changed = true;
      }
    } else if (!st.nmnGiftOffByUser && !st.nmnGift) {
      st.nmnGift = true;
      changed = true;
    }
    if (changed) saveState(st);
    return st;
  }
  function data() { return window.BPE_DIMSUM_ORDER || { sheets: [] }; }
  function unitPrice(item, st) {
    if (st.overrides && st.overrides[item.code] != null && st.overrides[item.code] !== "") {
      var ov = Number(st.overrides[item.code]);
      if (!isNaN(ov)) return ov;
    }
    if (item.special != null && item.special !== "") return Number(item.special);
    if (item.orig != null && item.orig !== "") return Number(item.orig);
    return null;
  }
  function itemQty(st, code) {
    var q = Number(st.items[code] || 0);
    return q > 0 ? q : 0;
  }
  function setQty(st, id) {
    var q = Number(st.sets[id] || 0);
    return q > 0 ? q : 0;
  }

  function normCode(c) {
    return String(c == null ? "" : c).trim().toUpperCase();
  }

  var PRODUCT_IMG_VER = "20261208a";

  function productImageSrc(code) {
    var map = window.BPE_PRODUCT_IMAGES && window.BPE_PRODUCT_IMAGES.map;
    if (!map) return "";
    var c = normCode(code);
    return map[c] || "";
  }

  function productThumbHtml(code, name, fallbackEmoji) {
    var src = productImageSrc(code);
    if (src) {
      var alt = name || code || "產品相片";
      return (
        '<div class="pc-thumb pc-thumb-photo">' +
          '<img src="' + esc(src) + "?v=" + PRODUCT_IMG_VER + '" alt="' + esc(alt) +
            '" width="72" height="72" loading="lazy" decoding="async">' +
        "</div>"
      );
    }
    return '<div class="pc-thumb" aria-hidden="true">' + (fallbackEmoji || "🧴") + "</div>";
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  var REDEEM_STOCK = {
    R0001: "CMPS",
    R0006: "CPW021A",
    R0007: "ZE10",
    R0005: "ZA155S1",
    /* 舊表碼，防試機舊單仍可對到庫存 */
    R0002: "CPW021A",
    R0003: "ZE10",
    R0004: "ZA155S1"
  };
  var LIMIT_STOCK = { C0013: "ZA081", C0014: "ZA094" };
  var SET_SECTION_IDS = { "z-oil-set": 1, "z-pack": 1, "z-ointment-set": 1, "cp-set": 1, "cp-pack": 1 };
  var SET_SKU_CODES = {
    Z0001A: 1, Z0005: 1, Z0007A: 1, Z0007B: 1, Z0007C: 1,
    Z0004: 1, Z0004B: 1, Z0004C: 1, Z0008A: 1, Z0008B: 1,
    J0002: 1, JO002: 1, L0024: 1
  };
  var JOINT_CODES = {
    CMPS: 1, CMPL: 1, CMPLA: 1, "CMPL/CMPLA": 1, ZA164: 1, ZA177: 1, ZA177B: 1, "ZA177/ZA177B": 1, CU51: 1, CU51A: 1, "CU51/CU51A": 1,
    J0002: 1, JO002: 1, L0024: 1, ZA119A: 1, ZA172: 1, CPW020B: 1, ZA124: 1, ZA120A: 1, ZA141: 1, ZA186: 1
  };
  var JOINT_BUNDLE_IDS = { "cp-mix-3": 1 };
  var ORAL_CODES = {
    CU001: 1, ZA153: 1, ZA155: 1, ZA169: 1, CP52: 1, CPW014: 1,
    ZA119A: 1, ZA172: 1, CPW020B: 1, ZA141: 1, ZA186: 1,
    CPW003: 1, CPW010: 1, CPW011: 1, CPW015: 1, CPW016: 1, CPW017: 1, CPW026: 1,
    VTM04: 1, ZA188: 1, "VTM04/ZA188": 1, ZA002: 1, CPW007: 1, CPW019A: 1, ZA166: 1, CU30C: 1,
    CPW005: 1, CPW006: 1, CPW004: 1, CU22: 1,
    SWC05: 1, ZA075: 1, ZA118A: 1, ZA081: 1, ZA094: 1, ZA100A: 1, BIF02: 1,
    ZA154: 1, ZA156A: 1, ZA157: 1, ZA158: 1, ZA165: 1, ZA160: 1,
    C0013: 1, C0014: 1
  };
  var ORAL_BUNDLE_IDS = {
    "an-cu001-3": 1, "an-za153-2": 1, "an-za155-3": 1, "an-za169-3": 1, "ch-lingzhi-2": 1
  };
  var TOPICAL_CODES = { CMPS: 1, CMPL: 1, CMPLA: 1, "CMPL/CMPLA": 1, ZA164: 1, ZA177: 1, ZA177B: 1, "ZA177/ZA177B": 1, CU51: 1, CU51A: 1, "CU51/CU51A": 1, ZA124: 1, ZA120A: 1, J0002: 1, JO002: 1, L0024: 1 };

  function entryCode(it) {
    if (!it) return "";
    return String(it.xCode || it.code || "").trim() || String(it.code || "");
  }

  function isRedeemCode(code) {
    return !!REDEEM_STOCK[normCode(code)];
  }
  function redeemStockCode(code) {
    var c = normCode(code);
    return REDEEM_STOCK[c] || c;
  }
  function mappedStockCode(code) {
    var c = normCode(code);
    return REDEEM_STOCK[c] || LIMIT_STOCK[c] || c;
  }
  function isSetSku(code, sec) {
    var c = normCode(code);
    if (SET_SKU_CODES[c]) return true;
    if (sec && SET_SECTION_IDS[sec.id]) return true;
    return false;
  }
  function isCupalBrandSheet(sheet) {
    var id = String((sheet && sheet.id) || "");
    return id === "cupal-patch" || id === "cupal-health" || id === "angong-nmn";
  }
  function isCupalBrandItem(it, sheet) {
    if (!it || isRedeemCode(it.code)) return false;
    if (isCupalBrandSheet(sheet)) return true;
    return /古寶|CUPAL|Cupal/i.test(String((it.name || "") + " " + (it.code || "")));
  }
  function isListPriceItem(it, st) {
    if (!it) return false;
    if (st && st.overrides && st.overrides[it.code] != null && st.overrides[it.code] !== "") return false;
    if (it.special == null || it.special === "") return true;
    if (it.orig == null || it.orig === "") return false;
    return Number(it.special) === Number(it.orig);
  }
  function cupal9Applies(it, st, sheet, sec) {
    if (!st || !st.cupal9) return false;
    if (!it || it.displayOnly) return false;
    if (isRedeemCode(it.code)) return false;
    if (isSetSku(it.code, sec)) return false;
    if (!isCupalBrandItem(it, sheet)) return false;
    if (!isListPriceItem(it, st)) return false;
    return true;
  }
  function isJointCode(code) {
    return !!JOINT_CODES[normCode(code)];
  }
  function isOralCode(code, name) {
    var c = normCode(code);
    if (!c || TOPICAL_CODES[c] || isRedeemCode(c)) return false;
    if (ORAL_CODES[c]) return true;
    return /調理個/.test(String(name || ""));
  }

  function getSetPicks(st, id) {
    var arr = st.setPicks && st.setPicks[id];
    return Array.isArray(arr) ? arr : [];
  }

  function findBundleContext(bundleId) {
    var sheets = allSheets();
    for (var si = 0; si < sheets.length; si++) {
      var sheet = sheets[si];
      var secs = sheet.sections || [];
      for (var i = 0; i < secs.length; i++) {
        var sec = secs[i];
        var bundles = sec.bundles || [];
        for (var j = 0; j < bundles.length; j++) {
          if (bundles[j].id === bundleId) {
            return { sheet: sheet, section: sec, bundle: bundles[j] };
          }
        }
      }
    }
    return null;
  }

  /** 本區可揀貨號（含 displayOnly，方便職員睇選項） */
  function eligiblePickItems(sec) {
    return (sec.items || []).filter(function (it) {
      return it && it.code;
    });
  }

  function isPickAnyBundle(bundle, sec) {
    if (!bundle || !(Number(bundle.setSize) >= 2)) return false;
    return eligiblePickItems(sec).length >= 2;
  }

  function isPickAnyId(bundleId) {
    var ctx = findBundleContext(bundleId);
    return !!(ctx && isPickAnyBundle(ctx.bundle, ctx.section));
  }
  function bundleCode(b) {
    if (!b) return "";
    return String(b.code || b.id || "").trim();
  }
  function isRequirePicksBundle(b) {
    return !!(b && b.requirePicks);
  }

  function aggregateCodes(codes) {
    var map = {};
    var order = [];
    (codes || []).forEach(function (c) {
      var k = normCode(c);
      if (!k) return;
      if (!map[k]) {
        map[k] = 0;
        order.push(k);
      }
      map[k] += 1;
    });
    return order.map(function (k) {
      return map[k] > 1 ? (k + "×" + map[k]) : k;
    }).join("、");
  }

  function flattenPicks(picks) {
    var out = [];
    (picks || []).forEach(function (set) {
      (set || []).forEach(function (c) { out.push(normCode(c)); });
    });
    return out;
  }

  function formatPicksForLine(picks) {
    if (!picks || !picks.length) return "";
    if (picks.length === 1) {
      return (picks[0] || []).map(normCode).filter(Boolean).join("、");
    }
    return picks.map(function (set, i) {
      return "①②③④⑤⑥⑦⑧⑨⑩".charAt(i) + " " + (set || []).map(normCode).filter(Boolean).join("、");
    }).join("　");
  }

  function lookupProductName(code, sec) {
    var c = normCode(code);
    if (!c) return "";
    function fromItems(items) {
      var i, it;
      for (i = 0; i < (items || []).length; i++) {
        it = items[i];
        if (!it) continue;
        if (normCode(it.code) === c || normCode(it.xCode) === c) {
          return String(it.name || "").trim();
        }
      }
      return "";
    }
    if (sec) {
      var n = fromItems(sec.items);
      if (n) return n;
    }
    var sheets = allSheets();
    var si, secs, j, n2;
    for (si = 0; si < sheets.length; si++) {
      secs = sheets[si].sections || [];
      for (j = 0; j < secs.length; j++) {
        n2 = fromItems(secs[j].items);
        if (n2) return n2;
      }
    }
    var stockItems = (window.BPE_STOCK_SEED && window.BPE_STOCK_SEED.items) || [];
    for (j = 0; j < stockItems.length; j++) {
      if (stockItems[j] && normCode(stockItems[j].code) === c) {
        return String(stockItems[j].name || "").trim();
      }
    }
    if (window.BPE_Stock && window.BPE_Stock.listAll) {
      try {
        var all = window.BPE_Stock.listAll() || [];
        for (j = 0; j < all.length; j++) {
          if (all[j] && normCode(all[j].code) === c) {
            return String(all[j].name || "").trim();
          }
        }
      } catch (e) {}
    }
    return "";
  }

  function aggregatePicksDetailed(codes, sec) {
    var map = {};
    var order = [];
    (codes || []).forEach(function (c) {
      var k = normCode(c);
      if (!k) return;
      if (!map[k]) {
        map[k] = { code: k, name: lookupProductName(k, sec), qty: 0 };
        order.push(k);
      }
      map[k].qty += 1;
    });
    return order.map(function (k) { return map[k]; });
  }

  /** 固定單貨號套裝（非任選）：每套按 setSize 計實際件數 */
  function fixedSetPicks(bundle, sec, setCount) {
    var q = Math.max(0, Math.floor(Number(setCount) || 0));
    if (q <= 0) return [];
    var items = (sec && sec.items) || [];
    var it = null;
    var i;
    for (i = 0; i < items.length; i++) {
      if (items[i] && items[i].code && !items[i].displayOnly) {
        it = items[i];
        break;
      }
    }
    if (!it) {
      for (i = 0; i < items.length; i++) {
        if (items[i] && items[i].code) {
          it = items[i];
          break;
        }
      }
    }
    if (!it) return [];
    var size = Math.max(1, Math.floor(Number(bundle && bundle.setSize) || 1));
    var code = normCode(it.code);
    return [{
      code: code,
      name: String(it.name || lookupProductName(code, sec) || "").trim(),
      qty: size * q
    }];
  }

  function picksSummaryHtml(st, bundleId, qty) {
    var picks = getSetPicks(st, bundleId);
    if (qty <= 0) return "";
    if (!picks.length) {
      return '<button type="button" class="pc-picks-summary pc-picks-missing" data-edit-picks="' +
        esc(bundleId) + '">未入實際貨號</button>';
    }
    var flat = flattenPicks(picks);
    var agg = aggregateCodes(flat);
    var miss = qty - picks.length;
    var extra = miss > 0 ? (' · 尚欠 ' + miss + ' 套') : "";
    return (
      '<button type="button" class="pc-picks-summary" data-edit-picks="' + esc(bundleId) + '">' +
        "已選：" + esc(agg) + esc(extra) +
      "</button>"
    );
  }

  function adjustItemQtys(st, codes, deltaSign) {
    (codes || []).forEach(function (c) {
      var k = normCode(c);
      if (!k) return;
      var cur = Math.max(0, Math.floor(Number(st.items[k] || 0)));
      var next = cur + (deltaSign > 0 ? 1 : -1);
      if (next <= 0) delete st.items[k];
      else st.items[k] = next;
    });
  }

  function incompletePickAnyBundles(st) {
    var bad = [];
    var sheets = allSheets();
    sheets.forEach(function (sheet) {
      (sheet.sections || []).forEach(function (sec) {
        (sec.bundles || []).forEach(function (b) {
          if (!isPickAnyBundle(b, sec)) return;
          if (isRequirePicksBundle(b)) return; /* 帶 * 套裝改由強制攔截，唔用「仍可結算」提示 */
          var q = setQty(st, b.id);
          if (q <= 0) return;
          var picks = getSetPicks(st, b.id);
          if (picks.length !== q) {
            bad.push(b.label || b.id);
          }
        });
      });
    });
    return bad;
  }

  function incompleteRequirePicksBundles(st) {
    var bad = [];
    var sheets = allSheets();
    sheets.forEach(function (sheet) {
      (sheet.sections || []).forEach(function (sec) {
        (sec.bundles || []).forEach(function (b) {
          if (!isRequirePicksBundle(b)) return;
          var q = setQty(st, b.id);
          if (q <= 0) return;
          var picks = getSetPicks(st, b.id);
          if (picks.length !== q) {
            bad.push((bundleCode(b) ? (bundleCode(b) + "* ") : "") + (b.label || b.id) +
              "（已選 " + picks.length + "／" + q + " 套）");
          }
        });
      });
    });
    return bad;
  }

  var pickModalState = null;

  function ensurePickModal() {
    var el = $("pickAnyModal");
    if (el) return el;
    el = document.createElement("div");
    el.id = "pickAnyModal";
    el.className = "modal-backdrop hidden";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "pickAnyTitle");
    el.innerHTML =
      '<div class="modal pick-any-modal">' +
        '<div class="pick-any-head">' +
          '<h3 id="pickAnyTitle">任選</h3>' +
          '<button type="button" class="pick-any-x" id="pickAnyClose" aria-label="關閉">✕</button>' +
        "</div>" +
        '<p class="pick-any-sub" id="pickAnySub"></p>' +
        '<div class="pick-any-slots" id="pickAnySlots"></div>' +
        '<label class="pick-any-filter-wrap">' +
          '<span class="sr-only">篩選</span>' +
          '<input type="search" id="pickAnyFilter" class="pick-any-filter" placeholder="篩選貨號／名稱" autocomplete="off" />' +
        "</label>" +
        '<div class="pick-any-chips" id="pickAnyChips"></div>' +
        '<p class="pick-any-err" id="pickAnyErr" role="status"></p>' +
        '<div class="btn-row pick-any-actions">' +
          '<button type="button" class="btn-ghost" id="pickAnyCancel">取消</button>' +
          '<button type="button" class="primary" id="pickAnyConfirm" disabled>確認</button>' +
        "</div>" +
      "</div>";
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      if (e.target === el) closePickModal();
    });
    el.querySelector("#pickAnyClose").addEventListener("click", closePickModal);
    el.querySelector("#pickAnyCancel").addEventListener("click", closePickModal);
    el.querySelector("#pickAnyConfirm").addEventListener("click", confirmPickModal);
    el.querySelector("#pickAnyFilter").addEventListener("input", function () {
      if (!pickModalState) return;
      pickModalState.filter = el.querySelector("#pickAnyFilter").value || "";
      renderPickChips();
    });
    el.querySelector("#pickAnySlots").addEventListener("input", function (e) {
      var t = e.target;
      if (!t || !t.classList.contains("pick-any-slot")) return;
      var idx = Number(t.getAttribute("data-slot"));
      if (!pickModalState || isNaN(idx)) return;
      pickModalState.slots[idx] = t.value;
      validatePickSlots(false);
    });
    el.querySelector("#pickAnyChips").addEventListener("click", function (e) {
      var chip = e.target.closest("[data-pick-code]");
      if (!chip || !pickModalState) return;
      var code = chip.getAttribute("data-pick-code");
      var slots = pickModalState.slots;
      var filled = -1;
      for (var i = 0; i < slots.length; i++) {
        if (!normCode(slots[i])) { filled = i; break; }
      }
      if (filled < 0) return;
      pickModalState.slots[filled] = code;
      syncPickSlotInputs();
      validatePickSlots(false);
    });
    return el;
  }

  function closePickModal() {
    var el = $("pickAnyModal");
    if (el) el.classList.add("hidden");
    pickModalState = null;
  }

  function syncPickSlotInputs() {
    var wrap = $("pickAnySlots");
    if (!wrap || !pickModalState) return;
    var inputs = wrap.querySelectorAll(".pick-any-slot");
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].value = pickModalState.slots[i] || "";
    }
  }

  function renderPickChips() {
    var box = $("pickAnyChips");
    if (!box || !pickModalState) return;
    var q = String(pickModalState.filter || "").trim().toLowerCase();
    var html = pickModalState.eligible.map(function (it) {
      var hay = (it.code + " " + (it.xCode || "") + " " + (it.name || "")).toLowerCase();
      if (q && hay.indexOf(q) < 0) return "";
      return (
        '<button type="button" class="pick-any-chip" data-pick-code="' + esc(it.code) + '">' +
          "<strong>" + esc(entryCode(it)) + "</strong>" +
          "<span>" + esc(it.name || "") + "</span>" +
        "</button>"
      );
    }).join("");
    box.innerHTML = html || '<p class="muted">冇符合篩選嘅貨號</p>';
  }

  function validatePickSlots(showErr) {
    if (!pickModalState) return false;
    var allowed = {};
    pickModalState.eligible.forEach(function (it) { allowed[normCode(it.code)] = true; });
    var ok = true;
    var err = "";
    var normalized = [];
    for (var i = 0; i < pickModalState.slots.length; i++) {
      var c = normCode(pickModalState.slots[i]);
      if (!c) {
        ok = false;
        break;
      }
      if (!allowed[c]) {
        ok = false;
        err = "貨號「" + c + "」唔喺呢套可揀清單";
        break;
      }
      normalized.push(c);
    }
    var btn = $("pickAnyConfirm");
    if (btn) btn.disabled = !ok;
    var errEl = $("pickAnyErr");
    if (errEl) errEl.textContent = (showErr || err) ? err : "";
    if (ok) pickModalState._normalized = normalized;
    else pickModalState._normalized = null;
    return ok;
  }

  function openPickModal(bundleId, opts) {
    opts = opts || {};
    var ctx = findBundleContext(bundleId);
    if (!ctx || !isPickAnyBundle(ctx.bundle, ctx.section)) return;
    var size = Math.max(2, Math.floor(Number(ctx.bundle.setSize) || 2));
    var eligible = eligiblePickItems(ctx.section).map(function (it) {
      return { code: normCode(it.code), name: it.name || "" };
    });
    var seed = opts.seed || [];
    var slots = [];
    for (var i = 0; i < size; i++) slots.push(seed[i] ? normCode(seed[i]) : "");
    pickModalState = {
      bundleId: bundleId,
      label: ctx.bundle.label || bundleId,
      setSize: size,
      eligible: eligible,
      mode: opts.mode || "add",
      editIndex: opts.editIndex == null ? null : opts.editIndex,
      slots: slots,
      filter: "",
      useItemPrices: !!ctx.bundle.useItemPrices
    };
    var el = ensurePickModal();
    $("pickAnyTitle").textContent = pickModalState.label;
    $("pickAnySub").textContent = "請入實際要哪 " + size + " 款貨號";
    $("pickAnyFilter").value = "";
    var filterWrap = el.querySelector(".pick-any-filter-wrap");
    if (filterWrap) filterWrap.style.display = eligible.length > 8 ? "" : "none";
    var slotsHtml = "";
    for (var s = 0; s < size; s++) {
      slotsHtml +=
        '<label class="pick-any-slot-wrap">' +
          '<span class="pick-any-slot-n">' + (s + 1) + "</span>" +
          '<input type="text" class="pick-any-slot" data-slot="' + s +
            '" inputmode="text" autocomplete="off" autocapitalize="characters" ' +
            'spellcheck="false" placeholder="入機代號" value="' + esc(slots[s]) + '" />' +
        "</label>";
    }
    $("pickAnySlots").innerHTML = slotsHtml;
    $("pickAnyErr").textContent = "";
    var chipsEl = $("pickAnyChips");
    if (chipsEl) chipsEl.onclick = null;
    renderPickChips();
    validatePickSlots(false);
    el.classList.remove("hidden");
    var first = $("pickAnySlots").querySelector(".pick-any-slot");
    if (first) {
      try { first.focus(); first.select(); } catch (e) {}
    }
  }

  function confirmPickModal() {
    if (!validatePickSlots(true) || !pickModalState || !pickModalState._normalized) return;
    var codes = pickModalState._normalized.slice();
    var id = pickModalState.bundleId;
    var mode = pickModalState.mode;
    var editIndex = pickModalState.editIndex;
    var useItemPrices = pickModalState.useItemPrices;
    var st = loadState();
    if (!st.setPicks) st.setPicks = {};
    var picks = getSetPicks(st, id).slice();

    if (mode === "edit" && editIndex != null && editIndex >= 0 && editIndex < picks.length) {
      var old = picks[editIndex] || [];
      if (useItemPrices) {
        adjustItemQtys(st, old, -1);
        adjustItemQtys(st, codes, 1);
      }
      picks[editIndex] = codes;
      st.setPicks[id] = picks;
      saveState(st);
      closePickModal();
      render();
      return;
    }

    if (mode === "fill") {
      // 舊車／尚欠：只補 setPicks，唔再加套數
      var qFill = setQty(st, id);
      if (picks.length >= qFill) {
        closePickModal();
        render();
        return;
      }
      picks.push(codes);
      st.setPicks[id] = picks;
      if (useItemPrices) adjustItemQtys(st, codes, 1);
      saveState(st);
      closePickModal();
      render();
      // 若仲欠，自動再開下一套
      if (picks.length < qFill) {
        setTimeout(function () { openPickModal(id, { mode: "fill" }); }, 0);
      }
      return;
    }

    // add：追加一套並 +1 set qty
    picks.push(codes);
    st.setPicks[id] = picks;
    st.sets[id] = (Number(st.sets[id]) || 0) + 1;
    if (useItemPrices) adjustItemQtys(st, codes, 1);
    saveState(st);
    closePickModal();
    // 任選唔自動開結算
    render();
  }

  function decrementPickAny(bundleId) {
    var ctx = findBundleContext(bundleId);
    if (!ctx) return;
    var st = loadState();
    var q = setQty(st, bundleId);
    if (q <= 0) return;
    var picks = getSetPicks(st, bundleId).slice();
    var popped = picks.length ? picks.pop() : null;
    if (ctx.bundle.useItemPrices && popped) adjustItemQtys(st, popped, -1);
    var n = q - 1;
    if (n <= 0) {
      delete st.sets[bundleId];
      if (st.setPicks) delete st.setPicks[bundleId];
    } else {
      st.sets[bundleId] = n;
      if (st.setPicks) {
        if (picks.length) st.setPicks[bundleId] = picks;
        else delete st.setPicks[bundleId];
      }
    }
    saveState(st);
    render();
  }

  function openEditPicksFlow(bundleId) {
    var ctx = findBundleContext(bundleId);
    if (!ctx || !isPickAnyBundle(ctx.bundle, ctx.section)) return;
    var st = loadState();
    var q = setQty(st, bundleId);
    if (q <= 0) {
      openPickModal(bundleId, { mode: "add" });
      return;
    }
    var picks = getSetPicks(st, bundleId);
    if (picks.length < q) {
      openPickModal(bundleId, { mode: "fill" });
      return;
    }
    if (picks.length === 1) {
      openPickModal(bundleId, { mode: "edit", editIndex: 0, seed: picks[0] });
      return;
    }
    // 多套：簡易清單揀邊套改
    openPickSetsList(bundleId, picks);
  }

  function openPickSetsList(bundleId, picks) {
    var ctx = findBundleContext(bundleId);
    if (!ctx) return;
    var el = ensurePickModal();
    pickModalState = { bundleId: bundleId, mode: "list" };
    $("pickAnyTitle").textContent = ctx.bundle.label || bundleId;
    $("pickAnySub").textContent = "揀一套改實際貨號（套數不變）";
    $("pickAnySlots").innerHTML = "";
    var filterWrap = el.querySelector(".pick-any-filter-wrap");
    if (filterWrap) filterWrap.style.display = "none";
    $("pickAnyFilter").value = "";
    var chips = $("pickAnyChips");
    chips.innerHTML = (picks || []).map(function (set, i) {
      return (
        '<button type="button" class="pick-any-set-row" data-edit-set="' + i + '">' +
          "<strong>第 " + (i + 1) + " 套</strong>" +
          "<span>" + esc((set || []).map(normCode).join("、")) + "</span>" +
          '<em>改</em>' +
        "</button>"
      );
    }).join("");
    $("pickAnyErr").textContent = "";
    var btn = $("pickAnyConfirm");
    if (btn) btn.disabled = true;
    chips.onclick = function (e) {
      var row = e.target.closest("[data-edit-set]");
      if (!row) return;
      var idx = Number(row.getAttribute("data-edit-set"));
      var st2 = loadState();
      var p2 = getSetPicks(st2, bundleId);
      openPickModal(bundleId, { mode: "edit", editIndex: idx, seed: p2[idx] || [] });
    };
    el.classList.remove("hidden");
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
  var POS_LS = "zihua_bpe_pos_station_v1";
  var ORDER_SEQ_LS = "zihua_bpe_order_seq_v1";
  function getPosStation() {
    try {
      var n = Math.floor(Number(localStorage.getItem(POS_LS)) || 1);
      if (n !== 1 && n !== 2) n = 1;
      return n;
    } catch (e) {
      return 1;
    }
  }
  function setPosStation(n) {
    var v = Math.floor(Number(n) || 1);
    if (v !== 1 && v !== 2) v = 1;
    try { localStorage.setItem(POS_LS, String(v)); } catch (e) {}
    return v;
  }
  function cyclePosStation() {
    return setPosStation(getPosStation() === 1 ? 2 : 1);
  }
  function hkYmd() {
    try {
      var s = new Date().toLocaleString("en-CA", {
        timeZone: "Asia/Hong_Kong",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      });
      return String(s).slice(0, 10).replace(/-/g, "");
    } catch (e) {
      var d = new Date();
      var y = d.getFullYear();
      var m = String(d.getMonth() + 1).padStart(2, "0");
      var day = String(d.getDate()).padStart(2, "0");
      return "" + y + m + day;
    }
  }
  function nextOrderNo(posN) {
    var date = hkYmd();
    var state = { date: date, seq: 9000 };
    try {
      var raw = localStorage.getItem(ORDER_SEQ_LS);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && o.date === date && typeof o.seq === "number" && o.seq >= 0) {
          state = { date: date, seq: o.seq };
          if (state.seq < 9000) state.seq = 9000;
        }
      }
    } catch (e) {}
    state.seq = (Number(state.seq) || 9000) + 1;
    if (state.seq < 9001) state.seq = 9001;
    state.date = date;
    try {
      localStorage.setItem(ORDER_SEQ_LS, JSON.stringify(state));
    } catch (e2) {}
    var n = posN === 2 ? 2 : 1;
    return "PRE" + n + "-" + date + "-" + String(state.seq);
  }
  function loadAllOrders() {
    try {
      var raw = localStorage.getItem(LS_PREORDERS);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      return list;
    } catch (e) {
      return [];
    }
  }

  function loadRecentOrders(limit) {
    var list = loadAllOrders();
    if (limit == null || limit <= 0) return list;
    return list.slice(0, limit);
  }

  function findOrderById(id) {
    var want = String(id || "");
    if (!want) return null;
    var list = loadAllOrders();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].id) === want) return list[i];
    }
    return null;
  }

  function formatHkTime(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    try {
      return d.toLocaleString("zh-HK", {
        timeZone: "Asia/Hong_Kong",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      });
    } catch (e) {
      return d.toISOString();
    }
  }

  /** Clear test orders + current cart + sold + remaining overrides + daily sales. Keep restock / 總預 / daily target / order seq. */
  function clearTestOrdersData() {
    try { localStorage.removeItem(LS_PREORDERS); } catch (e) {}
    try { localStorage.removeItem(LS_KEY); } catch (e1) {}
    if (window.BPE_Stock) {
      if (window.BPE_Stock.clearIssued) {
        try { window.BPE_Stock.clearIssued(); } catch (e2) {}
      }
      if (window.BPE_Stock.resetToSeed) {
        try { window.BPE_Stock.resetToSeed(); } catch (e3) {}
      }
    }
    if (window.BPE_SalesTarget && window.BPE_SalesTarget.clearSales) {
      try { window.BPE_SalesTarget.clearSales(); } catch (e4) {}
    }
  }

  /** Returns true if a new HK calendar day triggered a trial reset. */
  function maybeTrialDayReset() {
    if (window.BPE_TrialMode && window.BPE_TrialMode.maybeDailyReset) {
      return !!window.BPE_TrialMode.maybeDailyReset();
    }
    return false;
  }

  function maybeWipeTestOrdersOnce() {
    try {
      if (localStorage.getItem(LS_WIPE_FLAG)) return;
      clearTestOrdersData();
      localStorage.setItem(LS_WIPE_FLAG, "1");
    } catch (e) { /* private mode */ }
  }
  function bogoDiscount(prices) {
    if (!prices.length) return 0;
    var sorted = prices.slice().sort(function (a, b) { return a - b; });
    var free = Math.floor(sorted.length / 4);
    var disc = 0;
    for (var i = 0; i < free; i++) disc += sorted[i];
    return disc;
  }


  /** 買 6 支 ZE01（26ml）送 1 支 CO99（12ml） */
  function countFreeCo99(st) {
    return Math.floor(itemQty(st, "ZE01") / 6);
  }

  /**
   * 陶瓷杯墊贈品數（可疊加，唔重複計同一支）：
   * - floor((ZE05+ZE06+ZE07)/5) 單支 10ml
   * - 每個 z-scent-5 任選 5 支 bundle＝1
   * - 每個 Z0007A／B／C 花香套＝1
   */
  function countFreeCoasterParts(st) {
    var singles = itemQty(st, "ZE05") + itemQty(st, "ZE06") + itemQty(st, "ZE07");
    var fromSingles = Math.floor(singles / 5);
    var fromBundle = setQty(st, "z-scent-5");
    var fromSets = itemQty(st, "Z0007A") + itemQty(st, "Z0007B") + itemQty(st, "Z0007C");
    return {
      singles: singles,
      fromSingles: fromSingles,
      fromBundle: fromBundle,
      fromSets: fromSets,
      freeCoaster: fromSingles + fromBundle + fromSets
    };
  }

  function countFreeCoaster(st) {
    return countFreeCoasterParts(st).freeCoaster;
  }

  function coasterGiftLabel(parts) {
    var bits = [];
    if (parts.fromSingles > 0) {
      bits.push("10ml × " + parts.singles + " 送杯墊 × " + parts.fromSingles);
    }
    if (parts.fromBundle > 0) {
      if (parts.fromBundle === 1) bits.push("10ml × 5 送杯墊 × 1");
      else bits.push("10ml × 5 送杯墊 × 1 × " + parts.fromBundle + "套");
    }
    if (parts.fromSets > 0) {
      bits.push("花香套 × " + parts.fromSets + " 送杯墊 × " + parts.fromSets);
    }
    return bits.length ? bits.join("＋") : ("送杯墊 × " + parts.freeCoaster);
  }

  function z4cGiftLabel(z4cQty) {
    var n = Math.max(0, Math.floor(Number(z4cQty) || 0));
    if (n <= 0) return "";
    if (n === 1) return "一套 6支26ml 送 1支12ml";
    return n + "套（每套6支26ml）送 " + n + "支12ml";
  }

  function freeCo99GiftLabel(freeCo99) {
    var n = Math.max(0, Math.floor(Number(freeCo99) || 0));
    if (n <= 0) return "";
    if (n === 1) return "一套 6支26ml 送 1支12ml";
    return n + "套（每套6支26ml）送 " + n + "支12ml";
  }


  /** 單件 ZE08（C75）按套裝檔拆價：優先 6 盒 $248，再 3 盒 $148，餘下單盒 $50。Z0008A／Z0008B 套裝行獨立計算。 */
  var C75_SINGLE_CODE = "ZE08";
  var C75_UNIT_PRICE = 50;
  var C75_PACK3_QTY = 3;
  var C75_PACK3_PRICE = 148;
  var C75_PACK6_QTY = 6;
  var C75_PACK6_PRICE = 248;
  var C75_NUDGE_TEXT = "再落 1 盒可享 6 盒 $248 優惠";

  function priceC75Singles(qty) {
    var q = Math.max(0, Math.floor(Number(qty) || 0));
    var packs6 = Math.floor(q / C75_PACK6_QTY);
    var rem = q % C75_PACK6_QTY;
    var packs3 = Math.floor(rem / C75_PACK3_QTY);
    var singles = rem % C75_PACK3_QTY;
    var amount = round2(packs6 * C75_PACK6_PRICE + packs3 * C75_PACK3_PRICE + singles * C75_UNIT_PRICE);
    var parts = [];
    if (packs6 === 1) parts.push("6盒 $" + C75_PACK6_PRICE);
    else if (packs6 > 1) parts.push(packs6 + "組6盒 $" + (packs6 * C75_PACK6_PRICE));
    if (packs3 === 1) parts.push("3盒 $" + C75_PACK3_PRICE);
    else if (packs3 > 1) parts.push(packs3 + "組3盒 $" + (packs3 * C75_PACK3_PRICE));
    if (singles) parts.push(singles + "盒 $" + (singles * C75_UNIT_PRICE));
    return {
      qty: q,
      packs6: packs6,
      packs3: packs3,
      singles: singles,
      amount: amount,
      nudge: rem === 5,
      note: parts.join("＋")
    };
  }

  function usesC75PackPrice(st, code) {
    if (normCode(code) !== C75_SINGLE_CODE) return false;
    if (st && st.overrides && st.overrides[code] != null && st.overrides[code] !== "") return false;
    return true;
  }

  /** 日本叮叮「任選 3 盒 $100／$125」：產品行滿 3N 件自動套 N 套價（同 C75 單件自動套裝同理）。兩組唔混算。人手改單價嘅貨唔入套。手動已加嘅套裝只活喺 st.sets，唔會同產品行重複計。 */
  var AUTO_ANY3_SECTION_IDS = { "dd-100": 1, "dd-125": 1 };

  function itemHasPriceOverride(st, code) {
    return !!(st && st.overrides && st.overrides[code] != null && st.overrides[code] !== "");
  }

  function autoAny3Bundle(sec) {
    if (!sec || !AUTO_ANY3_SECTION_IDS[sec.id]) return null;
    var bundles = sec.bundles || [];
    var i, b;
    for (i = 0; i < bundles.length; i++) {
      b = bundles[i];
      if (!b || b.useItemPrices || b.requirePicks) continue;
      if (b.setPrice == null || b.setPrice === "") continue;
      if (Math.floor(Number(b.setSize) || 0) < 2) continue;
      return b;
    }
    return null;
  }

  function planAutoAny3(st, sec) {
    var bundle = autoAny3Bundle(sec);
    if (!bundle || !st) return null;
    var size = Math.max(2, Math.floor(Number(bundle.setSize) || 0));
    var setPrice = Number(bundle.setPrice);
    if (!(size >= 2) || isNaN(setPrice)) return null;
    var units = [];
    (sec.items || []).forEach(function (it) {
      if (!it || it.displayOnly || !it.code) return;
      var q = itemQty(st, it.code);
      if (q <= 0) return;
      if (itemHasPriceOverride(st, it.code)) return;
      var i;
      for (i = 0; i < q; i++) units.push({ code: it.code, name: it.name || "" });
    });
    var empty = {
      bundle: bundle,
      packs: 0,
      setPrice: setPrice,
      setSize: size,
      amount: 0,
      packedByCode: {},
      remByCode: {},
      pickSets: []
    };
    var packs = Math.floor(units.length / size);
    if (packs <= 0) return empty;
    var packedCount = packs * size;
    var packedUnits = units.slice(0, packedCount);
    var remUnits = units.slice(packedCount);
    var pickSets = [];
    var p;
    for (p = 0; p < packs; p++) {
      pickSets.push(packedUnits.slice(p * size, (p + 1) * size).map(function (u) { return u.code; }));
    }
    function tally(list) {
      var map = {};
      (list || []).forEach(function (u) {
        var c = normCode(u.code);
        if (!c) return;
        if (!map[c]) map[c] = { code: u.code, name: u.name, qty: 0 };
        map[c].qty += 1;
      });
      return map;
    }
    return {
      bundle: bundle,
      packs: packs,
      setPrice: setPrice,
      setSize: size,
      amount: round2(packs * setPrice),
      packedByCode: tally(packedUnits),
      remByCode: tally(remUnits),
      pickSets: pickSets
    };
  }

  function autoAny3PackedQty(plan, code) {
    if (!plan || !plan.packedByCode) return 0;
    var row = plan.packedByCode[normCode(code)];
    return row ? Math.max(0, Math.floor(Number(row.qty) || 0)) : 0;
  }

  function calcTotals(st) {
    var sheets = allSheets();
    var total = 0;
    var lines = [];
    var pieceCount = 0;
    var promo115Qual = 0;
    var jointQual = 0;
    var angongQual = 0;
    var oralQual = 0;
    var redeemCount = 0;
    var nonRedeemCount = 0;
    var cupal9Saved = 0;
    var c75Nudge = false;

    function addQualifiers(amt, flags) {
      var a = round2(amt);
      if (!flags) return;
      if (flags.c1) promo115Qual = round2(promo115Qual + a);
      if (flags.joint) jointQual = round2(jointQual + a);
      if (flags.angong) angongQual = round2(angongQual + a);
      if (flags.oral) oralQual = round2(oralQual + a);
    }

    sheets.forEach(function (sheet) {
      (sheet.sections || []).forEach(function (sec) {
        var hasBogo = (sec.bundles || []).some(function (b) { return b.useItemPrices; });
        var autoPlan = planAutoAny3(st, sec);
        (sec.bundles || []).forEach(function (b) {
          var q = setQty(st, b.id);
          if (q <= 0) return;
          pieceCount += q;
          nonRedeemCount += q;
          var picksTxt = "";
          var setPicksInfo = [];
          if (isPickAnyBundle(b, sec)) {
            var rawPicks = getSetPicks(st, b.id);
            picksTxt = formatPicksForLine(rawPicks);
            setPicksInfo = aggregatePicksDetailed(flattenPicks(rawPicks), sec);
          } else {
            setPicksInfo = fixedSetPicks(b, sec, q);
          }
          if (b.useItemPrices) {
            var noteLine = {
              kind: "set-note",
              label: sec.title + " · " + b.label + " × " + q + (picksTxt ? ("　" + picksTxt) : ""),
              amount: null,
              bundleId: b.id,
              qty: q,
              name: sec.title + " · " + b.label
            };
            if (setPicksInfo.length) noteLine.picks = setPicksInfo;
            lines.push(noteLine);
            return;
          }
          if (b.setPrice == null) return;
          var amt = round2(q * Number(b.setPrice));
          total += amt;
          var isJointSet = !!JOINT_BUNDLE_IDS[b.id];
          var isOralSet = !!ORAL_BUNDLE_IDS[b.id];
          addQualifiers(amt, { c1: false, joint: isJointSet, angong: false, oral: isOralSet });
          lines.push({
            kind: "set",
            label: b.label + " × " + q + (picksTxt ? ("　" + picksTxt) : ""),
            amount: amt,
            isSet: true,
            isJoint: isJointSet,
            isOral: isOralSet,
            bundleId: b.id,
            qty: q,
            name: b.label,
            picks: setPicksInfo
          });
        });

        if (autoPlan && autoPlan.packs > 0) {
          var autoRawPicks = autoPlan.pickSets;
          var autoPicksTxt = formatPicksForLine(autoRawPicks);
          var autoPicksInfo = aggregatePicksDetailed(flattenPicks(autoRawPicks), sec);
          var autoAmt = autoPlan.amount;
          total += autoAmt;
          lines.push({
            kind: "set",
            label: autoPlan.bundle.label + " × " + autoPlan.packs + (autoPicksTxt ? ("　" + autoPicksTxt) : ""),
            amount: autoAmt,
            isSet: true,
            bundleId: autoPlan.bundle.id,
            qty: autoPlan.packs,
            name: autoPlan.bundle.label,
            picks: autoPicksInfo,
            autoAny3: true
          });
        }

        var bogoEntries = [];
        (sec.items || []).forEach(function (it) {
          if (it.displayOnly) return;
          var qAll = itemQty(st, it.code);
          if (qAll <= 0) return;
          pieceCount += qAll;
          var redeem = isRedeemCode(it.code) || sec.id === "rd-redeem";
          if (redeem) redeemCount += qAll;
          else nonRedeemCount += qAll;
          var packed = autoAny3PackedQty(autoPlan, it.code);
          var q = qAll - packed;
          if (q <= 0) return;
          var p = unitPrice(it, st);
          var apply9 = !redeem && cupal9Applies(it, st, sheet, sec);
          if (p == null) {
            lines.push({ kind: "item", label: entryCode(it) + " " + it.name + " × " + q, amount: null, code: it.code });
            return;
          }
          if (usesC75PackPrice(st, it.code)) {
            var c75 = priceC75Singles(q);
            total += c75.amount;
            addQualifiers(c75.amount, {
              c1: !redeem && !isSetSku(it.code, sec),
              joint: isJointCode(it.code),
              angong: normCode(it.code) === "CU001",
              oral: isOralCode(it.code, it.name)
            });
            var c75Label = entryCode(it) + " " + it.name + " × " + q;
            if (c75.note && (c75.packs6 || c75.packs3)) c75Label += "（" + c75.note + "）";
            if (c75.nudge) c75Nudge = true;
            lines.push({
              kind: "item",
              label: c75Label,
              amount: c75.amount,
              code: it.code,
              c75Pack: !!(c75.packs6 || c75.packs3),
              c75Nudge: c75.nudge
            });
            return;
          }
          if (it.packQty && it.packPrice) {
            var packs = Math.floor(q / it.packQty);
            var rem = q % it.packQty;
            var remGross = rem * p;
            var remAmt = apply9 ? round2(remGross * 0.9) : remGross;
            if (apply9) cupal9Saved = round2(cupal9Saved + (remGross - remAmt));
            var packAmt = packs * Number(it.packPrice);
            var amt = round2(packAmt + remAmt);
            total += amt;
            var joint = isJointCode(it.code);
            var oral = isOralCode(it.code, it.name);
            var angong = normCode(it.code) === "CU001";
            addQualifiers(packAmt, { c1: false, joint: joint, angong: false, oral: oral });
            addQualifiers(remAmt, { c1: !redeem && !isSetSku(it.code, sec), joint: joint, angong: angong, oral: oral });
            lines.push({ kind: "item", label: entryCode(it) + " " + it.name + " × " + q, amount: amt, code: it.code, cupal9: apply9 && rem > 0 });
            return;
          }
          var gross = q * p;
          var lineAmt = apply9 ? round2(gross * 0.9) : round2(gross);
          if (apply9) cupal9Saved = round2(cupal9Saved + (gross - lineAmt));
          var flags = {
            redeem: redeem,
            c1: !redeem && !isSetSku(it.code, sec),
            joint: !redeem && isJointCode(it.code),
            angong: !redeem && normCode(it.code) === "CU001",
            oral: !redeem && isOralCode(it.code, it.name),
            apply9: apply9
          };
          if (hasBogo) {
            for (var i = 0; i < q; i++) bogoEntries.push({ price: apply9 ? round2(p * 0.9) : p });
            bogoEntries[bogoEntries.length - 1]._meta = true;
            bogoEntries._items = bogoEntries._items || [];
            bogoEntries._items.push({ it: it, q: q, lineAmt: lineAmt, flags: flags });
            return;
          }
          total += lineAmt;
          addQualifiers(lineAmt, flags);
          lines.push({
            kind: "item",
            label: entryCode(it) + " " + it.name + " × " + q,
            amount: lineAmt,
            code: it.code,
            cupal9: apply9,
            isRedeem: redeem
          });
        });
        if (hasBogo && bogoEntries._items && bogoEntries._items.length) {
          var bogoPrices = [];
          bogoEntries.forEach(function (e) {
            if (e && e.price != null) bogoPrices.push(e.price);
          });
          var items = bogoEntries._items;
          var grossBogo = 0;
          items.forEach(function (e) { grossBogo = round2(grossBogo + e.lineAmt); });
          var disc = bogoDiscount(bogoPrices);
          disc = round2(disc);
          items.forEach(function (e) {
            total += e.lineAmt;
            lines.push({
              kind: "item",
              label: entryCode(e.it) + " " + e.it.name + " × " + e.q,
              amount: e.lineAmt,
              code: e.it.code,
              cupal9: e.flags.apply9
            });
          });
          if (disc > 0) {
            total -= disc;
            lines.push({ kind: "discount", label: sec.title + " · 買3送1", amount: -disc, isSet: true });
            items.forEach(function (e) {
              var share = grossBogo > 0 ? (e.lineAmt / grossBogo) * (grossBogo - disc) : 0;
              var f = {
                c1: false,
                joint: e.flags.joint,
                angong: e.flags.angong,
                oral: e.flags.oral
              };
              addQualifiers(share, f);
            });
          } else {
            items.forEach(function (e) { addQualifiers(e.lineAmt, e.flags); });
          }
        }
      });
    });
    // 買 6 支 ZE01（26ml）送 1 支 CO99（12ml）— 贈品 $0，結算要扣庫存
    var ze01Qty = itemQty(st, "ZE01");
    var z4cQty = itemQty(st, "Z0004C");
    var freeCo99 = countFreeCo99(st);
    if (freeCo99 > 0) {
      lines.push({
        kind: "gift",
        label: "買6送1：" + freeCo99GiftLabel(freeCo99),
        amount: 0,
        code: "CO99",
        giftQty: freeCo99
      });
    }
    if (z4cQty > 0) {
      lines.push({
        kind: "gift",
        label: "套裝已含：" + z4cGiftLabel(z4cQty),
        amount: null,
        code: "Z0004C",
        giftQty: z4cQty
      });
    }
    // 買 5 支 10ml／任選5支／花香套 → 陶瓷杯墊 CUPAL-B088
    var coasterParts = countFreeCoasterParts(st);
    var freeCoaster = coasterParts.freeCoaster;
    if (freeCoaster > 0) {
      lines.push({
        kind: "gift",
        label: coasterGiftLabel(coasterParts),
        amount: 0,
        code: "CUPAL-B088",
        giftQty: freeCoaster
      });
    }
    var nmnGiftApplied = !!st.nmnGift && oralQual >= 1200;
    if (nmnGiftApplied) {
      lines.push({
        kind: "gift",
        label: "口服保健滿$1200送 ZA155S1 CUPAL PQQ NMN Ex 10粒試食裝",
        amount: 0,
        code: "ZA155S1",
        giftQty: 1
      });
    }
    return {
      total: round2(total),
      lines: lines,
      count: pieceCount,
      freeCo99: freeCo99,
      ze01Qty: ze01Qty,
      z4cQty: z4cQty,
      freeCoaster: freeCoaster,
      coasterParts: coasterParts,
      promo115Qual: round2(promo115Qual),
      jointQual: round2(jointQual),
      angongQual: round2(angongQual),
      oralQual: round2(oralQual),
      redeemCount: redeemCount,
      nonRedeemCount: nonRedeemCount,
      nmnGiftApplied: nmnGiftApplied,
      cupal9Saved: round2(cupal9Saved),
      c75Nudge: !!c75Nudge
    };
  }

  /** 結算扣庫存需求：購物車各碼＋買6送1 免費 CO99＋買5送杯墊 CUPAL-B088 */
  function buildStockDemand(st) {
    var demand = {};
    function add(code, n) {
      var c = String(code || "").trim();
      var q = Math.max(0, Math.floor(Number(n) || 0));
      if (!c || q <= 0) return;
      demand[c] = (demand[c] || 0) + q;
    }
    var sheets = allSheets();
    sheets.forEach(function (sheet) {
      (sheet.sections || []).forEach(function (sec) {
        (sec.items || []).forEach(function (it) {
          if (it.displayOnly) return;
          var code = mappedStockCode(it.code);
          add(code, itemQty(st, it.code));
        });
        (sec.bundles || []).forEach(function (b) {
          if (!isPickAnyBundle(b, sec)) return;
          // useItemPrices：庫存已由 st.items 計；有價任選先由 setPicks 扣實際貨號
          if (b.useItemPrices) return;
          flattenPicks(getSetPicks(st, b.id)).forEach(function (c) { add(c, 1); });
        });
      });
    });
    var ze01 = demand.ZE01 || 0;
    var freeN = Math.floor(ze01 / 6);
    if (freeN > 0) add("CO99", freeN);
    // Z0004C 以套裝 SKU 扣；唔另外扣 ZE01／CO99（套裝已喺總預貨量獨立列）
    var freeCoaster = countFreeCoaster(st);
    if (freeCoaster > 0) add("CUPAL-B088", freeCoaster);
    var calcDemand = calcTotals(st);
    if (calcDemand.nmnGiftApplied) add("ZA155S1", 1);
    if (window.BPE_Gifts && typeof window.BPE_Gifts.evaluate === "function") {
      try {
        var evGift = window.BPE_Gifts.evaluate(calcDemand.total, st);
        if (evGift && evGift.highestSpend && evGift.highestSpend.sku) {
          add(evGift.highestSpend.sku, 1);
        }
      } catch (eGift) {}
    }
    return demand;
  }

  function formatStockShorts(shorts) {
    return (shorts || []).map(function (s) {
      var name = s.name ? (" " + s.name) : "";
      return "庫存唔夠：" + s.code + name + " 淨餘 " + s.have + "，訂單要 " + s.need;
    }).join("\n");
  }

  function cupalQualifyingSubtotal(st) {
    return calcTotals(st).jointQual || 0;
  }

  /** 線金額（可含 D9 9折）→ 合計 → 減券 → C1 −15 →（不再套用 C3 −80）→ C2 關節小計 85折 → 銀髮 95折 → ＋袋$1 */
  function pricing(st, calc) {
    var computed = calcTotals(st);
    var merged = Object.assign({}, computed);
    if (calc) {
      Object.keys(calc).forEach(function (k) {
        if (calc[k] != null) merged[k] = calc[k];
      });
    }
    calc = merged;
    var subtotal = Math.max(0, round2(Number(calc.total) || 0));
    var couponRaw = Math.max(0, Number(st.couponAmount) || 0);
    var couponAmount = Math.min(couponRaw, subtotal);
    couponAmount = round2(couponAmount);
    var afterCoupon = round2(subtotal - couponAmount);

    var promo115Qual = calc.promo115Qual != null ? calc.promo115Qual : 0;
    var promo115 = !!st.promo115;
    var promo115Applied = promo115 && promo115Qual >= 115;
    var promo115Amount = promo115Applied ? 15 : 0;
    var afterPromo115 = round2(Math.max(0, afterCoupon - promo115Amount));

    // 新單不再套用 C3（安宮滿$600減$80），即使本機仲有 leftover st.angong80 都唔減；已出單據仍按當時存檔列印
    var angongQual = calc.angongQual != null ? calc.angongQual : 0;
    var angong80 = false;
    var angong80Applied = false;
    var angong80Amount = 0;
    var afterAngong80 = afterPromo115;

    var jointQual = calc.jointQual != null ? calc.jointQual : 0;
    var cupal85 = !!st.cupal85;
    var cupal85Applied = cupal85 && jointQual >= 1200;
    var cupal85Amount = 0;
    var afterCupal85 = afterAngong80;
    if (cupal85Applied) {
      cupal85Amount = round2(jointQual * 0.15);
      if (cupal85Amount > afterAngong80) cupal85Amount = afterAngong80;
      afterCupal85 = round2(afterAngong80 - cupal85Amount);
    }

    var senior = !!st.senior;
    var payableBeforeBag = afterCupal85;
    if (senior) payableBeforeBag = round2(afterCupal85 * 0.95);

    var plasticBag = !!st.plasticBag;
    var bagFee = plasticBag ? 1 : 0;
    var payable = round2(payableBeforeBag + bagFee);
    var nmnGiftApplied = !!calc.nmnGiftApplied;

    return {
      subtotal: subtotal,
      couponAmount: couponAmount,
      afterCoupon: afterCoupon,
      promo115: promo115,
      promo115Qual: promo115Qual,
      promo115Applied: promo115Applied,
      promo115Amount: promo115Amount,
      afterPromo115: afterPromo115,
      angong80: angong80,
      angongQual: angongQual,
      angong80Applied: angong80Applied,
      angong80Amount: angong80Amount,
      afterAngong80: afterAngong80,
      cupal85: cupal85,
      cupalQualifying: jointQual,
      jointQual: jointQual,
      cupal85Applied: cupal85Applied,
      cupal85Amount: cupal85Amount,
      afterCupal85: afterCupal85,
      cupal9: !!st.cupal9,
      cupal9Applied: !!st.cupal9 && (calc.cupal9Saved || 0) > 0,
      cupal9Saved: calc.cupal9Saved || 0,
      senior: senior,
      plasticBag: plasticBag,
      bagFee: bagFee,
      payableBeforeBag: payableBeforeBag,
      payable: payable,
      nmnGift: !!st.nmnGift,
      nmnGiftApplied: nmnGiftApplied,
      oralQual: calc.oralQual || 0,
      paymentMethod: st.paymentMethod || "",
      paymentSplits: st.paymentSplits || []
    };
  }

  function sheetCount(st, sheet) {
    var n = 0;
    (sheet.sections || []).forEach(function (sec) {
      (sec.bundles || []).forEach(function (b) { n += setQty(st, b.id); });
      (sec.items || []).forEach(function (it) {
        if (!it.displayOnly) n += itemQty(st, it.code);
      });
    });
    return n;
  }

  function matchQ(text) {
    if (!searchQ) return true;
    var Find = window.BPE_ProductFind;
    if (Find && Find.recordMatches) return Find.recordMatches({ name: text }, searchQ);
    return String(text || "").toLowerCase().indexOf(searchQ.toLowerCase()) >= 0;
  }

  function recordMatches(rec) {
    if (!searchQ) return true;
    var Find = window.BPE_ProductFind;
    if (Find && Find.recordMatches) return Find.recordMatches(rec, searchQ);
    return matchQ(rec.name || rec.label) || matchQ(rec.code) || matchQ(rec.xCode) || matchQ(rec.wfCode) || matchQ(rec.id) || matchQ(rec.barcode);
  }

  function listFindTargets() {
    var out = [];
    allSheets().forEach(function (sheet) {
      (sheet.sections || []).forEach(function (sec) {
        (sec.bundles || []).forEach(function (b) {
          out.push({
            code: b.code || b.id,
            xCode: b.xCode || "",
            wfCode: b.wfCode || "",
            id: b.id,
            name: b.label,
            label: b.label,
            barcode: b.barcode || ""
          });
        });
        (sec.items || []).forEach(function (it) {
          if (it.displayOnly) return;
          out.push({
            code: it.code,
            xCode: it.xCode || "",
            wfCode: it.wfCode || "",
            name: it.name,
            barcode: it.barcode || ""
          });
        });
      });
    });
    return out;
  }

  function bindFindTools() {
    var Find = window.BPE_ProductFind;
    if (!Find || !Find.bind) return;
    Find.bind({
      searchId: "pcSearch",
      voiceBtnId: "btnPcVoice",
      scanBtnId: "btnPcScan",
      statusId: "pcFindStatus",
      listTargets: listFindTargets,
      applyQuery: function (q) {
        searchQ = String(q || "").trim();
        render();
        var again = $("pcSearch");
        if (again) again.value = searchQ;
      },
      addToCartOnScan: true,
      addToCart: function (hit) {
        var name = (hit && (hit.name || hit.label)) || "";
        if (hit && hit.id) {
          if (typeof isPickAnyId === "function" && isPickAnyId(hit.id)) {
            floatOpen = true;
            openPickModal(hit.id, { mode: "add" });
            return { ok: false, reason: "pick-opened", code: hit.code || hit.id, name: name };
          }
          var curSet = setQty(loadState(), hit.id);
          floatOpen = true;
          setQtyValue("set", hit.id, curSet + 1);
          return { ok: true, code: hit.code || hit.id, name: name, qty: curSet + 1 };
        }
        var code = hit && hit.code;
        if (!code) return { ok: false, reason: "no-code" };
        var cur = itemQty(loadState(), code);
        if (isRedeemCode(code) && cur >= 1) {
          return { ok: false, reason: "redeem-limit", code: code, name: name || code, qty: cur };
        }
        floatOpen = true;
        setQtyValue("item", code, cur + 1);
        return { ok: true, code: code, name: name || code, qty: cur + 1 };
      }
    });
  }

  function qtyCtrl(kind, id, val) {
    return (
      '<div class="qty-ctrl" data-kind="' + esc(kind) + '" data-id="' + esc(id) + '">' +
        '<button type="button" class="qty-btn" data-delta="-1" aria-label="減">−</button>' +
        '<span class="qty-val" aria-label="數量">' + esc(String(val || 0)) + "</span>" +
        '<button type="button" class="qty-btn qty-plus" data-delta="1" aria-label="加">＋</button>' +
      "</div>"
    );
  }

  var statsRange = "today";

  function renderStatsSummaryHtml() {
    if (!isAdmin()) return "";
    var L = window.BPE_OrderLedger;
    if (!L || !L.computeStats) return "";
    var stt = L.computeStats(statsRange);
    var rangeLabel = statsRange === "all" ? "全部已存單" : ("今日（" + stt.today + "）");
    return (
      '<div class="pc-order-stats">' +
        '<div class="pc-recent-head">' +
          "<h4>單據統計</h4>" +
          '<div class="pc-stats-filters" role="group" aria-label="統計範圍">' +
            '<button type="button" class="pc-stats-chip' + (statsRange === "today" ? " active" : "") + '" data-stats-range="today">今日</button>' +
            '<button type="button" class="pc-stats-chip' + (statsRange === "all" ? " active" : "") + '" data-stats-range="all">全部</button>' +
          "</div>" +
        "</div>" +
        '<p class="pc-stats-summary">' + esc(rangeLabel) +
          " · 有效 " + esc(String(stt.liveCount)) + " 張 · 實付 $" + esc(money(stt.livePayable)) +
          (stt.voidCount
            ? (" · 作廢 " + esc(String(stt.voidCount)) + " 張（$" + esc(money(stt.voidPayable)) + "）")
            : "") +
        "</p>" +
        '<div class="btn-row pc-stats-actions">' +
          '<button type="button" class="btn-ghost" id="btnOpenOrderStats">詳細統計</button>' +
          '<button type="button" class="btn-ghost" id="btnExportOrderStats">匯出 CSV</button>' +
        "</div>" +
      "</div>"
    );
  }

  function renderRecentOrdersHtml() {
    if (!canOperate()) return "";
    var list = loadRecentOrders(100);
    var head =
      '<div class="pc-recent-orders staff-only">' +
        renderStatsSummaryHtml() +
        '<div class="pc-recent-head">' +
          "<h4>最近單據</h4>" +
          (isAdmin()
            ? '<button type="button" class="btn-ghost pc-orders-clear" id="btnClearTestOrders">清除全部測試訂單</button>'
            : "") +
        "</div>";
    if (!list.length) {
      return head + '<p class="muted">未有本機結算紀錄。</p></div>';
    }
    var rows = list.map(function (o) {
      var no = o.orderNo || o.id || "—";
      var pay = orderPayText(o);
      var amt = o.payable != null ? ("$" + money(o.payable)) : "";
      var when = formatHkTime(o.t);
      var voided = !!o.voided;
      return (
        '<li' + (voided ? ' class="pc-order-voided"' : "") + '>' +
          '<button type="button" class="pc-order-row' + (voided ? " pc-order-row-void" : "") + '" data-order-id="' + esc(o.id || "") + '" aria-label="睇單據 ' + esc(no) + (voided ? "（已作廢）" : "") + '">' +
            '<span class="pc-order-row-main">' +
              '<strong class="pc-order-no">' + esc(no) +
                (voided ? '<span class="pc-void-stamp">已作廢</span>' : "") +
              "</strong>" +
              '<span class="pc-order-meta">' + esc(pay) + (amt ? " · " + esc(amt) : "") + "</span>" +
            "</span>" +
            '<span class="pc-order-row-sub muted">' + esc(when) +
              (o.pos ? (" · POS" + esc(String(o.pos))) : "") +
              (o.handler || o.staffLabel ? (" · " + esc(displayHandler(o.handler || o.staffLabel))) : "") +
              (voided ? " · 已作廢" : " · 撳入去睇詳情／印單") +
            "</span>" +
          "</button>" +
        "</li>"
      );
    }).join("");
    return head + '<ul class="pc-recent-list">' + rows + "</ul></div>";
  }

  function ensureOrderDrawer() {
    var el = $("orderDetailDrawer");
    if (el) return el;
    el = document.createElement("div");
    el.id = "orderDetailDrawer";
    el.className = "drawer hidden";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "單據詳情");
    el.innerHTML =
      '<div class="drawer-panel order-detail-panel">' +
        '<div class="drawer-head">' +
          "<h3>單據詳情</h3>" +
          '<button type="button" class="btn-ghost" id="btnCloseOrderDetail">關閉</button>' +
        "</div>" +
        '<div id="orderDetailRoot"></div>' +
      "</div>";
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      if (e.target === el) closeOrderDetail();
    });
    return el;
  }

  function closeOrderDetail() {
    var d = $("orderDetailDrawer");
    if (d) d.classList.add("hidden");
  }

  function detailedLines(order) {
    var raw = (order && order.lines) || [];
    if (window.BPE_OrderLedger && window.BPE_OrderLedger.expandSetPickLines) {
      return window.BPE_OrderLedger.expandSetPickLines(raw);
    }
    if (window.BPE_OrderLedger && window.BPE_OrderLedger.enrichLines) {
      return window.BPE_OrderLedger.enrichLines(raw);
    }
    return raw;
  }

  function orderLinesHtml(order) {
    var lines = detailedLines(order);
    if (!lines.length) return '<p class="muted">未有產品明細</p>';
    var rows = lines.map(function (ln) {
      if (!ln) return "";
      if (ln.kind === "set-note") {
        return '<tr class="order-line-note"><td colspan="6">' + esc(ln.label || ln.name || "—") + "</td></tr>";
      }
      var amt = ln.amount != null && ln.amount !== "" && !isNaN(ln.amount)
        ? ("$" + money(ln.amount))
        : "—";
      var unit = ln.unitPrice != null && !isNaN(ln.unitPrice) ? ("$" + money(ln.unitPrice)) : "—";
      var qty = ln.qty != null ? String(ln.qty) : "—";
      var trClass = "";
      var nameText = ln.name || ln.label || "—";
      if (ln.kind === "set-pick") {
        trClass = ' class="order-line-set-pick"';
      } else if (ln.kind === "set-pick-missing") {
        trClass = ' class="order-line-set-missing"';
      }
      return (
        "<tr" + trClass + ">" +
          "<td><code>" + esc(ln.code || "—") + "</code></td>" +
          "<td>" + esc(nameText) +
            (ln.kind === "gift" ? '<div class="muted">贈品</div>' : "") +
            (ln.kind === "discount" ? '<div class="muted">折扣</div>' : "") +
            (ln.isRedeem ? '<div class="muted">換購</div>' : "") +
          "</td>" +
          "<td>" + esc(ln.brand || "—") + "</td>" +
          '<td class="num">' + esc(qty) + "</td>" +
          '<td class="num">' + esc(unit) + "</td>" +
          '<td class="num">' + esc(amt) + "</td>" +
        "</tr>"
      );
    }).join("");
    return (
      '<div class="order-lines-wrap"><table class="order-lines-table">' +
        "<thead><tr><th>貨號</th><th>品名</th><th>品牌</th><th>數量</th><th>單價</th><th>金額</th></tr></thead>" +
        "<tbody>" + rows + "</tbody></table></div>"
    );
  }

  function renderOrderDetail(order) {
    if (!order) {
      return '<p class="muted">搵唔到呢張單。</p>';
    }
    var gifts = (order.gifts && order.gifts.length)
      ? ('<p class="order-detail-gifts"><strong>禮遇</strong>：' + esc(order.gifts.join("；")) + "</p>")
      : "";
    var voided = !!order.voided;
    var voidBlock = voided
      ? ('<p class="order-void-banner" role="status">已作廢' +
          (order.voidedAt ? (" · " + esc(formatHkTime(order.voidedAt)) + "（香港）") : "") +
          (order.voidedBy ? (" · 由 " + esc(displayHandler(order.voidedBy)) + " 作廢") : "") +
        "</p>")
      : "";
    return (
      '<div class="order-detail' + (voided ? " is-voided" : "") + '">' +
        voidBlock +
        '<p class="order-detail-no"><strong class="pc-order-no">' + esc(order.orderNo || order.id || "—") + "</strong>" +
          (voided ? '<span class="pc-void-stamp">已作廢</span>' : "") +
        "</p>" +
        '<p class="order-detail-meta"><strong>時間</strong>：' + esc(formatHkTime(order.t)) + "（香港）</p>" +
        '<p class="order-detail-meta"><strong>POS</strong>：' + esc(String(order.pos != null ? order.pos : "—")) + "</p>" +
        '<p class="order-detail-meta"><strong>經手人</strong>：' + esc(displayHandler(order.handler || order.staffLabel) || "—") + "</p>" +
        '<p class="order-detail-pay"><strong>付款方式</strong>：' + esc(orderPayText(order) || "—") + "</p>" +
        '<h4 class="order-detail-h">產品</h4>' +
        orderLinesHtml(order) +
        '<div class="order-detail-totals">' +
          '<div><span>合計</span><strong>$' + esc(money(order.subtotal != null ? order.subtotal : order.total)) + "</strong></div>" +
          '<div><span>優惠券</span><strong>−$' + esc(money(order.couponAmount || 0)) + "</strong></div>" +
          '<div><span>券後</span><strong>$' + esc(money(order.afterCoupon)) + "</strong></div>" +
          (order.cupal9Applied ? '<div><span>CUPAL 正價單件 9折</span><strong>已計入合計</strong></div>' : "") +
          (order.promo115Applied ? '<div><span>滿$115減$15</span><strong>−$' + esc(money(order.promo115Amount || 15)) + "</strong></div>" : "") +
          (order.angong80Applied ? '<div><span>古寶安宮滿$600減$80</span><strong>−$' + esc(money(order.angong80Amount || 80)) + "</strong></div>" : "") +
          (order.cupal85Applied ? '<div><span>古寶肌肉關節 85折</span><strong>−$' + esc(money(order.cupal85Amount || 0)) + "</strong></div>" : "") +
          (order.senior ? '<div><span>銀髮 95 折</span><strong>已套用</strong></div>' : "") +
          (order.plasticBag ? '<div><span>膠購物袋 $1</span><strong>+$' + esc(money(order.bagFee || 1)) + "</strong></div>" : "") +
          (order.nmnGiftApplied ? '<div><span>送 NMN 試用裝</span><strong>ZA155S1 × 1</strong></div>' : "") +
          '<div class="order-detail-payable"><span>實付</span><strong>$' + esc(money(order.payable)) + "</strong></div>" +
        "</div>" +
        gifts +
        '<div class="btn-row order-detail-actions">' +
          '<button type="button" class="primary" id="btnPrintOrder" data-order-id="' + esc(order.id || "") + '">印單</button>' +
          (isAdmin() && !voided
            ? '<button type="button" class="btn-ghost order-void-btn" id="btnVoidOrder" data-order-id="' + esc(order.id || "") + '">作廢呢張單</button>'
            : "") +
          '<button type="button" class="btn-ghost" id="btnCloseOrderDetail2">關閉</button>' +
        "</div>" +
        '<p class="muted order-detail-note">本機結算單據；以支付為準' + (voided ? " · 已作廢，唔當有效帳單" : "") + "</p>" +
      "</div>"
    );
  }

  function openOrderDetail(id) {
    var order = findOrderById(id);
    var d = ensureOrderDrawer();
    var root = $("orderDetailRoot");
    if (!root) return;
    root.innerHTML = renderOrderDetail(order);
    d.classList.remove("hidden");
    var close1 = $("btnCloseOrderDetail");
    if (close1) close1.onclick = closeOrderDetail;
    var close2 = $("btnCloseOrderDetail2");
    if (close2) close2.onclick = closeOrderDetail;
    var printBtn = $("btnPrintOrder");
    if (printBtn) {
      printBtn.onclick = function () {
        printOrderReceipt(findOrderById(printBtn.getAttribute("data-order-id")));
      };
    }
    var voidBtn = $("btnVoidOrder");
    if (voidBtn) {
      voidBtn.onclick = function () {
        handleVoidOrder(voidBtn.getAttribute("data-order-id"));
      };
    }
  }

  function handleVoidOrder(id) {
    if (!isAdmin()) return;
    var order = findOrderById(id);
    if (!order) {
      alert("搵唔到呢張單");
      return;
    }
    if (order.voided) {
      alert("呢張單已經作廢，唔可以再作廢。");
      return;
    }
    var no = order.orderNo || order.id || "";
    if (!confirm("確定作廢單號 " + no + "？庫存會退回，該單實付會從營業額扣除。作廢後唔會刪除紀錄，但唔可以再取消作廢。")) {
      return;
    }
    if (!window.BPE_OrderLedger || !window.BPE_OrderLedger.voidOrder) {
      alert("作廢功能未能載入");
      return;
    }
    var res = window.BPE_OrderLedger.voidOrder(id);
    if (!res || !res.ok) {
      alert((res && res.error) || "作廢失敗");
      return;
    }
    render();
    openOrderDetail(id);
  }

  function printOrderReceipt(order) {
    if (!order) {
      alert("搵唔到呢張單");
      return;
    }
    var voided = !!order.voided;
    var lines = detailedLines(order);
    var linesHtml = "";
    lines.forEach(function (ln) {
      if (!ln) return;
      if (ln.kind === "set-note") {
        linesHtml += '<tr class="note"><td colspan="6">' + esc(ln.label || ln.name || "—") + "</td></tr>";
        return;
      }
      var amt = ln.amount != null && ln.amount !== "" && !isNaN(ln.amount) ? ("$" + money(ln.amount)) : "—";
      var unit = ln.unitPrice != null && !isNaN(ln.unitPrice) ? ("$" + money(ln.unitPrice)) : "—";
      var qty = ln.qty != null ? String(ln.qty) : "—";
      var extra = "";
      if (ln.kind === "gift") extra = "（贈品）";
      if (ln.kind === "discount") extra = "（折扣）";
      if (ln.isRedeem) extra += "（換購）";
      var trClass = "";
      var nameText = (ln.name || ln.label || "—") + extra;
      if (ln.kind === "set-pick") {
        trClass = "set-pick";
      } else if (ln.kind === "set-pick-missing") {
        trClass = "set-pick-missing";
      }
      linesHtml +=
        "<tr" + (trClass ? (" class='" + trClass + "'") : "") + ">" +
          "<td>" + esc(ln.code || "—") + "</td>" +
          "<td>" + esc(nameText) + "</td>" +
          "<td>" + esc(ln.brand || "—") + "</td>" +
          '<td class="num">' + esc(qty) + "</td>" +
          '<td class="num">' + esc(unit) + "</td>" +
          '<td class="num">' + esc(amt) + "</td>" +
        "</tr>";
    });
    if (!linesHtml) {
      linesHtml = '<tr><td colspan="6" class="muted">未有產品明細</td></tr>';
    }
    var gifts = (order.gifts && order.gifts.length) ? order.gifts.join("；") : "—";
    var w = window.open("", "_blank");
    if (!w) {
      alert("瀏覽器阻擋咗列印視窗，請允許彈出");
      return;
    }
    var title = (voided ? "作廢單據 " : "單據 ") + (order.orderNo || "");
    w.document.write(
      "<!DOCTYPE html><html lang='zh-Hant-HK'><head><meta charset='utf-8' />" +
      "<meta name='viewport' content='width=device-width, initial-scale=1' />" +
      "<title>" + esc(title) + "</title>" +
      "<style>" +
      "body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans TC',sans-serif;padding:16px;color:#222;}" +
      "h1{font-size:1.25rem;margin:0 0 4px;} .sub{color:#555;margin:0 0 12px;font-size:.9rem;}" +
      ".meta{margin-bottom:12px;font-size:1rem;line-height:1.5;} .meta div{margin:2px 0;}" +
      "table{width:100%;border-collapse:collapse;font-size:13px;margin:10px 0;}" +
      "th,td{border-bottom:1px solid #ddd;padding:6px 4px;vertical-align:top;}" +
      "th{text-align:left;background:#f3e8ff;} td.num{text-align:right;font-variant-numeric:tabular-nums;}" +
      "tr.set-pick td,tr.set-pick-missing td{background:#faf7fc;font-size:12px;color:#333;border-bottom-color:#efe6f6;}" +
      "tr.set-pick td:first-child,tr.set-pick td:nth-child(2),tr.set-pick-missing td:first-child,tr.set-pick-missing td:nth-child(2){padding-left:16px;}" +
      "tr.set-pick-missing td{color:#666;font-style:italic;}" +
      ".totals{margin-top:10px;font-size:1rem;} .totals div{display:flex;justify-content:space-between;padding:4px 0;}" +
      ".pay{font-size:1.15rem;font-weight:800;margin-top:8px;} .note{color:#666;font-size:.85rem;margin-top:16px;}" +
      ".void-banner{border:2px solid #b91c1c;color:#991b1b;font-weight:800;letter-spacing:.2em;text-align:center;padding:8px;margin:0 0 12px;font-size:1.4rem;}" +
      ".is-voided .pay{text-decoration:line-through;}" +
      ".noprint{margin:12px 0;} @media print{body{padding:0;} .noprint{display:none;}}" +
      "</style></head><body class='" + (voided ? "is-voided" : "") + "'>" +
      (voided ? "<div class='void-banner'>作廢　已作廢　唔當有效帳單</div>" : "") +
      "<h1>紫花油工展會" + (voided ? " · 作廢單據" : "") + "</h1>" +
      "<p class='sub'>ZIHUA · 本機結算單據" + (voided ? " · 已作廢" : "") + "</p>" +
      "<div class='meta'>" +
        "<div><strong>單號：</strong>" + esc(order.orderNo || order.id || "—") + "</div>" +
        "<div><strong>時間：</strong>" + esc(formatHkTime(order.t)) + "（香港）</div>" +
        "<div><strong>POS：</strong>" + esc(String(order.pos != null ? order.pos : "—")) + "</div>" +
        "<div><strong>經手人：</strong>" + esc(displayHandler(order.handler || order.staffLabel) || "—") + "</div>" +
        "<div><strong>付款方式：</strong>" + esc(orderPayText(order) || "—") + "</div>" +
        (voided ? ("<div><strong>作廢：</strong>" + esc(formatHkTime(order.voidedAt)) + (order.voidedBy ? (" · " + esc(displayHandler(order.voidedBy))) : "") + "</div>") : "") +
      "</div>" +
      "<p class='noprint'><button onclick='window.print()'>列印</button> " +
      "<button onclick='window.close()'>關閉</button></p>" +
      "<table><thead><tr><th>貨號</th><th>品名</th><th>品牌</th><th>數量</th><th>單價</th><th>金額</th></tr></thead><tbody>" +
      linesHtml +
      "</tbody></table>" +
      "<div class='totals'>" +
        "<div><span>合計</span><span>$" + esc(money(order.subtotal != null ? order.subtotal : order.total)) + "</span></div>" +
        "<div><span>優惠券</span><span>−$" + esc(money(order.couponAmount || 0)) + "</span></div>" +
        "<div><span>券後</span><span>$" + esc(money(order.afterCoupon)) + "</span></div>" +
        (order.cupal9Applied ? "<div><span>CUPAL 正價單件 9折</span><span>已計入合計</span></div>" : "") +
        (order.promo115Applied ? "<div><span>滿$115減$15</span><span>−$" + esc(money(order.promo115Amount || 15)) + "</span></div>" : "") +
        (order.angong80Applied ? "<div><span>古寶安宮滿$600減$80</span><span>−$" + esc(money(order.angong80Amount || 80)) + "</span></div>" : "") +
        (order.cupal85Applied ? "<div><span>古寶肌肉關節 85折</span><span>−$" + esc(money(order.cupal85Amount || 0)) + "</span></div>" : "") +
        (order.senior ? "<div><span>銀髮 95 折</span><span>已套用</span></div>" : "") +
        (order.plasticBag ? "<div><span>膠購物袋 $1</span><span>+$" + esc(money(order.bagFee || 1)) + "</span></div>" : "") +
        (order.nmnGiftApplied ? "<div><span>送 NMN 試用裝</span><span>ZA155S1 × 1</span></div>" : "") +
        "<div class='pay'><span>實付</span><span>$" + esc(money(order.payable)) + "</span></div>" +
      "</div>" +
      "<p><strong>禮遇：</strong>" + esc(gifts) + "</p>" +
      "<p class='note'>本機結算單據；以支付為準" + (voided ? " · 此單已作廢，唔當有效帳單" : "") + "</p>" +
      "</body></html>"
    );
    w.document.close();
  }

  function renderHero() {
    var pos = getPosStation();
    return (
      '<div class="pc-topbar">' +
        '<button type="button" class="pc-pos-btn" id="btnPcPos" aria-label="切換 POS1 或 POS2" title="撳一下切換 POS1／POS2">' +
          "[ POS " + esc(String(pos)) + " ]" +
        "</button>" +
        '<div class="pc-logo-wrap">' +
          '<img class="pc-logo" src="assets/img/zihua-logo.png?v=20261105n" width="200" height="84" alt="紫花油 ZIHUA EMBROCATION" decoding="async" />' +
        "</div>" +
        '<button type="button" class="pc-gear-btn" id="btnPcGear" aria-label="職員設定" aria-haspopup="true">' +
          '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' +
            '<path fill="currentColor" d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.05 7.05 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.8a.5.5 0 0 0-.49.42l-.36 2.54c-.59.24-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.83 14.52a.5.5 0 0 0-.12.64l1.92 3.32c.14.24.43.34.68.22l2.39-.96c.5.39 1.04.71 1.63.94l.36 2.54c.05.24.26.42.49.42h3.8c.24 0 .44-.18.49-.42l.36-2.54c.59-.24 1.13-.55 1.63-.94l2.39.96c.25.12.54.02.68-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/>' +
          "</svg>" +
        "</button>" +
      "</div>" +
      '<p class="pc-pos-note">撳左上 POS 掣喺 <strong>POS1／POS2</strong> 之間切換（預設 POS1）。同一部機切換 POS1／POS2 共用當日流水號；兩部實體機暫時各自計（之後可加雲端同步）。</p>' +
      (window.BPE_TrialMode && window.BPE_TrialMode.bannerHtml ? window.BPE_TrialMode.bannerHtml() : "") +
      '<header class="pc-hero">' +
        '<p class="pc-hero-kicker">2026 工展會 · 會場購物禮遇</p>' +
        "<h2>產品計數 · 預訂</h2>" +
        (window.BPE_Gifts && window.BPE_Gifts.renderGiftCardsHtml
          ? window.BPE_Gifts.renderGiftCardsHtml()
          : "") +
        '<p class="pc-hero-note">套裝價自動計算 · 散支加到 6 支 26ml 或 5 支 10ml 先自動打開結算 · 送 12ml 及杯墊於結算扣庫存 · 花香套／任選 5 支亦送杯墊（唔自動跳結算） · 任何消費送 2027 年曆卡 · 滿額贈品以最高一級計 · 先減優惠券，再滿$115減$15／關節85折／銀髮95折，膠袋$1唔計入滿額門檻 · 以最終實付（未計袋）計禮遇 · 送完即止</p>' +
        renderFlyerLibraryHtml() +
        (window.BPE_SalesTarget && window.BPE_SalesTarget.renderProgressHtml
          ? window.BPE_SalesTarget.renderProgressHtml()
          : "") +
        renderRecentOrdersHtml() +
      "</header>"
    );
  }

  function renderFlyerLibraryHtml() {
    var list = (data().flyers || []);
    if (!list.length) return "";
    var links = list.map(function (f, i) {
      return '<a class="pc-flyer-link" href="' + esc(f.src) + '" target="_blank" rel="noopener">' +
        esc((i + 1) + ". " + (f.title || "點心紙")) + "</a>";
    }).join(" · ");
    return '<p class="pc-hero-note pc-flyer-lib">最新點心紙（2026-11-27，隨時可查）：' + links + "</p>";
  }

  function staffExtraSheet() {
    var items = (window.BPE_Stock && window.BPE_Stock.listOrderExtras)
      ? window.BPE_Stock.listOrderExtras() : [];
    if (!items.length) return null;
    return {
      id: "staff-extra",
      title: "職員加貨",
      short: "職員加貨",
      sections: [{
        id: "staff-extra-sec",
        title: "職員加貨（本機存貨表）",
        note: "喺職員選單「庫存／存貨表」加嘅產品；售價未填會顯示待填。",
        items: items
      }]
    };
  }

  function allSheets() {
    var sheets = (data().sheets || []).slice();
    var extra = staffExtraSheet();
    if (extra) sheets.push(extra);
    return sheets;
  }

  function renderSearchChips(st) {
    var sheets = allSheets();
    var chips = sheets.map(function (s) {
      var c = sheetCount(st, s);
      var on = s.id === activeSheet ? " active" : "";
      var badge = c > 0 ? '<span class="chip-badge">' + c + "</span>" : "";
      return (
        '<button type="button" class="cat-chip' + on + '" data-sheet="' + esc(s.id) + '">' +
          esc(s.short || s.title) + badge +
        "</button>"
      );
    }).join("");
    return (
      '<div class="pc-search-wrap">' +
        '<label class="pc-search">' +
          '<span class="pc-search-ico" aria-hidden="true">🔍</span>' +
          '<input type="search" id="pcSearch" placeholder="搜尋產品名稱或編號" value="' + esc(searchQ) + '" />' +
        "</label>" +
        '<div class="pc-find-btns">' +
          '<button type="button" class="pc-find-btn" id="btnPcVoice" aria-pressed="false" aria-label="廣東話錄音搜尋">錄音</button>' +
          '<button type="button" class="pc-find-btn" id="btnPcScan" aria-label="掃條碼或 QR 搜尋產品">掃條碼</button>' +
        "</div>" +
        '<p class="pc-find-status" id="pcFindStatus" role="status"></p>' +
        '<div class="cat-chips" role="tablist">' + chips + "</div>" +
      "</div>"
    );
  }

  /* 搜尋時判斷 section 有冇命中，避免輸出空標題／空 note */
  function sectionHasSearchHit(sec) {
    if (!searchQ) return true;
    var hit = (sec.bundles || []).some(function (b) {
      return recordMatches({ label: b.label, id: b.id, code: b.code, xCode: b.xCode, wfCode: b.wfCode, barcode: b.barcode });
    });
    if (hit) return true;
    return (sec.items || []).some(function (it) {
      if (it.displayOnly) return false;
      return recordMatches({ name: it.name, code: it.code, xCode: it.xCode, wfCode: it.wfCode, barcode: it.barcode });
    });
  }

  /* sheetLabel：有搜尋詞跨分類顯示時，標明 section 所屬分類 */
  function renderSection(sec, st, sheetLabel) {
    if (searchQ && !sectionHasSearchHit(sec)) return "";
    var html = '<div class="pc-section">';
    if (sheetLabel) html += '<p class="pc-sec-sheet">分類：' + esc(sheetLabel) + "</p>";
    html += '<h3 class="pc-sec-title">' + esc(sec.title) + "</h3>";
    if (sec.note) html += '<p class="pc-sec-note">' + esc(sec.note) + "</p>";
    if (sec.id === "z-oil-set") {
      html += '<p class="pc-sec-note">芳香紅薇／淡花甜香／馥郁白木 set 每套送紫花油陶瓷杯墊</p>';
    }

    var autoPlan = planAutoAny3(st, sec);

    (sec.bundles || []).forEach(function (b) {
      if (searchQ && !recordMatches({ label: b.label, id: b.id, code: b.code, xCode: b.xCode, wfCode: b.wfCode, barcode: b.barcode })) return;
      var q = setQty(st, b.id);
      var priceLabel = b.useItemPrices ? "按單品／買3送1" : ("$" + money(b.setPrice) + "／套");
      var picksLine = isPickAnyBundle(b, sec) ? picksSummaryHtml(st, b.id, q) : "";
      var autoNote = "";
      if (autoPlan && autoPlan.packs > 0 && autoPlan.bundle && autoPlan.bundle.id === b.id) {
        autoNote = '<div class="pc-autoset-row">已自動計入 ' + autoPlan.packs +
          " 套 $" + money(autoPlan.amount) + "（由下面產品行）</div>";
      }
      var codeTxt = bundleCode(b);
      html +=
        '<div class="pc-card" data-find-code="' + esc(b.code || b.id || "") + '">' +
          productThumbHtml(b.code || b.id, b.label, "📦") +
          '<div class="pc-card-body">' +
            "<strong>" + esc(b.label) + "</strong>" +
            '<div class="pc-meta"><span title="X＝入機代號">入機代號 <code>' + esc(codeTxt) + "</code></span> · " + esc(priceLabel) +
              (isRequirePicksBundle(b) ? " · ＊結算前必須入實際貨號" : "") + "</div>" +
            picksLine +
            autoNote +
          "</div>" +
          qtyCtrl("set", b.id, q) +
        "</div>";
    });

    (sec.items || []).forEach(function (it) {
      if (it.displayOnly) return;
      if (searchQ && !recordMatches({ name: it.name, code: it.code, xCode: it.xCode, wfCode: it.wfCode, barcode: it.barcode })) return;
      var q = itemQty(st, it.code);
      var p = unitPrice(it, st);
      var priceTxt = p == null ? "待填" : ("$" + money(p) + "／" + (it.unit || "件"));
      var orig = it.orig != null ? ('<span class="pc-orig">原價 $' + money(it.orig) + "</span>") : "";
      var stockBadge = (window.BPE_Stock && window.BPE_Stock.stockBadgeHtml)
        ? window.BPE_Stock.stockBadgeHtml(it.code) : "";
      var c75 = usesC75PackPrice(st, it.code) && q > 0 ? priceC75Singles(q) : null;
      var c75PriceExtra = "";
      var c75Hint = "";
      var c75CardCls = "";
      if (c75 && (c75.packs6 || c75.packs3)) {
        c75PriceExtra = ' · <span class="pc-price">本行 $' + money(c75.amount) + "</span>";
        if (c75.note) c75PriceExtra += '<span class="pc-c75-line-note">（' + esc(c75.note) + "）</span>";
      }
      if (c75 && c75.nudge) {
        c75CardCls = " pc-card-has-nudge";
        c75Hint = '<p class="pc-c75-nudge">' + esc(C75_NUDGE_TEXT) + "</p>";
      }
      var autoPacked = autoAny3PackedQty(autoPlan, it.code);
      var autoExtra = "";
      if (autoPacked > 0 && autoPlan && autoPlan.bundle) {
        var autoRem = q - autoPacked;
        autoExtra = ' · <span class="pc-autoset-note">已套 ' + autoPacked + " 盒入" + esc(autoPlan.bundle.label) + "</span>";
        if (autoRem > 0 && p != null) {
          autoExtra += '<span class="pc-autoset-note">（餘 ' + autoRem + " 盒 $" + money(autoRem * p) + "）</span>";
        } else if (autoRem <= 0 && autoPlan.packs === 1 && autoPacked === autoPlan.setSize) {
          autoExtra += '<span class="pc-autoset-note"> $' + money(autoPlan.amount) + "</span>";
        }
      }
      html +=
        '<div class="pc-card' + c75CardCls + '" data-find-code="' + esc(it.code || "") + '">' +
          productThumbHtml(it.code, it.name, "🧴") +
          '<div class="pc-card-body">' +
            "<strong>" + esc(it.name) + "</strong>" +
            '<div class="pc-meta"><span class="pc-xcode" title="X＝入機代號">入機代號 <code>' + esc(entryCode(it)) + '</code></span> · <span class="pc-price">' + esc(priceTxt) + '</span> ' + orig +
              c75PriceExtra +
              autoExtra +
              (stockBadge ? (" · " + stockBadge) : "") + '</div>' +
          "</div>" +
          qtyCtrl("item", it.code, q) +
          c75Hint +
        "</div>";
    });

    html += "</div>";
    return html;
  }


  function lookupItemRecord(code) {
    var c = normCode(code);
    if (!c) return null;
    var sheets = allSheets();
    var si, secs, j, items, k, it;
    for (si = 0; si < sheets.length; si++) {
      secs = sheets[si].sections || [];
      for (j = 0; j < secs.length; j++) {
        items = secs[j].items || [];
        for (k = 0; k < items.length; k++) {
          it = items[k];
          if (!it) continue;
          if (normCode(it.code) === c || normCode(it.xCode) === c) return it;
        }
      }
    }
    return null;
  }

  function formatCartPicks(picks) {
    return (picks || []).map(function (p) {
      if (!p) return "";
      var code = String(p.code || "").trim();
      var name = String(p.name || lookupProductName(code) || "").trim();
      var q = p.qty != null ? p.qty : 1;
      var txt = code ? code : "";
      if (name) txt += (txt ? " " : "") + name;
      txt += " × " + q;
      return txt;
    }).filter(Boolean).join("、");
  }

  function cartLineInfo(L, st) {
    var kind = (L && L.kind) || "item";
    var label = String((L && L.label) || "");
    var parsed = {};
    var m = label.match(/^([A-Z0-9][A-Z0-9\-_/]{0,24})\s+(.+?)\s+×\s+(\d+)/);
    if (m) {
      parsed.code = m[1];
      parsed.name = m[2];
      parsed.qty = parseInt(m[3], 10);
    } else {
      var m2 = label.match(/^(.*?)\s+×\s+(\d+)/);
      if (m2) {
        parsed.name = m2[1];
        parsed.qty = parseInt(m2[2], 10);
      }
    }
    var code = normCode(L && L.code) || normCode(parsed.code) || "";
    var rec = code ? lookupItemRecord(code) : null;
    var displayCode = code;
    var ctx = null;
    if ((kind === "set" || kind === "set-note") && L && L.bundleId) {
      ctx = findBundleContext(L.bundleId);
      displayCode = (ctx && bundleCode(ctx.bundle)) || L.bundleId || code || "";
    } else if (rec) {
      displayCode = entryCode(rec) || code;
    }
    var name = String((L && L.name) || "").trim();
    if (!name && rec && rec.name) name = String(rec.name).trim();
    if (!name && parsed.name) name = String(parsed.name).replace(/（[^）]*）\s*$/, "").trim();
    if (!name) name = label || "—";
    var qty = L && L.qty != null ? L.qty : (L && L.giftQty != null ? L.giftQty : null);
    if (qty == null && kind === "item" && L && L.code) qty = itemQty(st, L.code);
    if (qty == null && parsed.qty != null) qty = parsed.qty;
    if (qty == null) qty = 0;
    var unit = (kind === "set" || kind === "set-note") ? "套" : "件";
    var canCancel = kind === "item" || kind === "set" || kind === "set-note";
    if (kind === "gift" || kind === "discount") canCancel = false;
    if (L && L.autoAny3) canCancel = false; /* 自動套裝由產品行加減，避免誤改人手套裝 */
    var cancelKind = kind === "set-note" ? "set" : kind;
    var cancelId = "";
    if (kind === "item") cancelId = (L && L.code) || code || "";
    else if (kind === "set" || kind === "set-note") cancelId = (L && L.bundleId) || "";
    if (!cancelId) canCancel = false;
    var extraNote = "";
    var noteM = label.match(/（([^）]+)）\s*$/);
    if (noteM && (L && (L.c75Pack || L.c75Nudge) || kind === "item")) {
      if (L && (L.c75Pack || L.c75Nudge)) extraNote = noteM[1];
    }
    return {
      kind: kind,
      code: displayCode,
      name: name,
      qty: qty,
      unit: unit,
      amount: L ? L.amount : null,
      picks: (L && L.picks) || [],
      canCancel: canCancel,
      cancelKind: cancelKind,
      cancelId: cancelId,
      extraNote: extraNote,
      isRedeem: !!(L && L.isRedeem)
    };
  }

  function clearCartLine(kind, id) {
    if (!kind || !id) return;
    if (kind === "set") {
      var ctx = findBundleContext(id);
      if (ctx && isPickAnyBundle(ctx.bundle, ctx.section)) {
        var st = loadState();
        var picks = getSetPicks(st, id);
        if (ctx.bundle.useItemPrices) {
          (picks || []).forEach(function (set) {
            if (set && set.length) adjustItemQtys(st, set, -1);
          });
        }
        delete st.sets[id];
        if (st.setPicks) delete st.setPicks[id];
        saveState(st);
        applyAutoPromoToggles(st);
        render();
        return;
      }
    }
    setQtyValue(kind, id, 0);
  }

  function renderFloatCart(st, calc) {
    var lines = ((calc && calc.lines) || []).filter(function (L) {
      return L && L.kind !== "discount";
    });
    if (!lines.length) {
      return (
        '<div class="pc-float-cart" aria-label="已揀產品">' +
          '<h4 class="pc-float-cart-title">已揀產品</h4>' +
          '<p class="pc-float-cart-empty">尚未揀貨</p>' +
        "</div>"
      );
    }
    var rows = lines.map(function (L) {
      var info = cartLineInfo(L, st);
      var amtTxt;
      if (info.amount == null) amtTxt = info.kind === "gift" ? "贈品" : "—";
      else if (info.amount < 0) amtTxt = "−$" + money(Math.abs(info.amount));
      else amtTxt = "$" + money(info.amount);
      var picksTxt = formatCartPicks(info.picks);
      var cls = "pc-float-cart-row";
      if (info.kind === "gift") cls += " is-gift";
      if (info.kind === "set-note") cls += " is-set-note";
      var badge = "";
      if (info.kind === "gift") badge = '<span class="pc-float-cart-badge">贈品</span>';
      else if (info.isRedeem) badge = '<span class="pc-float-cart-badge">換購</span>';
      var actions = "";
      if (info.canCancel) {
        actions =
          '<div class="pc-float-cart-actions">' +
            qtyCtrl(info.cancelKind, info.cancelId, info.qty) +
            '<button type="button" class="pc-float-cancel" data-clear-kind="' + esc(info.cancelKind) +
              '" data-clear-id="' + esc(info.cancelId) + '">取消</button>' +
          "</div>";
      }
      var thumb = info.code && productImageSrc(info.code)
        ? productThumbHtml(info.code, info.name, "")
        : "";
      return (
        '<div class="' + cls + '">' +
          '<div class="pc-float-cart-top">' +
          thumb +
          '<div class="pc-float-cart-main">' +
            '<div class="pc-float-cart-code">入機貨號 <code>' + esc(info.code || "—") + "</code>" + badge + "</div>" +
            '<div class="pc-float-cart-name">' + esc(info.name) + "</div>" +
            (picksTxt ? ('<div class="pc-float-cart-picks">已揀：' + esc(picksTxt) + "</div>") : "") +
            (info.extraNote ? ('<div class="pc-float-cart-note">' + esc(info.extraNote) + "</div>") : "") +
            '<div class="pc-float-cart-meta">' +
              '<span>' + esc(String(info.qty)) + " " + esc(info.unit) + "</span>" +
              '<span class="pc-float-cart-amt">' + esc(amtTxt) + "</span>" +
            "</div>" +
          "</div>" +
          "</div>" +
          actions +
        "</div>"
      );
    }).join("");
    return (
      '<div class="pc-float-cart" aria-label="已揀產品">' +
        '<h4 class="pc-float-cart-title">已揀產品</h4>' +
        '<div class="pc-float-cart-list">' + rows + "</div>" +
      "</div>"
    );
  }

  function renderBreakdown(pr, calc) {
    var giftNote = "";
    if (calc && calc.freeCo99 > 0) {
      giftNote =
        '<div class="pc-break-row pc-break-gift"><span>買6送1</span><strong>' +
        freeCo99GiftLabel(calc.freeCo99) + "</strong></div>";
    }
    if (calc && calc.z4cQty > 0) {
      giftNote +=
        '<div class="pc-break-row pc-break-gift"><span>套裝已含</span><strong>' +
        z4cGiftLabel(calc.z4cQty) + "</strong></div>";
    }
    if (calc && calc.freeCoaster > 0) {
      var cParts = calc.coasterParts || { singles: 0, fromSingles: 0, fromBundle: 0, fromSets: 0, freeCoaster: calc.freeCoaster };
      giftNote +=
        '<div class="pc-break-row pc-break-gift"><span>送杯墊</span><strong>' +
        coasterGiftLabel(cParts) + "</strong></div>";
    }
    var rows =
      giftNote +
      '<div class="pc-break-row"><span>合計</span><strong>$' + money(pr.subtotal) + "</strong></div>" +
      '<div class="pc-break-row"><span>減優惠券</span><strong' +
        (pr.couponAmount > 0 ? ' class="pc-break-minus"' : "") +
        ">−$" + money(pr.couponAmount) + "</strong></div>" +
      '<div class="pc-break-row"><span>折前／券後</span><strong>$' + money(pr.afterCoupon) + "</strong></div>";
    if (pr.cupal9Applied) {
      rows +=
        '<div class="pc-break-row"><span>CUPAL 正價單件 9折</span><strong class="pc-break-minus">−$' +
        money(pr.cupal9Saved) + "</strong></div>";
    }
    if (pr.promo115Applied) {
      rows +=
        '<div class="pc-break-row"><span>滿$115減$15</span><strong class="pc-break-minus">−$' +
        money(pr.promo115Amount) + "</strong></div>";
    }
    if (pr.angong80Applied) {
      rows +=
        '<div class="pc-break-row"><span>古寶安宮滿$600減$80</span><strong class="pc-break-minus">−$' +
        money(pr.angong80Amount) + "</strong></div>";
    }
    if (pr.cupal85Applied) {
      rows +=
        '<div class="pc-break-row"><span>古寶肌肉關節 85折</span><strong class="pc-break-minus">−$' +
        money(pr.cupal85Amount) + "</strong></div>";
    }
    if (pr.senior) {
      rows +=
        '<div class="pc-break-row"><span>銀髮 95 折</span><strong>$' + money(pr.payableBeforeBag) + "</strong></div>";
    }
    if (pr.plasticBag) {
      rows +=
        '<div class="pc-break-row"><span>膠購物袋 $1</span><strong>+$' + money(pr.bagFee || 1) + "</strong></div>";
    }
    if (pr.nmnGiftApplied) {
      rows +=
        '<div class="pc-break-row pc-break-gift"><span>送 NMN 試用裝</span><strong>ZA155S1 × 1</strong></div>';
    }
    rows +=
      '<div class="pc-break-row pc-break-pay"><span>實付</span><strong>$' + money(pr.payable) + "</strong></div>";
    return '<div class="pc-breakdown" aria-label="金額明細">' + rows + "</div>";
  }

  function renderPayChips(st, payable) {
    payable = round2(payable);
    var selected = {};
    (st.paymentSplits || []).forEach(function (p) { selected[p.id] = true; });
    var chips = PAY_METHODS.map(function (m) {
      var on = selected[m.id] ? " active" : "";
      return (
        '<button type="button" class="pay-chip' + on + '" data-pay="' + esc(m.id) + '" aria-pressed="' +
          (selected[m.id] ? "true" : "false") + '">' + esc(m.label) + "</button>"
      );
    }).join("");
    var parts = resolvedSplits(st, payable);
    var status = payStatusLine(st, payable);
    var splitRows = "";
    if (parts.length >= 2) {
      splitRows = '<div class="pay-split-rows">';
      parts.forEach(function (p, idx) {
        var last = idx === parts.length - 1;
        if (last) {
          var restTxt = p.amount == null ? "—" : ("$" + money(p.amount));
          var restCls = (p.amount == null || p.amount <= 0) ? " pay-split-rest-need" : "";
          splitRows +=
            '<div class="pay-split-row">' +
              "<span>" + esc(p.label) + "（餘額）</span>" +
              '<strong class="pay-split-rest' + restCls + '">' + restTxt + "</strong>" +
            "</div>";
        } else {
          var val = p.amount == null ? "" : String(p.amount);
          splitRows +=
            '<label class="pay-split-row">'+
              "<span>" + esc(p.label) + "</span>" +
              '<input type="number" class="pc-pay-amt" data-pay-amt="' + esc(p.id) +
                '" min="0" step="0.1" inputmode="decimal" placeholder="金額" value="' + esc(val) +
                '" aria-label="' + esc(p.label) + '金額" />' +
            "</label>";
        }
      });
      splitRows += "</div>";
    }
    return (
      '<div class="pay-chips" role="group" aria-label="揀付款方式，可分批">' + chips + "</div>" +
      splitRows +
      '<p class="pay-selected' + (status.ok ? "" : " pay-need") + '">' + esc(status.text) + "</p>"
    );
  }

  function renderFloat(st, calc, pr) {
    var progress = "";
    if (window.BPE_Gifts && window.BPE_Gifts.evaluate) {
      var ev = window.BPE_Gifts.evaluate(calc.total, st);
      progress = window.BPE_Gifts.progressLine(ev);
    }
    if (!progress) {
      progress = "共 " + calc.count + " 件";
    } else {
      progress = "共 " + calc.count + " 件 · " + progress;
    }

    var payOk = splitsReady(st, pr.payable);
    var settleCls = "pc-preorder" + (payOk ? "" : " pc-settle-need-pay");
    var settleLabel = payOk
      ? ("💳 結算 $" + money(pr.payable))
      : (st.paymentMethod ? "請填分批金額" : "請先揀付款方式");
    var hasItems = calc.count > 0;
    var collapsedSummary = "$" + money(pr.payable) + " · 共 " + calc.count + " 件";

    var c75NudgeHtml = calc.c75Nudge
      ? ('<p class="pc-c75-nudge">' + esc(C75_NUDGE_TEXT) + "</p>")
      : "";

    if (!floatOpen) {
      return (
        '<div class="pc-float is-collapsed' + (hasItems ? " has-items" : "") + (calc.c75Nudge ? " has-c75-nudge" : "") + '" id="pcFloat">' +
          '<button type="button" class="pc-float-bar" id="btnPcExpand" aria-expanded="false" aria-controls="pcFloatBody">' +
            '<span class="pc-float-bar-sum">' + esc(collapsedSummary) + "</span>" +
            '<span class="pc-float-bar-cta">展開 <span aria-hidden="true">▴</span></span>' +
          "</button>" +
          c75NudgeHtml +
        "</div>"
      );
    }

    return (
      '<div class="pc-float is-open' + (hasItems ? " has-items" : "") + '" id="pcFloat">' +
        '<div class="pc-float-head">' +
          '<button type="button" class="pc-float-progress" id="btnPcExpandHint" aria-expanded="true">' +
            esc(progress) +
          "</button>" +
          '<button type="button" class="pc-float-close" id="btnPcCollapse" aria-label="收起結算">' +
            '<span aria-hidden="true">✕</span> 收起' +
          "</button>" +
        "</div>" +
        '<div class="pc-float-body" id="pcFloatBody">' +
          c75NudgeHtml +
          renderFloatCart(st, calc) +
          '<div class="pc-float-total">$' + money(pr.payable) +
            (pr.promo115Applied ? '<span class="pc-senior-tag">滿115減15</span>' : "") +
            (pr.cupal85Applied ? '<span class="pc-senior-tag">關節85折</span>' : "") +
            (pr.angong80Applied ? '<span class="pc-senior-tag">安宮減80</span>' : "") +
            (pr.cupal9Applied ? '<span class="pc-senior-tag">正價9折</span>' : "") +
            (pr.senior ? '<span class="pc-senior-tag">銀髮價</span>' : "") +
            (pr.plasticBag ? '<span class="pc-senior-tag">膠袋$1</span>' : "") +
            (pr.nmnGiftApplied ? '<span class="pc-senior-tag">送NMN試用</span>' : "") +
            (pr.couponAmount > 0 ? '<span class="pc-coupon-tag">已減券</span>' : "") +
          "</div>" +
          renderBreakdown(pr, calc) +
          '<div class="pc-coupon-row">' +
            '<label class="pc-coupon-label" for="pcCoupon">優惠券（先減券）</label>' +
            '<div class="pc-coupon-chips">' +
              COUPON_CHIPS.map(function (n) {
                var on = Number(st.couponAmount) === n ? " active" : "";
                return (
                  '<button type="button" class="pc-coupon-chip' + on + '" data-coupon="' + n + '">$' + n + "</button>"
                );
              }).join("") +
              '<button type="button" class="pc-coupon-chip' +
                (COUPON_CHIPS.indexOf(Number(st.couponAmount)) < 0 && Number(st.couponAmount) > 0 ? " active" : "") +
                '" data-coupon="custom">自訂</button>' +
            "</div>" +
            '<input type="number" id="pcCoupon" class="pc-coupon-input" min="0" step="1" inputmode="decimal" ' +
              'placeholder="0" value="' + esc(String(st.couponAmount || 0)) + '" aria-label="優惠券金額" />' +
          "</div>" +
          '<label class="pc-senior-toggle">' +
            '<span>滿$115減$15</span>' +
            '<input type="checkbox" id="pcPromo115" ' + (st.promo115 ? "checked" : "") + ' />' +
            '<span class="pc-switch" aria-hidden="true"></span>' +
          "</label>" +
          (st.promo115 && !pr.promo115Applied
            ? '<p class="muted pc-promo-hint">合資格折實 $' + money(pr.promo115Qual) + "（套裝／換購唔計），未滿 $115，暫未套用減 $15</p>"
            : "") +
          '<label class="pc-senior-toggle">' +
            '<span>古寶肌肉關節滿$1200，享85折</span>' +
            '<input type="checkbox" id="pcCupal85" ' + (st.cupal85 ? "checked" : "") + ' />' +
            '<span class="pc-switch" aria-hidden="true"></span>' +
          "</label>" +
          (st.cupal85 && !pr.cupal85Applied
            ? '<p class="muted pc-promo-hint">古寶肌肉關節合計 $' + money(pr.jointQual || pr.cupalQualifying) + "，未滿 $1200，暫未套用 85 折（只折關節系列）</p>"
            : "") +
          '<label class="pc-senior-toggle">' +
            '<span>CUPAL 正價單件 9折</span>' +
            '<input type="checkbox" id="pcCupal9" ' + (st.cupal9 ? "checked" : "") + ' />' +
            '<span class="pc-switch" aria-hidden="true"></span>' +
          "</label>" +
          '<label class="pc-senior-toggle">' +
            '<span>銀髮優惠 95折（減券後）</span>' +
            '<input type="checkbox" id="pcSenior" ' + (st.senior ? "checked" : "") + ' />' +
            '<span class="pc-switch" aria-hidden="true"></span>' +
          "</label>" +
          '<label class="pc-senior-toggle">' +
            '<span>膠購物袋 $1</span>' +
            '<input type="checkbox" id="pcPlasticBag" ' + (st.plasticBag ? "checked" : "") + ' />' +
            '<span class="pc-switch" aria-hidden="true"></span>' +
          "</label>" +
          '<label class="pc-senior-toggle">' +
            '<span>口服保健滿$1200送 NMN 10粒試用裝</span>' +
            '<input type="checkbox" id="pcNmnGift" ' + (st.nmnGift ? "checked" : "") + ' />' +
            '<span class="pc-switch" aria-hidden="true"></span>' +
          "</label>" +
          (st.nmnGift && !pr.nmnGiftApplied
            ? '<p class="muted pc-promo-hint">口服保健合計 $' + money(pr.oralQual) + "，未滿 $1200，暫未送 ZA155S1（貼／膏／噴霧唔計）</p>"
            : "") +
          '<div class="pc-float-extra">' +
            (window.BPE_Gifts && window.BPE_Gifts.renderProgressHtml
              ? window.BPE_Gifts.renderProgressHtml(calc.total, st) : "") +
            (isAdmin()
              ? '<button type="button" class="btn-ghost" id="btnPcExport">匯出訂單</button>'
              : "") +
          "</div>" +
        "</div>" +
        '<div class="pc-float-foot">' +
          '<div class="pc-float-pay" id="pcFloatPay">' +
            '<p class="pc-float-pay-label">付款方式（可分批）</p>' +
            renderPayChips(st, pr.payable) +
          "</div>" +
          '<div class="pc-float-actions">' +
            '<button type="button" class="pc-clear" id="btnPcClear" aria-label="清除"><span aria-hidden="true">↺</span> 清除</button>' +
            '<button type="button" class="' + settleCls + '" id="btnPcSettle">' + esc(settleLabel) + "</button>" +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function renderPayment(st, pr) {
    return (
      '<section class="panel pay-panel pc-pay" aria-labelledby="pcPayTitle">' +
        '<h3 id="pcPayTitle">💳 付款方式</h3>' +
        '<p class="pay-note">可揀一種，或分批付（例如先俾八達通，唔夠再補現金）。凡購物可用：八達通、現金港幣、Alipay、WeChat Pay、PayMe、VISA、Mastercard、銀聯</p>' +
        '<a class="pay-open" href="assets/img/payment/payment-methods.jpg?v=20261123e" target="_blank" rel="noopener" title="開大圖">' +
          '<img class="pay-img" src="assets/img/payment/payment-methods.jpg?v=20261123e" width="1079" height="728" loading="lazy" decoding="async" alt="付款方式：凡購物可使用八達通、港幣現金、Alipay 支付寶、微信支付、PayMe、VISA、Mastercard、銀聯 UnionPay。可分批付款。" />' +
        "</a>" +
        renderPayChips(st, pr && pr.payable) +
      "</section>"
    );
  }

  function render() {
    maybeTrialDayReset();
    var root = $("dimsumOrderRoot");
    if (!root) return;
    var st = applyAutoPromoToggles(loadState());
    var sheets = allSheets();
    var sheet = sheets.filter(function (s) { return s.id === activeSheet; })[0] || sheets[0];
    if (sheet) activeSheet = sheet.id;
    var calc = calcTotals(st);
    var pr = pricing(st, calc);

    var html = renderHero();
    html += renderSearchChips(st);
    html += '<div class="pc-list" id="pcList">';
    if (searchQ) {
      /* 有搜尋詞：跨所有分類顯示命中（分類 chip 只作視覺 active，唔會過濾結果） */
      var hitSections = 0;
      var hitsHtml = "";
      sheets.forEach(function (sh) {
        var label = sh.short || sh.title || "";
        (sh.sections || []).forEach(function (sec) {
          var part = renderSection(sec, st, label);
          if (part) {
            hitsHtml += part;
            hitSections++;
          }
        });
      });
      if (hitSections) {
        html += '<p class="pc-search-scope">🔎 全部分類搜尋「' + esc(searchQ) + "」：見下方各分類命中</p>" + hitsHtml;
      } else {
        html += '<p class="pc-search-empty">全部分類都搵唔到符合「' + esc(searchQ) + '」嘅產品</p>';
      }
    } else if (sheet) {
      (sheet.sections || []).forEach(function (sec) {
        html += renderSection(sec, st);
      });
    }
    html += "</div>";
    html += renderPayment(st, pr);
    html += renderFloat(st, calc, pr);
    var bodyEl = $("pcFloatBody");
    var bodyScroll = (floatOpen && bodyEl) ? bodyEl.scrollTop : 0;
    root.innerHTML = html;
    root.classList.toggle("is-float-open", !!floatOpen);
    if (bodyScroll) {
      var bodyAgain = $("pcFloatBody");
      if (bodyAgain) bodyAgain.scrollTop = bodyScroll;
    }

    var search = $("pcSearch");
    if (search) {
      search.addEventListener("input", function () {
        searchQ = search.value.trim();
        var pos = search.selectionStart;
        render();
        var again = $("pcSearch");
        if (again) {
          again.focus();
          try { again.setSelectionRange(pos, pos); } catch (e) {}
        }
      });
    }
    bindFindTools();
  }

  function setQtyValue(kind, id, val) {
    var st = loadState();
    var n = Math.max(0, Math.floor(Number(val) || 0));
    if (kind === "item" && isRedeemCode(id) && n > 1) {
      n = 1;
      alert("換購每款每張單限換 1 件");
    }
    // 只喺散支 26ml／10ml 跨越買送門檻先自動開結算；套裝／任選5支唔跳
    var shouldOpen = false;
    if (kind === "item" && id === "ZE01") {
      var oldZe01 = itemQty(st, "ZE01");
      if (Math.floor(n / 6) > Math.floor(oldZe01 / 6)) shouldOpen = true;
    } else if (kind === "item" && (id === "ZE05" || id === "ZE06" || id === "ZE07")) {
      var beforeSingles = itemQty(st, "ZE05") + itemQty(st, "ZE06") + itemQty(st, "ZE07");
      var afterSingles = beforeSingles - itemQty(st, id) + n;
      if (Math.floor(afterSingles / 5) > Math.floor(beforeSingles / 5)) shouldOpen = true;
    }
    if (kind === "set") {
      if (n <= 0) {
        delete st.sets[id];
        if (st.setPicks) delete st.setPicks[id];
      } else st.sets[id] = n;
    } else {
      if (n <= 0) delete st.items[id];
      else st.items[id] = n;
    }
    saveState(st);
    applyAutoPromoToggles(st);
    if (shouldOpen) floatOpen = true;
    render();
  }

  function exportText() {
    var st = loadState();
    var calc = calcTotals(st);
    var pr = pricing(st, calc);
    var lines = ["2026 工展會 · 產品計數結算", "———"];
    calc.lines.forEach(function (L) {
      if (L.kind === "gift") lines.push("贈　" + L.label);
      else if (L.amount == null) lines.push(L.label);
      else lines.push(L.label + "　$" + money(L.amount));
    });
    lines.push("———");
    lines.push("合計　$" + money(pr.subtotal));
    lines.push("減優惠券　−$" + money(pr.couponAmount));
    lines.push("折前／券後　$" + money(pr.afterCoupon));
    if (pr.cupal9Applied) lines.push("CUPAL 正價單件 9折　−$" + money(pr.cupal9Saved) + "（已計入合計）");
    if (pr.promo115Applied) lines.push("滿$115減$15　−$" + money(pr.promo115Amount));
    if (pr.angong80Applied) lines.push("古寶安宮滿$600減$80　−$" + money(pr.angong80Amount));
    if (pr.cupal85Applied) lines.push("古寶肌肉關節 85折　−$" + money(pr.cupal85Amount));
    if (pr.senior) lines.push("銀髮 95 折　$" + money(pr.payableBeforeBag));
    if (pr.plasticBag) lines.push("膠購物袋　+$" + money(pr.bagFee || 1));
    if (pr.nmnGiftApplied) lines.push("口服保健滿$1200送 NMN 10粒試用裝　ZA155S1 × 1");
    lines.push("實付　$" + money(pr.payable));
    if (st.paymentMethod) lines.push("付款方式　" + formatPayLabel(resolvedSplits(st, pr.payable)));
    if (window.BPE_Gifts && window.BPE_Gifts.evaluate) {
      var gev = window.BPE_Gifts.evaluate(calc.total, st);
      if (gev.reached && gev.reached.length) {
        lines.push("可享禮遇：" + gev.reached.map(function (t) { return t.title; }).join("；"));
      }
    }
    lines.push("（參考用途，以攤位當日為準；送完即止）");
    return lines.join("\n");
  }

  function saveSettle() {
    var st = loadState();
    var calc = calcTotals(st);
    var pr = pricing(st, calc);
    var giftTitles = [];
    if (window.BPE_Gifts && window.BPE_Gifts.evaluate) {
      giftTitles = window.BPE_Gifts.evaluate(calc.total, st).reached.map(function (t) { return t.title; });
    }
    if (calc.nmnGiftApplied) {
      giftTitles = giftTitles.concat(["ZA155S1 CUPAL PQQ NMN Ex 10粒試食裝"]);
    }
    var pos = getPosStation();
    var orderNo = nextOrderNo(pos);
    var handler = "";
    var staffId = "";
    var staffLabel = "";
    if (window.ZihuaStaffAuth && window.ZihuaStaffAuth.getStaff) {
      var stf = window.ZihuaStaffAuth.getStaff();
      if (stf) {
        staffId = stf.id || "";
        staffLabel = stf.label || "";
        handler = staffLabel;
      }
    }
    if (!handler && window.ZihuaAdminAuth && window.ZihuaAdminAuth.isLoggedIn && window.ZihuaAdminAuth.isLoggedIn()) {
      handler = (window.ZihuaAdminAuth && window.ZihuaAdminAuth.publicLabel && window.ZihuaAdminAuth.publicLabel()) || "管理員";
    }
    var payParts = resolvedSplits(st, pr.payable);
    var order = {
      id: "po-" + Date.now(),
      orderNo: orderNo,
      pos: pos,
      t: new Date().toISOString(),
      count: calc.count,
      subtotal: pr.subtotal,
      total: pr.subtotal,
      couponAmount: pr.couponAmount,
      afterCoupon: pr.afterCoupon,
      promo115: !!pr.promo115,
      promo115Applied: !!pr.promo115Applied,
      promo115Amount: pr.promo115Amount || 0,
      promo115Qual: pr.promo115Qual || 0,
      cupal85: !!pr.cupal85,
      cupal85Applied: !!pr.cupal85Applied,
      cupal85Amount: pr.cupal85Amount || 0,
      cupalQualifying: pr.cupalQualifying || 0,
      jointQual: pr.jointQual || 0,
      afterPromo115: pr.afterPromo115,
      afterCupal85: pr.afterCupal85,
      angong80: !!pr.angong80,
      angong80Applied: !!pr.angong80Applied,
      angong80Amount: pr.angong80Amount || 0,
      angongQual: pr.angongQual || 0,
      afterAngong80: pr.afterAngong80,
      cupal9: !!pr.cupal9,
      cupal9Applied: !!pr.cupal9Applied,
      cupal9Saved: pr.cupal9Saved || 0,
      plasticBag: !!pr.plasticBag,
      bagFee: pr.bagFee || 0,
      payableBeforeBag: pr.payableBeforeBag,
      payable: pr.payable,
      senior: !!pr.senior,
      nmnGift: !!pr.nmnGift,
      nmnGiftApplied: !!pr.nmnGiftApplied,
      oralQual: pr.oralQual || 0,
      paymentMethod: (payParts[0] && payParts[0].id) || pr.paymentMethod,
      paymentLabel: formatPayLabel(payParts),
      payments: payParts,
      lines: calc.lines,
      gifts: giftTitles,
      handler: handler,
      staffId: staffId,
      staffLabel: staffLabel,
      demand: buildStockDemand(st),
      voided: false
    };
    if (window.BPE_OrderLedger && window.BPE_OrderLedger.enrichLines) {
      order.lines = window.BPE_OrderLedger.enrichLines(order.lines || []);
    }
    var persist = { ok: false, error: "無法儲存單據" };
    if (window.BPE_OrderLedger && window.BPE_OrderLedger.persistNewOrder) {
      persist = window.BPE_OrderLedger.persistNewOrder(order);
    } else {
      try {
        var raw = localStorage.getItem(LS_PREORDERS);
        var list = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(list)) list = [];
        list.unshift(order);
        localStorage.setItem(LS_PREORDERS, JSON.stringify(list.slice(0, 3000)));
        persist = { ok: true };
      } catch (e) {
        persist = { ok: false, error: "本機儲存已滿，呢張單未能寫入。請先匯出或清除舊單後再試。" };
      }
    }
    order._saveFailed = !persist.ok;
    order._saveError = persist.error || "";
    order._saveWarning = persist.warning || "";
    if (persist.ok && window.BPE_SalesTarget && window.BPE_SalesTarget.addSale) {
      try { window.BPE_SalesTarget.addSale(order.payable, order.t); } catch (e2) {}
    }
    return order;
  }


  function ensureStatsDrawer() {
    var el = $("orderStatsDrawer");
    if (el) return el;
    el = document.createElement("div");
    el.id = "orderStatsDrawer";
    el.className = "drawer hidden";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "單據統計");
    el.innerHTML =
      '<div class="drawer-panel order-stats-panel">' +
        '<div class="drawer-head">' +
          "<h3>單據統計</h3>" +
          '<button type="button" class="btn-ghost" id="btnCloseOrderStats">關閉</button>' +
        "</div>" +
        '<div id="orderStatsRoot"></div>' +
      "</div>";
    document.body.appendChild(el);
    el.addEventListener("click", function (ev) {
      if (ev.target === el) closeOrderStats();
    });
    return el;
  }

  function closeOrderStats() {
    var d = $("orderStatsDrawer");
    if (d) d.classList.add("hidden");
  }

  function renderOrderStatsPanel() {
    var root = $("orderStatsRoot");
    if (!root) return;
    if (!isAdmin()) {
      root.innerHTML = '<p class="muted">單據統計只限管理員。</p>';
      return;
    }
    var L = window.BPE_OrderLedger;
    if (!L || !L.computeStats) {
      root.innerHTML = '<p class="muted">統計功能未能載入。</p>';
      return;
    }
    var stt = L.computeStats(statsRange);
    function payRows(list) {
      return (list || []).map(function (r) {
        return "<tr><td>" + esc(r.label) + '</td><td class="num">' + esc(String(r.count)) +
          '</td><td class="num">$' + esc(money(r.payable)) + "</td></tr>";
      }).join("");
    }
    function brandRows(list) {
      return (list || []).map(function (r) {
        return "<tr><td>" + esc(r.brand) + '</td><td class="num">' + esc(String(r.qty)) +
          '</td><td class="num">$' + esc(money(r.lineSum)) +
          '</td><td class="num">$' + esc(money(r.payable)) + "</td></tr>";
      }).join("");
    }
    root.innerHTML =
      '<div class="pc-stats-filters" role="group" aria-label="統計範圍">' +
        '<button type="button" class="pc-stats-chip' + (statsRange === "today" ? " active" : "") + '" data-stats-range="today">今日</button>' +
        '<button type="button" class="pc-stats-chip' + (statsRange === "all" ? " active" : "") + '" data-stats-range="all">全部已存單</button>' +
      "</div>" +
      '<p class="pc-stats-summary">有效 ' + esc(String(stt.liveCount)) + " 張 · 實付 $" + esc(money(stt.livePayable)) +
        " · 作廢 " + esc(String(stt.voidCount)) + " 張（實付 $" + esc(money(stt.voidPayable)) + "，唔計入以下合計）</p>" +
      '<h4 class="order-detail-h">付款方式</h4>' +
      '<p class="muted stats-note">分批付款嘅實付會分攤到各付款方式（例如八達通 $80、現金 $20）。張數按有用過該方式嘅單計，加總可能多過單據張數；下面合計張數仍係單據張數。</p>' +
      '<div class="order-lines-wrap"><table class="order-lines-table stats-table">' +
        "<thead><tr><th>付款方式</th><th>張數</th><th>實付</th></tr></thead><tbody>" +
        payRows(stt.payments) +
        '<tr class="stats-total"><td>合計</td><td class="num">' + esc(String(stt.payTotal.count)) +
          '</td><td class="num">$' + esc(money(stt.payTotal.payable)) + "</td></tr>" +
      "</tbody></table></div>" +
      '<h4 class="order-detail-h">品牌</h4>' +
      '<p class="muted stats-note">線合計係優惠券／滿減／銀髮／膠袋之前嘅產品線金額（可含正價9折同買3送1）。實付按各品牌線合計比例分攤；膠購物袋 $1 計入「其他」，唔當品牌。</p>' +
      '<div class="order-lines-wrap"><table class="order-lines-table stats-table">' +
        "<thead><tr><th>品牌</th><th>件數</th><th>線合計</th><th>分攤實付</th></tr></thead><tbody>" +
        brandRows(stt.brands) +
      "</tbody></table></div>" +
      '<div class="btn-row" style="margin-top:12px">' +
        '<button type="button" class="primary" id="btnExportOrderStats2">匯出 CSV</button>' +
        '<button type="button" class="btn-ghost" id="btnCloseOrderStats2">關閉</button>' +
      "</div>" +
      '<p class="muted order-detail-note">兩部機各自儲存本機單據，暫時未有雲端同步。</p>';
    root.querySelectorAll("[data-stats-range]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!isAdmin()) return;
        statsRange = btn.getAttribute("data-stats-range") === "all" ? "all" : "today";
        renderOrderStatsPanel();
      });
    });
    var exp = $("btnExportOrderStats2");
    if (exp) {
      exp.onclick = function () {
        if (!isAdmin()) return;
        if (window.BPE_OrderLedger && window.BPE_OrderLedger.downloadStatsCsv) {
          window.BPE_OrderLedger.downloadStatsCsv(statsRange);
        }
      };
    }
    var close2 = $("btnCloseOrderStats2");
    if (close2) close2.onclick = closeOrderStats;
  }

  function openOrderStats() {
    if (!isAdmin()) {
      if (!canOperate() && window.BPE_Shell && window.BPE_Shell.openLogin) window.BPE_Shell.openLogin();
      return;
    }
    var d = ensureStatsDrawer();
    renderOrderStatsPanel();
    d.classList.remove("hidden");
    var close1 = $("btnCloseOrderStats");
    if (close1) close1.onclick = closeOrderStats;
    var close2 = $("btnCloseOrderStats2");
    if (close2) close2.onclick = closeOrderStats;
  }

  function bindRoot() {

    var root = $("dimsumOrderRoot");
    if (!root || root._pcBound) return;
    root._pcBound = true;
    root.addEventListener("click", function (e) {
      if (e.target.closest("#btnClearTestOrders")) {
        if (!isAdmin()) return;
        if (!confirm("清除全部測試訂單？購物車、售出會歸零，今日營業額進度亦會清走。補貨同總預會保留。")) return;
        clearTestOrdersData();
        closeOrderDetail();
        render();
        return;
      }
      var rangeBtn = e.target.closest("[data-stats-range]");
      if (rangeBtn) {
        if (!isAdmin()) return;
        statsRange = rangeBtn.getAttribute("data-stats-range") === "all" ? "all" : "today";
        render();
        return;
      }
      if (e.target.closest("#btnOpenOrderStats")) {
        if (!isAdmin()) return;
        openOrderStats();
        return;
      }
      if (e.target.closest("#btnExportOrderStats") || e.target.closest("#btnExportOrderStats2")) {
        if (!isAdmin()) return;
        if (window.BPE_OrderLedger && window.BPE_OrderLedger.downloadStatsCsv) {
          window.BPE_OrderLedger.downloadStatsCsv(statsRange);
        }
        return;
      }
      var orderBtn = e.target.closest("[data-order-id].pc-order-row");
      if (orderBtn) {
        openOrderDetail(orderBtn.getAttribute("data-order-id"));
        return;
      }
      if (e.target.closest("#btnPcPos")) {
        cyclePosStation();
        render();
        return;
      }
      if (e.target.closest("#btnPcGear")) {
        if (window.BPE_Shell && window.BPE_Shell.toggleStaffMenu) {
          window.BPE_Shell.toggleStaffMenu($("btnPcGear"));
        } else if (window.BPE_Shell && window.BPE_Shell.openLogin) {
          window.BPE_Shell.openLogin();
        }
        return;
      }
      var tab = e.target.closest("[data-sheet]");
      if (tab) {
        activeSheet = tab.getAttribute("data-sheet");
        render();
        return;
      }
      var payBtn = e.target.closest("[data-pay]");
      if (payBtn) {
        var stPay = loadState();
        togglePayMethod(stPay, payBtn.getAttribute("data-pay"));
        saveState(stPay);
        render();
        return;
      }
      var couponChip = e.target.closest("[data-coupon]");
      if (couponChip) {
        var stC = loadState();
        var cv = couponChip.getAttribute("data-coupon");
        if (cv === "custom") {
          var inp = $("pcCoupon");
          if (inp) {
            inp.focus();
            inp.select();
          }
          return;
        }
        stC.couponAmount = Math.max(0, Number(cv) || 0);
        saveState(stC);
        render();
        return;
      }
      var editPicksBtn = e.target.closest("[data-edit-picks]");
      if (editPicksBtn) {
        openEditPicksFlow(editPicksBtn.getAttribute("data-edit-picks"));
        return;
      }
      var cancelBtn = e.target.closest(".pc-float-cancel");
      if (cancelBtn) {
        var clearKind = cancelBtn.getAttribute("data-clear-kind");
        var clearId = cancelBtn.getAttribute("data-clear-id");
        clearCartLine(clearKind, clearId);
        return;
      }
      var btn = e.target.closest(".qty-btn");
      if (btn) {
        var wrap = btn.closest(".qty-ctrl");
        if (!wrap) return;
        var kind = wrap.getAttribute("data-kind");
        var id = wrap.getAttribute("data-id");
        var delta = Number(btn.getAttribute("data-delta"));
        var cur = Math.max(0, Math.floor(Number((wrap.querySelector(".qty-val") || {}).textContent) || 0));
        if (kind === "set" && isPickAnyId(id)) {
          if (delta > 0) openPickModal(id, { mode: "add" });
          else decrementPickAny(id);
          return;
        }
        setQtyValue(kind, id, cur + delta);
        return;
      }
      if (e.target.closest("#btnPcExpand") || e.target.closest("#btnPcExpandHint")) {
        floatOpen = true;
        render();
        return;
      }
      if (e.target.closest("#btnPcCollapse")) {
        floatOpen = false;
        render();
        return;
      }
      if (e.target.closest("#btnPcClear")) {
        if (!confirm("清除全部數量？")) return;
        var st = loadState();
        saveState(normalizeState({
          items: {},
          sets: {},
          setPicks: {},
          overrides: st.overrides,
          senior: st.senior,
          paymentMethod: st.paymentMethod,
          paymentSplits: st.paymentSplits,
          couponAmount: st.couponAmount
        }));
        render();
        return;
      }
      if (e.target.closest("#btnPcExport")) {
        var text = exportText();
        var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "bpe-settle.txt";
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
        return;
      }
      if (e.target.closest("#btnPcSettle") || e.target.closest("#btnPcPreorder")) {
        if (maybeTrialDayReset()) {
          alert("已過香港日期，試機資料已每日重新開始。請重新落單。");
          render();
          return;
        }
        var stS = loadState();
        var prPay = pricing(stS, calcTotals(stS));
        if (!splitsReady(stS, prPay.payable)) {
          var floatPay = root.querySelector("#pcFloatPay") || root.querySelector(".pc-float-pay");
          if (floatPay) {
            floatPay.classList.add("pay-need");
            if (floatPay.scrollIntoView) {
              floatPay.scrollIntoView({ behavior: "smooth", block: "nearest" });
            }
          }
          if (!stS.paymentMethod) return;
          alert(payStatusLine(stS, prPay.payable).text);
          return;
        }
        var calcS = calcTotals(stS);
        if (calcS.count <= 0) {
          alert("未有產品，請先加數量。");
          return;
        }
        var stCap = loadState();
        var redeemOver = false;
        Object.keys(stCap.items || {}).forEach(function (code) {
          if (isRedeemCode(code) && itemQty(stCap, code) > 1) {
            stCap.items[code] = 1;
            redeemOver = true;
          }
        });
        if (redeemOver) {
          saveState(stCap);
          alert("換購每款每張單限換 1 件，已幫你改返 1 件，請再核對數目後結算。");
          render();
          return;
        }
        if ((calcS.redeemCount || 0) > 0 && (calcS.nonRedeemCount || 0) <= 0) {
          alert("換購須同時購買其他產品。");
          return;
        }
        var mustFill = incompleteRequirePicksBundles(stS);
        if (mustFill.length) {
          alert(
            "以下帶 * 套裝必須先入齊實際貨號，先至可以結算（＊代表要另外入 code，分番是哪一隻產品）：\n\n" +
            mustFill.join("\n")
          );
          return;
        }
        var incomplete = incompletePickAnyBundles(stS);
        if (incomplete.length) {
          alert(
            "以下任選尚未入齊全部實際貨號（仍可結算；只會扣已入嘅貨號庫存）：\n\n" +
            incomplete.join("\n")
          );
        }
        var demand = buildStockDemand(stS);
        if (window.BPE_Stock && window.BPE_Stock.canFulfill) {
          var stockCheck = window.BPE_Stock.canFulfill(demand);
          if (!stockCheck.ok) {
            alert(
              "庫存唔夠，未能結算。請改數量或職員補貨後再試。\n\n" +
              formatStockShorts(stockCheck.shorts)
            );
            return;
          }
        }
        var order = saveSettle();
        if (order && order._saveFailed) {
          alert(
            "無法儲存呢張單，庫存未扣、營業額未入帳。\n\n" +
            "單號 " + (order.orderNo || "") + "\n" +
            ((order._saveError) || "本機儲存已滿，請先匯出或清除舊單後再試。")
          );
          return;
        }
        if (window.BPE_Stock && window.BPE_Stock.deduct) {
          var ded = window.BPE_Stock.deduct(demand);
          if (!ded.ok) {
            alert("扣庫存失敗：\n" + formatStockShorts(ded.shorts));
          }
        }
        var settleMsg = "已結算。單號 " + (order.orderNo || "") + "　實付 $" + money(order.payable) +
          (order.paymentLabel ? ("　" + order.paymentLabel) : "") +
          "。請確認付款後印單。";
        if (order && order._saveWarning) settleMsg += "\n\n" + order._saveWarning;
        alert(settleMsg);
        render();
        if (order && order.id) openOrderDetail(order.id);
        return;
      }
    });
    root.addEventListener("change", function (e) {
      if (!e.target) return;
      if (e.target.id === "pcSenior" || e.target.id === "pcPromo115" || e.target.id === "pcCupal85" ||
          e.target.id === "pcCupal9" || e.target.id === "pcPlasticBag" ||
          e.target.id === "pcNmnGift") {
        var st = loadState();
        if (e.target.id === "pcSenior") st.senior = !!e.target.checked;
        if (e.target.id === "pcPromo115") st.promo115 = !!e.target.checked;
        if (e.target.id === "pcCupal85") {
          st.cupal85 = !!e.target.checked;
          if (!st.cupal85 && (calcTotals(st).jointQual || 0) >= 1200) st.cupal85OffByUser = true;
          else st.cupal85OffByUser = false;
        }
        if (e.target.id === "pcCupal9") st.cupal9 = !!e.target.checked;
        if (e.target.id === "pcPlasticBag") st.plasticBag = !!e.target.checked;
        if (e.target.id === "pcNmnGift") {
          st.nmnGift = !!e.target.checked;
          if (!st.nmnGift && (calcTotals(st).oralQual || 0) >= 1200) st.nmnGiftOffByUser = true;
          else st.nmnGiftOffByUser = false;
        }
        saveState(st);
        render();
      }
    });
    root.addEventListener("input", function (e) {
      if (!e.target) return;
      if (e.target.id === "pcCoupon") {
        var st = loadState();
        var v = Number(e.target.value);
        if (isNaN(v) || v < 0) v = 0;
        st.couponAmount = Math.round(v * 100) / 100;
        saveState(st);
        var pos = e.target.selectionStart;
        render();
        var again = $("pcCoupon");
        if (again) {
          again.focus();
          try { again.setSelectionRange(pos, pos); } catch (err) {}
        }
        return;
      }
      var amtInp = e.target.closest("[data-pay-amt]");
      if (amtInp) {
        var stA = loadState();
        var raw = amtInp.value;
        if (raw === "" || raw == null) setPaySplitAmount(stA, amtInp.getAttribute("data-pay-amt"), null);
        else {
          var nv = Number(raw);
          setPaySplitAmount(stA, amtInp.getAttribute("data-pay-amt"), isNaN(nv) ? null : nv);
        }
        saveState(stA);
        var posA = amtInp.selectionStart;
        var payId = amtInp.getAttribute("data-pay-amt");
        render();
        var againA = root.querySelector('[data-pay-amt="' + payId + '"]');
        if (againA) {
          againA.focus();
          try { againA.setSelectionRange(posA, posA); } catch (err) {}
        }
      }
    });
  }

  maybeWipeTestOrdersOnce();
  maybeTrialDayReset();
  if (window.BPE_TrialMode && window.BPE_TrialMode.bindWatchers) {
    window.BPE_TrialMode.bindWatchers();
  }

  if (!document._orderDetailBound) {
    document._orderDetailBound = true;
    document.addEventListener("click", function (e) {
      if (e.target && (e.target.id === "btnCloseOrderDetail" || e.target.id === "btnCloseOrderDetail2")) {
        closeOrderDetail();
      }
      if (e.target && (e.target.id === "btnCloseOrderStats" || e.target.id === "btnCloseOrderStats2")) {
        closeOrderStats();
      }
    });
  }

  window.BPE_DimsumOrderUI = {
    render: function () { bindRoot(); render(); },
    clearTestOrdersData: clearTestOrdersData,
    getPosStation: getPosStation,
    openOrderDetail: openOrderDetail,
    openOrderStats: openOrderStats,
    voidOrder: handleVoidOrder,
    clear: function () {
      saveState(normalizeState({}));
      render();
    },
    pricing: function () {
      var st = loadState();
      return pricing(st, calcTotals(st));
    },
    pricingFrom: function (st, calcLike) {
      return pricing(st || loadState(), calcLike);
    },
    cupalQualifyingSubtotal: cupalQualifyingSubtotal,
    priceC75Singles: priceC75Singles,
    planAutoAny3: planAutoAny3,
    calcTotals: calcTotals,
    buildStockDemand: buildStockDemand
  };
})();
