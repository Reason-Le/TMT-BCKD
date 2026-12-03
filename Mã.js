/**
 * TMT-EGREEN EXECUTIVE DASHBOARD v3.8 (FAST GZIP + CHUNKED CACHE)
 * - Đọc động theo tên tiêu đề cột -> Không bao giờ lệch cột khi thêm/chèn cột mới
 * - Doanh thu dùng thống nhất cột Doanh_thu_sau_giam_VAT
 * - Báo rõ mốc giờ phiên sạc mới nhất & trạng thái "Hôm nay chưa hết ngày"
 * - Bước 1 (Fast): JSON thuần lưu CACHE_FAST_PREFIX
 * - Bước 2 (Detail): Nén Gzip Base64 ('GZ:...') giảm ~8 lần dung lượng, lưu CACHE_DETAIL_PREFIX
 * - Không cần cấp quyền Google Drive (chỉ dùng SpreadsheetApp + CacheService)
 */

const CACHE_FAST_PREFIX   = 'TMT_DASH_V39_FAST_';
const CACHE_DETAIL_PREFIX = 'TMT_DASH_V39_DET_';
const CACHE_TTL_SEC       = 21600; // 6 giờ (mức tối đa của CacheService)
const CHUNK_SIZE          = 25000; // An toàn dưới ngưỡng 100KB cho tiếng Việt UTF-8

/* ==================== MAPPING 64 TỈNH THÀNH CŨ ==================== */

const PROVINCE_64_MAP = {
  'E.AGI0001': 'Kiên Giang',
  'E.BNI0001': 'Bắc Giang', 'E.BNI0004': 'Bắc Giang', 'E.BNI0005': 'Bắc Giang', 'E.BNI0098': 'Bắc Giang',
  'E.BNI0002': 'Bắc Ninh',  'E.BNI0003': 'Bắc Ninh',  'E.BNI0006': 'Bắc Ninh',
  'E.CTH0001': 'Cần Thơ',
  'E.DLA0001': 'Đắk Lắk',   'E.DLA0002': 'Đắk Lắk',   'E.DLA0003': 'Đắk Lắk',   'E.DLA0004': 'Đắk Lắk', 'E.DLA0006': 'Đắk Lắk',
  'E.DNI0001': 'Đồng Nai',  'E.DNI0002': 'Đồng Nai',  'E.DNI0003': 'Đồng Nai',  'E.DNI0004': 'Đồng Nai', 'E.DNI0005': 'Đồng Nai', 'E.DNI0006': 'Đồng Nai',
  'E.DNO0001': 'Đắk Nông',
  'E.GLA0001': 'Bình Định',
  'E.HCM0001': 'TP Hồ Chí Minh', 'E.HCM0002': 'TP Hồ Chí Minh', 'E.HCM0004': 'TP Hồ Chí Minh',
  'E.HCM0006': 'TP Hồ Chí Minh', 'E.HCM0009': 'TP Hồ Chí Minh', 'E.HCM0011': 'TP Hồ Chí Minh',
  'E.HCM0012': 'TP Hồ Chí Minh', 'E.HCM0015': 'TP Hồ Chí Minh', 'E.HCM0016': 'TP Hồ Chí Minh',
  'E.HCM0005': 'Bình Dương',     'E.HCM0008': 'Bình Dương',     'E.HCM0010': 'Bình Dương', 'E.HCM0013': 'Bình Dương',
  'E.HCM0017': 'Bà Rịa - Vũng Tàu',
  'E.HGI0001': 'Hậu Giang',
  'E.HNO0001': 'TP Hà Nội', 'E.HNO0002': 'TP Hà Nội', 'E.HNO0003': 'TP Hà Nội', 'E.HNO0004': 'TP Hà Nội',
  'E.HNO0005': 'TP Hà Nội', 'E.HNO0006': 'TP Hà Nội', 'E.HNO0008': 'TP Hà Nội', 'E.HNO0010': 'TP Hà Nội', 'E.HNO0011': 'TP Hà Nội',
  'E.HPH0001': 'Hải Phòng', 'E.HPH0004': 'Hải Phòng',
  'E.HPH0002': 'Hải Dương',
  'E.HYE0001': 'Hưng Yên',  'E.HYE0002': 'Hưng Yên',
  'E.KHO0002': 'Ninh Thuận',
  'E.LCA0001': 'Lào Cai',
  'E.LDO0004': 'Lâm Đồng',
  'E.NAN0006': 'Nghệ An',
  'E.NBI0001': 'Nam Định',  'E.NBI0002': 'Nam Định',
  'E.NBI0004': 'Hà Nam',
  'E.PTH0001': 'Vĩnh Phúc', 'E.PTH0002': 'Vĩnh Phúc', 'E.PTH0004': 'Vĩnh Phúc', 'E.PTH0005': 'Vĩnh Phúc', 'E.PTH0006': 'Vĩnh Phúc',
  'E.PTH0003': 'Phú Thọ',
  'E.QNA0001': 'Quảng Nam',
  'E.QTR0001': 'Quảng Trị',
  'E.THO0001': 'Thanh Hóa', 'E.THO0002': 'Thanh Hóa', 'E.THO0003': 'Thanh Hóa', 'E.THO0005': 'Thanh Hóa', 'E.THO0041': 'Thanh Hóa', 'E.THO0045': 'Thanh Hóa',
  'E.TNI0001': 'Tây Ninh',  'E.TNI0002': 'Tây Ninh',  'E.TNI0003': 'Tây Ninh',
  'E.VLO0001': 'Vĩnh Long',
  'E.VLO0014': 'Bến Tre'
};

