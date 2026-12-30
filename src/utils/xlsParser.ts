import * as XLSX from 'xlsx';
import type { CustomerType, LnmaRecord, LoanRecord } from '../types/loan';
import type { CollateralPledgeDetail, CollateralRecord } from '../types/postLoan';
import { excelSerialToISO } from './vn';

export type DetectedReportType = 'SK_DN' | 'GOC_DEN_HAN' | 'LAI_DEN_HAN' | 'SK_TSBD' | 'UNKNOWN';

export interface ParsedWorkbookResult {
  fileName: string;
  reportType: DetectedReportType;
  loans: LoanRecord[];
  lnmaRecords: LnmaRecord[];
  collaterals: CollateralRecord[];
}

function toNum(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const cleaned = v.replace(/,/g, '').trim();
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function toStr(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

function parseDebtGroup(label: string): number {
  const m = label.match(/(\d)/);
  if (m) {
    const g = Number(m[1]);
    if (g >= 1 && g <= 5) return g;
  }
  return 1;
}

function parseCustomerType(custtpcd: string, custtpnm: string): CustomerType {
  if (custtpcd === '100' || custtpnm.toLowerCase() === 'cá nhân') {
    return 'CA_NHAN';
  }
  return 'TO_CHUC';
}

export function detectReportType(headers: string[]): DetectedReportType {
  const set = new Set(headers.map((h) => h.trim()));
  if (set.has('dsbsseq') && set.has('apprseq') && set.has('AQCCDFIN')) {
    return 'SK_DN';
  }
  if (set.has('matadmtpcd') && set.has('aplno') && set.has('matdt')) {
    return 'GOC_DEN_HAN'; // Sẽ phân biệt Gốc vs Lãi ở nội dung cột matadmtpcd
  }
  if (
    (set.has('clno') && set.has('aprdt') && set.has('cltpcdnm')) ||
    (set.has('clno') && set.has('cltpcd') && set.has('plgamt'))
  ) {
    return 'SK_TSBD';
  }
  return 'UNKNOWN';
}

/**
 * Tự động phát hiện cột chứa CIF 13 số (do IPCAS đảo tiêu đề cột A brcd và cột B custseq).
 */
function resolveCifAndBranchIndices(
  rows: unknown[][],
  idxBrcd: number,
  idxCustseq: number
): { cifIdx: number; branchIdx: number } {
  const sampleLimit = Math.min(rows.length, 25);
  let brcd13 = 0;
  let custseq13 = 0;

  for (let r = 1; r < sampleLimit; r++) {
    const row = rows[r] || [];
    const vb = toStr(row[idxBrcd]);
    const vc = toStr(row[idxCustseq]);
    if (/^\d{13}$/.test(vb)) brcd13++;
    if (/^\d{13}$/.test(vc)) custseq13++;
  }

  if (brcd13 >= custseq13) {
    return { cifIdx: idxBrcd, branchIdx: idxCustseq };
  }
  return { cifIdx: idxCustseq, branchIdx: idxBrcd };
}

export function parseXlsBuffer(buffer: ArrayBuffer, fileName: string): ParsedWorkbookResult {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    return { fileName, reportType: 'UNKNOWN', loans: [], lnmaRecords: [], collaterals: [] };
  }

  const sheet = wb.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (rows.length < 2) {
    return { fileName, reportType: 'UNKNOWN', loans: [], lnmaRecords: [], collaterals: [] };
  }

  const headers = (rows[0] || []).map((h) => toStr(h));
  const reportType = detectReportType(headers);
  const colMap = new Map<string, number>();
  const normColMap = new Map<string, number>();
  headers.forEach((h, i) => {
    if (h && !colMap.has(h)) colMap.set(h, i);
    const norm = h.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (norm && !normColMap.has(norm)) normColMap.set(norm, i);
  });
  const col = (name: string): number => colMap.get(name) ?? -1;
  const colAny = (...names: string[]): number => {
    for (const n of names) {
      const exact = colMap.get(n);
      if (exact !== undefined) return exact;
    }
    for (const n of names) {
      const norm = n.toLowerCase().replace(/[^a-z0-9]/g, '');
      const idx = normColMap.get(norm);
      if (idx !== undefined) return idx;
    }
    return -1;
  };

  if (reportType === 'SK_DN') {
    const idxBrcd = col('brcd');
    const idxCustseq = col('custseq');
    const { cifIdx, branchIdx } = resolveCifAndBranchIndices(rows, idxBrcd, idxCustseq);

    const iCustnm = col('custnm');
    const iApprseq = col('apprseq');
    const iApprdt = col('apprdt');
    const iApprmatdt = col('apprmatdt');
    const iDsbsseq = col('dsbsseq');
    const iDsbsdt = col('dsbsdt');
    const iDsbsmatdt = col('dsbsmatdt');
    const iSprd = col('sprd');
    const iDsbsbal = col('dsbsbal');
    const iCusttpcd = col('custtpcd');
    const iCusttpnm = col('custtpnm');
    const iOfcnm = col('ofcnm');
    const iPstintamt = col('pstintamt');
    const iLntpcd = col('lntpcd');
    const iNextPrin = col('nxtrpmtschddt');
    const iNextInt = col('nxtintschddt');
    const iAqc = col('AQCCDFIN');
    const iCreditType = col('credittype');
    const iOfficerUser = col('Officeruser');
    const iSectorCode = colAny('fndprpstpcd_code', 'fndprpstpcdcode');
    const iAddr1 = colAny('addr1') >= 0 ? colAny('addr1') : headers.length >= 53 ? 52 : -1;
    const iLoanPurpose =
      colAny('fndprpstpcd') >= 0 ? colAny('fndprpstpcd') : headers.length >= 59 ? 58 : -1;
    const iUdp1 = colAny('udpcd1') >= 0 ? colAny('udpcd1') : headers.length >= 85 ? 84 : -1;
    const iUdp2 = colAny('udpcd2') >= 0 ? colAny('udpcd2') : headers.length >= 86 ? 85 : -1;

    const loans: LoanRecord[] = [];
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.length === 0) continue;
      const ldsNo = toStr(row[iDsbsseq]);
      const lavNo = toStr(row[iApprseq]);
      const cif = toStr(row[cifIdx]);
      if (!ldsNo && !lavNo && !cif) continue;

      const custtpcd = toStr(row[iCusttpcd]);
      const custtpnm = toStr(row[iCusttpnm]);
      const debtGroupLabel = toStr(row[iAqc]) || 'Nhóm 1';
      const debtGroup = parseDebtGroup(debtGroupLabel);

      loans.push({
        cif,
        branchCode: toStr(row[branchIdx]) || cif.slice(0, 4),
        customerName: toStr(row[iCustnm]),
        customerType: parseCustomerType(custtpcd, custtpnm),
        customerTypeName: custtpnm || (custtpcd === '100' ? 'Cá nhân' : 'Tổ chức'),
        lavNo,
        lavDate: excelSerialToISO(row[iApprdt]),
        lavMaturityDate: excelSerialToISO(row[iApprmatdt]),
        ldsNo,
        ldsDate: excelSerialToISO(row[iDsbsdt]),
        ldsMaturityDate: excelSerialToISO(row[iDsbsmatdt]),
        interestRate: toNum(row[iSprd]),
        balance: toNum(row[iDsbsbal]),
        overdueInterest: toNum(row[iPstintamt]),
        loanType: toStr(row[iLntpcd]),
        nextPrincipalDate: excelSerialToISO(row[iNextPrin]),
        nextInterestDate: excelSerialToISO(row[iNextInt]),
        debtGroup,
        debtGroupLabel,
        isBadDebt: debtGroup >= 3,
        officerCode: toStr(row[iOfficerUser]),
        officerName: toStr(row[iOfcnm]),
        creditType: toStr(row[iCreditType]),
        sectorCode: iSectorCode >= 0 ? toStr(row[iSectorCode]) : '',
        loanPurpose: iLoanPurpose >= 0 ? toStr(row[iLoanPurpose]) : '',
        customerAddress: iAddr1 >= 0 ? toStr(row[iAddr1]) : '',
        udpCode1: iUdp1 >= 0 ? toStr(row[iUdp1]) : '',
        udpCode2: iUdp2 >= 0 ? toStr(row[iUdp2]) : '',
      });
    }

    return { fileName, reportType: 'SK_DN', loans, lnmaRecords: [], collaterals: [] };
  }

  if (reportType === 'GOC_DEN_HAN') {
    const iMatdt = colAny('matdt') >= 0 ? colAny('matdt') : 1;
    const iCustseqno = col('custseqno');
    const iCustnm = col('custnm');
    const iMatadmtpcd = col('matadmtpcd');
    const iAmt = colAny('amt') >= 0 ? colAny('amt') : 9;
    const iAplno = colAny('aplno') >= 0 ? colAny('aplno') : 14;
    const iCellno = col('cellno');
    const iTelno = col('telno');
    const iLnofcnm = col('lnofcnm');
    const iApprMatDt =
      colAny('appr_matdt', 'apprmatdt') >= 0
        ? colAny('appr_matdt', 'apprmatdt')
        : headers.length > 50
          ? 50
          : -1;

    const firstKind = toStr(rows[1]?.[iMatadmtpcd]).toLowerCase();
    const isLai = firstKind.includes('lãi') || firstKind.includes('interest');
    const detectedType: DetectedReportType = isLai ? 'LAI_DEN_HAN' : 'GOC_DEN_HAN';

    const lnmaRecords: LnmaRecord[] = [];
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.length === 0) continue;
      const aplno = toStr(row[iAplno]);
      if (!aplno) continue;

      const kindStr = toStr(row[iMatadmtpcd]).toLowerCase();
      const recType: 'GOC' | 'LAI' =
        kindStr.includes('lãi') || kindStr.includes('interest') ? 'LAI' : 'GOC';

      lnmaRecords.push({
        aplno,
        cif: toStr(row[iCustseqno]),
        customerName: toStr(row[iCustnm]),
        matdt: excelSerialToISO(row[iMatdt]),
        apprMatDt: iApprMatDt >= 0 ? excelSerialToISO(row[iApprMatDt]) : '',
        amt: toNum(row[iAmt]),
        phone: toStr(row[iCellno]) || toStr(row[iTelno]),
        type: recType,
        officerName: toStr(row[iLnofcnm]),
      });
    }

    return { fileName, reportType: detectedType, loans: [], lnmaRecords, collaterals: [] };
  }

  if (reportType === 'SK_TSBD') {
    const isLncl05 =
      colAny('prioavbldtl') >= 0 ||
      (colAny('cltpcd') >= 0 && colAny('plgamt') >= 0 && colAny('custnoln') >= 0);

    const iClno = colAny('clno') >= 0 ? colAny('clno') : isLncl05 ? 2 : 0;
    const iCltpcdnm = isLncl05
      ? colAny('cltpcd', 'cltpcdnm')
      : colAny('cltpcdnm', 'cltpcd');
    const iOwnerCif = colAny('custseqownrno');
    const iOwnerName = colAny('ownr');
    const iApprVlu = colAny('apprvlu');
    const iAprdt = colAny('aprdt');
    const iExprdt = colAny('exprdt');
    const iInsramt = colAny('insramt');
    const iInsrdt = colAny('insrdt');
    const iPlgno = colAny('plgno');
    const iClloc = colAny('clloc');
    const iBorrowerName = colAny('custnm');
    const iBorrowerCif = colAny('custseqclcustno');
    const iLoanBorrowerCif = colAny('custnoln');
    const iPlgAmt = colAny('plgamt');
    const iGuaranteeScope = colAny('prioavbldtl');
    const iStatusName = colAny('clstscdnm');
    const iSeriano =
      colAny('seriano') >= 0
        ? colAny('seriano')
        : isLncl05
          ? 69
          : headers.length > 59
            ? 59
            : -1;
    const iQtysz =
      colAny('qtysz') >= 0
        ? colAny('qtysz')
        : isLncl05
          ? 60
          : headers.length > 24
            ? 24
            : -1;
    const iUnit =
      colAny('unit') >= 0
        ? colAny('unit')
        : isLncl05
          ? 67
          : headers.length > 57
            ? 57
            : -1;

    const byClno = new Map<string, CollateralRecord>();
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.length === 0) continue;
      const clno = toStr(row[iClno]);
      if (!clno) continue;

      const borrowerCif = iBorrowerCif >= 0 ? toStr(row[iBorrowerCif]) : '';
      const loanBorrowerCif = iLoanBorrowerCif >= 0 ? toStr(row[iLoanBorrowerCif]) : '';
      const borrowerName = iBorrowerName >= 0 ? toStr(row[iBorrowerName]) : '';
      const ownerName = iOwnerName >= 0 ? toStr(row[iOwnerName]) : '';
      const pledgeNo = iPlgno >= 0 ? toStr(row[iPlgno]) : '';
      const rawPlgAmt = iPlgAmt >= 0 ? toNum(row[iPlgAmt]) : 0;
      const pledgeAmount = rawPlgAmt > 0 ? rawPlgAmt : undefined;
      const rawScope = iGuaranteeScope >= 0 ? toNum(row[iGuaranteeScope]) : 0;
      const guaranteeScope = rawScope > 0 ? rawScope : undefined;
      const serialNo = iSeriano >= 0 ? toStr(row[iSeriano]) : '';
      const rawArea = iQtysz >= 0 ? toNum(row[iQtysz]) : 0;
      const area = rawArea > 0 ? rawArea : undefined;
      const unit = iUnit >= 0 ? toStr(row[iUnit]) : '';

      const detail: CollateralPledgeDetail | null =
        borrowerCif || loanBorrowerCif || pledgeAmount !== undefined || guaranteeScope !== undefined
          ? {
              borrowerCif,
              loanBorrowerCif: loanBorrowerCif || undefined,
              borrowerName: borrowerName || undefined,
              pledgeNo: pledgeNo || undefined,
              pledgeAmount,
              guaranteeScope,
            }
          : null;

      const existing = byClno.get(clno);
      if (existing) {
        const extraSet = new Set(existing.extraBorrowerCifs || []);
        for (const candidate of [borrowerCif, loanBorrowerCif]) {
          if (candidate && candidate !== existing.borrowerCif) {
            extraSet.add(candidate);
          }
        }
        if (extraSet.size > 0) {
          existing.extraBorrowerCifs = Array.from(extraSet);
        }
        if (detail) {
          existing.pledgeDetails = [...(existing.pledgeDetails || []), detail];
        }
        if (!existing.ownerName && ownerName) existing.ownerName = ownerName;
        if (!existing.pledgeNo && pledgeNo) existing.pledgeNo = pledgeNo;
        if (!existing.pledgeAmount && pledgeAmount !== undefined) {
          existing.pledgeAmount = pledgeAmount;
        }
        if (!existing.guaranteeScope && guaranteeScope !== undefined) {
          existing.guaranteeScope = guaranteeScope;
        }
        if (!existing.serialNo && serialNo) existing.serialNo = serialNo;
        if (!existing.area && area !== undefined) existing.area = area;
        if (!existing.unit && unit) existing.unit = unit;
        continue;
      }

      const extraBorrowerCifs =
        loanBorrowerCif && loanBorrowerCif !== borrowerCif ? [loanBorrowerCif] : undefined;

      byClno.set(clno, {
        clno,
        collateralType: iCltpcdnm >= 0 ? toStr(row[iCltpcdnm]) : '',
        ownerCif: iOwnerCif >= 0 ? toStr(row[iOwnerCif]) : '',
        ownerName,
        borrowerCif,
        borrowerName,
        extraBorrowerCifs,
        appraisedValue: iApprVlu >= 0 ? toNum(row[iApprVlu]) : 0,
        appraisedDate: iAprdt >= 0 ? excelSerialToISO(row[iAprdt]) : '',
        expiryDate: iExprdt >= 0 ? excelSerialToISO(row[iExprdt]) : '',
        insuranceAmount: iInsramt >= 0 ? toNum(row[iInsramt]) : 0,
        insuranceDate: iInsrdt >= 0 ? excelSerialToISO(row[iInsrdt]) : '',
        location: iClloc >= 0 ? toStr(row[iClloc]) : '',
        statusName: iStatusName >= 0 ? toStr(row[iStatusName]) : '',
        pledgeNo,
        serialNo: serialNo || undefined,
        area,
        unit: unit || undefined,
        pledgeAmount,
        guaranteeScope,
        pledgeDetails: detail ? [detail] : undefined,
      });
    }

    return {
      fileName,
      reportType: 'SK_TSBD',
      loans: [],
      lnmaRecords: [],
      collaterals: Array.from(byClno.values()),
    };
  }

  return { fileName, reportType, loans: [], lnmaRecords: [], collaterals: [] };
}

