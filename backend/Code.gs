/**
 * ============================================================================
 * BACKEND GOOGLE APPS SCRIPT — Cash Clearance & Dana Sharing
 * ============================================================================
 * Deploy sebagai Web App:
 *   - Execute as: Me (akun pemilik Spreadsheet & Drive)
 *   - Who has access: Anyone
 *
 * Jangan lupa jalankan fungsi setupInitialSheets() sekali dari editor Apps Script
 * untuk membuat sheet "Transaksi" dan "Jatah_Bulanan" secara otomatis.
 */

// ==================== KONFIGURASI UTAMA ====================
const SPREADSHEET_ID = "ISI_ID_SPREADSHEET_ANDA_DI_SINI";
const FOLDER_ID_NOTA = "ISI_ID_FOLDER_DRIVE_NOTA_DI_SINI";
const FOLDER_ID_EXCEL = "ISI_ID_FOLDER_DRIVE_ARSIP_EXCEL_DI_SINI";
const ADMIN_PIN = "admin123"; // Ganti PIN/Password Admin sesuai kebutuhan Anda

const SHEET_TRANSAKSI = "Transaksi";
const SHEET_JATAH = "Jatah_Bulanan";

const PJ_CONFIG = [
  { name: "Anjas", defaultCategory: "Gizidat", role: "Tim Gizidat" },
  { name: "Arip", defaultCategory: "Gizidat", role: "Tim Gizidat" },
  { name: "Mirza", defaultCategory: "Zymuno", role: "Tim Zymuno" },
  { name: "Yoga", defaultCategory: "Zymuno", role: "Tim Zymuno" },
  { name: "Veni", defaultCategory: "Admin", role: "Admin Operasional" },
  { name: "Mia", defaultCategory: "CS", role: "Customer Service" }
];

const CATEGORIES_CONFIG = [
  { key: "Gizidat", subtitle: "PJ: Anjas + Arip", color: "emerald" },
  { key: "Zymuno", subtitle: "PJ: Mirza + Yoga", color: "blue" },
  { key: "Admin", subtitle: "PJ: Veni", color: "violet" },
  { key: "CS", subtitle: "PJ: Mia", color: "cyan" },
  { key: "Leader", subtitle: "Kategori Khusus Leader", color: "amber" },
  { key: "Dana Cadangan", subtitle: "Alokasi Dana Cadangan", color: "slate" }
];

// ==================== SETUP AWAL SHEET ====================
/**
 * Jalankan fungsi ini secara manual satu kali dari Apps Script Editor
 * untuk membuat sheet Transaksi & Jatah_Bulanan beserta header dan contoh data.
 */
function setupInitialSheets() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  // 1. Sheet Transaksi
  let txSheet = ss.getSheetByName(SHEET_TRANSAKSI);
  if (!txSheet) {
    txSheet = ss.insertSheet(SHEET_TRANSAKSI);
  }
  if (txSheet.getLastRow() === 0) {
    const txHeaders = [
      "ID",
      "Tanggal",
      "Bulan",
      "Keterangan",
      "PJ",
      "Kategori",
      "Jumlah_Orang",
      "Nominal",
      "File_ID_Nota",
      "Link_Nota",
      "Timestamp"
    ];
    txSheet.getRange(1, 1, 1, txHeaders.length).setValues([txHeaders]);
    txSheet.getRange(1, 1, 1, txHeaders.length)
      .setFontWeight("bold")
      .setBackground("#0f172a")
      .setFontColor("#ffffff");
    txSheet.setFrozenRows(1);
    // Pastikan kolom Bulan diformat sebagai Plain Text agar "YYYY-MM" tidak berubah jadi Date
    txSheet.getRange("C:C").setNumberFormat("@");
  }

  // 2. Sheet Jatah_Bulanan
  let jatahSheet = ss.getSheetByName(SHEET_JATAH);
  if (!jatahSheet) {
    jatahSheet = ss.insertSheet(SHEET_JATAH);
  }
  if (jatahSheet.getLastRow() === 0) {
    const jatahHeaders = [
      "Bulan",
      "Gizidat",
      "Zymuno",
      "Admin",
      "CS",
      "Leader",
      "Dana_Cadangan"
    ];
    jatahSheet.getRange(1, 1, 1, jatahHeaders.length).setValues([jatahHeaders]);
    jatahSheet.getRange(1, 1, 1, jatahHeaders.length)
      .setFontWeight("bold")
      .setBackground("#065f46")
      .setFontColor("#ffffff");
    jatahSheet.setFrozenRows(1);
    jatahSheet.getRange("A:A").setNumberFormat("@");

    const currentMonth = Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone(),
      "yyyy-MM"
    );
    jatahSheet.appendRow([
      currentMonth,
      4000000,
      4000000,
      1500000,
      1500000,
      2000000,
      2000000
    ]);
  }
}