const PREFIX_PROVINCE_FALLBACK = {
  'HNO': 'TP Hà Nội', 'HCM': 'TP Hồ Chí Minh', 'HPH': 'Hải Phòng', 'CTH': 'Cần Thơ',
  'DNG': 'TP Đà Nẵng', 'DNI': 'Đồng Nai', 'BNI': 'Bắc Ninh', 'THO': 'Thanh Hóa',
  'NAN': 'Nghệ An', 'DLA': 'Đắk Lắk', 'PTH': 'Phú Thọ', 'VLO': 'Vĩnh Long',
  'TNI': 'Tây Ninh', 'QTR': 'Quảng Trị', 'LCA': 'Lào Cai', 'LDO': 'Lâm Đồng',
  'HYE': 'Hưng Yên', 'NBI': 'Ninh Bình', 'KHO': 'Khánh Hòa', 'GLA': 'Gia Lai',
  'AGI': 'An Giang', 'HGI': 'Hậu Giang', 'DNO': 'Đắk Nông', 'QNA': 'Quảng Nam'
};

function getProvince64_(maTram, fallbackTinhSheet) {
  const code = String(maTram || '').trim().toUpperCase();
  if (PROVINCE_64_MAP[code]) return PROVINCE_64_MAP[code];
  const m = code.match(/^E\.([A-Z]{3})/);
  if (m && PREFIX_PROVINCE_FALLBACK[m[1]]) return PREFIX_PROVINCE_FALLBACK[m[1]];
  const fb = String(fallbackTinhSheet || '').trim();
  return fb || 'Chưa xác định';
}

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('TMT-EGREEN | Dashboard Điều hành & CSKH Trạm sạc')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ==================== PUBLIC API (2 BƯỚC — FULL CHUNKED CACHE + GZIP) ==================== */

/** Bước 1: Dữ liệu nhẹ cho Tab Tổng quan & Tab CSKH + mốc giờ cập nhật mới nhất */
function getFastOverviewData(forceRefresh) {
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    const cached = getChunkedCache_(cache, CACHE_FAST_PREFIX);
    if (cached) return cached;
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const daily = readDailyStats_(ss.getSheetByName('Thong_ke_sac'));
  const stations = readStations_(ss.getSheetByName('Tien_do_GDKV'));
  const cskh = readCskhTab_(ss.getSheetByName('Phan_tich_CSKH_Loi'));

  // Lấy mốc giờ phiên sạc mới nhất trong Phien_sac_raw
  let latestSessionTime = '';
  const shRaw = ss.getSheetByName('Phien_sac_raw');
  if (shRaw && shRaw.getLastRow() >= 2) {
    const startRow = Math.max(2, shRaw.getLastRow() - 30);
    const numRows = shRaw.getLastRow() - startRow + 1;
    const lastRows = shRaw.getRange(startRow, 4, numRows, 2).getValues();
    let maxMs = 0;
    for (let i = 0; i < lastRows.length; i++) {
      const m1 = parseTsMs_(lastRows[i][0], '');
      const m2 = parseTsMs_(lastRows[i][1], '');
      if (m1 > maxMs) maxMs = m1;
      if (m2 > maxMs) maxMs = m2;
    }
    if (maxMs > 0) {
      const vn = new Date(maxMs + 7 * 3600000);
      latestSessionTime = `${String(vn.getUTCHours()).padStart(2,'0')}:${String(vn.getUTCMinutes()).padStart(2,'0')} ngày ${String(vn.getUTCDate()).padStart(2,'0')}/${String(vn.getUTCMonth()+1).padStart(2,'0')}/${vn.getUTCFullYear()}`;
    }
  }

  const vnNow = new Date(Date.now() + 7 * 3600000);
  const todayIso = `${vnNow.getUTCFullYear()}-${String(vnNow.getUTCMonth()+1).padStart(2,'0')}-${String(vnNow.getUTCDate()).padStart(2,'0')}`;

  const payload = {
    updatedAt: fmtNowVN_(),
    todayIso: todayIso,
    latestSessionTime: latestSessionTime,
    minDate: daily.length ? daily[0].d : '',
    maxDate: daily.length ? daily[daily.length - 1].d : '',
    daily: daily,
    stations: stations,
    cskh: cskh
  };

  const jsonStr = JSON.stringify(payload);
  putChunkedCache_(cache, CACHE_FAST_PREFIX, jsonStr, CACHE_TTL_SEC);
  return jsonStr;
}

