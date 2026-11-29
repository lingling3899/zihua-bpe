/* 閒置自動登出：10 分鐘無滑鼠／鍵盤／觸控則登出；倒數 1 分鐘用粵語提示可延期。
 * 只清登入狀態，保留購物車、存貨、訂單。結算浮層展開期間唔會無警告突然登出。 */
(function () {
  "use strict";

  var IDLE_MS = 10 * 60 * 1000;
  var WARN_LEAD_MS = 60 * 1000;
  var TICK_MS = 1000;
  var TOAST_MS = 5000;

  var lastActivity = Date.now();
  var warnVisible = false;
  var tickTimer = null;
  var toastTimer = null;
  var spokenForCycle = false;

  function $(id) {
    return document.getElementById(id);
  }

  function isAdminLoggedIn() {
    var a = window.ZihuaAdminAuth;
    return !!(a && a.isLoggedIn && a.isLoggedIn());
  }

  function isStaffLoggedIn() {
    var s = window.ZihuaStaffAuth;
    return !!(s && s.isStaff && s.isStaff());
  }

  function isLoggedIn() {
    return isAdminLoggedIn() || isStaffLoggedIn();
  }

  function isCheckoutOpen() {
    var el = $("pcFloat");
    return !!(el && el.classList.contains("is-open"));
  }

  function stopSpeech() {
    try {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    } catch (e) {}
  }

  function speakWarn() {
    if (spokenForCycle) return;
    spokenForCycle = true;
    try {
      if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance === "undefined") return;
      var u = new SpeechSynthesisUtterance(
        "已閒置一段時間，再過一分鐘會自動登出。請撳延期，或者繼續操作。"
      );
      u.lang = "zh-HK";
      u.rate = 1;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function ensureWarnModal() {
    var existing = $("idleLogoutBackdrop");
    if (existing) return existing;
    var wrap = document.createElement("div");
    wrap.id = "idleLogoutBackdrop";
    wrap.className = "idle-logout-backdrop hidden";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-labelledby", "idleLogoutTitle");
    wrap.innerHTML =
      '<div class="idle-logout-modal">' +
        '<h3 id="idleLogoutTitle">即將因閒置登出</h3>' +
        '<p id="idleLogoutMsg">已有一段時間冇操作。再過 1 分鐘會自動登出管理員或職員，購物車、存貨同訂單會保留。</p>' +
        '<div class="btn-row">' +
          '<button type="button" class="primary" id="btnIdleExtend">延期 10 分鐘</button>' +
        "</div>" +
      "</div>";
    document.body.appendChild(wrap);
    var btn = $("btnIdleExtend");
    if (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        extendSession();
      });
    }
    return wrap;
  }

  function setWarnMessage(checkoutHold) {
    var msg = $("idleLogoutMsg");
    if (!msg) return;
    if (checkoutHold) {
      msg.textContent =
        "已有一段時間冇操作。而家結算浮層開緊，唔會突然登出；請先完成或收起結算。完成後若仍逾時就會登出。你亦可以撳延期。";
    } else {
      msg.textContent =
        "已有一段時間冇操作。再過 1 分鐘會自動登出管理員或職員，購物車、存貨同訂單會保留。";
    }
  }

  function showWarn(checkoutHold) {
    var wrap = ensureWarnModal();
    setWarnMessage(checkoutHold);
    wrap.classList.remove("hidden");
    warnVisible = true;
    speakWarn();
    var btn = $("btnIdleExtend");
    if (btn) {
      try { btn.focus(); } catch (e) {}
    }
  }

  function hideWarn() {
    var wrap = $("idleLogoutBackdrop");
    if (wrap) wrap.classList.add("hidden");
    warnVisible = false;
    stopSpeech();
  }

  function showToast(text) {
    var el = $("idleLogoutToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "idleLogoutToast";
      el.className = "idle-logout-toast hidden";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.add("hidden");
    }, TOAST_MS);
  }

  function closeStaffChrome() {
    if (window.ZihuaStaffAuth && window.ZihuaStaffAuth.closeStaffRoster) {
      try { window.ZihuaStaffAuth.closeStaffRoster(); } catch (e) {}
    }
    if (window.ZihuaStaffAuth && window.ZihuaStaffAuth.closeStaffSwitchModal) {
      try { window.ZihuaStaffAuth.closeStaffSwitchModal(); } catch (e2) {}
    }
    var dd = $("loginDropdown");
    if (dd) dd.classList.add("hidden");
    var loginBtn = $("headerLoginBtn");
    if (loginBtn) loginBtn.setAttribute("aria-expanded", "false");
  }

  function refreshAfterLogout() {
    closeStaffChrome();
    if (window.BPE_Shell && window.BPE_Shell.refreshAuth) {
      try { window.BPE_Shell.refreshAuth(); } catch (e) {}
    } else if (window.BPE_Shell && window.BPE_Shell.refreshAdmin) {
      try { window.BPE_Shell.refreshAdmin(); } catch (e2) {}
    }
    if (window.BPE_DimsumOrderUI && window.BPE_DimsumOrderUI.render) {
      try { window.BPE_DimsumOrderUI.render(); } catch (e3) {}
    }
    if (window.BPE_Roster && window.BPE_Roster.render) {
      try { window.BPE_Roster.render(); } catch (e4) {}
    }
  }

  function logoutIdle() {
    if (!isLoggedIn()) {
      hideWarn();
      return;
    }
    if (isCheckoutOpen()) {
      showWarn(true);
      return;
    }
    if (window.ZihuaStaffAuth && window.ZihuaStaffAuth.logoutStaff) {
      try { window.ZihuaStaffAuth.logoutStaff(); } catch (e) {}
    }
    if (window.ZihuaAdminAuth && window.ZihuaAdminAuth.logout) {
      try { window.ZihuaAdminAuth.logout(); } catch (e2) {}
    }
    hideWarn();
    spokenForCycle = false;
    refreshAfterLogout();
    showToast("因閒置已登出。購物車、存貨同訂單仍保留。");
  }

  function extendSession() {
    lastActivity = Date.now();
    spokenForCycle = false;
    hideWarn();
  }

  function markActivity() {
    if (!isLoggedIn()) return;
    lastActivity = Date.now();
    spokenForCycle = false;
    if (warnVisible) hideWarn();
  }

  function tick() {
    if (!isLoggedIn()) {
      if (warnVisible) hideWarn();
      return;
    }
    var idleFor = Date.now() - lastActivity;
    if (idleFor >= IDLE_MS) {
      logoutIdle();
      return;
    }
    if (idleFor >= IDLE_MS - WARN_LEAD_MS) {
      if (!warnVisible) showWarn(isCheckoutOpen());
      else if (isCheckoutOpen()) setWarnMessage(true);
    }
  }

  function start() {
    if (tickTimer) return;
    lastActivity = Date.now();
    tickTimer = setInterval(tick, TICK_MS);
    var evs = ["mousedown", "mousemove", "keydown", "touchstart", "pointerdown", "wheel", "scroll"];
    evs.forEach(function (ev) {
      document.addEventListener(ev, markActivity, { capture: true, passive: true });
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") tick();
    });
  }

  window.ZihuaIdleLogout = {
    extend: extendSession,
    markActivity: markActivity
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
