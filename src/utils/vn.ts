/**
 * Tiện ích xử lý tiếng Việt, ngày tháng (GMT+7 / local device), và định dạng tiền tệ VNĐ.
 * Tương thích tuyệt đối Safari iOS 15.4.1 (không dùng Intl/Array API mới của iOS 16+).
 */

export function removeDiacritics(input: string): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function compareViName(a: string, b: string): number {
  return a.localeCompare(b, 'vi', { sensitivity: 'base' });
}

/**
 * Lấy ngày hiện tại theo đồng hồ cục bộ của thiết bị (YYYY-MM-DD).
 * Tuyệt đối không dùng new Date().toISOString().slice(0, 10) vì lệch múi giờ UTC.
 */
export function getDeviceTodayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Chuyển đổi số serial ngày Excel (datemode 0 - 1900) hoặc chuỗi ngày sang YYYY-MM-DD.
 */
export function excelSerialToISO(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';

  if (typeof val === 'number' && Number.isFinite(val) && val > 1000) {
    const utcMs = Date.UTC(1899, 11, 30) + Math.round(val) * 86400000;
    const dt = new Date(utcMs);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return getDeviceTodayISO(val);
  }

  const s = String(val).trim();
  if (!s) return '';

  // Số dạng chuỗi (VD: "46343.0")
  if (/^\d{4,6}(\.\d+)?$/.test(s)) {
    const num = Number(s);
    if (num > 1000) return excelSerialToISO(num);
  }

  // ISO YYYY-MM-DD
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // DD/MM/YYYY hoặc DD-MM-YYYY
  const vnMatch = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (vnMatch) {
    return `${vnMatch[3]}-${vnMatch[2].padStart(2, '0')}-${vnMatch[1].padStart(2, '0')}`;
  }

  return '';
}

export function formatDateVN(iso: string): string {
  if (!iso || iso.length < 10) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function formatShortDateVN(iso: string, refISO?: string): string {
  if (!iso || iso.length < 10) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (refISO && refISO.slice(0, 4) === y) {
    return `${d}/${m}`;
  }
  return `${d}/${m}/${y}`;
}

export function getMonthBounds(todayISO: string): {
  endOfThisMonthISO: string;
  startOfNextMonthISO: string;
  endOfNextMonthISO: string;
} {
  const [yStr, mStr] = todayISO.split('-');
  const y = Number(yStr);
  const m = Number(mStr); // 1..12

  // Ngày cuối tháng hiện tại
  const endThis = new Date(y, m, 0);
  // Đầu tháng sau
  const startNext = new Date(y, m, 1);
  // Cuối tháng sau
  const endNext = new Date(y, m + 1, 0);

  return {
    endOfThisMonthISO: getDeviceTodayISO(endThis),
    startOfNextMonthISO: getDeviceTodayISO(startNext),
    endOfNextMonthISO: getDeviceTodayISO(endNext),
  };
}

/** Chèn dấu chấm phân cách hàng nghìn (1200000000 → 1.200.000.000), không phụ thuộc Intl/locale. */
export function formatThousandsDot(amount: number): string {
  const rounded = Math.round(amount || 0);
  const sign = rounded < 0 ? '-' : '';
  return sign + String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Lãi suất kiểu Việt Nam: dấu phẩy thập phân, tối thiểu 1 và tối đa 2 chữ số (8,8 • 9,0 • 8,25). */
export function formatRateVi(rate: number): string {
  const n = Number.isFinite(rate) ? rate : 0;
  let s = n.toFixed(2);
  if (s.endsWith('0')) s = s.slice(0, -1);
  return s.replace('.', ',');
}

/** Đọc lãi suất người dùng nhập ("8,8" hoặc "8.8"). Trả null nếu không hợp lệ. */
export function parseRateVi(input: string): number | null {
  const cleaned = String(input || '').trim().replace(',', '.');
  if (!cleaned || !/^\d*\.?\d*$/.test(cleaned) || cleaned === '.') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function formatVND(amount: number, masked = false): string {
  if (masked) return '•••.•••.••• đ';
  return `${formatThousandsDot(amount)} đ`;
}

export function formatMillionOrBillion(amount: number, masked = false): string {
  if (masked) return '••• tỷ';
  const abs = Math.abs(amount || 0);
  if (abs >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(2).replace('.', ',')} tỷ`;
  }
  if (abs >= 1_000_000) {
    return `${Math.round(amount / 1_000_000).toLocaleString('vi-VN')} tr`;
  }
  return formatVND(amount, false);
}

/**
 * Định dạng đồng nhất theo "tỷ" cho các ô báo cơ cấu (VD: 217,31 tỷ, 0,07 tỷ, 0,00 tỷ).
 * Nếu 0 < |amount| < 10 triệu mới chuyển sang "tr" hoặc "đ" để tránh hiển thị nhầm 0,00 tỷ.
 */
export function formatBillionVN(amount: number, masked = false): string {
  if (masked) return '••• tỷ';
  if (!amount || amount === 0) return '0,00 tỷ';
  const abs = Math.abs(amount);
  if (abs < 10_000_000) {
    if (abs >= 1_000_000) {
      const mStr = (amount / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
      return `${mStr} tr`;
    }
    return formatVND(amount, false);
  }
  return `${(amount / 1_000_000_000).toFixed(2).replace('.', ',')} tỷ`;
}

export function formatPercentVN(ratio: number, masked = false): string {
  if (masked) return '••,••%';
  return `${Number(ratio || 0).toFixed(2).replace('.', ',')}%`;
}

export function formatRateVN(rate: number): string {
  return `${Number(rate || 0).toFixed(2).replace('.', ',')}%`;
}

export function maskCustomerName(name: string, masked = false): string {
  if (!masked) return name;
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return '***';
  return `${parts[0]} ${parts
    .slice(1)
    .map((p) => (p[0] ? `${p[0]}***` : '***'))
    .join(' ')}`;
}

export function maskPhone(phone: string, masked = false): string {
  if (!phone) return '';
  if (!masked) return phone;
  if (phone.length < 6) return '••••••';
  return `${phone.slice(0, 3)}••••${phone.slice(-3)}`;
}

export function formatExportFilename(now: Date = new Date()): string {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `AHihi NoDenHan (${hh}h${mm} ${dd}-${mo}-${yyyy}).xlsx`;
}
