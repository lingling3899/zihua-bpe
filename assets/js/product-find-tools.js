/* 產品搜尋輔助：廣東話錄音、鏡頭掃條碼／QR
 * 錄音只用瀏覽器 Web Speech API，唔傳去任何自建伺服器。
 * 掃碼優先 BarcodeDetector；冇呢個 API 先懶載入本機 vendor/html5-qrcode（Apache-2.0）。
 */
(function () {
  "use strict";

  var VENDOR_SRC = "assets/vendor/html5-qrcode.min.js?v=20261128i";
  var SCAN_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"];
  var SPEECH_LANGS = ["zh-HK", "zh-Yue", "yue-Hant-HK", "zh-TW"];

  /* 少量粵語俇稱 → 可命中正式名稱／貨號嘅搜尋詞；唔亂加 */
  var YUE_ALIASES = [
    { keys: ["釋痛達"], query: "釋痛肌腱", hint: "古寶釋痛肌腱噴霧（ZA120A／ZA124）" }
  ];

  var listening = false;
  var rec = null;
  var speechLangIndex = 0;
  var statusText = "";
  var statusError = false;
  var pendingScroll = null;
  var sessionOpts = null;
  var scanRunning = false;
  var scanStream = null;
  var scanRaf = 0;
  var scanDetector = null;
  var vendorScanner = null;
  var vendorLoading = false;

  function compact(s) {
    return String(s || "").toUpperCase().replace(/[\s\-_./：:，,]+/g, "");
  }

  function selEscape(s) {
    if (window.CSS && CSS.escape) return CSS.escape(String(s));
    return String(s).replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
  }

  function unique(list) {
    var out = [];
    var seen = {};
    (list || []).forEach(function (x) {
      var k = String(x || "");
      if (!k || seen[k]) return;
      seen[k] = true;
      out.push(x);
    });
    return out;
  }

  function yueAliasHit(text) {
    var raw = String(text || "");
    if (!raw) return null;
    for (var i = 0; i < YUE_ALIASES.length; i++) {
      var a = YUE_ALIASES[i];
      for (var j = 0; j < a.keys.length; j++) {
        if (raw.indexOf(a.keys[j]) >= 0) return a;
      }
    }
    return null;
  }

  function normalizeSpokenQuery(text) {
    var raw = String(text || "").trim();
    if (!raw) return "";
    var packed = compact(raw);
    if (packed && /^[A-Z]{1,10}\d[A-Z0-9]{0,12}$/.test(packed) && /[\s.\-_/]/.test(raw)) {
      return packed;
    }
    return raw;
  }

  function queryNeedles(q) {
    var raw = String(q || "").trim();
    if (!raw) return [];
    var needles = [raw];
    var packed = compact(raw);
    if (packed && packed !== raw.toUpperCase()) needles.push(packed);
    var alias = yueAliasHit(raw);
    if (alias && alias.query) needles.push(alias.query);
    return unique(needles);
  }

  function fieldHits(field, needles) {
    var t = String(field || "");
    if (!t) return false;
    var tl = t.toLowerCase();
    var tc = compact(t);
    for (var i = 0; i < needles.length; i++) {
      var n = String(needles[i] || "");
      if (!n) continue;
      if (tl.indexOf(n.toLowerCase()) >= 0) return true;
      var nc = compact(n);
      if (tc && nc && tc.indexOf(nc) >= 0) return true;
    }
    return false;
  }

  function stockAliasMap() {
    return (window.BPE_STOCK_SEED && window.BPE_STOCK_SEED.aliases) || {};
  }

  function aliasKeysFor(code) {
    var aliases = stockAliasMap();
    var keys = [];
    var c = compact(code);
    if (!c) return keys;
    Object.keys(aliases).forEach(function (k) {
      if (compact(k) === c || compact(aliases[k]) === c) {
        keys.push(k, aliases[k]);
      }
    });
    return keys;
  }

  function recordFields(rec) {
    if (!rec) return [];
    var parts = [
      rec.name, rec.label, rec.code, rec.xCode, rec.wfCode, rec.id,
      rec.barcode, rec.category
    ];
    if (Array.isArray(rec.aliases)) parts = parts.concat(rec.aliases);
    parts = parts.concat(aliasKeysFor(rec.code), aliasKeysFor(rec.xCode), aliasKeysFor(rec.wfCode));
    return parts;
  }

  function recordMatches(rec, q) {
    if (!String(q || "").trim()) return true;
    var needles = queryNeedles(q);
    var fields = recordFields(rec);
    for (var i = 0; i < fields.length; i++) {
      if (fieldHits(fields[i], needles)) return true;
    }
    var look = lookupBarcode(q);
    if (look && look.type === "hit" && look.sku && recHasCode(rec, look.sku)) return true;
    return false;
  }

  function exactKeyMatch(rec, scanned) {
    var want = compact(scanned);
    if (!want) return false;
    var keys = [rec.code, rec.xCode, rec.wfCode, rec.id, rec.barcode];
    if (Array.isArray(rec.aliases)) keys = keys.concat(rec.aliases);
    keys = keys.concat(aliasKeysFor(rec.code), aliasKeysFor(rec.xCode), aliasKeysFor(rec.wfCode));
    for (var i = 0; i < keys.length; i++) {
      if (keys[i] && compact(keys[i]) === want) return true;
    }
    return false;
  }

  function barcodeDigits(raw) {
    return String(raw || "").replace(/\D/g, "");
  }

  function normalizeEan(raw) {
    var d = barcodeDigits(raw);
    if (d.length === 12) d = "0" + d;
    return d;
  }

  function lookupBarcode(raw) {
    var data = window.BPE_BARCODE_MAP || {};
    var ean = normalizeEan(raw);
    if (!ean || ean.length < 8) return null;
    if (data.conflicts && data.conflicts[ean]) {
      return { type: "conflict", ean: ean, info: data.conflicts[ean] };
    }
    if (data.map && Object.prototype.hasOwnProperty.call(data.map, ean)) {
      return { type: "hit", ean: ean, sku: String(data.map[ean] || "") };
    }
    return null;
  }

  function recHasCode(rec, sku) {
    var want = compact(sku);
    if (!want || !rec) return false;
    var keys = [rec.code, rec.xCode, rec.wfCode, rec.id];
    if (Array.isArray(rec.aliases)) keys = keys.concat(rec.aliases);
    keys = keys.concat(aliasKeysFor(rec.code), aliasKeysFor(rec.xCode), aliasKeysFor(rec.wfCode));
    for (var i = 0; i < keys.length; i++) {
      if (keys[i] && compact(keys[i]) === want) return true;
    }
    return false;
  }

  function findScanHit(scanned, list) {
    var items = list || [];
    var look = lookupBarcode(scanned);
    if (look && look.type === "hit" && look.sku) {
      for (var i = 0; i < items.length; i++) {
        if (recHasCode(items[i], look.sku) || exactKeyMatch(items[i], look.sku)) return items[i];
      }
      return null;
    }
    for (var j = 0; j < items.length; j++) {
      if (exactKeyMatch(items[j], scanned)) return items[j];
    }
    return null;
  }

  function $(id) {
    return id ? document.getElementById(id) : null;
  }

  function setStatus(text, isError, opts) {
    statusText = text || "";
    statusError = !!isError;
    var use = opts || sessionOpts;
    var el = use && use.statusId ? $(use.statusId) : null;
    if (!el) return;
    el.textContent = statusText;
    el.classList.toggle("is-error", statusError);
    el.hidden = !statusText;
  }

  function restoreStatusAndButtons(opts) {
    var use = opts || sessionOpts;
    if (!use) return;
    var el = use.statusId ? $(use.statusId) : null;
    var isSession = sessionOpts && use.voiceBtnId === sessionOpts.voiceBtnId;
    if (el) {
      if (isSession || !el.textContent) {
        el.textContent = isSession ? statusText : (el.textContent || "");
        el.classList.toggle("is-error", isSession ? statusError : el.classList.contains("is-error"));
        el.hidden = !(isSession ? statusText : el.textContent);
      }
    }
    var voice = use.voiceBtnId ? $(use.voiceBtnId) : null;
    if (voice) {
      var live = !!(listening && isSession);
      voice.textContent = live ? "停止" : "錄音";
      voice.setAttribute("aria-pressed", live ? "true" : "false");
      voice.classList.toggle("is-live", live);
    }
  }

  function scrollToPending() {
    var job = pendingScroll;
    pendingScroll = null;
    if (!job) return;
    var el = null;
    if (job.code) {
      el = document.querySelector('[data-find-code="' + selEscape(job.code) + '"]');
      if (!el) el = document.querySelector('[data-code="' + selEscape(job.code) + '"]');
      if (!el && job.xCode) {
        el = document.querySelector('[data-find-code="' + selEscape(job.xCode) + '"]');
      }
    }
    if (!el) {
      el = document.querySelector("#pcList [data-find-code], #stockRoot tbody tr[data-code]");
    }
    if (!el) return;
    el.classList.add("find-hit");
    try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) { el.scrollIntoView(); }
    setTimeout(function () { el.classList.remove("find-hit"); }, 2200);
  }

  function applyQuery(q, meta) {
    var use = sessionOpts;
    if (!use || !use.applyQuery) return;
    var m = meta || {};
    pendingScroll = { code: (m.hit && (m.hit.code || m.hit.id)) || "", xCode: m.hit && m.hit.xCode };
    use.applyQuery(q, m);
  }

  function speechCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function stopVoice(silent) {
    listening = false;
    if (rec) {
      try { rec.onend = null; rec.onerror = null; rec.onresult = null; rec.stop(); } catch (e) {}
      rec = null;
    }
    restoreStatusAndButtons();
    if (!silent && statusText && statusText.indexOf("聽緊") === 0) setStatus("", false);
  }

  function startVoiceWithLang(lang) {
    var Ctor = speechCtor();
    if (!Ctor) return;
    stopVoice(true);
    var r = new Ctor();
    rec = r;
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 3;
    r.onstart = function () {
      listening = true;
      setStatus("聽緊，請講產品名稱或貨號…", false);
      restoreStatusAndButtons();
    };
    r.onresult = function (ev) {
      var finalTxt = "";
      var interim = "";
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var t = ev.results[i][0] && ev.results[i][0].transcript ? ev.results[i][0].transcript : "";
        if (ev.results[i].isFinal) finalTxt += t;
        else interim += t;
      }
      if (finalTxt) {
        var raw = finalTxt.trim();
        var q = normalizeSpokenQuery(raw);
        var alias = yueAliasHit(raw) || yueAliasHit(q);
        var hint = alias ? ("已對應：" + alias.hint) : "";
        listening = false;
        setStatus(hint || ("已辨識：「" + q + "」"), false);
        applyQuery(q, { source: "voice", raw: raw, hint: hint });
      } else if (interim) {
        setStatus("聽緊：「" + interim.trim() + "」", false);
      }
    };
    r.onerror = function (ev) {
      var err = ev && ev.error ? ev.error : "";
      if (err === "language-not-supported" && speechLangIndex < SPEECH_LANGS.length - 1) {
        speechLangIndex += 1;
        try { r.stop(); } catch (e1) {}
        setTimeout(function () { startVoiceWithLang(SPEECH_LANGS[speechLangIndex]); }, 80);
        return;
      }
      listening = false;
      rec = null;
      if (err === "not-allowed" || err === "service-not-allowed") {
        setStatus("未授權麥克風。請喺瀏覽器設定允許，再用 https 打開呢頁，或直接打字搜尋。", true);
      } else if (err === "no-speech") {
        setStatus("聽唔到聲。請再撳「錄音」靠近咪講一次，或直接打字搜尋。", true);
      } else if (err === "audio-capture") {
        setStatus("搵唔到麥克風。請檢查裝置，或直接打字搜尋。", true);
      } else if (err === "network") {
        setStatus("語音識別暫時連唔到（瀏覽器識別可能需要網絡）。請稍後再試，或直接打字搜尋。", true);
      } else if (err === "aborted") {
        setStatus("", false);
      } else {
        setStatus("錄音失敗，請再試或直接打字搜尋。", true);
      }
      restoreStatusAndButtons();
    };
    r.onend = function () {
      listening = false;
      if (rec === r) rec = null;
      restoreStatusAndButtons();
    };
    try {
      listening = true;
      r.start();
      restoreStatusAndButtons();
    } catch (e) {
      listening = false;
      rec = null;
      setStatus("錄音啟動失敗。請用 Android 版 Chrome，或直接打字搜尋。", true);
      restoreStatusAndButtons();
    }
  }

  function toggleVoice(opts) {
    if (opts) sessionOpts = opts;
    if (listening) {
      stopVoice();
      setStatus("已停止錄音。", false);
      return;
    }
    var Ctor = speechCtor();
    if (!Ctor) {
      setStatus("呢部瀏覽器唔支援廣東話錄音。請用 Android 版 Chrome（https 頁面），或直接打字搜尋。", true);
      return;
    }
    if (!window.isSecureContext) {
      setStatus("要用錄音，請用 https 打開呢頁（例如工展會網頁），或直接打字搜尋。", true);
      return;
    }
    speechLangIndex = 0;
    startVoiceWithLang(SPEECH_LANGS[0]);
  }

  function ensureScanOverlay() {
    var el = $("findScanOverlay");
    if (el) return el;
    el = document.createElement("div");
    el.id = "findScanOverlay";
    el.className = "find-scan-overlay hidden";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "findScanTitle");
    el.innerHTML =
      '<div class="find-scan-sheet">' +
        '<h3 id="findScanTitle">掃條碼</h3>' +
        '<p class="find-scan-note">將條碼或 QR 放喺框內。而家未有盒上商品條碼（EAN）對照表，入機代號／產品 QR 可以中；盒上條碼可能掃唔中。</p>' +
        '<div id="findScanPreviewNative" class="find-scan-preview">' +
          '<video id="findScanVideo" playsinline muted autoplay></video>' +
        "</div>" +
        '<div id="findScanPreviewVendor" class="find-scan-preview hidden"></div>' +
        '<p id="findScanStatus" class="find-scan-status" role="status"></p>' +
        '<button type="button" class="find-scan-cancel" id="btnFindScanCancel">取消</button>' +
      "</div>";
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      if (e.target && e.target.id === "btnFindScanCancel") {
        e.preventDefault();
        stopScan();
      }
    });
    return el;
  }

  function setScanStatus(text) {
    var el = $("findScanStatus");
    if (el) el.textContent = text || "";
  }

  function stopTracks() {
    if (scanStream) {
      try {
        scanStream.getTracks().forEach(function (t) { t.stop(); });
      } catch (e) {}
      scanStream = null;
    }
    var video = $("findScanVideo");
    if (video) {
      try { video.pause(); } catch (e2) {}
      video.srcObject = null;
    }
  }

  function stopVendor(cb) {
    var done = typeof cb === "function" ? cb : function () {};
    if (!vendorScanner) { done(); return; }
    var s = vendorScanner;
    vendorScanner = null;
    try {
      s.stop().then(function () { done(); }).catch(function () { done(); });
    } catch (e) {
      done();
    }
  }

  function hideOverlay() {
    var el = $("findScanOverlay");
    if (el) el.classList.add("hidden");
    document.body.classList.remove("find-scan-open");
    var vendorBox = $("findScanPreviewVendor");
    if (vendorBox) vendorBox.innerHTML = "";
  }

  function stopScan() {
    scanRunning = false;
    if (scanRaf) {
      cancelAnimationFrame(scanRaf);
      scanRaf = 0;
    }
    scanDetector = null;
    stopTracks();
    stopVendor(function () { hideOverlay(); });
    hideOverlay();
  }

  function onScannedValue(raw) {
    if (!scanRunning) return;
    var value = String(raw || "").trim();
    if (!value) return;
    scanRunning = false;
    var list = sessionOpts && typeof sessionOpts.listTargets === "function" ? (sessionOpts.listTargets() || []) : [];
    var look = lookupBarcode(value);
    var hit = findScanHit(value, list);
    stopScan();
    if (look && look.type === "conflict") {
      var labels = (look.info && look.info.labels) || [];
      var hint = (look.info && look.info.hint) || "請用貨號手動處理。";
      var cartNote = sessionOpts && sessionOpts.addToCartOnScan
        ? "未有自動加入購物車，以免加錯貨。"
        : "未有自動對應該貨。";
      setStatus(
        "掃到條碼 " + look.ean + "，但對照表上同時寫咗：" + labels.join("；") + "。" + cartNote + hint,
        true
      );
      return;
    }
    if (hit) {
      var q = hit.code || hit.xCode || value;
      var name = hit.name || hit.label || q;
      if (sessionOpts && sessionOpts.addToCartOnScan && typeof sessionOpts.addToCart === "function") {
        var result = sessionOpts.addToCart(hit, value) || {};
        if (result.ok) {
          var qtyTxt = result.qty != null ? ("，現在 " + result.qty + " 件") : "";
          setStatus("已加入購物車：" + (result.name || name) + "（" + (result.code || q) + "）" + qtyTxt, false);
        } else if (result.reason === "redeem-limit") {
          setStatus("已掃到：" + name + "（" + q + "）。換購每款每張單限換 1 件，冇再加。", true);
        } else if (result.reason === "pick-opened") {
          setStatus("已掃到套裝：" + name + "（" + q + "）。請揀實際貨號。", false);
        } else {
          setStatus("已掃到：" + name + "（" + q + "），但未能加入購物車。請手動加 1 件。", true);
        }
        return;
      }
      setStatus("已掃到：" + name + "（" + q + "）", false);
      applyQuery(q, { source: "scan", raw: value, hit: hit });
      return;
    }
    if (look && look.type === "hit") {
      setStatus(
        "條碼 " + look.ean + " 對照到貨號 " + look.sku + "，但呢一頁名單搵唔到呢件貨。未有加入購物車。",
        true
      );
      return;
    }
    var missHint = sessionOpts && sessionOpts.addToCartOnScan ? "未有加入購物車。" : "未有篩選貨品。";
    setStatus(
      "掃到「" + value + "」，但搵唔到對應貨品。" + missHint + "請用名稱或入機代號搜尋。",
      true
    );
  }

  function tickNative() {
    if (!scanRunning || !scanDetector) return;
    var video = $("findScanVideo");
    if (!video || video.readyState < 2) {
      scanRaf = requestAnimationFrame(tickNative);
      return;
    }
    scanDetector.detect(video).then(function (codes) {
      if (!scanRunning) return;
      if (codes && codes.length && codes[0] && codes[0].rawValue) {
        onScannedValue(codes[0].rawValue);
        return;
      }
      scanRaf = requestAnimationFrame(tickNative);
    }).catch(function () {
      if (scanRunning) scanRaf = requestAnimationFrame(tickNative);
    });
  }

  function showNativePreview() {
    var n = $("findScanPreviewNative");
    var v = $("findScanPreviewVendor");
    if (n) n.classList.remove("hidden");
    if (v) v.classList.add("hidden");
  }

  function showVendorPreview() {
    var n = $("findScanPreviewNative");
    var v = $("findScanPreviewVendor");
    if (n) n.classList.add("hidden");
    if (v) v.classList.remove("hidden");
  }

  function makeDetector() {
    if (typeof BarcodeDetector === "undefined") return null;
    try {
      return new BarcodeDetector({ formats: SCAN_FORMATS });
    } catch (e) {
      try { return new BarcodeDetector(); } catch (e2) { return null; }
    }
  }

  function startNativeScan() {
    var detector = makeDetector();
    if (!detector || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return Promise.reject(new Error("no-native"));
    }
    showNativePreview();
    setScanStatus("開緊相機…");
    return navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: "environment" } }
    }).then(function (stream) {
      if (!scanRunning) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }
      scanStream = stream;
      scanDetector = detector;
      var video = $("findScanVideo");
      if (!video) throw new Error("no-video");
      video.srcObject = stream;
      var play = video.play();
      if (play && typeof play.then === "function") return play;
    }).then(function () {
      if (!scanRunning) return;
      setScanStatus("將條碼放喺框內");
      scanRaf = requestAnimationFrame(tickNative);
    });
  }

  function vendorFormats() {
    var F = window.Html5QrcodeSupportedFormats;
    if (!F) return undefined;
    return [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.QR_CODE];
  }

  function startVendorScan() {
    showVendorPreview();
    setScanStatus("開緊相機…");
    var box = $("findScanPreviewVendor");
    if (!box || !window.Html5Qrcode) return Promise.reject(new Error("no-vendor"));
    box.innerHTML = "";
    var scanner = new window.Html5Qrcode("findScanPreviewVendor");
    vendorScanner = scanner;
    var cfg = { fps: 8, aspectRatio: 0.75, formatsToSupport: vendorFormats() };
    return scanner.start(
      { facingMode: "environment" },
      cfg,
      function (text) { onScannedValue(text); },
      function () { /* tick, ignore */ }
    ).then(function () {
      if (!scanRunning) {
        stopVendor(function () {});
        return;
      }
      setScanStatus("將條碼放喺框內");
    });
  }

  function loadVendorScript() {
    return new Promise(function (resolve, reject) {
      if (window.Html5Qrcode) { resolve(); return; }
      if (vendorLoading) {
        var n = 0;
        var t = setInterval(function () {
          n += 1;
          if (window.Html5Qrcode) { clearInterval(t); resolve(); }
          else if (n > 80) { clearInterval(t); reject(new Error("vendor-timeout")); }
        }, 50);
        return;
      }
      vendorLoading = true;
      var s = document.createElement("script");
      s.src = VENDOR_SRC;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { vendorLoading = false; reject(new Error("vendor-load")); };
      document.head.appendChild(s);
    });
  }

  function camDeniedMessage(err) {
    var name = err && (err.name || err.message) ? String(err.name || err.message) : "";
    if (/NotAllowed|Permission|Denied/i.test(name)) {
      return "未授權相機。請喺瀏覽器設定允許相機，或直接打字／錄音搜尋。";
    }
    if (/NotFound|DevicesNotFound/i.test(name)) {
      return "搵唔到相機。請檢查鏡頭，或直接打字／錄音搜尋。";
    }
    if (/NotReadable|TrackStart|in use/i.test(name)) {
      return "相機開唔到（可能被其他程式佔用）。請關閉後再試，或直接打字／錄音搜尋。";
    }
    return "";
  }

  function startScan(opts) {
    if (opts) sessionOpts = opts;
    if (scanRunning) return;
    if (!window.isSecureContext) {
      setStatus("要用相機掃碼，請用 https 打開呢頁（例如工展會網頁），或直接打字／錄音搜尋。", true);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus("呢部瀏覽器唔支援相機掃碼。請用 Android 版 Chrome，或直接打字／錄音搜尋。", true);
      return;
    }
    ensureScanOverlay();
    var overlay = $("findScanOverlay");
    overlay.classList.remove("hidden");
    document.body.classList.add("find-scan-open");
    setScanStatus("開緊相機…");
    scanRunning = true;

    var nativeOk = typeof BarcodeDetector !== "undefined";
    var goVendor = function () {
      return loadVendorScript().then(function () { return startVendorScan(); });
    };

    var chain = nativeOk ? startNativeScan() : goVendor();
    chain.catch(function (err) {
      if (!scanRunning) return;
      var denied = camDeniedMessage(err);
      if (denied) {
        stopScan();
        setStatus(denied, true);
        return;
      }
      if (nativeOk) {
        stopTracks();
        return goVendor();
      }
      throw err;
    }).catch(function (err) {
      if (!scanRunning) return;
      var denied = camDeniedMessage(err);
      stopScan();
      setStatus(
        denied || "呢部瀏覽器暫時唔支援掃條碼。請用 Android 版 Chrome，或直接打字／錄音搜尋。",
        true
      );
    });
  }

  function bind(opts) {
    if (!opts) return;
    restoreStatusAndButtons(opts);
    var voice = opts.voiceBtnId ? $(opts.voiceBtnId) : null;
    if (voice) {
      voice.addEventListener("click", function (e) {
        e.preventDefault();
        toggleVoice(opts);
      });
    }
    var scan = opts.scanBtnId ? $(opts.scanBtnId) : null;
    if (scan) {
      scan.addEventListener("click", function (e) {
        e.preventDefault();
        startScan(opts);
      });
    }
    scrollToPending();
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (scanRunning) stopScan();
      if (listening) stopVoice();
    }
  });

  window.BPE_ProductFind = {
    compact: compact,
    normalizeSpokenQuery: normalizeSpokenQuery,
    recordMatches: recordMatches,
    findScanHit: findScanHit,
    lookupBarcode: lookupBarcode,
    bind: bind,
    isListening: function () { return listening; },
    stopVoice: function () { stopVoice(); },
    stopScan: stopScan
  };
})();