// ==================== HTTP ENTRYPOINTS ====================
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || "getDashboard";

    if (action === "getDashboard") {
      return jsonResponse(handleGetDashboard(params.bulan));
    }
    if (action === "getExportData") {
      return jsonResponse(handleGetExportData(params.bulan));
    }
    if (action === "getReceiptImage") {
      return jsonResponse(handleGetReceiptImage(params.fileIds || params.fileId));
    }

    return jsonResponse({ status: "error", message: "Action GET tidak dikenali: " + action });
  } catch (err) {
    return jsonResponse({ status: "error", message: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    const rawBody = (e && e.postData && e.postData.contents) || "{}";
    const payload = JSON.parse(rawBody);
    const action = payload.action || "";

    if (action === "verifyAdmin") {
      verifyAdminPin(payload.pin || payload.adminPin);
      return jsonResponse({ status: "success", role: "admin", message: "Login Admin berhasil." });
    }
    if (action === "changeAdminPin") {
      return jsonResponse(handleChangeAdminPin(payload));
    }
    if (action === "addTransaction") {
      return jsonResponse(handleAddTransaction(payload));
    }
    if (action === "updateTransaction") {
      return jsonResponse(handleUpdateTransaction(payload));
    }
    if (action === "deleteTransaction") {
      return jsonResponse(handleDeleteTransaction(payload));
    }
    if (action === "saveBudget") {
      return jsonResponse(handleSaveBudget(payload));
    }
    if (action === "backupExcel") {
      return jsonResponse(handleBackupExcel(payload));
    }
    if (action === "getDashboard") {
      return jsonResponse(handleGetDashboard(payload.bulan));
    }
    if (action === "getExportData") {
      return jsonResponse(handleGetExportData(payload.bulan));
    }

    return jsonResponse({ status: "error", message: "Action POST tidak dikenali: " + action });
  } catch (err) {
    return jsonResponse({ status: "error", message: err.message || String(err) });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ==================== HELPER NORMALISASI DATA ====================
function normalizeDateStr(val) {
  if (!val) return "";
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(val).trim().slice(0, 10);
}

function normalizeMonthStr(val) {
  if (!val) return "";
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM");
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}/.test(str)) return str.slice(0, 7);
  return str;
}

function parseFileIds(val) {
  return String(val || "").split(/[\s,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
}

function parseLinks(val) {
  return String(val || "").split(/[\r\n,]+/).map(function (s) { return s.trim(); }).filter(Boolean);
}

function getAllTransactions(ss) {
  const sheet = ss.getSheetByName(SHEET_TRANSAKSI);
  if (!sheet || sheet.getLastRow() <= 1) return [];

  const values = sheet.getDataRange().getValues();
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (!r[0] && !r[3]) continue;
    const tanggal = normalizeDateStr(r[1]);
    const bulan = normalizeMonthStr(r[2]) || (tanggal ? tanggal.slice(0, 7) : "");
    const fileIdNota = String(r[8] || "");
    const linkNota = String(r[9] || "");
    rows.push({
      id: String(r[0] || ""),
      tanggal: tanggal,
      bulan: bulan,
      keterangan: String(r[3] || ""),
      pj: String(r[4] || ""),
      kategori: String(r[5] || ""),
      jumlahOrang: Number(r[6] || 1),
      nominal: Number(r[7] || 0),
      fileIdNota: fileIdNota,
      linkNota: linkNota,
      fileIds: parseFileIds(fileIdNota),
      links: parseLinks(linkNota),
      timestamp: r[10] ? String(r[10]) : ""
    });
  }
  return rows;
}

function getBudgetMap(ss) {
  const sheet = ss.getSheetByName(SHEET_JATAH);
  const map = {};
  if (!sheet || sheet.getLastRow() <= 1) return map;

  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    const bulan = normalizeMonthStr(r[0]);
    if (!bulan) continue;
    map[bulan] = {
      Gizidat: Number(r[1] || 0),
      Zymuno: Number(r[2] || 0),
      Admin: Number(r[3] || 0),
      CS: Number(r[4] || 0),
      Leader: Number(r[5] || 0),
      "Dana Cadangan": Number(r[6] || 0)
    };
  }
  return map;
}

// ==================== HANDLER: DASHBOARD ====================
function handleGetDashboard(requestedBulan) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const currentMonth = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM");
  const bulan = normalizeMonthStr(requestedBulan) || currentMonth;

  const allTx = getAllTransactions(ss);
  const budgetMap = getBudgetMap(ss);

  const budget = budgetMap[bulan] || {
    Gizidat: 0,
    Zymuno: 0,
    Admin: 0,
    CS: 0,
    Leader: 0,
    "Dana Cadangan": 0
  };

  const txMonth = allTx
    .filter((t) => t.bulan === bulan)
    .sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));

  const divisiMap = {};
  CATEGORIES_CONFIG.forEach((c) => {
    const jatah = Number(budget[c.key] || 0);
    divisiMap[c.key] = {
      kategori: c.key,
      subtitle: c.subtitle,
      color: c.color,
      jatah: jatah,
      terpakai: 0,
      sisa: jatah,
      jumlahTransaksi: 0
    };
  });

  const pjMap = {};
  PJ_CONFIG.forEach((p) => {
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

  const byDivisi = Object.keys(divisiMap).map((k) => {
    const d = divisiMap[k];
    d.sisa = d.jatah - d.terpakai;
    return d;
  });

  const totalJatah = byDivisi.reduce((acc, d) => acc + d.jatah, 0);
  const monthSet = {};
  monthSet[currentMonth] = true;
  Object.keys(budgetMap).forEach((m) => (monthSet[m] = true));
  allTx.forEach((t) => {
    if (t.bulan) monthSet[t.bulan] = true;
  });

  const availableMonths = Object.keys(monthSet).sort().reverse();

  return {
    status: "success",
    mode: "live",
    bulan: bulan,
    availableMonths: availableMonths,
    budget: budget,
    summary: {
      totalJatah: totalJatah,
      totalTerpakai: totalTerpakai,
      sisaDana: totalJatah - totalTerpakai,
      persentasePemakaian: totalJatah > 0 ? Number(((totalTerpakai / totalJatah) * 100).toFixed(1)) : 0
    },
    byDivisi: byDivisi,
    byPJ: Object.keys(pjMap).map((k) => pjMap[k]),
    transactions: txMonth
  };
}

// ==================== HELPER: ADMIN & UPLOAD NOTA ====================
function getActiveAdminPin() {
  const saved = PropertiesService.getScriptProperties().getProperty("ADMIN_PIN");
  return saved ? String(saved) : String(ADMIN_PIN);
}

function verifyAdminPin(pin) {
  if (String(pin || "") !== getActiveAdminPin()) {
    throw new Error("Akses ditolak: PIN Admin salah atau sesi Admin belum aktif.");
  }
}

function handleChangeAdminPin(payload) {
  verifyAdminPin(payload.currentPin || payload.adminPin);
  const newPin = String(payload.newPin || "").trim();
  if (newPin.length < 4) {
    throw new Error("PIN/Password Admin baru minimal 4 karakter.");
  }
  PropertiesService.getScriptProperties().setProperty("ADMIN_PIN", newPin);
  return {
    status: "success",
    message: "PIN Admin berhasil diubah dan langsung aktif!"
  };
}

function saveNotaToDrive(imageBase64, mimeType, fileName) {
  const folderNota = DriveApp.getFolderById(FOLDER_ID_NOTA);
  const rawData = String(imageBase64);
  const base64Part = rawData.indexOf(",") >= 0 ? rawData.split(",")[1] : rawData;
  const bytes = Utilities.base64Decode(base64Part);
  const blob = Utilities.newBlob(bytes, mimeType || "image/jpeg", fileName);
  const file = folderNota.createFile(blob);
  return {
    fileIdNota: file.getId(),
    linkNota: file.getUrl()
  };
}

function uploadPayloadImages(payload, tanggal, pj) {
  const list = Array.isArray(payload.images) && payload.images.length > 0
    ? payload.images
    : (payload.imageBase64 ? [{ imageBase64: payload.imageBase64, mimeType: payload.mimeType, fileName: payload.fileName }] : []);

  const fileIds = [];
  const links = [];
  list.forEach(function (img, idx) {
    if (!img || !img.imageBase64) return;
    const fileName = img.fileName || ("Nota_" + tanggal + "_" + pj + "_" + (idx + 1) + "_" + Date.now() + ".jpg");
    const uploaded = saveNotaToDrive(img.imageBase64, img.mimeType, fileName);
    fileIds.push(uploaded.fileIdNota);
    links.push(uploaded.linkNota);
  });
  return { fileIds: fileIds, links: links };
}

// ==================== HANDLER: ADD TRANSACTION ====================
function handleAddTransaction(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let txSheet = ss.getSheetByName(SHEET_TRANSAKSI);
    if (!txSheet) {
      setupInitialSheets();
      txSheet = ss.getSheetByName(SHEET_TRANSAKSI);
    }

    const tanggal = normalizeDateStr(payload.tanggal);
    const bulan = tanggal ? tanggal.slice(0, 7) : "";
    const keterangan = String(payload.keterangan || "").trim();
    const pj = String(payload.pj || "").trim();
    const kategori = String(payload.kategori || "").trim();
    const jumlahOrang = Math.max(1, Number(payload.jumlahOrang || 1));
    const nominal = Number(payload.nominal || 0);

    if (!tanggal || !keterangan || !pj || !kategori || nominal <= 0) {
      throw new Error("Data transaksi tidak lengkap atau nominal <= 0.");
    }

    const uploaded = uploadPayloadImages(payload, tanggal, pj);
    const fileIds = uploaded.fileIds;
    const links = uploaded.links;
    const fileIdNota = fileIds.join(",");
    const linkNota = links.join("\n");

    const id = "TRX-" + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyMMddHHmmss");
    const timestamp = new Date().toISOString();

    txSheet.appendRow([
      id,
      tanggal,
      bulan,
      keterangan,
      pj,
      kategori,
      jumlahOrang,
      nominal,
      fileIdNota,
      linkNota,
      timestamp
    ]);

    return {
      status: "success",
      message: "Pengajuan & " + fileIds.length + " foto nota berhasil disimpan ke Google Drive!",
      data: {
        id: id,
        tanggal: tanggal,
        bulan: bulan,
        keterangan: keterangan,
        pj: pj,
        kategori: kategori,
        jumlahOrang: jumlahOrang,
        nominal: nominal,
        fileIdNota: fileIdNota,
        linkNota: linkNota,
        fileIds: fileIds,
        links: links,
        timestamp: timestamp
      }
    };
  } finally {
    lock.releaseLock();
  }
}