/** Bước 2: Dữ liệu chi tiết phiên sạc (nén Gzip, chạy ngầm sau khi Tab 1 đã lên) */
function getDetailSessionsData(forceRefresh) {
  return buildDetailSessionsData_(forceRefresh);
}

function buildDetailSessionsData_(forceRefresh) {
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    const cached = getChunkedCache_(cache, CACHE_DETAIL_PREFIX);
    if (cached) return cached;
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const stations = readStations_(ss.getSheetByName('Tien_do_GDKV'));
  const stationMap = {};
  stations.forEach(s => { stationMap[s.ma] = s; });

  const carMaps = readCars_(ss.getSheetByName('thong_tin_xe'));
  const rawSessions = readAndMergeSessions_(
    ss.getSheetByName('Phien_sac_lich_su'),
    ss.getSheetByName('Phien_sac_raw'),
    stationMap,
    carMaps
  );

  assignErrorRootCauses_(rawSessions);

  // Tận dụng tên KH từ chunked cache Bước 1 nếu có
  const ds2NameMap = {}, ds2PhoneMap = {};
  let ds2List = [];
  try {
    const fastCached = getChunkedCache_(cache, CACHE_FAST_PREFIX);
    if (fastCached) ds2List = (JSON.parse(fastCached).cskh || {}).ds2 || [];
  } catch (e) {}
  if (!ds2List.length) {
    ds2List = (readCskhTab_(ss.getSheetByName('Phan_tich_CSKH_Loi')).ds2) || [];
  }
  ds2List.forEach(r => {
    if (r.maKH && r.ten) ds2NameMap[r.maKH] = r.ten;
    if (r.maKH && r.sdt) ds2PhoneMap[r.maKH] = r.sdt;
  });

  // Nén từ điển (Dictionary Encoding)
  const dicts = {
    tram: [], tenTram: [], tru: [], sung: [], kh: [], tenKH: [],
    bienSo: [], hang: [], dong: [], gdkv: [], tinh64: [], sdt: [], hangTru: []
  };
  const dIdx = {};
  Object.keys(dicts).forEach(k => { dIdx[k] = {}; });

  const intern = (key, val) => {
    const v = String(val == null ? '' : val).trim();
    if (dIdx[key][v] === undefined) {
      dIdx[key][v] = dicts[key].length;
      dicts[key].push(v);
    }
    return dIdx[key][v];
  };

  let minDate = '', maxDate = '';

  const compactSessions = rawSessions.map(s => {
    if (s.dateStr) {
      if (!minDate || s.dateStr < minDate) minDate = s.dateStr;
      if (!maxDate || s.dateStr > maxDate) maxDate = s.dateStr;
    }
    const tenKH = s.tenKH || ds2NameMap[s.kh] || '';
    return [
      s.dateStr,                                    // 0
      s.hour,                                       // 1
      s.dow,                                        // 2
      intern('tram', s.tram),                       // 3
      intern('tenTram', s.tenTram),                 // 4
      intern('tru', s.tru),                         // 5
      intern('sung', s.sung),                       // 6
      intern('kh', s.kh),                           // 7
      intern('tenKH', tenKH),                       // 8
      intern('bienSo', s.bienSo),                   // 9
      intern('hang', s.hang || 'Khác/Chưa rõ'),     // 10
      intern('dong', s.dong || 'Chưa rõ'),          // 11
      intern('gdkv', s.gdkv || 'Chưa phân bổ'),     // 12
      Math.round(s.kwh * 100) / 100,                // 13
      Math.round(s.rev),                            // 14
      Math.round(s.hrs * 1000) / 1000,              // 15
      s.catCode,                                    // 16
      s.rcCode,                                     // 17
      intern('tinh64', s.tinh64 || 'Chưa xác định'),// 18 (64 tỉnh thành cũ)
      s.isVoucher,                                  // 19
      s.startTime,                                  // 20
      s.startMs,                                    // 21
      s.sessionId,                                  // 22
      intern('sdt', ds2PhoneMap[s.kh] || s.sdt || ''), // 23
      intern('hangTru', inferChargerBrand_(s.tru))  // 24
    ];
  });

  const payload = {
    updatedAt: fmtNowVN_(),
    minDate: minDate,
    maxDate: maxDate,
    dicts: dicts,
    sessions: compactSessions
  };

  const jsonStr = JSON.stringify(payload);
  const gzPayload = 'GZ:' + Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(jsonStr, 'application/json')).getBytes());
  putChunkedCache_(cache, CACHE_DETAIL_PREFIX, gzPayload, CACHE_TTL_SEC);
  return gzPayload;
}

/** Xóa sạch toàn bộ cache (gọi khi bấm nút Làm mới) */
function clearAllDashboardCaches() {
  const cache = CacheService.getScriptCache();
  removeChunkedCache_(cache, CACHE_FAST_PREFIX);
  removeChunkedCache_(cache, CACHE_DETAIL_PREFIX);
  return getFastOverviewData(true);
}

