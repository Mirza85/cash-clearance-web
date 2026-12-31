/**
 * Cash Clearance & Dana Sharing — Main Frontend Controller
 * Vanilla JavaScript + Tailwind CSS + ExcelJS
 */
(function () {
  "use strict";

  const CFG = window.APP_CONFIG;
  const MONTHS_ID = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const ADMIN_SESSION_KEY = "cash_clearance_admin_pin_v1";

  // ==================== STATE ====================
  const state = {
    activeNav: "dashboard",
    activeDashTab: "divisi",
    selectedPeriod: getCurrentMonthStr(),
    dashboardData: null,
    role: "member",
    adminPin: "",
    compressedNotas: [],
    editKeepFileIds: [],
    editNewNotas: [],
    pendingDeleteTxId: "",
    deferredInstallPrompt: null,
    isLoadingDashboard: false,
    isSubmitting: false,
    isExporting: false
  };

  // ==================== HELPERS ====================
  function isLiveMode() {
    return Boolean(CFG.APPS_SCRIPT_URL && CFG.APPS_SCRIPT_URL.trim().length > 0);
  }

  function getCurrentMonthStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function getTodayDateStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function formatRupiah(amount) {
    const num = Number(amount || 0);
    const sign = num < 0 ? "-" : "";
    return `${sign}Rp ${Math.abs(Math.round(num)).toLocaleString("id-ID")}`;
  }

  function parseNominalDigits(str) {
    const digits = String(str || "").replace(/[^\d]/g, "");
    return digits ? parseInt(digits, 10) : 0;
  }

  function formatTanggalIndo(dateStr) {
    if (!dateStr) return "-";
    const parts = String(dateStr).slice(0, 10).split("-");
    if (parts.length !== 3) return dateStr;
    const [y, m, d] = parts;
    const mIdx = parseInt(m, 10) - 1;
    return `${d} ${MONTHS_ID[mIdx] ? MONTHS_ID[mIdx].slice(0, 3) : m} ${y}`;
  }

  function getPeriodLabelParts(ym) {
    const [y, m] = String(ym || getCurrentMonthStr()).split("-");
    const idx = Math.max(0, Math.min(11, parseInt(m, 10) - 1));
    return { year: y, monthNum: m, monthName: MONTHS_ID[idx] || m };
  }

  function escapeHtml(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCategoryBadgeClass(kategori) {
    const map = {
      Gizidat: "bg-emerald-100 text-emerald-800 border-emerald-200",
      Zymuno: "bg-blue-100 text-blue-800 border-blue-200",
      Admin: "bg-violet-100 text-violet-800 border-violet-200",
      CS: "bg-cyan-100 text-cyan-800 border-cyan-200",
      Leader: "bg-amber-100 text-amber-800 border-amber-200",
      "Dana Cadangan": "bg-slate-200 text-slate-800 border-slate-300"
    };
    return map[kategori] || "bg-slate-100 text-slate-700 border-slate-200";
  }

  function getDivisiAccent(color) {
    const map = {
      emerald: { bar: "bg-emerald-500", text: "text-emerald-700", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      blue: { bar: "bg-blue-500", text: "text-blue-700", badge: "bg-blue-50 text-blue-700 border-blue-200" },
      violet: { bar: "bg-violet-500", text: "text-violet-700", badge: "bg-violet-50 text-violet-700 border-violet-200" },
      cyan: { bar: "bg-cyan-500", text: "text-cyan-700", badge: "bg-cyan-50 text-cyan-700 border-cyan-200" },
      amber: { bar: "bg-amber-500", text: "text-amber-700", badge: "bg-amber-50 text-amber-700 border-amber-200" },
      slate: { bar: "bg-slate-600", text: "text-slate-700", badge: "bg-slate-100 text-slate-700 border-slate-200" }
    };
    return map[color] || map.slate;
  }

  // ==================== TOAST NOTIFICATIONS ====================
  function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");

    const styles = {
      success: "bg-slate-900 text-white border-emerald-500",
      error: "bg-rose-950 text-white border-rose-500",
      info: "bg-blue-950 text-white border-blue-400"
    };
    const iconColor = type === "error" ? "text-rose-400" : type === "info" ? "text-blue-400" : "text-emerald-400";

    toast.className = `pointer-events-auto animate-toast flex items-start gap-3 px-4 py-3 rounded-xl border-l-4 shadow-xl text-xs sm:text-sm font-medium ${styles[type] || styles.success}`;
    toast.innerHTML = `
      <svg class="w-5 h-5 shrink-0 mt-0.5 ${iconColor}" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        ${
          type === "error"
            ? '<path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>'
            : '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>'
        }
      </svg>
      <div class="flex-1 leading-snug">${escapeHtml(message)}</div>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 4200);
  }

  // ==================== API CLIENT (LIVE & MOCK) ====================
  async function apiGet(action, params = {}) {
    if (!isLiveMode()) {
      if (action === "getDashboard") return window.MockAPI.getDashboard(params.bulan);
      if (action === "getExportData") return window.MockAPI.getExportData(params.bulan);
      throw new Error(`Aksi mock tidak dikenal: ${action}`);
    }

    const url = new URL(CFG.APPS_SCRIPT_URL.trim());
    url.searchParams.set("action", action);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    });

    const res = await fetch(url.toString(), { method: "GET" });
    if (!res.ok) throw new Error(`HTTP ${res.status} saat memanggil ${action}`);
    const data = await res.json();
    if (data.status === "error") throw new Error(data.message || "Terjadi kesalahan di server Apps Script");
    return data;
  }

  async function apiPost(action, payload = {}) {
    if (!isLiveMode()) {
      if (action === "addTransaction") return window.MockAPI.addTransaction(payload);
      if (action === "backupExcel") return window.MockAPI.backupExcel(payload);
      if (action === "verifyAdmin") return window.MockAPI.verifyAdmin(payload);
      if (action === "changeAdminPin") return window.MockAPI.changeAdminPin(payload);
      if (action === "updateTransaction") return window.MockAPI.updateTransaction(payload);
      if (action === "deleteTransaction") return window.MockAPI.deleteTransaction(payload);
      if (action === "saveBudget") return window.MockAPI.saveBudget(payload);
      throw new Error(`Aksi mock tidak dikenal: ${action}`);
    }

    // Gunakan Content-Type: text/plain;charset=utf-8 agar tidak memicu CORS preflight OPTIONS di Apps Script
    const res = await fetch(CFG.APPS_SCRIPT_URL.trim(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, ...payload })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} saat mengirim ${action}`);
    const data = await res.json();
    if (data.status === "error") throw new Error(data.message || "Gagal memproses permintaan di Apps Script");
    return data;
  }

  // ==================== ROLE MANAGEMENT (ADMIN vs MEMBER) ====================
  function isAdmin() {
    return state.role === "admin" && Boolean(state.adminPin);
  }

  function applyRoleUI() {
    const admin = isAdmin();

    document.querySelectorAll("[data-admin-only='true']").forEach((el) => {
      el.classList.toggle("hidden", !admin);
    });

    const mobileNav = document.getElementById("mobile-bottom-nav");
    if (mobileNav) {
      mobileNav.classList.toggle("grid-cols-3", admin);
      mobileNav.classList.toggle("grid-cols-2", !admin);
    }

    const sidebarBadge = document.getElementById("sidebar-role-badge");
    const sidebarBtn = document.getElementById("btn-role-toggle-sidebar");
    const headerBtn = document.getElementById("btn-role-toggle-header");
    const headerText = document.getElementById("header-role-text");

    if (admin) {
      sidebarBadge.textContent = "Admin";
      sidebarBadge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30";
      sidebarBtn.innerHTML = `
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
        <span>Keluar Mode Admin</span>
      `;
      sidebarBtn.className = "w-full py-2 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors";
      headerBtn.className = "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors";
      headerText.textContent = "Admin (Keluar)";
    } else {
      sidebarBadge.textContent = "Member";
      sidebarBadge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-400/30";
      sidebarBtn.innerHTML = `
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
        <span>Masuk Mode Admin</span>
      `;
      sidebarBtn.className = "w-full py-2 px-3 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors";
      headerBtn.className = "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300 transition-colors";
      headerText.textContent = "Member";
    }

    if (!admin && state.activeNav === "export") {
      switchView("dashboard");
    }

    if (state.dashboardData) {
      renderTransactionTable(state.dashboardData.transactions || []);
    }
  }

  function openAdminLoginModal() {
    document.getElementById("input-admin-pin").value = "";
    const modal = document.getElementById("modal-admin-login");
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    setTimeout(() => document.getElementById("input-admin-pin").focus(), 50);
  }

  function closeAdminLoginModal() {
    const modal = document.getElementById("modal-admin-login");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  function handleRoleToggleClick() {
    if (isAdmin()) {
      state.role = "member";
      state.adminPin = "";
      try { sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch (_) {}
      applyRoleUI();
      showToast("Beralih ke Mode Member.", "info");
    } else {
      openAdminLoginModal();
    }
  }

  async function handleAdminLoginSubmit(e) {
    e.preventDefault();
    const pin = document.getElementById("input-admin-pin").value;
    if (!pin) return;
    const btn = document.getElementById("btn-submit-admin-login");
    btn.disabled = true;
    btn.textContent = "Memverifikasi...";
    try {
      await apiPost("verifyAdmin", { pin });
      state.role = "admin";
      state.adminPin = pin;
      try { sessionStorage.setItem(ADMIN_SESSION_KEY, pin); } catch (_) {}
      closeAdminLoginModal();
      applyRoleUI();
      showToast("Berhasil masuk sebagai Admin! Semua fitur terbuka.", "success");
    } catch (err) {
      showToast(err.message || "PIN Admin salah.", "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Verifikasi & Masuk Admin";
    }
  }

  function openChangePinModal() {
    if (!isAdmin()) {
      openAdminLoginModal();
      return;
    }
    document.getElementById("form-change-pin").reset();
    const modal = document.getElementById("modal-change-pin");
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    setTimeout(() => document.getElementById("input-current-pin").focus(), 50);
  }

  function closeChangePinModal() {
    const modal = document.getElementById("modal-change-pin");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  async function handleChangePinSubmit(e) {
    e.preventDefault();
    if (!isAdmin()) return;

    const currentPin = document.getElementById("input-current-pin").value;
    const newPin = document.getElementById("input-new-pin").value.trim();
    const confirmPin = document.getElementById("input-confirm-pin").value.trim();

    if (newPin.length < 4) {
      showToast("PIN baru minimal 4 karakter.", "error");
      return;
    }
    if (newPin !== confirmPin) {
      showToast("Konfirmasi PIN baru tidak cocok.", "error");
      return;
    }

    const btn = document.getElementById("btn-submit-change-pin");
    btn.disabled = true;
    btn.textContent = "Menyimpan...";

    try {
      const res = await apiPost("changeAdminPin", { currentPin, newPin });
      state.adminPin = newPin;
      try { sessionStorage.setItem(ADMIN_SESSION_KEY, newPin); } catch (_) {}
      closeChangePinModal();
      showToast(res.message || "PIN Admin berhasil diganti!", "success");
    } catch (err) {
      showToast(err.message || "Gagal mengganti PIN Admin.", "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Simpan PIN Baru";
    }
  }

  // ==================== CONNECTION BADGE ====================
  function updateModeIndicator() {
    const live = isLiveMode();
    const dot = document.getElementById("sidebar-status-dot");
    const title = document.getElementById("sidebar-status-title");
    const desc = document.getElementById("sidebar-status-desc");
    const badge = document.getElementById("header-mode-badge");

    if (live) {
      dot.className = "w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse";
      title.textContent = "Terhubung Apps Script";
      desc.textContent = "Data tersinkronisasi langsung dengan Google Sheets & Drive.";
      badge.className = "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200";
      badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Live Drive';
    } else {
      dot.className = "w-2.5 h-2.5 rounded-full bg-amber-400";
      title.textContent = "Mode Demo Lokal";
      desc.innerHTML = 'Data disimpan di browser. Isi <code class="text-emerald-400">config.js</code> untuk koneksi Drive.';
      badge.className = "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200";
      badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Demo Lokal';
    }
  }

  // ==================== NAVIGATION ====================
  function switchView(navKey) {
    if (navKey === "export" && !isAdmin()) {
      showToast("Menu Download Excel hanya untuk Admin. Silakan masuk Mode Admin.", "error");
      openAdminLoginModal();
      return;
    }
    state.activeNav = navKey;

    const views = {
      dashboard: document.getElementById("view-dashboard"),
      input: document.getElementById("view-input"),
      export: document.getElementById("view-export")
    };
    const meta = {
      dashboard: ["Info Dana & Dashboard", "Pantau pemakaian jatah dana bulanan per divisi dan PJ"],
      input: ["Input Pengajuan Baru", "Catat pengeluaran baru beserta foto struk terkompresi"],
      export: ["Download Laporan Excel", "Generate laporan template FM Cash Clearance & backup ke Drive"]
    };

    Object.entries(views).forEach(([k, el]) => {
      el.classList.toggle("hidden", k !== navKey);
    });

    document.getElementById("page-title").textContent = meta[navKey][0];
    document.getElementById("page-subtitle").textContent = meta[navKey][1];

    // Desktop sidebar buttons
    document.querySelectorAll(".nav-btn-desktop").forEach((btn) => {
      const active = btn.dataset.nav === navKey;
      btn.className = active
        ? "nav-btn-desktop w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all bg-emerald-600 text-white shadow-lg shadow-emerald-600/25"
        : "nav-btn-desktop w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all text-slate-300 hover:bg-slate-800 hover:text-white";
    });

    // Mobile bottom bar buttons
    document.querySelectorAll(".nav-btn-mobile").forEach((btn) => {
      const active = btn.dataset.nav === navKey;
      btn.className = active
        ? "nav-btn-mobile flex flex-col items-center justify-center py-2.5 text-[11px] font-bold text-emerald-600 border-t-2 border-emerald-600 bg-emerald-50/50"
        : "nav-btn-mobile flex flex-col items-center justify-center py-2.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800";
    });

    if (navKey === "export") {
      syncExportPeriodUI();
      refreshExportSummary();
    }
  }

  function switchDashTab(tabKey) {
    state.activeDashTab = tabKey;
    document.getElementById("tab-panel-divisi").classList.toggle("hidden", tabKey !== "divisi");
    document.getElementById("tab-panel-pj").classList.toggle("hidden", tabKey !== "pj");

    document.querySelectorAll(".dash-tab-btn").forEach((btn) => {
      const active = btn.dataset.dashtab === tabKey;
      btn.className = active
        ? "dash-tab-btn px-4 py-2.5 text-sm font-bold rounded-t-xl border-b-2 border-emerald-600 text-emerald-700 bg-white"
        : "dash-tab-btn px-4 py-2.5 text-sm font-bold rounded-t-xl border-b-2 border-transparent text-slate-500 hover:text-slate-800";
    });
  }

  // ==================== DASHBOARD LOGIC ====================
  function populatePeriodDropdowns(availableMonths = []) {
    const cur = getCurrentMonthStr();
    const monthsSet = new Set([cur, state.selectedPeriod, ...availableMonths]);
    const sorted = Array.from(monthsSet).filter(Boolean).sort().reverse();

    [
      document.getElementById("dashboard-period-select"),
      document.getElementById("export-period-select")
    ].forEach((sel) => {
      sel.innerHTML = sorted
        .map((ym) => {
          const { monthName, year } = getPeriodLabelParts(ym);
          return `<option value="${ym}">${ym} (${monthName} ${year})</option>`;
        })
        .join("");
      sel.value = state.selectedPeriod;
    });

    document.getElementById("dashboard-period-custom").value = state.selectedPeriod;
    document.getElementById("export-period-custom").value = state.selectedPeriod;
  }

  async function loadDashboard(period = state.selectedPeriod) {
    if (state.isLoadingDashboard) return;
    state.isLoadingDashboard = true;
    state.selectedPeriod = period;

    try {
      const data = await apiGet("getDashboard", { bulan: period });
      state.dashboardData = data;
      populatePeriodDropdowns(data.availableMonths || []);
      renderDashboard(data);
      if (state.activeNav === "export") {
        refreshExportSummary();
      }
    } catch (err) {
      console.error(err);
      showToast(`Gagal memuat dashboard: ${err.message}`, "error");
    } finally {
      state.isLoadingDashboard = false;
    }
  }

  function renderDashboard(data) {
    const { summary, byDivisi, byPJ, transactions } = data;

    // 1. Summary Cards
    document.getElementById("card-total-jatah").textContent = formatRupiah(summary.totalJatah);
    document.getElementById("card-total-terpakai").textContent = formatRupiah(summary.totalTerpakai);
    const sisaEl = document.getElementById("card-sisa-dana");
    sisaEl.textContent = formatRupiah(summary.sisaDana);
    sisaEl.className = `text-2xl font-extrabold ${summary.sisaDana < 0 ? "text-rose-600" : "text-emerald-600"}`;
    document.getElementById("card-tx-count").textContent = `${transactions.length} transaksi tercatat`;

    // 2. Progress Bar
    const pct = Math.max(0, Number(summary.persentasePemakaian || 0));
    const cappedPct = Math.min(100, pct);
    const barEl = document.getElementById("progress-bar");
    const lblEl = document.getElementById("progress-label");
    barEl.style.width = `${cappedPct}%`;
    lblEl.textContent = `${pct}%`;

    let barColor = "bg-emerald-500";
    let lblColor = "text-emerald-600";
    if (pct >= 95) {
      barColor = "bg-rose-500";
      lblColor = "text-rose-600";
    } else if (pct >= 75) {
      barColor = "bg-amber-500";
      lblColor = "text-amber-600";
    }
    barEl.className = `h-full rounded-full transition-all duration-500 ${barColor}`;
    lblEl.className = `text-sm font-extrabold ${lblColor}`;

    // 3. Tab 1: Pembagian By Produk / Divisi (Cards + Table)
    const divisiGrid = document.getElementById("divisi-cards-grid");
    const divisiTbody = document.getElementById("divisi-table-body");

    divisiGrid.innerHTML = byDivisi
      .map((d) => {
        const accent = getDivisiAccent(d.color);
        const pctDiv = d.jatah > 0 ? Math.round((d.terpakai / d.jatah) * 100) : (d.terpakai > 0 ? 100 : 0);
        const sisaNeg = d.sisa < 0;
        return `
          <div class="rounded-2xl border border-slate-200 p-4 bg-white hover:shadow-md transition-shadow">
            <div class="flex items-start justify-between gap-2 mb-3">
              <div>
                <h4 class="font-bold text-slate-900 text-sm">${escapeHtml(d.kategori)}</h4>
                <p class="text-[11px] text-slate-500">${escapeHtml(d.subtitle || "")}</p>
              </div>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold border ${accent.badge}">${pctDiv}%</span>
            </div>
            <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-3">
              <div class="h-full rounded-full ${sisaNeg ? "bg-rose-500" : accent.bar}" style="width: ${Math.min(100, Math.max(0, pctDiv))}%"></div>
            </div>
            <div class="grid grid-cols-3 gap-2 text-xs">
              <div>
                <span class="text-slate-400 block text-[10px]">Jatah</span>
                <span class="font-bold text-slate-700">${formatRupiah(d.jatah)}</span>
              </div>
              <div>
                <span class="text-slate-400 block text-[10px]">Terpakai</span>
                <span class="font-bold text-slate-900">${formatRupiah(d.terpakai)}</span>
              </div>
              <div>
                <span class="text-slate-400 block text-[10px]">Sisa</span>
                <span class="font-bold ${sisaNeg ? "text-rose-600" : "text-emerald-600"}">${formatRupiah(d.sisa)}</span>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    divisiTbody.innerHTML = byDivisi
      .map((d) => {
        const pctDiv = d.jatah > 0 ? ((d.terpakai / d.jatah) * 100).toFixed(1) : "0.0";
        return `
          <tr class="hover:bg-slate-50/80">
            <td class="px-4 py-3">
              <div class="font-bold text-slate-800">${escapeHtml(d.kategori)}</div>
              <div class="text-[11px] text-slate-400">${escapeHtml(d.subtitle || "")} (${d.jumlahTransaksi} trx)</div>
            </td>
            <td class="px-4 py-3 text-right font-medium text-slate-600">${formatRupiah(d.jatah)}</td>
            <td class="px-4 py-3 text-right font-bold text-slate-900">${formatRupiah(d.terpakai)}</td>
            <td class="px-4 py-3 text-right font-bold ${d.sisa < 0 ? "text-rose-600" : "text-emerald-600"}">${formatRupiah(d.sisa)}</td>
            <td class="px-4 py-3 text-right">
              <span class="inline-block px-2 py-0.5 rounded-md text-xs font-bold bg-slate-100 text-slate-700">${pctDiv}%</span>
            </td>
          </tr>
        `;
      })
      .join("");

    // 4. Tab 2: Pembagian By Orang / Leader
    const pjGrid = document.getElementById("pj-cards-grid");
    pjGrid.innerHTML = byPJ
      .map((p) => {
        const initial = escapeHtml(p.pj.slice(0, 1).toUpperCase());
        return `
          <div class="rounded-2xl border border-slate-200 p-4 bg-white hover:shadow-md transition-shadow flex items-center gap-4">
            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-700 text-white font-extrabold text-lg flex items-center justify-center shrink-0 shadow">
              ${initial}
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2">
                <h4 class="font-bold text-slate-900 text-sm truncate">${escapeHtml(p.pj)}</h4>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCategoryBadgeClass(p.defaultCategory)}">${escapeHtml(p.defaultCategory)}</span>
              </div>
              <p class="text-[11px] text-slate-400 mb-2">${escapeHtml(p.role || "")}</p>
              <div class="flex items-baseline justify-between">
                <span class="text-base font-extrabold text-slate-900">${formatRupiah(p.totalPengeluaran)}</span>
                <span class="text-xs font-semibold text-blue-600">${p.jumlahTransaksi} transaksi</span>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    // 5. Tabel Transaksi
    renderTransactionTable(transactions);
  }

  function getTxFileIds(tx) {
    if (!tx) return [];
    if (Array.isArray(tx.fileIds) && tx.fileIds.length > 0) return tx.fileIds;
    return String(tx.fileIdNota || "")
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function getTxLinks(tx) {
    if (!tx) return [];
    if (Array.isArray(tx.links) && tx.links.length > 0) return tx.links;
    return String(tx.linkNota || "")
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function renderTransactionTable(transactions) {
    const tbody = document.getElementById("tx-table-body");
    const tfoot = document.getElementById("tx-table-footer");
    const keyword = (document.getElementById("tx-search-input").value || "").trim().toLowerCase();
    const filterKategori = document.getElementById("tx-filter-kategori").value || "";
    const filterPj = document.getElementById("tx-filter-pj").value || "";
    const filterTanggal = document.getElementById("tx-filter-tanggal").value || "";

    const hasActiveFilter = Boolean(keyword || filterKategori || filterPj || filterTanggal);
    document.getElementById("btn-reset-tx-filter").classList.toggle("hidden", !hasActiveFilter);

    const filtered = transactions.filter((t) => {
      if (filterKategori && String(t.kategori || "") !== filterKategori) return false;
      if (filterPj && String(t.pj || "") !== filterPj) return false;
      if (filterTanggal && String(t.tanggal || "").slice(0, 10) !== filterTanggal) return false;
      if (keyword) {
        const matchKeyword =
          String(t.keterangan || "").toLowerCase().includes(keyword) ||
          String(t.pj || "").toLowerCase().includes(keyword) ||
          String(t.kategori || "").toLowerCase().includes(keyword);
        if (!matchKeyword) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="px-4 py-10 text-center text-slate-400 text-sm">
            Belum ada transaksi untuk periode / filter ini.
          </td>
        </tr>
      `;
      tfoot.innerHTML = `
        <tr>
          <td colspan="4" class="px-4 py-3 text-slate-300">Total (0 transaksi)</td>
          <td class="px-4 py-3 text-center text-slate-300">0</td>
          <td class="px-4 py-3 text-right text-emerald-400">Rp 0</td>
          <td class="px-4 py-3"></td>
        </tr>
      `;
      return;
    }

    let totalOrang = 0;
    let totalNominal = 0;
    filtered.forEach((t) => {
      totalOrang += Number(t.jumlahOrang || 1);
      totalNominal += Number(t.nominal || 0);
    });

    const admin = isAdmin();
    tbody.innerHTML = filtered
      .map((t) => {
        const notaCount = getTxFileIds(t).length;
        const notaLabel = notaCount > 1 ? `Nota (${notaCount})` : "Nota";
        return `
        <tr class="hover:bg-slate-50/90 transition-colors">
          <td class="px-4 py-3 whitespace-nowrap text-xs font-semibold text-slate-600">${escapeHtml(formatTanggalIndo(t.tanggal))}</td>
          <td class="px-4 py-3 text-slate-800 font-medium max-w-xs">${escapeHtml(t.keterangan)}</td>
          <td class="px-4 py-3 whitespace-nowrap font-bold text-slate-800">${escapeHtml(t.pj)}</td>
          <td class="px-4 py-3 whitespace-nowrap">
            <span class="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getCategoryBadgeClass(t.kategori)}">${escapeHtml(t.kategori)}</span>
          </td>
          <td class="px-4 py-3 text-center font-semibold text-slate-700">${Number(t.jumlahOrang || 1)}</td>
          <td class="px-4 py-3 text-right whitespace-nowrap font-extrabold text-slate-900">${formatRupiah(t.nominal)}</td>
          <td class="px-4 py-3 text-center whitespace-nowrap">
            <div class="inline-flex items-center justify-center gap-1.5">
              <button type="button" data-tx-id="${escapeHtml(t.id)}" class="btn-lihat-nota inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                ${notaLabel}
              </button>
              ${
                admin
                  ? `
                <button type="button" data-tx-id="${escapeHtml(t.id)}" title="Edit Transaksi" class="btn-edit-tx inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 transition-colors">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Edit
                </button>
                <button type="button" data-tx-id="${escapeHtml(t.id)}" title="Hapus Transaksi" class="btn-delete-tx inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  Hapus
                </button>
              `
                  : ""
              }
            </div>
          </td>
        </tr>
      `;
      })
      .join("");

    tfoot.innerHTML = `
      <tr>
        <td colspan="4" class="px-4 py-3.5 text-slate-200">
          Total ${hasActiveFilter ? "Hasil Filter" : "Periode Ini"} (${filtered.length} transaksi)
        </td>
        <td class="px-4 py-3.5 text-center text-white">${totalOrang}</td>
        <td class="px-4 py-3.5 text-right whitespace-nowrap text-emerald-400 text-sm sm:text-base font-extrabold">${formatRupiah(totalNominal)}</td>
        <td class="px-4 py-3.5"></td>
      </tr>
    `;
  }

  // ==================== MODAL LIHAT NOTA (MULTI-NOTA GALLERY) ====================
  async function openNotaModal(txId) {
    const tx = state.dashboardData?.transactions?.find((t) => t.id === txId);
    if (!tx) return;

    const modal = document.getElementById("modal-nota");
    const loading = document.getElementById("modal-nota-loading");
    const gallery = document.getElementById("modal-nota-gallery");
    const meta = document.getElementById("modal-nota-meta");
    const nominalEl = document.getElementById("modal-nota-nominal");
    const countLabel = document.getElementById("modal-nota-count-label");

    meta.textContent = `${formatTanggalIndo(tx.tanggal)} • ${tx.pj} (${tx.kategori}) • ${tx.keterangan}`;
    nominalEl.textContent = formatRupiah(tx.nominal);
    countLabel.textContent = "";

    gallery.innerHTML = "";
    gallery.classList.add("hidden");
    loading.classList.remove("hidden");
    modal.classList.remove("hidden");
    modal.classList.add("flex");

    try {
      const fileIds = getTxFileIds(tx);
      const links = getTxLinks(tx);
      let imageItems = [];

      if (!isLiveMode()) {
        const list = await window.MockAPI.getReceiptImages(tx);
        imageItems = list.map((src, idx) => ({
          src,
          link: links[idx] || ""
        }));
      } else if (fileIds.length > 0) {
        const res = await apiGet("getReceiptImage", { fileIds: fileIds.join(",") });
        const list = Array.isArray(res.images) && res.images.length > 0
          ? res.images
          : (res.base64 ? [{ fileId: res.fileId, mimeType: res.mimeType, base64: res.base64 }] : []);
        imageItems = list.map((item, idx) => ({
          src: `data:${item.mimeType || "image/jpeg"};base64,${item.base64}`,
          link: links[idx] || links[0] || ""
        }));
      }

      if (imageItems.length === 0) throw new Error("Foto nota tidak tersedia.");

      countLabel.textContent = `${imageItems.length} Foto Nota`;
      gallery.innerHTML = imageItems
        .map(
          (item, idx) => `
          <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span class="text-xs font-bold text-slate-700">Nota ${idx + 1} dari ${imageItems.length}</span>
              ${
                item.link
                  ? `<a href="${escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold text-blue-600 hover:underline">Buka di Google Drive &rarr;</a>`
                  : ""
              }
            </div>
            <div class="p-2 flex justify-center bg-white">
              <img src="${item.src}" alt="Nota ${idx + 1}" class="max-w-full rounded-lg border border-slate-100" />
            </div>
          </div>
        `
        )
        .join("");

      loading.classList.add("hidden");
      gallery.classList.remove("hidden");
    } catch (err) {
      loading.classList.add("hidden");
      showToast(`Gagal memuat foto nota: ${err.message}`, "error");
    }
  }

  function closeNotaModal() {
    const modal = document.getElementById("modal-nota");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    document.getElementById("modal-nota-gallery").innerHTML = "";
  }

  // ==================== ADMIN: ATUR JATAH DANA BULANAN ====================
  function updateBudgetTotalPreview() {
    let total = 0;
    document.querySelectorAll(".budget-rupiah-input").forEach((inp) => {
      total += parseNominalDigits(inp.value);
    });
    document.getElementById("budget-total-preview").textContent = formatRupiah(total);
  }

  function openBudgetModal() {
    if (!isAdmin()) {
      openAdminLoginModal();
      return;
    }
    const { monthName, year } = getPeriodLabelParts(state.selectedPeriod);
    document.getElementById("modal-budget-period-label").textContent = `Periode ${state.selectedPeriod} (${monthName} ${year})`;

    const budgetObj = state.dashboardData?.budget || {};
    const divisiFallback = {};
    (state.dashboardData?.byDivisi || []).forEach((d) => {
      divisiFallback[d.kategori] = d.jatah;
    });

    document.querySelectorAll(".budget-rupiah-input").forEach((inp) => {
      const key = inp.dataset.budgetKey;
      const val = Number(budgetObj[key] !== undefined ? budgetObj[key] : divisiFallback[key] || 0);
      inp.value = val > 0 ? `Rp ${val.toLocaleString("id-ID")}` : "Rp 0";
    });
    updateBudgetTotalPreview();

    const modal = document.getElementById("modal-budget");
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function closeBudgetModal() {
    const modal = document.getElementById("modal-budget");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  async function handleBudgetSubmit(e) {
    e.preventDefault();
    if (!isAdmin()) return;

    const btn = document.getElementById("btn-submit-budget");
    btn.disabled = true;
    btn.textContent = "Menyimpan jatah dana...";

    try {
      const payload = {
        adminPin: state.adminPin,
        bulan: state.selectedPeriod
      };
      document.querySelectorAll(".budget-rupiah-input").forEach((inp) => {
        payload[inp.dataset.budgetKey] = parseNominalDigits(inp.value);
      });

      const res = await apiPost("saveBudget", payload);
      closeBudgetModal();
      showToast(res.message || "Jatah dana berhasil diperbarui!", "success");
      await loadDashboard(state.selectedPeriod);
    } catch (err) {
      showToast(`Gagal menyimpan jatah: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Simpan Jatah Dana";
    }
  }

  // ==================== ADMIN: EDIT TRANSAKSI ====================
  function renderEditExistingNotas() {
    const container = document.getElementById("edit-existing-notas");
    if (state.editKeepFileIds.length === 0) {
      container.innerHTML = '<span class="text-[11px] text-slate-400 italic">Tidak ada nota lama tersimpan.</span>';
      return;
    }
    container.innerHTML = state.editKeepFileIds
      .map(
        (fid, idx) => `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-xs font-semibold text-slate-700">
          <span>Nota #${idx + 1}</span>
          <button type="button" data-remove-existing-fid="${escapeHtml(fid)}" class="text-rose-600 hover:text-rose-800 font-bold" title="Hapus nota ini">&times;</button>
        </span>
      `
      )
      .join("");
  }

  function renderEditNewNotas() {
    const container = document.getElementById("edit-new-notas-list");
    if (state.editNewNotas.length === 0) {
      container.classList.add("hidden");
      container.innerHTML = "";
      return;
    }
    container.classList.remove("hidden");
    container.innerHTML = state.editNewNotas
      .map(
        (n, idx) => `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          <span>+ ${escapeHtml(n.fileName)}</span>
          <button type="button" data-remove-new-idx="${idx}" class="text-rose-600 hover:text-rose-800 font-bold" title="Batal tambah">&times;</button>
        </span>
      `
      )
      .join("");
  }

  function openEditTxModal(txId) {
    if (!isAdmin()) {
      openAdminLoginModal();
      return;
    }
    const tx = state.dashboardData?.transactions?.find((t) => t.id === txId);
    if (!tx) return;

    state.editKeepFileIds = getTxFileIds(tx);
    state.editNewNotas = [];
    document.getElementById("edit-tx-id").value = tx.id;
    document.getElementById("edit-tx-id-label").textContent = `ID: ${tx.id}`;
    document.getElementById("edit-tx-tanggal").value = String(tx.tanggal || "").slice(0, 10);
    document.getElementById("edit-tx-pj").value = tx.pj;
    document.getElementById("edit-tx-keterangan").value = tx.keterangan;
    document.getElementById("edit-tx-kategori").value = tx.kategori;
    document.getElementById("edit-tx-orang").value = Number(tx.jumlahOrang || 1);
    document.getElementById("edit-tx-nominal").value = `Rp ${Number(tx.nominal || 0).toLocaleString("id-ID")}`;
    document.getElementById("edit-tx-nota").value = "";
    renderEditExistingNotas();
    renderEditNewNotas();

    const modal = document.getElementById("modal-edit-tx");
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function closeEditTxModal() {
    state.editKeepFileIds = [];
    state.editNewNotas = [];
    const modal = document.getElementById("modal-edit-tx");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  async function handleEditTxSubmit(e) {
    e.preventDefault();
    if (!isAdmin()) return;

    const id = document.getElementById("edit-tx-id").value;
    const tanggal = document.getElementById("edit-tx-tanggal").value;
    const pj = document.getElementById("edit-tx-pj").value;
    const keterangan = document.getElementById("edit-tx-keterangan").value.trim();
    const kategori = document.getElementById("edit-tx-kategori").value;
    const jumlahOrang = Math.max(1, parseInt(document.getElementById("edit-tx-orang").value || "1", 10));
    const nominal = parseNominalDigits(document.getElementById("edit-tx-nominal").value);

    if (!tanggal || !pj || !keterangan || !kategori || nominal <= 0) {
      showToast("Mohon lengkapi semua field edit dengan nominal > Rp 0.", "error");
      return;
    }

    if (state.editKeepFileIds.length === 0 && state.editNewNotas.length === 0) {
      showToast("Transaksi minimal harus memiliki 1 foto nota.", "error");
      return;
    }

    const btn = document.getElementById("btn-submit-edit-tx");
    btn.disabled = true;
    btn.textContent = "Menyimpan...";

    try {
      const payload = {
        adminPin: state.adminPin,
        id,
        tanggal,
        pj,
        keterangan,
        kategori,
        jumlahOrang,
        nominal,
        keepFileIds: state.editKeepFileIds,
        images: state.editNewNotas.map((n, idx) => ({
          imageBase64: n.imageBase64,
          mimeType: n.mimeType,
          fileName: `Nota_${tanggal}_${pj}_${idx + 1}_${Date.now()}.jpg`
        }))
      };

      const res = await apiPost("updateTransaction", payload);
      closeEditTxModal();
      showToast(res.message || "Perubahan transaksi berhasil disimpan!", "success");
      await loadDashboard(tanggal.slice(0, 7));
    } catch (err) {
      showToast(`Gagal mengedit transaksi: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Simpan Perubahan";
    }
  }

  // ==================== ADMIN: HAPUS TRANSAKSI ====================
  function openDeleteTxModal(txId) {
    if (!isAdmin()) {
      openAdminLoginModal();
      return;
    }
    const tx = state.dashboardData?.transactions?.find((t) => t.id === txId);
    if (!tx) return;

    state.pendingDeleteTxId = tx.id;
    document.getElementById("delete-tx-summary").textContent =
      `${formatTanggalIndo(tx.tanggal)} • ${tx.pj} (${tx.kategori}) — "${tx.keterangan}" senilai ${formatRupiah(tx.nominal)}`;

    const modal = document.getElementById("modal-delete-tx");
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function closeDeleteTxModal() {
    state.pendingDeleteTxId = "";
    const modal = document.getElementById("modal-delete-tx");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  async function handleConfirmDeleteTx() {
    if (!isAdmin() || !state.pendingDeleteTxId) return;
    const btn = document.getElementById("btn-confirm-delete-tx");
    btn.disabled = true;
    btn.textContent = "Menghapus...";

    try {
      const res = await apiPost("deleteTransaction", {
        adminPin: state.adminPin,
        id: state.pendingDeleteTxId
      });
      closeDeleteTxModal();
      showToast(res.message || "Transaksi berhasil dihapus!", "success");
      await loadDashboard(state.selectedPeriod);
    } catch (err) {
      showToast(`Gagal menghapus transaksi: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Ya, Hapus Data";
    }
  }

  // ==================== MENU 2: INPUT PENGAJUAN & KOMPRESI GAMBAR ====================
  function compressImageWithCanvas(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error("File yang dipilih bukan gambar valid."));
        img.onload = () => {
          const maxW = CFG.IMAGE_COMPRESSION.maxWidth || 1200;
          const quality = CFG.IMAGE_COMPRESSION.quality || 0.85;

          let targetW = img.naturalWidth;
          let targetH = img.naturalHeight;
          if (targetW > maxW) {
            targetH = Math.round((targetH * maxW) / targetW);
            targetW = maxW;
          }

          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");

          // Isi latar putih agar PNG transparan tidak menjadi hitam saat dikonversi ke JPEG
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          const approxBytes = Math.round((dataUrl.length - "data:image/jpeg;base64,".length) * 0.75);
          resolve({
            dataUrl,
            width: targetW,
            height: targetH,
            originalBytes: file.size,
            compressedBytes: approxBytes
          });
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function updateUnitPriceHint() {
    const nominal = parseNominalDigits(document.getElementById("input-nominal").value);
    const jmlOrang = Math.max(1, parseInt(document.getElementById("input-jumlah-orang").value || "1", 10));
    const unit = Math.round(nominal / jmlOrang);
    document.getElementById("input-harga-satuan-hint").textContent = `Harga satuan: ${formatRupiah(unit)} / orang`;
  }

  function renderNotaPreviewGrid() {
    const wrapper = document.getElementById("nota-preview-wrapper");
    const grid = document.getElementById("nota-preview-grid");
    const badge = document.getElementById("nota-count-badge");
    const summary = document.getElementById("nota-compress-summary");

    const count = state.compressedNotas.length;
    if (count === 0) {
      wrapper.classList.add("hidden");
      badge.classList.add("hidden");
      grid.innerHTML = "";
      return;
    }

    wrapper.classList.remove("hidden");
    badge.classList.remove("hidden");
    badge.textContent = `${count} Nota`;
    const totalKB = state.compressedNotas.reduce((acc, n) => acc + Math.round(n.compressedBytes / 1024), 0);
    summary.textContent = `${count} Foto Nota Terlampir (Total ~${totalKB} KB)`;

    grid.innerHTML = state.compressedNotas
      .map(
        (n, idx) => `
        <div class="relative group rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <img src="${n.dataUrl}" alt="Nota ${idx + 1}" class="w-full h-28 object-cover" />
          <button type="button" data-remove-nota-idx="${idx}" title="Hapus nota ini" class="btn-remove-nota-item absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600/90 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center shadow">
            &times;
          </button>
          <div class="px-2 py-1.5 bg-white border-t border-slate-100">
            <p class="text-[11px] font-bold text-slate-700 truncate">Nota #${idx + 1}: ${escapeHtml(n.fileName)}</p>
            <p class="text-[10px] text-emerald-700 font-medium">${n.width}x${n.height}px • ${Math.round(n.compressedBytes / 1024)} KB</p>
          </div>
        </div>
      `
      )
      .join("");
  }

  function clearNotaUpload() {
    state.compressedNotas = [];
    document.getElementById("input-nota").value = "";
    renderNotaPreviewGrid();
  }

  async function handleSubmitPengajuan(e) {
    e.preventDefault();
    if (state.isSubmitting) return;

    const tanggal = document.getElementById("input-tanggal").value;
    const keterangan = document.getElementById("input-keterangan").value.trim();
    const pj = document.getElementById("input-pj").value;
    const kategori = document.getElementById("input-kategori").value;
    const jumlahOrang = Math.max(1, parseInt(document.getElementById("input-jumlah-orang").value || "1", 10));
    const nominal = parseNominalDigits(document.getElementById("input-nominal").value);

    if (!tanggal || !keterangan || !pj || !kategori || nominal <= 0) {
      showToast("Mohon lengkapi seluruh field dengan nominal lebih dari Rp 0.", "error");
      return;
    }

    if (state.compressedNotas.length === 0) {
      showToast("Silakan upload minimal 1 foto nota terlebih dahulu.", "error");
      return;
    }

    state.isSubmitting = true;
    const btn = document.getElementById("btn-submit-pengajuan");
    const spinner = document.getElementById("submit-spinner");
    const btnText = document.getElementById("submit-btn-text");

    btn.disabled = true;
    spinner.classList.remove("hidden");
    btnText.textContent = `Menyimpan & mengunggah ${state.compressedNotas.length} nota...`;

    try {
      const payload = {
        tanggal,
        keterangan,
        pj,
        kategori,
        jumlahOrang,
        nominal,
        images: state.compressedNotas.map((n, idx) => ({
          imageBase64: n.dataUrl,
          mimeType: n.mimeType || "image/jpeg",
          fileName: `Nota_${tanggal}_${pj}_${idx + 1}_${Date.now()}.jpg`
        }))
      };

      const res = await apiPost("addTransaction", payload);
      showToast(res.message || "Pengajuan berhasil disimpan!", "success");

      // Reset form tapi pertahankan tanggal hari ini
      document.getElementById("form-pengajuan").reset();
      document.getElementById("input-tanggal").value = getTodayDateStr();
      document.getElementById("input-jumlah-orang").value = 1;
      clearNotaUpload();
      updateUnitPriceHint();

      // Segarkan dashboard untuk bulan transaksi yang baru disimpan
      const txMonth = tanggal.slice(0, 7);
      await loadDashboard(txMonth);
    } catch (err) {
      console.error(err);
      showToast(`Gagal menyimpan pengajuan: ${err.message}`, "error");
    } finally {
      state.isSubmitting = false;
      btn.disabled = false;
      spinner.classList.add("hidden");
      btnText.textContent = "Simpan Pengajuan";
    }
  }

  // ==================== MENU 3: EXCELJS EXPORT & BACKUP DRIVE ====================
  function syncExportPeriodUI() {
    const ym = state.selectedPeriod;
    const { monthName, year } = getPeriodLabelParts(ym);
    document.getElementById("export-period-select").value = ym;
    document.getElementById("export-period-custom").value = ym;
    document.getElementById("export-filename-preview").textContent = `Cash_Clearance_${monthName}_${year}.xlsx`;
  }

  async function refreshExportSummary() {
    if (!state.dashboardData || state.dashboardData.bulan !== state.selectedPeriod) {
      await loadDashboard(state.selectedPeriod);
      return;
    }
    const txList = (state.dashboardData.transactions || [])
      .slice()
      .sort((a, b) => (a.tanggal > b.tanggal ? 1 : -1));
    const total = txList.reduce((acc, t) => acc + Number(t.nominal || 0), 0);

    document.getElementById("export-summary-count").textContent = String(txList.length);
    document.getElementById("export-summary-total").textContent = formatRupiah(total);
    document.getElementById("export-preview-badge").textContent = `${txList.length} item`;

    const tbody = document.getElementById("export-preview-body");
    if (txList.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="px-3 py-8 text-center text-slate-400">Tidak ada transaksi pada periode ${escapeHtml(state.selectedPeriod)}.</td></tr>`;
      return;
    }

    tbody.innerHTML = txList
      .map((t, idx) => {
        const jml = Math.max(1, Number(t.jumlahOrang || 1));
        const satuan = Math.round(Number(t.nominal || 0) / jml);
        return `
          <tr>
            <td class="px-3 py-2 text-slate-500 font-semibold">${idx + 1}</td>
            <td class="px-3 py-2 whitespace-nowrap text-slate-700">${escapeHtml(formatTanggalIndo(t.tanggal))}</td>
            <td class="px-3 py-2 text-slate-800 font-medium">
              <div>${escapeHtml(t.keterangan)}</div>
              ${t.pj ? `<div class="text-[11px] text-slate-500 font-semibold">PIC: ${escapeHtml(t.pj)}</div>` : ""}
            </td>
            <td class="px-3 py-2 text-slate-600">${escapeHtml(t.kategori)}</td>
            <td class="px-3 py-2 text-center">${jml}</td>
            <td class="px-3 py-2 text-right text-slate-600">${formatRupiah(satuan)}</td>
            <td class="px-3 py-2 text-right font-bold text-slate-900">${formatRupiah(t.nominal)}</td>
          </tr>
        `;
      })
      .join("");
  }

  function getImageNaturalSize(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth || 800, height: img.naturalHeight || 600 });
      img.onerror = () => resolve({ width: 800, height: 600 });
      img.src = dataUrl;
    });
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    let binary = "";
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function cloneCellStyle(srcCell, destCell) {
    if (!srcCell || !destCell) return;
    if (srcCell.font) destCell.font = { ...srcCell.font };
    if (srcCell.alignment) destCell.alignment = { ...srcCell.alignment };
    if (srcCell.border) destCell.border = JSON.parse(JSON.stringify(srcCell.border));
    if (srcCell.fill) destCell.fill = JSON.parse(JSON.stringify(srcCell.fill));
    if (srcCell.numFmt) destCell.numFmt = srcCell.numFmt;
  }

  /**
   * Deteksi otomatis baris header & posisi kolom pada sheet Lampiran Nota
   * agar cocok dengan berbagai variasi template.xlsx.
   */
  function detectLampiranLayout(ws) {
    const fallback = CFG.EXCEL.lampiranFallback;
    const maxScanRows = Math.min(20, ws.rowCount || 20);

    for (let r = 1; r <= maxScanRows; r++) {
      const row = ws.getRow(r);
      const map = {};
      row.eachCell({ includeEmpty: false }, (cell, colNum) => {
        const val = String(cell.value?.richText ? cell.value.richText.map((x) => x.text).join("") : cell.value || "")
          .trim()
          .toLowerCase();
        if (!val) return;
        if (!map.no && (val === "no" || val === "no." || val.includes("nomor"))) map.no = colNum;
        else if (!map.tanggal && (val.includes("tanggal") || val.includes("tgl"))) map.tanggal = colNum;
        else if (!map.keterangan && (val.includes("kebutuhan") || val.includes("keterangan") || val.includes("uraian") || val.includes("deskripsi"))) map.keterangan = colNum;
        else if (!map.nominal && (val.includes("nominal") || val.includes("harga") || val.includes("total") || val.includes("jumlah rp"))) map.nominal = colNum;
        else if (!map.jumlahOrang && (val.includes("orang") || val.includes("peserta") || val.includes("jml") || val.includes("qty") || val.includes("pax"))) map.jumlahOrang = colNum;
        else if (!map.nota && (val.includes("nota") || val.includes("lampiran") || val.includes("foto") || val.includes("bukti") || val.includes("struk"))) map.nota = colNum;
      });

      if (map.nota && (map.tanggal || map.keterangan)) {
        const notaEnd = map.nominal && map.nominal > map.nota + 2 ? map.nominal - 2 : map.nota;
        return {
          startRow: r + 1,
          columns: {
            no: map.no || fallback.columns.no,
            tanggal: map.tanggal || fallback.columns.tanggal,
            keterangan: map.keterangan || fallback.columns.keterangan,
            nominal: map.nominal || fallback.columns.nominal,
            jumlahOrang: map.jumlahOrang || fallback.columns.jumlahOrang,
            nota: map.nota,
            notaEnd
          }
        };
      }
    }

    return fallback;
  }

  async function handleExportExcel() {
    if (state.isExporting) return;
    if (typeof window.ExcelJS === "undefined") {
      showToast("Library ExcelJS belum termuat. Periksa koneksi internet Anda.", "error");
      return;
    }

    state.isExporting = true;
    const btn = document.getElementById("btn-download-excel");
    const progressBox = document.getElementById("export-progress-box");
    const progressText = document.getElementById("export-progress-text");

    btn.disabled = true;
    progressBox.classList.remove("hidden");

    try {
      const ym = state.selectedPeriod;
      const { year, monthNum, monthName } = getPeriodLabelParts(ym);
      const outputFileName = `Cash_Clearance_${monthName}_${year}.xlsx`;

      // 1. Ambil data transaksi & gambar nota asli (base64)
      progressText.textContent = "1/4 Mengambil data transaksi & foto nota dari server...";
      const exportData = await apiGet("getExportData", { bulan: ym });
      const transactions = (exportData.transactions || []).sort((a, b) => (a.tanggal > b.tanggal ? 1 : -1));

      if (transactions.length === 0) {
        showToast(`Tidak ada transaksi untuk periode ${ym}.`, "error");
        return;
      }

      // 2. Load ./template.xlsx via fetch + ExcelJS
      progressText.textContent = "2/4 Membaca template.xlsx...";
      let tplRes;
      try {
        tplRes = await fetch(CFG.TEMPLATE_PATH, { cache: "no-store" });
      } catch (fetchErr) {
        throw new Error(
          "Gagal memuat ./template.xlsx. Pastikan file template.xlsx ada di folder proyek dan web dibuka lewat server HTTP (Live Server / Cloudflare Pages), bukan file://."
        );
      }
      if (!tplRes.ok) {
        throw new Error(`File ${CFG.TEMPLATE_PATH} tidak ditemukan (HTTP ${tplRes.status}).`);
      }

      const templateBuffer = await tplRes.arrayBuffer();
      const workbook = new window.ExcelJS.Workbook();
      await workbook.xlsx.load(templateBuffer);

      // 3. Isi sheet FM Cash Clearance
      progressText.textContent = "3/4 Mengisi sheet FM Cash Clearance & Lampiran Nota...";
      const mainSheet = workbook.getWorksheet(CFG.EXCEL.mainSheetName);
      if (!mainSheet) {
        throw new Error(`Sheet "${CFG.EXCEL.mainSheetName}" tidak ditemukan di template.xlsx`);
      }

      // Update tanggal dokumen di sel F9 (sesuai template ": DD Bulan YYYY")
      const dateCell = mainSheet.getCell(CFG.EXCEL.dateCell || "F9");
      dateCell.value = `: 01 ${monthName} ${year}`;

      const startRow = CFG.EXCEL.startRow || 15; // Baris data mulai baris 15 (13-14 adalah header)
      const templateStyleRow = mainSheet.getRow(startRow);

      // Cari baris Total / Jumlah Total Rp. di bawah startRow
      let footerRowIdx = null;
      for (let r = startRow + 1; r <= mainSheet.rowCount; r++) {
        const row = mainSheet.getRow(r);
        const rowText = [1, 2, 3, 4, 5, 10].map((c) => String(row.getCell(c).value || "").toLowerCase()).join(" ");
        if (rowText.includes("jumlah total") || rowText.includes("total")) {
          footerRowIdx = r;
          break;
        }
      }

      // Bersihkan sisa nilai lama pada baris template sebelum mengisi data baru
      const clearEndRow = footerRowIdx ? footerRowIdx - 1 : startRow + 13;
      const colsToCopy = ["D", "E", "G", "H", "I", "J", "K", "L", "M"];
      for (let r = startRow; r <= clearEndRow; r++) {
        colsToCopy.forEach((colLetter) => {
          mainSheet.getCell(`${colLetter}${r}`).value = null;
        });
      }

      // Sisipkan baris tambahan di atas baris Total jika transaksi melebihi kapasitas template
      if (footerRowIdx && startRow + transactions.length - 1 >= footerRowIdx) {
        const extraRows = startRow + transactions.length - footerRowIdx;
        mainSheet.spliceRows(footerRowIdx, 0, ...Array.from({ length: extraRows }, () => []));
        footerRowIdx += extraRows;
      }

      let grandTotalNominal = 0;

      transactions.forEach((tx, idx) => {
        const rowNum = startRow + idx;
        const row = mainSheet.getRow(rowNum);
        const jmlOrang = Math.max(1, Number(tx.jumlahOrang || 1));
        const nominal = Number(tx.nominal || 0);
        const hargaSatuan = nominal / jmlOrang;
        grandTotalNominal += nominal;

        // Salin styling & merge E:F dari baris template 15 jika baris tambahan belum terformat
        if (idx > 0) {
          colsToCopy.forEach((colLetter) => {
            const dest = mainSheet.getCell(`${colLetter}${rowNum}`);
            if (!dest.border && !dest.font) {
              cloneCellStyle(templateStyleRow.getCell(colLetter), dest);
            }
          });
          try {
            mainSheet.mergeCells(`E${rowNum}:F${rowNum}`);
          } catch (_) {
            // Sudah ter-merge di template
          }
        }

        // Parse tanggal ke JS Date object agar rapi di Excel
        const [ty, tm, td] = String(tx.tanggal).slice(0, 10).split("-").map(Number);
        const txDateObj = ty && tm && td ? new Date(ty, tm - 1, td) : tx.tanggal;

        row.getCell("D").value = txDateObj;
        if (!row.getCell("D").numFmt) row.getCell("D").numFmt = "dd/mm/yyyy";
        row.getCell("E").value = tx.pj
          ? `${tx.keterangan} (PIC: ${tx.pj}${tx.kategori ? ` - ${tx.kategori}` : ""})`
          : tx.keterangan;
        row.getCell("E").alignment = { ...(row.getCell("E").alignment || {}), wrapText: true, vertical: "middle" };
        row.getCell("G").value = "Orang";
        row.getCell("H").value = jmlOrang;
        row.getCell("I").value = hargaSatuan;
        row.getCell("J").value = { formula: `H${rowNum}*I${rowNum}`, result: nominal };
        row.getCell("K").value = 0;
        row.getCell("L").value = 0;
        row.getCell("M").value = { formula: `J${rowNum}+K${rowNum}-L${rowNum}`, result: nominal };

        ["I", "J", "K", "L", "M"].forEach((c) => {
          if (!row.getCell(c).numFmt) row.getCell(c).numFmt = "#,##0";
        });
        row.commit();
      });

      // Update formula Jumlah Total Rp. & Kurang/Lebih Bayar pada baris footer jika ditemukan
      if (footerRowIdx) {
        const lastDataRow = Math.max(startRow, startRow + transactions.length - 1);
        mainSheet.getCell(`M${footerRowIdx}`).value = {
          formula: `SUM(M${startRow}:M${lastDataRow})`,
          result: grandTotalNominal
        };
        const kasBonVal = Number(mainSheet.getCell(`M${footerRowIdx + 1}`).value || 0);
        mainSheet.getCell(`M${footerRowIdx + 2}`).value = {
          formula: `M${footerRowIdx + 1}-M${footerRowIdx}`,
          result: kasBonVal - grandTotalNominal
        };
      }

      // 4. Isi sheet Lampiran Nota
      const lampiranSheet = workbook.getWorksheet(CFG.EXCEL.lampiranSheetName);
      if (!lampiranSheet) {
        throw new Error(`Sheet "${CFG.EXCEL.lampiranSheetName}" tidak ditemukan di template.xlsx`);
      }

      // Update judul periode di A1
      const titleCell = lampiranSheet.getCell("A1");
      titleCell.value = `Lampiran Nota Dana LPJ dan Dana Sharing Bulan ${monthName} ${year}`;

      const layout = detectLampiranLayout(lampiranSheet);
      const colMap = layout.columns;
      if (!colMap.notaEnd || colMap.notaEnd === colMap.nota) {
        const notaCol = lampiranSheet.getColumn(colMap.nota);
        if (!notaCol.width || notaCol.width < 34) {
          notaCol.width = 36;
        }
      }

      const thinBorder = {
        top: { style: "thin", color: { argb: "FFCBD5E1" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } }
      };

      let currentLampiranRow = layout.startRow;

      for (let i = 0; i < transactions.length; i++) {
        const tx = transactions[i];
        const jmlOrang = Math.max(1, Number(tx.jumlahOrang || 1));
        const nominal = Number(tx.nominal || 0);

        const rawNotas = Array.isArray(tx.notas) && tx.notas.length > 0
          ? tx.notas
          : (tx.notaBase64 ? [{ base64: tx.notaBase64, mimeType: tx.notaMimeType || "image/jpeg" }] : [null]);

        const firstRowOfTx = currentLampiranRow;
        const lastRowOfTx = currentLampiranRow + rawNotas.length - 1;

        for (let nIdx = 0; nIdx < rawNotas.length; nIdx++) {
          const rowNum = currentLampiranRow;
          const row = lampiranSheet.getRow(rowNum);

          if (nIdx === 0) {
            const picLine = tx.pj ? `\nPIC: ${tx.pj}${tx.kategori ? ` (${tx.kategori})` : ""}` : "";
            const notaInfoLine = rawNotas.length > 1 ? `\nLampiran: ${rawNotas.length} Nota` : "";
            row.getCell(colMap.no).value = i + 1;
            row.getCell(colMap.tanggal).value = formatTanggalIndo(tx.tanggal);
            row.getCell(colMap.keterangan).value = `${tx.keterangan}${picLine}${notaInfoLine}`;
            row.getCell(colMap.nominal).value = nominal;
            row.getCell(colMap.nominal).numFmt = "#,##0";
            row.getCell(colMap.jumlahOrang).value = jmlOrang;
          }

          if (colMap.notaEnd && colMap.notaEnd > colMap.nota) {
            try {
              lampiranSheet.mergeCells(rowNum, colMap.nota, rowNum, colMap.notaEnd);
            } catch (_) {}
          }

          [colMap.no, colMap.tanggal, colMap.keterangan, colMap.nota, colMap.nominal, colMap.jumlahOrang].forEach((cIdx) => {
            const cell = row.getCell(cIdx);
            cell.border = thinBorder;
            cell.alignment = {
              vertical: "middle",
              horizontal: cIdx === colMap.no || cIdx === colMap.jumlahOrang ? "center" : cIdx === colMap.nominal ? "right" : "left",
              wrapText: true
            };
          });

          row.height = 170; // ~226px agar foto nota tajam & tidak bertumpuk
          row.commit();

          const notaObj = rawNotas[nIdx];
          if (notaObj && notaObj.base64) {
            const cleanDataUrl = notaObj.base64.startsWith("data:")
              ? notaObj.base64
              : `data:${notaObj.mimeType || "image/jpeg"};base64,${notaObj.base64}`;
            const rawBase64 = cleanDataUrl.split(",")[1];
            const ext = cleanDataUrl.includes("image/png") ? "png" : "jpeg";

            const natural = await getImageNaturalSize(cleanDataUrl);
            const maxBoxW = 240;
            const maxBoxH = 205;
            const scale = Math.min(maxBoxW / natural.width, maxBoxH / natural.height, 1);
            const drawW = Math.round(natural.width * scale);
            const drawH = Math.round(natural.height * scale);

            const imageId = workbook.addImage({
              base64: rawBase64,
              extension: ext
            });

            // Anchor 0-based (kolom nota dan baris data) dengan padding kecil
            lampiranSheet.addImage(imageId, {
              tl: { col: colMap.nota - 1 + 0.15, row: rowNum - 1 + 0.08 },
              ext: { width: drawW, height: drawH },
              editAs: "oneCell"
            });
          }

          currentLampiranRow++;
        }

        // Jika 1 transaksi punya > 1 foto nota, merge kolom info (No, Tgl, Kebutuhan, Nominal, Orang) secara vertikal
        if (rawNotas.length > 1) {
          [colMap.no, colMap.tanggal, colMap.keterangan, colMap.nominal, colMap.jumlahOrang].forEach((cIdx) => {
            try {
              lampiranSheet.mergeCells(firstRowOfTx, cIdx, lastRowOfTx, cIdx);
            } catch (_) {}
          });
        }
      }

      // 5. Generate buffer & trigger download ke perangkat user
      progressText.textContent = "4/4 Mengunduh file Excel & melakukan backup ke Google Drive...";
      const outBuffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([outBuffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      });

      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = outputFileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);

      showToast(`File ${outputFileName} berhasil diunduh!`, "success");

      // 6. Secara bersamaan di background, backup .xlsx base64 ke Google Drive
      const xlsxBase64 = arrayBufferToBase64(outBuffer);
      apiPost("backupExcel", {
        bulan: ym,
        fileName: outputFileName,
        fileBase64: xlsxBase64
      })
        .then((backupRes) => {
          showToast(backupRes.message || `Backup ${outputFileName} ke Drive berhasil!`, "info");
        })
        .catch((backupErr) => {
          console.error("Backup Drive error:", backupErr);
          showToast(`Excel terunduh, namun backup Drive gagal: ${backupErr.message}`, "error");
        });
    } catch (err) {
      console.error(err);
      showToast(err.message || "Terjadi kesalahan saat membuat file Excel.", "error");
    } finally {
      state.isExporting = false;
      btn.disabled = false;
      progressBox.classList.add("hidden");
    }
  }

  // ==================== EVENT BINDINGS & INIT ====================
  function bindEvents() {
    // Navigasi desktop & mobile
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.nav));
    });

    // Dashboard tabs
    document.querySelectorAll(".dash-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchDashTab(btn.dataset.dashtab));
    });

    // Refresh global
    document.getElementById("btn-refresh-global").addEventListener("click", () => {
      loadDashboard(state.selectedPeriod);
      showToast("Data diperbarui.", "info");
    });

    // Filter periode di Dashboard & Export (sinkron)
    const onPeriodChange = (newYm) => {
      if (!newYm) return;
      state.selectedPeriod = newYm;
      const dateFilter = document.getElementById("tx-filter-tanggal");
      if (dateFilter.value && !dateFilter.value.startsWith(newYm)) {
        dateFilter.value = "";
      }
      syncExportPeriodUI();
      loadDashboard(newYm);
    };

    document.getElementById("dashboard-period-select").addEventListener("change", (e) => onPeriodChange(e.target.value));
    document.getElementById("dashboard-period-custom").addEventListener("change", (e) => onPeriodChange(e.target.value));
    document.getElementById("export-period-select").addEventListener("change", (e) => onPeriodChange(e.target.value));
    document.getElementById("export-period-custom").addEventListener("change", (e) => onPeriodChange(e.target.value));

    // Filter & pencarian transaksi
    const rerenderTx = () => {
      if (state.dashboardData) renderTransactionTable(state.dashboardData.transactions || []);
    };
    document.getElementById("tx-search-input").addEventListener("input", rerenderTx);
    document.getElementById("tx-filter-kategori").addEventListener("change", rerenderTx);
    document.getElementById("tx-filter-pj").addEventListener("change", rerenderTx);
    document.getElementById("tx-filter-tanggal").addEventListener("change", rerenderTx);
    document.getElementById("btn-reset-tx-filter").addEventListener("click", () => {
      document.getElementById("tx-search-input").value = "";
      document.getElementById("tx-filter-kategori").value = "";
      document.getElementById("tx-filter-pj").value = "";
      document.getElementById("tx-filter-tanggal").value = "";
      rerenderTx();
    });

    // Event delegation tombol Lihat Nota, Edit, Hapus
    document.getElementById("tx-table-body").addEventListener("click", (e) => {
      const notaBtn = e.target.closest(".btn-lihat-nota");
      if (notaBtn) return openNotaModal(notaBtn.dataset.txId);
      const editBtn = e.target.closest(".btn-edit-tx");
      if (editBtn) return openEditTxModal(editBtn.dataset.txId);
      const delBtn = e.target.closest(".btn-delete-tx");
      if (delBtn) return openDeleteTxModal(delBtn.dataset.txId);
    });

    // Role Admin Login / Logout
    document.getElementById("btn-role-toggle-sidebar").addEventListener("click", handleRoleToggleClick);
    document.getElementById("btn-role-toggle-header").addEventListener("click", handleRoleToggleClick);
    document.getElementById("btn-close-admin-modal").addEventListener("click", closeAdminLoginModal);
    document.getElementById("modal-admin-login").addEventListener("click", (e) => {
      if (e.target.id === "modal-admin-login") closeAdminLoginModal();
    });
    document.getElementById("form-admin-login").addEventListener("submit", handleAdminLoginSubmit);

    // Ganti PIN Admin (tanpa perlu re-deploy Apps Script)
    document.getElementById("btn-open-change-pin").addEventListener("click", openChangePinModal);
    document.getElementById("btn-change-pin-header").addEventListener("click", openChangePinModal);
    document.getElementById("btn-close-change-pin-modal").addEventListener("click", closeChangePinModal);
    document.getElementById("modal-change-pin").addEventListener("click", (e) => {
      if (e.target.id === "modal-change-pin") closeChangePinModal();
    });
    document.getElementById("form-change-pin").addEventListener("submit", handleChangePinSubmit);

    // Admin: Atur Jatah Dana Bulanan
    document.getElementById("btn-open-budget").addEventListener("click", openBudgetModal);
    document.getElementById("btn-close-budget-modal").addEventListener("click", closeBudgetModal);
    document.getElementById("modal-budget").addEventListener("click", (e) => {
      if (e.target.id === "modal-budget") closeBudgetModal();
    });
    document.querySelectorAll(".budget-rupiah-input").forEach((inp) => {
      inp.addEventListener("input", (e) => {
        const digits = parseNominalDigits(e.target.value);
        e.target.value = digits > 0 ? `Rp ${digits.toLocaleString("id-ID")}` : "Rp 0";
        updateBudgetTotalPreview();
      });
    });
    document.getElementById("form-budget").addEventListener("submit", handleBudgetSubmit);

    // Admin: Edit Transaksi
    document.getElementById("btn-close-edit-modal").addEventListener("click", closeEditTxModal);
    document.getElementById("btn-cancel-edit-tx").addEventListener("click", closeEditTxModal);
    document.getElementById("modal-edit-tx").addEventListener("click", (e) => {
      if (e.target.id === "modal-edit-tx") closeEditTxModal();
    });
    document.getElementById("edit-tx-nominal").addEventListener("input", (e) => {
      const digits = parseNominalDigits(e.target.value);
      e.target.value = digits > 0 ? `Rp ${digits.toLocaleString("id-ID")}` : "";
    });
    document.getElementById("edit-existing-notas").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-existing-fid]");
      if (!btn) return;
      const fid = btn.dataset.removeExistingFid;
      state.editKeepFileIds = state.editKeepFileIds.filter((id) => id !== fid);
      renderEditExistingNotas();
    });
    document.getElementById("edit-new-notas-list").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-new-idx]");
      if (!btn) return;
      const idx = parseInt(btn.dataset.removeNewIdx, 10);
      if (!Number.isNaN(idx)) {
        state.editNewNotas.splice(idx, 1);
        renderEditNewNotas();
      }
    });
    document.getElementById("edit-tx-nota").addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      try {
        for (const file of files) {
          const result = await compressImageWithCanvas(file);
          state.editNewNotas.push({
            imageBase64: result.dataUrl,
            mimeType: "image/jpeg",
            fileName: file.name
          });
        }
        renderEditNewNotas();
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        e.target.value = "";
      }
    });
    document.getElementById("form-edit-tx").addEventListener("submit", handleEditTxSubmit);

    // Admin: Hapus Transaksi
    document.getElementById("btn-cancel-delete-tx").addEventListener("click", closeDeleteTxModal);
    document.getElementById("modal-delete-tx").addEventListener("click", (e) => {
      if (e.target.id === "modal-delete-tx") closeDeleteTxModal();
    });
    document.getElementById("btn-confirm-delete-tx").addEventListener("click", handleConfirmDeleteTx);

    // Tutup modal nota
    document.getElementById("btn-close-modal").addEventListener("click", closeNotaModal);
    document.getElementById("modal-nota").addEventListener("click", (e) => {
      if (e.target.id === "modal-nota") closeNotaModal();
    });

    // Form Input: PJ berubah -> auto pilih Kategori Dana default
    document.getElementById("input-pj").addEventListener("change", (e) => {
      const pjObj = CFG.PJ_LIST.find((p) => p.name === e.target.value);
      if (pjObj) {
        document.getElementById("input-kategori").value = pjObj.defaultCategory;
      }
    });

    // Form Input: Format Rupiah otomatis pada input Nominal
    const nominalInput = document.getElementById("input-nominal");
    nominalInput.addEventListener("input", (e) => {
      const digits = parseNominalDigits(e.target.value);
      e.target.value = digits > 0 ? `Rp ${digits.toLocaleString("id-ID")}` : "";
      updateUnitPriceHint();
    });
    document.getElementById("input-jumlah-orang").addEventListener("input", updateUnitPriceHint);

    // Form Input: Upload & kompresi Multi Foto Nota
    document.getElementById("input-nota").addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      try {
        for (const file of files) {
          const result = await compressImageWithCanvas(file);
          state.compressedNotas.push({
            ...result,
            fileName: file.name,
            mimeType: "image/jpeg"
          });
        }
        renderNotaPreviewGrid();
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        e.target.value = "";
      }
    });

    document.getElementById("nota-preview-grid").addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-remove-nota-item");
      if (!btn) return;
      const idx = parseInt(btn.dataset.removeNotaIdx, 10);
      if (!Number.isNaN(idx)) {
        state.compressedNotas.splice(idx, 1);
        renderNotaPreviewGrid();
      }
    });

    document.getElementById("btn-clear-nota").addEventListener("click", clearNotaUpload);
    document.getElementById("form-pengajuan").addEventListener("submit", handleSubmitPengajuan);

    // Menu 3: Export Excel
    document.getElementById("btn-download-excel").addEventListener("click", handleExportExcel);

    // PWA Install App (Pintasan Menu Utama HP)
    document.querySelectorAll(".pwa-install-btn").forEach((btn) => {
      btn.addEventListener("click", handleInstallAppClick);
    });
    document.getElementById("btn-close-install-guide").addEventListener("click", closeInstallGuideModal);
    document.getElementById("btn-ok-install-guide").addEventListener("click", closeInstallGuideModal);
    document.getElementById("modal-install-guide").addEventListener("click", (e) => {
      if (e.target.id === "modal-install-guide") closeInstallGuideModal();
    });
  }

  // ==================== PWA INSTALL & SERVICE WORKER ====================
  function isRunningStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }

  function updateInstallButtonsVisibility() {
    const hide = isRunningStandalone();
    document.querySelectorAll(".pwa-install-btn, .pwa-install-wrapper").forEach((el) => {
      el.classList.toggle("hidden", hide);
    });
  }

  function openInstallGuideModal() {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    document.getElementById("install-guide-ios").classList.toggle("hidden", !isIOS);
    document.getElementById("install-guide-android").classList.toggle("hidden", isIOS);
    const modal = document.getElementById("modal-install-guide");
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function closeInstallGuideModal() {
    const modal = document.getElementById("modal-install-guide");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  async function handleInstallAppClick() {
    if (state.deferredInstallPrompt) {
      try {
        state.deferredInstallPrompt.prompt();
        const choice = await state.deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === "accepted") {
          showToast("Aplikasi sedang dipasang ke layar utama HP!", "success");
          state.deferredInstallPrompt = null;
        }
      } catch (err) {
        openInstallGuideModal();
      }
      return;
    }
    openInstallGuideModal();
  }

  function initPWA() {
    updateInstallButtonsVisibility();

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      updateInstallButtonsVisibility();
    });

    window.addEventListener("appinstalled", () => {
      state.deferredInstallPrompt = null;
      updateInstallButtonsVisibility();
      showToast("Cash Clearance berhasil terpasang di menu utama!", "success");
    });

    if ("serviceWorker" in navigator) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
      navigator.serviceWorker.register("./sw.js").then((reg) => {
        reg.update().catch(() => {});
      }).catch(() => {});
    }
  }

  function init() {
    try {
      const savedPin = sessionStorage.getItem(ADMIN_SESSION_KEY);
      if (savedPin) {
        state.role = "admin";
        state.adminPin = savedPin;
      }
    } catch (_) {}

    updateModeIndicator();
    applyRoleUI();
    document.getElementById("input-tanggal").value = getTodayDateStr();
    bindEvents();
    initPWA();
    switchView("dashboard");
    switchDashTab("divisi");
    populatePeriodDropdowns();
    loadDashboard(state.selectedPeriod);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