// ==================== HANDLER: UPDATE TRANSACTION (ADMIN) ====================
function handleUpdateTransaction(payload) {
  verifyAdminPin(payload.adminPin);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const id = String(payload.id || "").trim();
    if (!id) throw new Error("ID transaksi wajib diisi.");

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const txSheet = ss.getSheetByName(SHEET_TRANSAKSI);
    if (!txSheet || txSheet.getLastRow() <= 1) {
      throw new Error("Sheet Transaksi kosong atau tidak ditemukan.");
    }

    const values = txSheet.getDataRange().getValues();
    let targetRowIdx = -1;
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0] || "").trim() === id) {
        targetRowIdx = i + 1;
        break;
      }
    }
    if (targetRowIdx === -1) {
      throw new Error("Transaksi dengan ID " + id + " tidak ditemukan.");
    }

    const tanggal = normalizeDateStr(payload.tanggal);
    const bulan = tanggal ? tanggal.slice(0, 7) : "";
    const keterangan = String(payload.keterangan || "").trim();
    const pj = String(payload.pj || "").trim();
    const kategori = String(payload.kategori || "").trim();
    const jumlahOrang = Math.max(1, Number(payload.jumlahOrang || 1));
    const nominal = Number(payload.nominal || 0);

    if (!tanggal || !keterangan || !pj || !kategori || nominal <= 0) {
      throw new Error("Data transaksi tidak lengkap atau nominal <= 0.");
    }

    const oldIds = parseFileIds(values[targetRowIdx - 1][8]);
    const oldLinks = parseLinks(values[targetRowIdx - 1][9]);

    let finalIds = oldIds.slice();
    let finalLinks = oldLinks.slice();

    if (Array.isArray(payload.keepFileIds) || Array.isArray(payload.images)) {
      const keepSet = {};
      (payload.keepFileIds || oldIds).forEach(function (fid) { keepSet[String(fid).trim()] = true; });

      finalIds = [];
      finalLinks = [];
      oldIds.forEach(function (fid, idx) {
        if (keepSet[fid]) {
          finalIds.push(fid);
          if (oldLinks[idx]) finalLinks.push(oldLinks[idx]);
        } else {
          try {
            DriveApp.getFileById(fid).setTrashed(true);
          } catch (e) {}
        }
      });

      const added = uploadPayloadImages(payload, tanggal, pj);
      finalIds = finalIds.concat(added.fileIds);
      finalLinks = finalLinks.concat(added.links);
    } else if (payload.imageBase64) {
      const uploaded = uploadPayloadImages(payload, tanggal, pj);
      oldIds.forEach(function (fid) {
        try {
          DriveApp.getFileById(fid).setTrashed(true);
        } catch (e) {}
      });
      finalIds = uploaded.fileIds;
      finalLinks = uploaded.links;
    }

    const fileIdNota = finalIds.join(",");
    const linkNota = finalLinks.join("\n");

    const timestamp = new Date().toISOString();
    txSheet.getRange(targetRowIdx, 2, 1, 10).setValues([[
      tanggal,
      bulan,
      keterangan,
      pj,
      kategori,
      jumlahOrang,
      nominal,
      fileIdNota,
      linkNota,
      timestamp
    ]]);

    return {
      status: "success",
      message: "Transaksi berhasil diperbarui!",
      data: {
        id: id,
        tanggal: tanggal,
        bulan: bulan,
        keterangan: keterangan,
        pj: pj,
        kategori: kategori,
        jumlahOrang: jumlahOrang,
        nominal: nominal,
        fileIdNota: fileIdNota,
        linkNota: linkNota,
        fileIds: finalIds,
        links: finalLinks,
        timestamp: timestamp
      }
    };
  } finally {
    lock.releaseLock();
  }
}