/**
 * Ghép thêm SĐT & số tiền gốc/lãi dự thu từ các file lnma01 vào danh sách SK DN.
 * Không dùng cột AY (appr_matdt - ngày đáo hạn LAV) để lọc loại trừ; ghép chính xác theo LDS (cột O).
 */
export function mergeLoansWithLnma(loans: LoanRecord[], lnmaRecords: LnmaRecord[]): LoanRecord[] {
  if (!lnmaRecords.length) return loans;

  const normKey = (s: string) => s.trim().toUpperCase();
  const phoneByLds = new Map<string, string>();
  const phoneByCif = new Map<string, string>();
  const gocByLds = new Map<string, LnmaRecord[]>();
  const laiByLds = new Map<string, LnmaRecord[]>();

  for (const rec of lnmaRecords) {
    const key = normKey(rec.aplno);
    if (!key) continue;
    if (rec.phone) {
      if (!phoneByLds.has(key)) phoneByLds.set(key, rec.phone);
      if (rec.cif && !phoneByCif.has(rec.cif)) phoneByCif.set(rec.cif, rec.phone);
    }
    if (rec.type === 'GOC') {
      const list = gocByLds.get(key) || [];
      list.push(rec);
      gocByLds.set(key, list);
    } else if (rec.type === 'LAI') {
      const list = laiByLds.get(key) || [];
      list.push(rec);
      laiByLds.set(key, list);
    }
  }

  const pickAmountAndDate = (
    records: LnmaRecord[] | undefined,
    preferredDate: string
  ): { amt?: number; matdt?: string } => {
    if (!records || records.length === 0) return {};
    const positive = records.filter((r) => r.amt > 0);
    if (positive.length === 0) return {};

    const exact = preferredDate ? positive.filter((r) => r.matdt === preferredDate) : [];
    const chosen = exact.length > 0 ? exact : positive;

    const amt = chosen.reduce((sum, r) => sum + r.amt, 0);
    let earliestMatdt = '';
    for (const r of chosen) {
      if (r.matdt && (!earliestMatdt || r.matdt < earliestMatdt)) {
        earliestMatdt = r.matdt;
      }
    }
    return {
      amt: amt > 0 ? amt : undefined,
      matdt: earliestMatdt || undefined,
    };
  };

  return loans.map((loan) => {
    const key = normKey(loan.ldsNo);
    const gocPick = pickAmountAndDate(gocByLds.get(key), loan.nextPrincipalDate);
    const laiPick = pickAmountAndDate(laiByLds.get(key), loan.nextInterestDate);

    return {
      ...loan,
      phone: loan.phone || phoneByLds.get(key) || phoneByCif.get(loan.cif) || undefined,
      duePrincipalAmt: gocPick.amt ?? loan.duePrincipalAmt,
      duePrincipalDate: gocPick.matdt ?? loan.duePrincipalDate,
      dueInterestAmt: laiPick.amt ?? loan.dueInterestAmt,
      dueInterestDate: laiPick.matdt ?? loan.dueInterestDate,
    };
  });
}