/** Làm nóng cache định kỳ mỗi 1 giờ */
function warmDashboardCache() {
  const t0 = Date.now();
  const fastStr = getFastOverviewData(true);
  const t1 = Date.now();
  const detStr = getDetailSessionsData(true);
  const t2 = Date.now();
  Logger.log(
    'Warm v3.6 OK | Fast: ' + (fastStr.length / 1024).toFixed(1) + ' KB (' + (t1 - t0) + ' ms)' +
    ' | Detail (GZ): ' + (detStr.length / 1024).toFixed(1) + ' KB (' + (t2 - t1) + ' ms)'
  );
}

/** Chạy hàm này ĐÚNG 1 LẦN để tự động cài lịch cập nhật Dashboard mỗi 1 giờ */
function setupHourlyTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    if (t.getHandlerFunction() === 'warmDashboardCache') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('warmDashboardCache').timeBased().everyHours(1).create();
  warmDashboardCache();
  Logger.log('Đã cài Trigger tự động cập nhật Dashboard mỗi 1 giờ!');
}

/* ==================== READERS ==================== */

function readDailyStats_(sh) {
  if (!sh || sh.getLastRow() < 2) return [];
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(26, sh.getLastColumn())).getValues();
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const d = toIsoDate_(r[0]);
    if (!d) continue;
    out.push({
      d: d,
      truCu: toNum_(r[2]), truMoi: toNum_(r[3]), tongTru: toNum_(r[4]),
      truHD: toNum_(r[5]), truOff: toNum_(r[6]),
      phienCu: toNum_(r[7]), phienMoi: toNum_(r[8]), tongPhien: toNum_(r[9]),
      gioCu: toNum_(r[13]), gioMoi: toNum_(r[14]),
      dtCu: toNum_(r[18]), dtMoi: toNum_(r[19]), tongDT: toNum_(r[20]),
      khLuyKe: toNum_(r[21]), khMoi: toNum_(r[25])
    });
  }
  out.sort((a, b) => a.d.localeCompare(b.d));
  return out;
}

function readStations_(sh) {
  if (!sh || sh.getLastRow() < 2) return [];
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(35, sh.getLastColumn())).getValues();
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const ma = String(r[0] || '').trim();
    if (!ma) continue;
    let pct = toNum_(r[19]);
    if (pct > 0 && pct <= 1) pct = Math.round(pct * 1000) / 10;
    else pct = Math.round(pct * 10) / 10;
    const tinhRaw = String(r[4] || '').trim() || 'Khác';
    out.push({
      ma: ma,
      ten: String(r[1] || '').trim(),
      gdkv: String(r[2] || '').trim() || 'Chưa phân bổ',
      mien: String(r[3] || '').trim() || 'Khác',
      tinh: tinhRaw,
      tinh64: getProvince64_(ma, tinhRaw),
      tru: toNum_(r[5]) || 1,
      ngayOn: toIsoDate_(r[26] || r[6]),
      diemTD: pct,
      nhomTD: String(r[20] || '').trim() || 'Chưa phân nhóm',
      tuoi: String(r[27] || '').trim() || 'Chưa rõ'
    });
  }
  return out;
}

function readCars_(sh) {
  const byKH = {}, byPlate = {};
  if (!sh || sh.getLastRow() < 2) return { byKH: byKH, byPlate: byPlate };
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(10, sh.getLastColumn())).getValues();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const plate = normPlate_(r[1]);
    const ten = String(r[2] || '').trim();
    const kh = normKH_(r[3]);
    const hang = String(r[6] || '').trim();
    const dong = String(r[7] || '').trim();
    const info = { ten: ten, hang: hang, dong: dong };
    if (kh && !byKH[kh]) byKH[kh] = info;
    if (plate && !byPlate[plate]) byPlate[plate] = info;
  }
  return { byKH: byKH, byPlate: byPlate };
}

function inferChargerBrand_(chargerName) {
  const name = String(chargerName || '').trim().toUpperCase();
  if (!name) return 'Khác';
  if (name.includes('STC')) return 'STC';
  if (name.includes('STARCHARGE') || name.includes('STAR CHARGE')) return 'StarCharge';
  if (name.includes('DC METER')) return 'DC Meter';
  if (name.includes('AC SOCKET')) return 'AC Socket';
  return 'Khác';
}