// ==================== HANDLER: DELETE TRANSACTION (ADMIN) ====================
function handleDeleteTransaction(payload) {
  verifyAdminPin(payload.adminPin);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const id = String(payload.id || "").trim();
    if (!id) throw new Error("ID transaksi wajib diisi.");

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const txSheet = ss.getSheetByName(SHEET_TRANSAKSI);
    if (!txSheet || txSheet.getLastRow() <= 1) {
      throw new Error("Sheet Transaksi kosong atau tidak ditemukan.");
    }

    const values = txSheet.getDataRange().getValues();
    let targetRowIdx = -1;
    let fileIds = [];
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0] || "").trim() === id) {
        targetRowIdx = i + 1;
        fileIds = parseFileIds(values[i][8]);
        break;
      }
    }
    if (targetRowIdx === -1) {
      throw new Error("Transaksi dengan ID " + id + " tidak ditemukan.");
    }

    fileIds.forEach(function (fid) {
      try {
        DriveApp.getFileById(fid).setTrashed(true);
      } catch (e) {
        // Lanjutkan penghapusan baris meski file Drive sudah terhapus manual
      }
    });

    txSheet.deleteRow(targetRowIdx);

    return {
      status: "success",
      message: "Transaksi dan seluruh lampiran nota berhasil dihapus.",
      deletedId: id
    };
  } finally {
    lock.releaseLock();
  }
}

