/**
 * Mock Data Store untuk Mode Demo / Preview Lokal
 * Aktif otomatis apabila APP_CONFIG.APPS_SCRIPT_URL masih kosong ("").
 */
(function () {
  const STORAGE_KEY = "cash_clearance_mock_v1";

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function getMonthOffset(offsetMonths) {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  }

  function formatRupiahSimple(num) {
    return "Rp " + Number(num || 0).toLocaleString("id-ID");
  }

  /**
   * Membuat gambar struk sintetis tajam via HTML5 Canvas (JPEG base64)
   * agar fitur "Lihat Nota" dan "Lampiran Nota" ExcelJS bisa langsung diuji di Mode Demo.
   */
  function generateMockReceiptBase64(tx) {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 820;
    const ctx = canvas.getContext("2d");

    // Kertas struk putih bersih
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header bar
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, canvas.width, 108);

    ctx.fillStyle = "#10b981";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText("STRUK PEMBAYARAN (DEMO)", 40, 50);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "18px monospace";
    ctx.fillText(`ID: ${tx.id}  |  Kategori: ${tx.kategori}`, 40, 84);

    // Border struk
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 130, canvas.width - 48, canvas.height - 160);

    // Detail transaksi
    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("RINCIAN TRANSAKSI", 48, 180);

    ctx.strokeStyle = "#cbd5e1";
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(48, 202);
    ctx.lineTo(canvas.width - 48, 202);
    ctx.stroke();
    ctx.setLineDash([]);

    const rows = [
      ["Tanggal", tx.tanggal],
      ["PJ Pengajuan", tx.pj],
      ["Kategori Dana", tx.kategori],
      ["Jumlah Orang", `${tx.jumlahOrang} Orang`],
      ["Harga Satuan", formatRupiahSimple(Math.round(tx.nominal / Math.max(1, tx.jumlahOrang)))],
    ];

    let y = 250;
    rows.forEach(([label, val]) => {
      ctx.fillStyle = "#64748b";
      ctx.font = "20px sans-serif";
      ctx.fillText(label, 48, y);

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 20px sans-serif";
      ctx.fillText(String(val), 250, y);
      y += 46;
    });

    // Keterangan (wrap simple)
    ctx.fillStyle = "#64748b";
    ctx.font = "20px sans-serif";
    ctx.fillText("Keterangan:", 48, y + 10);
    ctx.fillStyle = "#0f172a";
    ctx.font = "20px sans-serif";
    const words = String(tx.keterangan || "-").split(" ");
    let line = "";
    let lineY = y + 44;
    words.forEach((w) => {
      const test = line + w + " ";
      if (ctx.measureText(test).width > canvas.width - 100) {
        ctx.fillText(line.trim(), 48, lineY);
        line = w + " ";
        lineY += 30;
      } else {
        line = test;
      }
    });
    if (line.trim()) ctx.fillText(line.trim(), 48, lineY);

    // Total box
    ctx.fillStyle = "#ecfdf5";
    ctx.fillRect(48, 600, canvas.width - 96, 92);
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 600, canvas.width - 96, 92);

    ctx.fillStyle = "#065f46";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("TOTAL NOMINAL", 70, 636);
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(formatRupiahSimple(tx.nominal), 70, 676);

    // Footer stempel
    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px monospace";
    ctx.fillText("LUNAS • VERIFIED BY CASH CLEARANCE SYSTEM", 48, 748);

    return canvas.toDataURL("image/jpeg", 0.85);
  }

  function createSeedState() {
    const curMonth = getMonthOffset(0);
    const prevMonth = getMonthOffset(-1);

    const jatahBulanan = {
      [curMonth]: {
        Gizidat: 4000000,
        Zymuno: 4000000,
        Admin: 1500000,
        CS: 1500000,
        Leader: 2000000,
        "Dana Cadangan": 2000000
      },
      [prevMonth]: {
        Gizidat: 3500000,
        Zymuno: 3500000,
        Admin: 1200000,
        CS: 1200000,
        Leader: 1500000,
        "Dana Cadangan": 1500000
      }
    };

    const rawTx = [
      {
        id: "TRX-1001",
        tanggal: `${curMonth}-02`,
        bulan: curMonth,
        keterangan: "Makan siang tim konten & editing Gizidat",
        pj: "Anjas",
        kategori: "Gizidat",
        jumlahOrang: 5,
        nominal: 325000
      },
      {
        id: "TRX-1002",
        tanggal: `${curMonth}-03`,
        bulan: curMonth,
        keterangan: "Beli properti syuting & baterai studio Gizidat",
        pj: "Arip",
        kategori: "Gizidat",
        jumlahOrang: 2,
        nominal: 480000
      },
      {
        id: "TRX-1003",
        tanggal: `${curMonth}-04`,
        bulan: curMonth,
        keterangan: "Konsumsi meeting evaluasi campaign Zymuno",
        pj: "Mirza",
        kategori: "Zymuno",
        jumlahOrang: 6,
        nominal: 420000
      },
      {
        id: "TRX-1004",
        tanggal: `${curMonth}-05`,
        bulan: curMonth,
        keterangan: "Transport & akomodasi kunjungan mitra Zymuno",
        pj: "Yoga",
        kategori: "Zymuno",
        jumlahOrang: 2,
        nominal: 650000
      },
      {
        id: "TRX-1005",
        tanggal: `${curMonth}-06`,
        bulan: curMonth,
        keterangan: "ATK kantor, kertas HVS, tinta printer & materai",
        pj: "Veni",
        kategori: "Admin",
        jumlahOrang: 1,
        nominal: 285000
      },
      {
        id: "TRX-1006",
        tanggal: `${curMonth}-07`,
        bulan: curMonth,
        keterangan: "Kopi & snack lembur tim CS closing akhir pekan",
        pj: "Mia",
        kategori: "CS",
        jumlahOrang: 4,
        nominal: 240000
      },
      {
        id: "TRX-1007",
        tanggal: `${curMonth}-08`,
        bulan: curMonth,
        keterangan: "Dinner koordinasi bulanan Leader lintas divisi",
        pj: "Mirza",
        kategori: "Leader",
        jumlahOrang: 6,
        nominal: 780000
      },
      {
        id: "TRX-1008",
        tanggal: `${curMonth}-09`,
        bulan: curMonth,
        keterangan: "Service darurat AC ruang kerja utama",
        pj: "Veni",
        kategori: "Dana Cadangan",
        jumlahOrang: 1,
        nominal: 450000
      },
      {
        id: "TRX-0901",
        tanggal: `${prevMonth}-14`,
        bulan: prevMonth,
        keterangan: "Konsumsi brainstorming iklan Gizidat",
        pj: "Anjas",
        kategori: "Gizidat",
        jumlahOrang: 4,
        nominal: 260000
      },
      {
        id: "TRX-0902",
        tanggal: `${prevMonth}-20`,
        bulan: prevMonth,
        keterangan: "Gathering kecil & reward tim Zymuno",
        pj: "Yoga",
        kategori: "Zymuno",
        jumlahOrang: 5,
        nominal: 550000
      }
    ];

    const transactions = rawTx.map((t, idx) => {
      // Contoh transaksi pertama punya 2 nota agar demo multi-nota langsung terlihat
      const fids = idx === 0 ? [`MOCK-${t.id}-1`, `MOCK-${t.id}-2`] : [`MOCK-${t.id}`];
      return {
        ...t,
        fileIdNota: fids.join(","),
        fileIds: fids,
        linkNota: "",
        links: [],
        notasBase64: [], // Di-generate lazy saat dibutuhkan
        notaBase64: "",
        timestamp: new Date().toISOString()
      };
    });

    return { jatahBulanan, transactions };
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.transactions) && parsed.jatahBulanan) {
          return parsed;
        }
      }
    } catch (_) {
      // Abaikan error storage
    }
    const seed = createSeedState();
    saveState(seed);
    return seed;
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Jika quota penuh (misal banyak foto), tetap jalan di memori
    }
  }

  let memoryState = loadState();

  function buildDashboardPayload(bulan) {
    const state = memoryState;
    const defaultBudget = {
      Gizidat: 4000000,
      Zymuno: 4000000,
      Admin: 1500000,
      CS: 1500000,
      Leader: 2000000,
      "Dana Cadangan": 2000000
    };
    const budget = state.jatahBulanan[bulan] || defaultBudget;
    const txMonth = state.transactions
      .filter((t) => t.bulan === bulan)
      .sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));

    const divisiMap = {};
    window.APP_CONFIG.CATEGORIES.forEach((c) => {
      const jatah = Number(budget[c.key] || 0);
      divisiMap[c.key] = {
        kategori: c.key,
        subtitle: c.subtitle,
        color: c.color,
        jatah,
        terpakai: 0,
        sisa: jatah,
        jumlahTransaksi: 0
      };
    });

    const pjMap = {};
    window.APP_CONFIG.PJ_LIST.forEach((p) => {
      pjMap[p.name] = {
        pj: p.name,
        role: p.role,
        defaultCategory: p.defaultCategory,
        totalPengeluaran: 0,
        jumlahTransaksi: 0
      };
    });

    let totalTerpakai = 0;
    txMonth.forEach((t) => {
      const nom = Number(t.nominal || 0);
      totalTerpakai += nom;
      if (divisiMap[t.kategori]) {
        divisiMap[t.kategori].terpakai += nom;
        divisiMap[t.kategori].jumlahTransaksi += 1;
      }
      if (pjMap[t.pj]) {
        pjMap[t.pj].totalPengeluaran += nom;
        pjMap[t.pj].jumlahTransaksi += 1;
      }
    });

    const divisiSummary = Object.values(divisiMap).map((d) => ({
      ...d,
      sisa: d.jatah - d.terpakai
    }));

    const totalJatah = divisiSummary.reduce((acc, d) => acc + d.jatah, 0);
    const availableMonths = Array.from(
      new Set([
        getMonthOffset(0),
        getMonthOffset(-1),
        ...Object.keys(state.jatahBulanan),
        ...state.transactions.map((t) => t.bulan)
      ])
    )
      .filter(Boolean)
      .sort()
      .reverse();

    return {
      status: "success",
      mode: "mock",
      bulan,
      availableMonths,
      budget,
      summary: {
        totalJatah,
        totalTerpakai,
        sisaDana: totalJatah - totalTerpakai,
        persentasePemakaian: totalJatah > 0 ? Number(((totalTerpakai / totalJatah) * 100).toFixed(1)) : 0
      },
      byDivisi: divisiSummary,
      byPJ: Object.values(pjMap),
      transactions: txMonth
    };
  }

  window.MockAPI = {
    async getDashboard(bulan) {
      await new Promise((r) => setTimeout(r, 200));
      return buildDashboardPayload(bulan);
    },

    async addTransaction(payload) {
      await new Promise((r) => setTimeout(r, 450));
      const imgs = Array.isArray(payload.images) && payload.images.length > 0
        ? payload.images.map((i) => i.imageBase64).filter(Boolean)
        : (payload.imageBase64 ? [payload.imageBase64] : []);
      const baseTs = Date.now();
      const fileIds = imgs.map((_, idx) => `MOCK-${baseTs}-${idx + 1}`);

      const newTx = {
        id: "TRX-" + Math.floor(1000 + Math.random() * 9000),
        tanggal: payload.tanggal,
        bulan: payload.tanggal.slice(0, 7),
        keterangan: payload.keterangan,
        pj: payload.pj,
        kategori: payload.kategori,
        jumlahOrang: Number(payload.jumlahOrang || 1),
        nominal: Number(payload.nominal || 0),
        fileIdNota: fileIds.join(","),
        fileIds,
        linkNota: "",
        links: [],
        notasBase64: imgs,
        notaBase64: imgs[0] || "",
        timestamp: new Date().toISOString()
      };
      memoryState.transactions.unshift(newTx);
      saveState(memoryState);
      return {
        status: "success",
        message: `Pengajuan & ${imgs.length} foto nota tersimpan (Mode Demo Lokal)`,
        data: newTx
      };
    },

    async getReceiptImages(tx) {
      const found = memoryState.transactions.find((t) => t.id === tx.id) || tx;
      if (Array.isArray(found.notasBase64) && found.notasBase64.length > 0) {
        return found.notasBase64;
      }
      if (found.notaBase64) {
        return [found.notaBase64];
      }
      const fids = Array.isArray(found.fileIds) && found.fileIds.length > 0
        ? found.fileIds
        : String(found.fileIdNota || "").split(/[\s,;]+/).filter(Boolean);
      const count = Math.max(1, fids.length);
      const generatedList = [];
      for (let i = 0; i < count; i++) {
        generatedList.push(generateMockReceiptBase64({
          ...found,
          id: count > 1 ? `${found.id} (Nota ${i + 1}/${count})` : found.id
        }));
      }
      found.notasBase64 = generatedList;
      found.notaBase64 = generatedList[0] || "";
      return generatedList;
    },

    async getReceiptImage(tx) {
      const list = await this.getReceiptImages(tx);
      return list[0] || "";
    },

    async getExportData(bulan) {
      await new Promise((r) => setTimeout(r, 350));
      const txMonth = memoryState.transactions
        .filter((t) => t.bulan === bulan)
        .sort((a, b) => (a.tanggal > b.tanggal ? 1 : -1));

      const enriched = [];
      for (const t of txMonth) {
        const imgs = await this.getReceiptImages(t);
        const notas = imgs.map((dataUrl, idx) => ({
          fileId: (t.fileIds && t.fileIds[idx]) || `MOCK-${t.id}-${idx + 1}`,
          mimeType: "image/jpeg",
          base64: dataUrl
        }));
        enriched.push({
          ...t,
          notas,
          notaBase64: imgs[0] || "",
          notaMimeType: "image/jpeg"
        });
      }

      return {
        status: "success",
        bulan,
        transactions: enriched
      };
    },

    async backupExcel(payload) {
      await new Promise((r) => setTimeout(r, 400));
      return {
        status: "success",
        message: `Backup simulasi berhasil (${payload.fileName})`,
        fileUrl: "#"
      };
    },

    async verifyAdmin(payload) {
      await new Promise((r) => setTimeout(r, 150));
      const activePin = memoryState.adminPin || "admin123";
      if (String(payload.pin || payload.adminPin || "") !== activePin) {
        throw new Error("PIN Admin salah.");
      }
      return { status: "success", role: "admin", message: "Login Admin berhasil (Mode Demo)." };
    },

    async changeAdminPin(payload) {
      await new Promise((r) => setTimeout(r, 150));
      const activePin = memoryState.adminPin || "admin123";
      if (String(payload.currentPin || payload.adminPin || "") !== activePin) {
        throw new Error("PIN Admin saat ini salah.");
      }
      const newPin = String(payload.newPin || "").trim();
      if (newPin.length < 4) {
        throw new Error("PIN Admin baru minimal 4 karakter.");
      }
      memoryState.adminPin = newPin;
      saveState(memoryState);
      return { status: "success", message: "PIN Admin berhasil diperbarui (Mode Demo)." };
    },

    async updateTransaction(payload) {
      const activePin = memoryState.adminPin || "admin123";
      if (String(payload.adminPin || "") !== activePin) {
        throw new Error("Akses ditolak: PIN Admin tidak valid.");
      }
      await new Promise((r) => setTimeout(r, 300));
      const idx = memoryState.transactions.findIndex((t) => t.id === payload.id);
      if (idx === -1) throw new Error("Transaksi tidak ditemukan.");

      const existing = memoryState.transactions[idx];
      const existingIds = Array.isArray(existing.fileIds) && existing.fileIds.length > 0
        ? existing.fileIds
        : String(existing.fileIdNota || "").split(/[\s,;]+/).filter(Boolean);
      const existingImgs = Array.isArray(existing.notasBase64) && existing.notasBase64.length > 0
        ? existing.notasBase64
        : (existing.notaBase64 ? [existing.notaBase64] : []);

      let finalIds = existingIds.slice();
      let finalImgs = existingImgs.slice();

      if (Array.isArray(payload.keepFileIds) || Array.isArray(payload.images)) {
        const keepSet = new Set((payload.keepFileIds || existingIds).map((s) => String(s).trim()));
        finalIds = [];
        finalImgs = [];
        existingIds.forEach((fid, i) => {
          if (keepSet.has(fid)) {
            finalIds.push(fid);
            if (existingImgs[i]) finalImgs.push(existingImgs[i]);
          }
        });
        const addedImgs = (payload.images || []).map((i) => i.imageBase64).filter(Boolean);
        addedImgs.forEach((dataUrl, i) => {
          finalIds.push(`MOCK-${Date.now()}-${i + 1}`);
          finalImgs.push(dataUrl);
        });
      } else if (payload.imageBase64) {
        finalIds = [`MOCK-${Date.now()}`];
        finalImgs = [payload.imageBase64];
      }

      const updated = {
        ...existing,
        tanggal: payload.tanggal,
        bulan: payload.tanggal.slice(0, 7),
        keterangan: payload.keterangan,
        pj: payload.pj,
        kategori: payload.kategori,
        jumlahOrang: Number(payload.jumlahOrang || 1),
        nominal: Number(payload.nominal || 0),
        fileIdNota: finalIds.join(","),
        fileIds: finalIds,
        notasBase64: finalImgs,
        notaBase64: finalImgs[0] || "",
        timestamp: new Date().toISOString()
      };
      memoryState.transactions[idx] = updated;
      saveState(memoryState);
      return {
        status: "success",
        message: "Transaksi diperbarui (Mode Demo Lokal).",
        data: updated
      };
    },

    async deleteTransaction(payload) {
      const activePin = memoryState.adminPin || "admin123";
      if (String(payload.adminPin || "") !== activePin) {
        throw new Error("Akses ditolak: PIN Admin tidak valid.");
      }
      await new Promise((r) => setTimeout(r, 250));
      const before = memoryState.transactions.length;
      memoryState.transactions = memoryState.transactions.filter((t) => t.id !== payload.id);
      if (memoryState.transactions.length === before) {
        throw new Error("Transaksi tidak ditemukan.");
      }
      saveState(memoryState);
      return {
        status: "success",
        message: "Transaksi berhasil dihapus (Mode Demo Lokal)."
      };
    },

    async saveBudget(payload) {
      const activePin = memoryState.adminPin || "admin123";
      if (String(payload.adminPin || "") !== activePin) {
        throw new Error("Akses ditolak: PIN Admin tidak valid.");
      }
      await new Promise((r) => setTimeout(r, 250));
      memoryState.jatahBulanan[payload.bulan] = {
        Gizidat: Number(payload.Gizidat || 0),
        Zymuno: Number(payload.Zymuno || 0),
        Admin: Number(payload.Admin || 0),
        CS: Number(payload.CS || 0),
        Leader: Number(payload.Leader || 0),
        "Dana Cadangan": Number(payload["Dana Cadangan"] || 0)
      };
      saveState(memoryState);
      return {
        status: "success",
        message: `Jatah dana periode ${payload.bulan} tersimpan (Mode Demo Lokal).`
      };
    }
  };
})();