/** Đọc động theo tên tiêu đề cột -> Không bị lệch cột & không sót doanh thu Voucher */
function readAndMergeSessions_(shHist, shRaw, stationMap, carMaps) {
  const seen = {}, list = [];

  const ingest = (sh, isRaw) => {
    if (!sh || sh.getLastRow() < 2) return;
    const lastCol = sh.getLastColumn();
    const headers = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim().toLowerCase());
    const findCol = (names, fb) => {
      for (let i = 0; i < names.length; i++) {
        const idx = headers.indexOf(names[i].toLowerCase());
        if (idx !== -1) return idx;
      }
      return fb;
    };

    const cId      = findCol(['ma_phien_hien_thi', 'ma_phien_sac'], 0);
    const cRawId   = findCol(['ma_phien_sac'], 0);
    const cNgay    = findCol(['ngay_sac'], 1);
    const cStart   = findCol(['thoi_gian_bat_dau'], 3);
    const cHrs     = findCol(['thoi_luong_gio'], 5);
    const cTram    = findCol(['ma_tram_sac'], 6);
    const cTenTram = findCol(['ten_tram_sac'], 7);
    const cTru     = findCol(['tru_sac'], 8);
    const cSung    = findCol(['sung_sac'], 9);
    const cKH      = findCol(['ma_khach_hang'], 10);
    const cBienSo  = findCol(['bien_so_xe'], 11);
    const cKwh     = findCol(['tong_kwh'], 12);
    const cPreDisc = findCol(['chi_phi_truoc_giam_gia', 'chi_phi_truoc_giam'], -1);
    const cRev     = findCol(['doanh_thu_sau_giam_vat', 'doanh_thu'], 13);
    const cVoucher = findCol(['ma_voucher', 'mã voucher', 'ma voucher', 'voucher', 'voucher_code', 'voucher code', 'voucher_id', 'voucher id', 'voucher_name', 'voucher_applied', 'is_voucher', 'ten_voucher', 'tên voucher', 'ma_coupon', 'coupon_code', 'ma_giam_gia', 'mã giảm giá', 'ma_khuyen_mai'], -1);
    const cDiscount = findCol(['tien_giam_gia', 'tiền giảm giá', 'so_tien_giam', 'số tiền giảm', 'gia_tri_giam_gia', 'giá trị giảm giá', 'voucher_discount', 'voucher_value', 'discount_amount', 'giam_gia', 'giảm giá'], -1);
    const cStatus  = findCol(['trang_thai'], 14);
    const cDong    = findCol(['dong_xe'], -1);

    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, lastCol).getValues();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const key = String(r[cId] || r[cRawId] || '').trim();
      if (!key || seen[key]) continue;
      seen[key] = true;

      const dateStr = toIsoDate_(r[cNgay]);
      if (!dateStr) continue;

      const startMs = parseTsMs_(r[cStart], '');
      const dateParts = dateStr.split('-').map(Number);
      let hour = -1;
      const dow = new Date(Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2])).getUTCDay();
      if (startMs > 0) {
        const vn = new Date(startMs + 7 * 3600000);
        hour = vn.getUTCHours();
      }

      const rawHrs = toNum_(r[cHrs]);
      const hrs = rawHrs >= 0 && rawHrs <= 12 ? rawHrs : 0;
      const tram = String(r[cTram] || '').trim();
      const stInfo = stationMap[tram];
      const tenTram = String(r[cTenTram] || '').trim() || (stInfo ? stInfo.ten : tram);
      const tru = String(r[cTru] || '').trim() || 'Chưa rõ trụ';
      const sung = String(r[cSung] || '').trim() || 'Súng A';
      const kh = normKH_(r[cKH]);
      const bienSo = String(r[cBienSo] || '').trim();
      const kwh = toNum_(r[cKwh]);

      const rawRev = toNum_(r[cRev]);
      const preVal = cPreDisc !== -1 ? toNum_(r[cPreDisc]) : 0;
      const rev = rawRev;
      const voucherText = cVoucher !== -1 ? String(r[cVoucher] || '').trim().toLowerCase() : '';
      const hasVoucherCode = !!voucherText &&
        !/^(0|false|no|none|null|n\/a|-)$/i.test(voucherText) &&
        !/^(không|khong)(\s|$)/.test(voucherText);
      const discount = cDiscount !== -1 ? toNum_(r[cDiscount]) : 0;
      const isVoucher = hasVoucherCode || discount > 0 || (preVal > 0 && rawRev <= 0 && kwh > 0);

      const status = String(r[cStatus] || '').trim();
      const car = (kh && carMaps.byKH[kh]) || (bienSo && carMaps.byPlate[normPlate_(bienSo)]) || null;
      const dongRaw = (cDong !== -1) ? String(r[cDong] || '').trim() : '';
      const hang = (car && car.hang) ? car.hang : inferBrandFromModel_(dongRaw);
      const dong = (car && car.dong) ? car.dong : (dongRaw || '');
      const tenKH = (car && car.ten) ? car.ten : '';

      let catCode = 0;
      if (status === 'Đã hủy') catCode = 1;
      else if (status === 'Đang sạc' && rev <= 0 && kwh <= 0) catCode = 3;
      else if (status === 'Đã kết thúc' && rev <= 0 && kwh <= 0) catCode = 2;
      else if (status === 'Đã kết thúc' && rev <= 0 && kwh > 0) catCode = 4;
      else if (status !== 'Đã kết thúc') catCode = 5;

      const vnStart = startMs > 0 ? new Date(startMs + 7 * 3600000) : null;
      const startTime = vnStart
        ? `${String(vnStart.getUTCHours()).padStart(2, '0')}:${String(vnStart.getUTCMinutes()).padStart(2, '0')}`
        : '';

      list.push({
        sessionId: key, dateStr: dateStr, startMs: startMs, hour: hour, dow: dow,
        tram: tram, tenTram: tenTram,
        gdkv: stInfo ? stInfo.gdkv : 'Chưa phân bổ',
        tinh64: stInfo ? stInfo.tinh64 : getProvince64_(tram, ''),
        tru: tru, sung: sung, kh: kh, tenKH: tenKH, bienSo: bienSo,
        hang: hang, dong: dong, kwh: kwh, rev: rev, hrs: hrs,
        isVoucher: isVoucher, startTime: startTime,
        catCode: catCode, rcCode: 0
      });
    }
  };

  ingest(shRaw, true);
  ingest(shHist, false);
  return list;
}