// ==================== HANDLER: SAVE BUDGET / JATAH BULANAN (ADMIN) ====================
function handleSaveBudget(payload) {
  verifyAdminPin(payload.adminPin);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const bulan = normalizeMonthStr(payload.bulan);
    if (!bulan || !/^\d{4}-\d{2}$/.test(bulan)) {
      throw new Error("Format bulan harus YYYY-MM.");
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let jatahSheet = ss.getSheetByName(SHEET_JATAH);
    if (!jatahSheet) {
      setupInitialSheets();
      jatahSheet = ss.getSheetByName(SHEET_JATAH);
    }

    const rowValues = [
      bulan,
      Math.max(0, Number(payload.Gizidat || 0)),
      Math.max(0, Number(payload.Zymuno || 0)),
      Math.max(0, Number(payload.Admin || 0)),
      Math.max(0, Number(payload.CS || 0)),
      Math.max(0, Number(payload.Leader || 0)),
      Math.max(0, Number(payload["Dana Cadangan"] !== undefined ? payload["Dana Cadangan"] : payload.Dana_Cadangan || 0))
    ];

    const values = jatahSheet.getDataRange().getValues();
    let targetRowIdx = -1;
    for (let i = 1; i < values.length; i++) {
      if (normalizeMonthStr(values[i][0]) === bulan) {
        targetRowIdx = i + 1;
        break;
      }
    }

    if (targetRowIdx > 0) {
      jatahSheet.getRange(targetRowIdx, 1, 1, 7).setValues([rowValues]);
      jatahSheet.getRange(targetRowIdx, 1).setNumberFormat("@");
    } else {
      jatahSheet.appendRow(rowValues);
      const lastRow = jatahSheet.getLastRow();
      jatahSheet.getRange(lastRow, 1).setNumberFormat("@");
    }

    return {
      status: "success",
      message: "Jatah dana periode " + bulan + " berhasil disimpan!",
      bulan: bulan
    };
  } finally {
    lock.releaseLock();
  }
}

