/**
 * BACKEND MONITORING SENSUS/SURVEI
 * ---------------------------------
 * Script ini dipasang di Google Sheet (Extensions > Apps Script), lalu
 * di-deploy sebagai Web App. Web App ini menjadi API yang dipanggil oleh
 * website dashboard (index.html) untuk baca (GET) dan update (POST) data.
 *
 * STRUKTUR SHEET YANG DIHARAPKAN
 * Buat 1 sheet bernama "Data" dengan kolom (baris 1 = header, persis ini):
 *
 * Kegiatan | Wilayah | Petugas | Target | Realisasi | Dokumen_Lengkap | Dokumen_Belum | Status | Update_Terakhir
 *
 * Contoh isi satu baris:
 * Sensus Penduduk 2026 | Kec. Pangkalpinang | Budi Santoso | 150 | 98 | 90 | 8 | Proses | 2026-08-10
 *
 * Keterangan kolom:
 * - Kegiatan        : nama sensus/survei (misal "Sensus Penduduk 2026")
 * - Wilayah          : wilayah tugas petugas (kecamatan/desa)
 * - Petugas          : nama petugas lapangan
 * - Target           : jumlah target responden/dokumen petugas itu
 * - Realisasi        : jumlah yang sudah diselesaikan
 * - Dokumen_Lengkap  : jumlah dokumen yang sudah lengkap diverifikasi
 * - Dokumen_Belum    : jumlah dokumen yang belum lengkap
 * - Status           : "Selesai" / "Proses" / "Terlambat" (diisi manual atau lihat rumus di bawah)
 * - Update_Terakhir  : tanggal update terakhir (format YYYY-MM-DD)
 */

const SHEET_NAME = "Data";

function doGet(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  const values = sheet.getDataRange().getValues();
  const headers = values.shift();

  const rows = values
    .filter(row => row.some(cell => cell !== "")) // buang baris kosong
    .map((row, i) => {
      const obj = {};
      headers.forEach((h, idx) => (obj[h] = row[idx]));
      obj._row = i + 2; // nomor baris asli di sheet, dipakai untuk update
      return obj;
    });

  return jsonResponse({ ok: true, data: rows, lastUpdated: new Date().toISOString() });
}

/**
 * Update satu baris berdasarkan _row (nomor baris di sheet).
 * Body request (JSON) contoh:
 * { "_row": 5, "Realisasi": 102, "Dokumen_Lengkap": 95, "Dokumen_Belum": 7, "Status": "Proses" }
 */
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];

    if (!payload._row) {
      return jsonResponse({ ok: false, error: "Field _row wajib diisi (nomor baris yang mau diupdate)." });
    }

    headers.forEach((h, idx) => {
      if (h === "" ) return;
      if (Object.prototype.hasOwnProperty.call(payload, h)) {
        sheet.getRange(payload._row, idx + 1).setValue(payload[h]);
      }
    });

    // selalu update kolom Update_Terakhir ke hari ini
    const updateCol = headers.indexOf("Update_Terakhir") + 1;
    if (updateCol > 0) {
      sheet.getRange(payload._row, updateCol).setValue(
        Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd")
      );
    }

    return jsonResponse({ ok: true, updatedRow: payload._row });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