function assignErrorRootCauses_(sessions) {
  const okByKH = {};
  for (let i = 0; i < sessions.length; i++) {
    const s = sessions[i];
    if ((s.catCode === 0 || s.catCode === 4) && s.kh) {
      if (!okByKH[s.kh]) okByKH[s.kh] = [];
      okByKH[s.kh].push(s);
    }
  }
  const WIN_MS = 30 * 60 * 1000;
  for (let i = 0; i < sessions.length; i++) {
    const s = sessions[i];
    if (s.catCode !== 1 && s.catCode !== 2 && s.catCode !== 3) { s.rcCode = 0; continue; }
    if (s.tru.toUpperCase().indexOf('AC SOCKET') !== -1) { s.rcCode = 1; continue; }
    let sameGunOk = false, diffGunOk = false;
    const okList = s.kh ? okByKH[s.kh] : null;
    if (okList && s.startMs > 0) {
      for (let j = 0; j < okList.length; j++) {
        const o = okList[j];
        if (o.tram !== s.tram) continue;
        const diff = o.startMs - s.startMs;
        if (diff >= 0 && diff <= WIN_MS) {
          if (o.tru === s.tru && o.sung === s.sung) { sameGunOk = true; break; }
          else { diffGunOk = true; }
        }
      }
    }
    if (sameGunOk) s.rcCode = 2;
    else if (diffGunOk) s.rcCode = 3;
    else s.rcCode = 4;
  }
}