// ==================== HANDLER: GET RECEIPT IMAGE(S) ====================
function handleGetReceiptImage(fileIdParam) {
  const ids = parseFileIds(fileIdParam);
  if (ids.length === 0) throw new Error("fileId wajib diisi.");

  const images = [];
  ids.forEach(function (fid) {
    try {
      const file = DriveApp.getFileById(fid);
      const blob = file.getBlob();
      images.push({
        fileId: fid,
        mimeType: blob.getContentType() || "image/jpeg",
        base64: Utilities.base64Encode(blob.getBytes())
      });
    } catch (e) {
      // Abaikan file yang sudah dihapus manual di Drive
    }
  });

  if (images.length === 0) {
    throw new Error("File nota tidak ditemukan di Google Drive.");
  }

  return {
    status: "success",
    fileId: images[0].fileId,
    mimeType: images[0].mimeType,
    base64: images[0].base64,
    images: images
  };
}

// ==================== HANDLER: GET EXPORT DATA ====================
function handleGetExportData(requestedBulan) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const currentMonth = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM");
  const bulan = normalizeMonthStr(requestedBulan) || currentMonth;

  const txMonth = getAllTransactions(ss)
    .filter((t) => t.bulan === bulan)
    .sort((a, b) => (a.tanggal > b.tanggal ? 1 : -1));

  const enriched = txMonth.map((t) => {
    const ids = t.fileIds && t.fileIds.length > 0 ? t.fileIds : parseFileIds(t.fileIdNota);
    const notas = [];
    ids.forEach(function (fid) {
      try {
        const file = DriveApp.getFileById(fid);
        const blob = file.getBlob();
        notas.push({
          fileId: fid,
          mimeType: blob.getContentType() || "image/jpeg",
          base64: Utilities.base64Encode(blob.getBytes())
        });
      } catch (e) {
        // Jika file tidak ditemukan / terhapus di Drive, lanjutkan tanpa menghentikan export
      }
    });

    return {
      id: t.id,
      tanggal: t.tanggal,
      bulan: t.bulan,
      keterangan: t.keterangan,
      pj: t.pj,
      kategori: t.kategori,
      jumlahOrang: t.jumlahOrang,
      nominal: t.nominal,
      fileIdNota: t.fileIdNota,
      linkNota: t.linkNota,
      fileIds: ids,
      links: t.links || parseLinks(t.linkNota),
      notas: notas,
      notaBase64: notas.length > 0 ? notas[0].base64 : "",
      notaMimeType: notas.length > 0 ? notas[0].mimeType : "image/jpeg"
    };
  });

  return {
    status: "success",
    bulan: bulan,
    transactions: enriched
  };
}

// ==================== HANDLER: BACKUP EXCEL KE DRIVE ====================
function handleBackupExcel(payload) {
  if (!payload.fileBase64 || !payload.fileName) {
    throw new Error("Data fileBase64 atau fileName tidak ditemukan.");
  }

  const folderExcel = DriveApp.getFolderById(FOLDER_ID_EXCEL);
  const raw = String(payload.fileBase64);
  const base64Part = raw.indexOf(",") >= 0 ? raw.split(",")[1] : raw;
  const bytes = Utilities.base64Decode(base64Part);

  const blob = Utilities.newBlob(
    bytes,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    payload.fileName
  );
  const savedFile = folderExcel.createFile(blob);

  return {
    status: "success",
    message: "Backup Excel otomatis tersimpan ke Google Drive (" + payload.fileName + ").",
    fileId: savedFile.getId(),
    fileUrl: savedFile.getUrl()
  };
}
