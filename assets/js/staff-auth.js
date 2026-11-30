/* 職員名稱＋密碼登入：賣貨／補貨／睇存貨；帳號一覽只管理員可見（唔顯示密碼） */
(function () {
  "use strict";

  var STAFF_KEY = "zihua_bpe_staff_session_v1";
  var DEFAULT_ITER = 100000;

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function accounts() {
    var list = window.BPE_STAFF_ACCOUNTS;
    return Array.isArray(list) ? list : [];
  }

  function findAccount(id) {
    var want = String(id || "");
    for (var i = 0; i < accounts().length; i++) {
      if (accounts()[i].id === want) return accounts()[i];
    }
    return null;
  }

  function isGoogleAdmin() {
    var a = window.ZihuaAdminAuth;
    return !!(a && a.isLoggedIn && a.isLoggedIn());
  }

  function getStaff() {
    try {
      var raw = sessionStorage.getItem(STAFF_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.id || !o.label) return null;
      return {
        id: String(o.id),
        role: String(o.role || ""),
        label: String(o.label),
        at: o.at || ""
      };
    } catch (e) {
      return null;
    }
  }

  function setStaffSession(acc) {
    try {
      sessionStorage.setItem(
        STAFF_KEY,
        JSON.stringify({
          id: acc.id,
          role: acc.role,
          label: acc.label,
          at: new Date().toISOString()
        })
      );
    } catch (e) {
      /* private mode */
    }
  }

  function logoutStaff() {
    try {
      sessionStorage.removeItem(STAFF_KEY);
    } catch (e) {}
  }

  function isStaff() {
    return !!getStaff();
  }

  /* 完整管理員權限／UI：Google 已登入，且未切換到職員經手模式 */
  function isAdmin() {
    return isGoogleAdmin() && !isStaff();
  }

  function canOperate() {
    return isGoogleAdmin() || isStaff();
  }

  function hexToBytes(hex) {
    var s = String(hex || "");
    if (s.length % 2) return new Uint8Array(0);
    var out = new Uint8Array(s.length / 2);
    for (var i = 0; i < out.length; i++) {
      out[i] = parseInt(s.substr(i * 2, 2), 16);
    }
    return out;
  }

  function bytesToHex(buf) {
    var bytes = new Uint8Array(buf);
    var out = "";
    for (var i = 0; i < bytes.length; i++) {
      out += bytes[i].toString(16).padStart(2, "0");
    }
    return out;
  }

  function safeEqualHex(a, b) {
    var x = String(a || "").toLowerCase();
    var y = String(b || "").toLowerCase();
    if (x.length !== y.length) return false;
    var diff = 0;
    for (var i = 0; i < x.length; i++) {
      diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
    }
    return diff === 0;
  }

  function hashPassword(password, saltHex, iter) {
    if (!window.crypto || !crypto.subtle) {
      return Promise.reject(new Error("crypto"));
    }
    var iterations = Math.max(10000, Number(iter) || DEFAULT_ITER);
    var enc = new TextEncoder();
    return crypto.subtle
      .importKey("raw", enc.encode(String(password)), "PBKDF2", false, ["deriveBits"])
      .then(function (key) {
        return crypto.subtle.deriveBits(
          {
            name: "PBKDF2",
            hash: "SHA-256",
            salt: hexToBytes(saltHex),
            iterations: iterations
          },
          key,
          256
        );
      })
      .then(function (bits) {
        return bytesToHex(bits);
      });
  }

  function loginStaff(id, password) {
    var acc = findAccount(id);
    if (!acc) {
      return Promise.resolve({ ok: false, error: "請選擇職員編號。" });
    }
    var entered = String(password == null ? "" : password);
    if (!entered) {
      return Promise.resolve({ ok: false, error: "請輸入密碼。" });
    }
    if (!acc.salt || !acc.passHash) {
      return Promise.resolve({ ok: false, error: "呢個帳號未設定密碼，請聯絡管理員。" });
    }
    return hashPassword(entered, acc.salt, acc.iter)
      .then(function (hex) {
        if (!safeEqualHex(hex, acc.passHash)) {
          return { ok: false, error: "密碼不正確，請再試。" };
        }
        setStaffSession(acc);
        return { ok: true, staff: getStaff() };
      })
      .catch(function () {
        return { ok: false, error: "呢部裝置未能核對密碼，請用 HTTPS 嘅官方連結再試。" };
      });
  }

  function getPosLabel() {
    var n = 1;
    try {
      if (window.BPE_DimsumOrderUI && window.BPE_DimsumOrderUI.getPosStation) {
        n = window.BPE_DimsumOrderUI.getPosStation();
      } else {
        n = Math.floor(Number(localStorage.getItem("zihua_bpe_pos_station_v1")) || 1);
      }
    } catch (e) {
      n = 1;
    }
    if (n !== 1 && n !== 2) n = 1;
    return "POS" + n;
  }

  function refreshShell() {
    if (window.BPE_Shell && window.BPE_Shell.refreshAuth) {
      window.BPE_Shell.refreshAuth();
    } else if (window.BPE_Shell && window.BPE_Shell.refreshAdmin) {
      window.BPE_Shell.refreshAdmin();
    }
    if (window.BPE_DimsumOrderUI && window.BPE_DimsumOrderUI.render) {
      try { window.BPE_DimsumOrderUI.render(); } catch (e) {}
    }
    if (window.BPE_Roster && window.BPE_Roster.render) {
      try { window.BPE_Roster.render(); } catch (e2) {}
    }
  }

  function showStaffMsg(text, isError) {
    var msg = $("staffSwitchMsg");
    if (!msg) return;
    if (!text) {
      msg.classList.add("hidden");
      msg.textContent = "";
      return;
    }
    msg.textContent = text;
    msg.classList.remove("hidden");
    msg.classList.toggle("login-msg-error", !!isError);
  }

  function fillStaffSelect() {
    var sel = $("staffSwitchId");
    if (!sel) return;
    var cur = getStaff();
    var curId = cur ? cur.id : "";
    var opts = '<option value="">請選擇職員</option>';
    accounts().forEach(function (a) {
      opts +=
        '<option value="' + esc(a.id) + '"' +
        (a.id === curId ? " selected" : "") +
        ">" + esc(a.id) + " · " + esc(a.label) + "</option>";
    });
    sel.innerHTML = opts;
  }

  function openStaffSwitchModal() {
    var modal = $("staffSwitchModal");
    if (!modal) return;
    var title = $("staffSwitchTitle");
    if (title) title.textContent = "職員登入 · " + getPosLabel();
    fillStaffSelect();
    var pw = $("staffSwitchPassword") || $("staffSwitchPin");
    if (pw) pw.value = "";
    showStaffMsg("");
    modal.classList.remove("hidden");
    setTimeout(function () {
      var sel = $("staffSwitchId");
      if (sel) {
        try { sel.focus(); } catch (e) {}
      }
    }, 40);
  }

  function closeStaffSwitchModal() {
    var modal = $("staffSwitchModal");
    if (modal) modal.classList.add("hidden");
    var pw = $("staffSwitchPassword") || $("staffSwitchPin");
    if (pw) pw.value = "";
    showStaffMsg("");
  }

  function confirmStaffSwitch() {
    var sel = $("staffSwitchId");
    var pw = $("staffSwitchPassword") || $("staffSwitchPin");
    var id = sel ? sel.value : "";
    var passVal = pw ? pw.value : "";
    var confirmBtn = $("btnConfirmStaffSwitch");
    if (confirmBtn) confirmBtn.disabled = true;
    showStaffMsg("核對緊密碼…", false);
    loginStaff(id, passVal).then(function (result) {
      if (confirmBtn) confirmBtn.disabled = false;
      if (!result.ok) {
        showStaffMsg(result.error || "登入失敗", true);
        return;
      }
      closeStaffSwitchModal();
      refreshShell();
    });
  }

  function openAdminLoginFromStaff() {
    closeStaffSwitchModal();
    logoutStaff();
    refreshShell();
    if (isGoogleAdmin()) {
      refreshShell();
      return;
    }
    if (window.BPE_Shell && window.BPE_Shell.openAdminLogin) {
      window.BPE_Shell.openAdminLogin();
    } else if (window.BPE_Shell && window.BPE_Shell.openLogin) {
      window.BPE_Shell.openLogin();
    }
  }

  function ensureRosterDrawer() {
    var d = $("staffRosterDrawer");
    if (d) return d;
    d = document.createElement("div");
    d.id = "staffRosterDrawer";
    d.className = "drawer hidden";
    d.setAttribute("role", "dialog");
    d.setAttribute("aria-modal", "true");
    d.innerHTML =
      '<div class="drawer-panel">' +
        '<div class="drawer-head">' +
          "<h3>職員帳號一覽</h3>" +
          '<button type="button" class="btn-ghost" id="btnCloseStaffRoster">關閉</button>' +
        "</div>" +
        '<p class="muted staff-roster-note">只限管理員可見。呢度唔會顯示密碼。切換經手職員後唔會顯示呢份清單。</p>' +
        '<div id="staffRosterRoot"></div>' +
      "</div>";
    document.body.appendChild(d);
    return d;
  }

  function renderRoster() {
    if (!isAdmin()) return;
    ensureRosterDrawer();
    var root = $("staffRosterRoot");
    if (!root) return;
    var rows = accounts()
      .map(function (a) {
        return (
          "<tr>" +
            "<td><code>" + esc(a.id) + "</code></td>" +
            "<td>" + esc(a.label) + "</td>" +
            "<td>" + esc(a.role) + "</td>" +
          "</tr>"
        );
      })
      .join("");
    root.innerHTML =
      '<div class="stock-table-wrap">' +
        '<table class="stock-table staff-roster-table">' +
          "<thead><tr><th>登入名稱</th><th>顯示名</th><th>角色</th></tr></thead>" +
          "<tbody>" +
          (rows || '<tr><td colspan="3" class="muted">未有帳號</td></tr>') +
          "</tbody>" +
        "</table>" +
      "</div>";
  }

  function openStaffRoster() {
    if (!isAdmin()) {
      if (window.BPE_Shell && window.BPE_Shell.openAdminLogin) {
        window.BPE_Shell.openAdminLogin();
      }
      return;
    }
    var d = ensureRosterDrawer();
    d.classList.remove("hidden");
    renderRoster();
  }

  function closeStaffRoster() {
    var d = $("staffRosterDrawer");
    if (d) d.classList.add("hidden");
  }

  function operatorLabel() {
    var s = getStaff();
    if (s) return s.label;
    if (isGoogleAdmin()) {
      if (window.ZihuaAdminAuth && window.ZihuaAdminAuth.publicLabel) {
        return window.ZihuaAdminAuth.publicLabel();
      }
      return "管理員";
    }
    return "";
  }

  function bindOnce() {
    if (document._staffAuthBound) return;
    document._staffAuthBound = true;

    var confirmBtn = $("btnConfirmStaffSwitch");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", confirmStaffSwitch);
    }
    var cancelBtn = $("btnCancelStaffSwitch");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", closeStaffSwitchModal);
    }
    var adminLink = $("btnStaffAdminRelogin");
    if (adminLink) {
      adminLink.addEventListener("click", function (e) {
        e.preventDefault();
        openAdminLoginFromStaff();
      });
    }
    var pw = $("staffSwitchPassword") || $("staffSwitchPin");
    if (pw) {
      pw.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          confirmStaffSwitch();
        }
      });
    }
    document.addEventListener("click", function (e) {
      if (e.target && e.target.id === "btnCloseStaffRoster") {
        closeStaffRoster();
      }
    });
  }

  window.ZihuaStaffAuth = {
    getStaff: getStaff,
    isStaff: isStaff,
    isAdmin: isAdmin,
    isGoogleAdmin: isGoogleAdmin,
    canOperate: canOperate,
    loginStaff: loginStaff,
    logoutStaff: logoutStaff,
    openStaffSwitchModal: openStaffSwitchModal,
    closeStaffSwitchModal: closeStaffSwitchModal,
    openStaffRoster: openStaffRoster,
    closeStaffRoster: closeStaffRoster,
    openAdminLoginFromStaff: openAdminLoginFromStaff,
    operatorLabel: operatorLabel,
    accounts: accounts
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindOnce);
  } else {
    bindOnce();
  }
})();