function readCskhTab_(sh) {
  const result = {
    snapshotNote: 'Chốt dữ liệu KH: 25/11/2026 08:50 (2.024 KH)',
    funnel: [], ds1Groups: [], ds2: []
  };
  if (!sh || sh.getLastRow() < 5) return result;
  const lastRow = Math.min(sh.getLastRow(), 260);
  const vals = sh.getRange(1, 1, lastRow, Math.min(14, sh.getLastColumn())).getValues();
  let ds2HeaderRow = -1;
  const ds2Cols = {};

  for (let r = 0; r < vals.length; r++) {
    const row = vals[r];
    const rowStr = row.map(c => (c == null ? '' : String(c).trim()));
    const joined = rowStr.join(' | ');

    if (r <= 3 && joined.indexOf('Chốt dữ liệu') !== -1) {
      for (let c = 0; c < rowStr.length; c++) {
        if (rowStr[c].indexOf('Chốt dữ liệu') !== -1) { result.snapshotNote = rowStr[c]; break; }
      }
    }
    const label = rowStr[0] || rowStr[1];
    if (/^(1\.|2\.|3\.|4\.|\*\s*KH mới|DS1:|DS2:)/i.test(label) && ds2HeaderRow === -1) {
      const startCol = rowStr[0] ? 0 : 1;
      const qty = toNum_(row[startCol + 1] || row[startCol + 2]);
      if (qty > 0 && result.funnel.length < 10) {
        result.funnel.push({ stage: label, qty: qty, note: rowStr[startCol + 4] || rowStr[startCol + 5] || rowStr[startCol + 3] || '' });
      }
    }
    for (let c = 0; c < Math.min(8, rowStr.length); c++) {
      const cell = rowStr[c];
      if (/^P[123]\s*-\s*(Nóng|Ấm|Cũ)/i.test(cell)) {
        const active = toNum_(row[c + 1]), pending = toNum_(row[c + 2]), total = toNum_(row[c + 3]) || (active + pending);
        if (total > 0 && !result.ds1Groups.some(x => x.group === cell)) {
          result.ds1Groups.push({ group: cell, active: active, pending: pending, total: total, note: rowStr[c + 4] || '' });
        }
      }
    }
    if (ds2HeaderRow === -1 && joined.indexOf('Mã KH') !== -1 && (joined.indexOf('Tồn ví') !== -1 || joined.indexOf('Số dư') !== -1)) {
      ds2HeaderRow = r;
      rowStr.forEach((h, idx) => {
        const hh = h.toLowerCase();
        if (hh.indexOf('nhóm') !== -1) ds2Cols.nhom = idx;
        else if (hh.indexOf('ưu tiên') !== -1) ds2Cols.uuTien = idx;
        else if (hh.indexOf('mã kh') !== -1) ds2Cols.maKH = idx;
        else if (hh.indexOf('họ') !== -1 || hh.indexOf('tên') !== -1) ds2Cols.ten = idx;
        else if (hh.indexOf('sđt') !== -1 || hh.indexOf('điện thoại') !== -1) ds2Cols.sdt = idx;
        else if (hh.indexOf('biển số') !== -1) ds2Cols.bienSo = idx;
        else if (hh.indexOf('tồn ví') !== -1 || hh.indexOf('số dư cuối') !== -1) ds2Cols.tonVi = idx;
        else if (hh.indexOf('ngày tạo') !== -1) ds2Cols.ngayTao = idx;
        else if (hh.indexOf('ngày chờ') !== -1) ds2Cols.ngayCho = idx;
        else if (hh.indexOf('trạng thái tk') !== -1) ds2Cols.trangThaiTK = idx;
        else if (hh.indexOf('nv cskh') !== -1 || hh.indexOf('phụ trách') !== -1) ds2Cols.nv = idx;
        else if (hh.indexOf('trạng thái call') !== -1 || hh.indexOf('liên hệ') !== -1) ds2Cols.callStatus = idx;
        else if (hh.indexOf('ghi chú') !== -1 || hh.indexOf('lý do') !== -1) ds2Cols.ghiChu = idx;
      });
      continue;
    }
    if (ds2HeaderRow !== -1 && r > ds2HeaderRow) {
      const maIdx = ds2Cols.maKH !== undefined ? ds2Cols.maKH : 3;
      const maKH = normKH_(row[maIdx]);
      if (!maKH || maKH.indexOf('LX') !== 0) {
        if (result.ds2.length >= 20 && (joined.indexOf('BẢNG 4') !== -1 || joined.indexOf('DS1') !== -1)) break;
        continue;
      }
      result.ds2.push({
        nhom: ds2Cols.nhom !== undefined ? rowStr[ds2Cols.nhom] : '',
        uuTien: ds2Cols.uuTien !== undefined ? rowStr[ds2Cols.uuTien] : '',
        maKH: maKH,
        ten: ds2Cols.ten !== undefined ? rowStr[ds2Cols.ten] : '',
        sdt: ds2Cols.sdt !== undefined ? fmtPhone_(row[ds2Cols.sdt]) : '',
        bienSo: ds2Cols.bienSo !== undefined ? rowStr[ds2Cols.bienSo] : '',
        tonVi: ds2Cols.tonVi !== undefined ? toNum_(row[ds2Cols.tonVi]) : 0,
        ngayTao: ds2Cols.ngayTao !== undefined ? fmtDateTimeCell_(row[ds2Cols.ngayTao]) : '',
        ngayCho: ds2Cols.ngayCho !== undefined ? toNum_(row[ds2Cols.ngayCho]) : 0,
        trangThaiTK: (ds2Cols.trangThaiTK !== undefined ? rowStr[ds2Cols.trangThaiTK] : '') || 'Đang hoạt động',
        nv: ds2Cols.nv !== undefined ? rowStr[ds2Cols.nv] : '',
        callStatus: (ds2Cols.callStatus !== undefined ? rowStr[ds2Cols.callStatus] : '') || 'Chưa gọi',
        ghiChu: ds2Cols.ghiChu !== undefined ? rowStr[ds2Cols.ghiChu] : ''
      });
    }
  }
  if (result.funnel.length < 4) {
    result.funnel = [
      { stage: '1. Tổng KH cài App', qty: 2024, note: '1.859 Đang HĐ, 165 Chờ kích hoạt' },
      { stage: '2. KH đã nạp tiền / Có số dư', qty: 871, note: '43,0% tỷ lệ nạp tiền' },
      { stage: '3. KH đã phát sinh sạc (Toàn TG)', qty: 771, note: '88,5% tỷ lệ nạp -> sạc' },
      { stage: '4. KH phát sinh sạc trong kỳ', qty: 550, note: 'Khách hàng hoạt động gần đây' },
      { stage: '* KH mới cài <=24h chưa nạp', qty: 51, note: 'Chờ chuyển đổi tự nhiên' },
      { stage: '* KH mới nạp <=72h chưa sạc', qty: 6, note: 'Chờ chuyển đổi tự nhiên' },
      { stage: 'DS1: Cài App >24h chưa nạp', qty: 1102, note: '943 Đang HĐ | 159 Chờ kích hoạt' },
      { stage: 'DS2: Đã nạp >72h chưa sạc', qty: 94, note: 'Tồn ví 17.696.032 đ — Ưu tiên gọi ngay' }
    ];
  }
  if (result.ds1Groups.length === 0) {
    result.ds1Groups = [
      { group: 'P1 - Nóng (1 - 7 ngày)', active: 172, pending: 39, total: 211, note: 'Gọi ngay trong ngày; lưu ý lỗi gõ sai email (.con/@gmai.com)' },
      { group: 'P2 - Ấm (8 - 30 ngày)', active: 314, pending: 23, total: 337, note: 'Khảo sát rào cản & hướng dẫn tìm trạm gần' },
      { group: 'P3 - Cũ (> 30 ngày)', active: 457, pending: 97, total: 554, note: 'Gửi ưu đãi / tái kích hoạt' }
    ];
  }
  return result;
}

/* ==================== FAST PURE-JS HELPERS ==================== */

function fmtNowVN_() {
  const vn = new Date(Date.now() + 7 * 3600000);
  return `${String(vn.getUTCDate()).padStart(2,'0')}/${String(vn.getUTCMonth()+1).padStart(2,'0')}/${vn.getUTCFullYear()} ${String(vn.getUTCHours()).padStart(2,'0')}:${String(vn.getUTCMinutes()).padStart(2,'0')}`;
}

function fmtDateTimeCell_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) {
    const vn = new Date(v.getTime() + 7 * 3600000);
    return `${String(vn.getUTCDate()).padStart(2,'0')}/${String(vn.getUTCMonth()+1).padStart(2,'0')}/${vn.getUTCFullYear()} - ${String(vn.getUTCHours()).padStart(2,'0')}:${String(vn.getUTCMinutes()).padStart(2,'0')}`;
  }
  return String(v).trim();
}

function fmtPhone_(v) {
  if (v == null || v === '') return '';
  const s = String(v).trim();
  return (/^\d{9}$/.test(s) && /^[35789]/.test(s)) ? ('0' + s) : s;
}

function toNum_(v) {
  if (typeof v === 'number') return isNaN(v) ? 0 : v;
  if (v == null || v === '') return 0;
  let s = String(v).replace(/[^\d.,-]/g, '').trim();
  if (!s) return 0;
  if (s.indexOf(',') !== -1 && s.indexOf('.') !== -1) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.indexOf(',') !== -1) {
    const parts = s.split(',');
    s = (parts.length === 2 && parts[1].length <= 4) ? s.replace(',', '.') : s.replace(/,/g, '');
  } else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  else if (s.indexOf('.') !== -1) {
    const p = s.split('.');
    if (p[1].length === 3 && p[0].length >= 1 && p[0] !== '0' && p[0] !== '-0') s = s.replace('.', '');
  }
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

function toIsoDate_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) {
    const vn = new Date(v.getTime() + 7 * 3600000);
    return `${vn.getUTCFullYear()}-${String(vn.getUTCMonth()+1).padStart(2,'0')}-${String(vn.getUTCDate()).padStart(2,'0')}`;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  return '';
}

function parseTsMs_(v, fallbackIso) {
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) return v.getTime();
  const s = String(v || '').trim();
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] - 7, +m[5], +(m[6] || 0));
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 7, +m[5], +(m[6] || 0));
  if (fallbackIso) {
    const p = fallbackIso.split('-');
    if (p.length === 3) return Date.UTC(+p[0], +p[1] - 1, +p[2], 5, 0, 0);
  }
  return 0;
}

function normKH_(v) {
  if (v == null || v === '') return '';
  const s = String(v).trim().toUpperCase();
  if (!s || s === 'NAN') return '';
  if (s.indexOf('LX') === 0) return s;
  const n = parseInt(s, 10);
  return !isNaN(n) ? ('LX' + String(n).padStart(8, '0')) : s;
}

function normPlate_(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

function inferBrandFromModel_(model) {
  const m = String(model || '').toUpperCase();
  if (!m) return 'Khác/Chưa rõ';
  if (m.indexOf('BYD') !== -1) return 'BYD';
  if (m.indexOf('VINFAST') !== -1 || m.indexOf('VF') === 0 || m.indexOf('LIMO') !== -1) return 'VinFast';
  if (m.indexOf('WULING') !== -1 || m.indexOf('BINGO') !== -1) return 'Wuling';
  if (m.indexOf('GEELY') !== -1) return 'Geely';
  if (m.indexOf('JAECOO') !== -1 || m.indexOf('OMODA') !== -1) return 'Omoda & Jaecoo';
  if (m.indexOf('DONGFENG') !== -1) return 'Dongfeng';
  if (m.indexOf('MG') === 0) return 'MG';
  if (m.indexOf('HYUNDAI') !== -1) return 'Hyundai';
  if (m.indexOf('PORSCHE') !== -1) return 'Porsche';
  return 'Khác/Chưa rõ';
}

function putChunkedCache_(cache, prefix, str, ttl) {
  try {
    const total = Math.ceil(str.length / CHUNK_SIZE);
    const map = {};
    map[prefix + 'META'] = String(total);
    for (let i = 0; i < total; i++) map[prefix + i] = str.substring(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    cache.putAll(map, ttl);
  } catch (e) { Logger.log('Cache write skipped: ' + e.message); }
}

function getChunkedCache_(cache, prefix) {
  try {
    const meta = cache.get(prefix + 'META');
    if (!meta) return null;
    const total = Number(meta) || 0;
    if (!total) return null;
    const keys = [];
    for (let i = 0; i < total; i++) keys.push(prefix + i);
    const parts = cache.getAll(keys);
    let out = '';
    for (let i = 0; i < total; i++) {
      if (parts[prefix + i] == null) return null;
      out += parts[prefix + i];
    }
    return out;
  } catch (e) { return null; }
}

function removeChunkedCache_(cache, prefix) {
  try {
    const keys = [prefix + 'META'];
    const meta = cache.get(prefix + 'META');
    const count = Number(meta) || 0;
    for (let i = 0; i < count; i++) keys.push(prefix + i);
    cache.removeAll(keys);
  } catch (e) {}
}