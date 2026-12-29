import type { AccessRole, LoanNote, ReminderStatus } from '../types/loan';
import type { FinancialPlanInput } from '../types/planner';
import type { PostLoanState } from '../types/postLoan';
import type { PolicyRuleItem } from '../types/policy';
import type { DepositRateConfig, FtpConfig, FtpPricingScenario } from '../types/rates';
import type {
  BankScreenItem,
  LoanCase,
  PromoPackage,
  QuickNote,
} from '../types/workflow';
import { normalizeAccessRole } from './accessControl';

export const MIRROR_KEY = 'ahihi_personal_mirror_v1';
export const PRE_MIGRATION_BACKUP_KEY = 'ahihi_pre_migration_backup_v1';
export const LAST_BACKUP_META_KEY = 'ahihi_last_backup_meta_v1';

export interface PersonalBackupPayload {
  schemaVersion: 1;
  exportedAt: string;
  roleAtExport: AccessRole;
  savedPlans: FinancialPlanInput[];
  quickNotes: QuickNote[];
  loanCases: LoanCase[];
  promoPackages?: PromoPackage[];
  depositRates?: DepositRateConfig;
  ftpConfig?: FtpConfig;
  ftpScenarios?: FtpPricingScenario[];
  bankScreens?: BankScreenItem[];
  policyRules?: PolicyRuleItem[];
  customDocTypes?: string[];
  postLoanState?: PostLoanState;
  loanNotes?: LoanNote[];
  reminders?: Record<string, ReminderStatus>;
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export async function requestPersistentStorage(): Promise<{
  supported: boolean;
  persisted: boolean;
}> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      return { supported: false, persisted: false };
    }
    const already = navigator.storage.persisted
      ? await navigator.storage.persisted()
      : false;
    if (already) return { supported: true, persisted: true };
    const granted = await navigator.storage.persist();
    return { supported: true, persisted: Boolean(granted) };
  } catch {
    return { supported: false, persisted: false };
  }
}

export async function getStoragePersistenceStatus(): Promise<{
  supported: boolean;
  persisted: boolean;
  usageBytes?: number;
  quotaBytes?: number;
}> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage) {
      return { supported: false, persisted: false };
    }
    const supported = typeof navigator.storage.persisted === 'function';
    const persisted = supported ? await navigator.storage.persisted() : false;
    let usageBytes: number | undefined;
    let quotaBytes: number | undefined;
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      usageBytes = typeof est.usage === 'number' ? est.usage : undefined;
      quotaBytes = typeof est.quota === 'number' ? est.quota : undefined;
    }
    return { supported, persisted, usageBytes, quotaBytes };
  } catch {
    return { supported: false, persisted: false };
  }
}

export function readPersonalMirror(): Partial<PersonalBackupPayload> | null {
  const ls = getSafeLocalStorage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(MIRROR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Partial<PersonalBackupPayload>;
  } catch {
    return null;
  }
}

function stripSecrets<T extends Record<string, unknown>>(obj: T): T {
  const clone: Record<string, unknown> = { ...obj };
  delete clone.gasUrl;
  delete clone.gasApiKey;
  delete clone.geminiApiKey;
  delete clone.pinCode;
  delete clone.settings;
  return clone as T;
}

export function writePersonalMirror(partial: Partial<PersonalBackupPayload>): boolean {
  const ls = getSafeLocalStorage();
  if (!ls) return false;
  const existing = readPersonalMirror() || {};
  const merged = stripSecrets({
    ...existing,
    ...partial,
    schemaVersion: 1,
  });
  try {
    ls.setItem(MIRROR_KEY, JSON.stringify(merged));
    return true;
  } catch {
    // Vượt quota localStorage → chỉ giữ phần dữ liệu cá nhân nhẹ & quan trọng nhất
    const compact: Partial<PersonalBackupPayload> = stripSecrets({
      schemaVersion: 1,
      roleAtExport: merged.roleAtExport as AccessRole | undefined,
      savedPlans: merged.savedPlans as FinancialPlanInput[] | undefined,
      quickNotes: merged.quickNotes as QuickNote[] | undefined,
      loanCases: merged.loanCases as LoanCase[] | undefined,
      postLoanState: merged.postLoanState as PostLoanState | undefined,
      loanNotes: merged.loanNotes as LoanNote[] | undefined,
      reminders: merged.reminders as Record<string, ReminderStatus> | undefined,
      customDocTypes: merged.customDocTypes as string[] | undefined,
    });
    try {
      ls.setItem(MIRROR_KEY, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

export function savePreMigrationSnapshot(snapshot: unknown): void {
  const ls = getSafeLocalStorage();
  if (!ls || !snapshot) return;
  try {
    ls.setItem(
      PRE_MIGRATION_BACKUP_KEY,
      JSON.stringify({
        savedAt: new Date().toISOString(),
        data: snapshot,
      })
    );
  } catch {
    // Bỏ qua nếu vượt quota trình duyệt
  }
}

export function getLastBackupAt(): string | null {
  const ls = getSafeLocalStorage();
  if (!ls) return null;
  try {
    const val = ls.getItem(LAST_BACKUP_META_KEY);
    return val && val.trim() ? val : null;
  } catch {
    return null;
  }
}

export function setLastBackupAt(iso: string): void {
  const ls = getSafeLocalStorage();
  if (!ls) return;
  try {
    ls.setItem(LAST_BACKUP_META_KEY, iso);
  } catch {
    // ignore
  }
}

export function buildPersonalBackupJson(
  payload: Omit<PersonalBackupPayload, 'schemaVersion' | 'exportedAt'>
): string {
  const safe = stripSecrets({
    schemaVersion: 1 as const,
    exportedAt: new Date().toISOString(),
    roleAtExport: normalizeAccessRole(payload.roleAtExport),
    savedPlans: Array.isArray(payload.savedPlans) ? payload.savedPlans : [],
    quickNotes: Array.isArray(payload.quickNotes) ? payload.quickNotes : [],
    loanCases: Array.isArray(payload.loanCases) ? payload.loanCases : [],
    ...(payload.promoPackages ? { promoPackages: payload.promoPackages } : {}),
    ...(payload.depositRates ? { depositRates: payload.depositRates } : {}),
    ...(payload.ftpConfig ? { ftpConfig: payload.ftpConfig } : {}),
    ...(payload.ftpScenarios ? { ftpScenarios: payload.ftpScenarios } : {}),
    ...(payload.bankScreens ? { bankScreens: payload.bankScreens } : {}),
    ...(payload.policyRules ? { policyRules: payload.policyRules } : {}),
    ...(payload.customDocTypes ? { customDocTypes: payload.customDocTypes } : {}),
    ...(payload.postLoanState ? { postLoanState: payload.postLoanState } : {}),
    ...(payload.loanNotes ? { loanNotes: payload.loanNotes } : {}),
    ...(payload.reminders ? { reminders: payload.reminders } : {}),
  });
  return JSON.stringify(safe, null, 2);
}

export function parsePersonalBackupJson(rawText: string): PersonalBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File sao lưu không phải định dạng JSON hợp lệ.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Cấu trúc file sao lưu không hợp lệ.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== 1) {
    throw new Error('Phiên bản file sao lưu không được hỗ trợ.');
  }
  if (!Array.isArray(obj.savedPlans) && !Array.isArray(obj.quickNotes) && !Array.isArray(obj.loanCases)) {
    throw new Error('File sao lưu thiếu các nhóm dữ liệu cá nhân cần thiết.');
  }
  const clean = stripSecrets(obj);
  return {
    schemaVersion: 1,
    exportedAt: typeof clean.exportedAt === 'string' ? clean.exportedAt : new Date().toISOString(),
    roleAtExport: normalizeAccessRole(
      typeof clean.roleAtExport === 'string' ? clean.roleAtExport : undefined
    ),
    savedPlans: Array.isArray(clean.savedPlans) ? (clean.savedPlans as FinancialPlanInput[]) : [],
    quickNotes: Array.isArray(clean.quickNotes) ? (clean.quickNotes as QuickNote[]) : [],
    loanCases: Array.isArray(clean.loanCases) ? (clean.loanCases as LoanCase[]) : [],
    promoPackages: Array.isArray(clean.promoPackages)
      ? (clean.promoPackages as PromoPackage[])
      : undefined,
    depositRates:
      clean.depositRates && typeof clean.depositRates === 'object'
        ? (clean.depositRates as DepositRateConfig)
        : undefined,
    ftpConfig:
      clean.ftpConfig && typeof clean.ftpConfig === 'object'
        ? (clean.ftpConfig as FtpConfig)
        : undefined,
    ftpScenarios: Array.isArray(clean.ftpScenarios)
      ? (clean.ftpScenarios as FtpPricingScenario[])
      : undefined,
    bankScreens: Array.isArray(clean.bankScreens)
      ? (clean.bankScreens as BankScreenItem[])
      : undefined,
    policyRules: Array.isArray(clean.policyRules)
      ? (clean.policyRules as PolicyRuleItem[])
      : undefined,
    customDocTypes: Array.isArray(clean.customDocTypes)
      ? (clean.customDocTypes as string[])
      : undefined,
    postLoanState:
      clean.postLoanState && typeof clean.postLoanState === 'object'
        ? (clean.postLoanState as PostLoanState)
        : undefined,
    loanNotes: Array.isArray(clean.loanNotes) ? (clean.loanNotes as LoanNote[]) : undefined,
    reminders:
      clean.reminders && typeof clean.reminders === 'object' && !Array.isArray(clean.reminders)
        ? (clean.reminders as Record<string, ReminderStatus>)
        : undefined,
  };
}

function getTimeMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function mergeByIdWithUpdatedAt<T extends { id: string; updatedAt?: string }>(
  current: T[] = [],
  incoming: T[] = []
): T[] {
  const map = new Map<string, T>();
  for (const item of current) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of incoming) {
    if (!item || !item.id) continue;
    const prev = map.get(item.id);
    if (!prev || getTimeMs(item.updatedAt) >= getTimeMs(prev.updatedAt)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function mergeRecordByKeyWithUpdatedAt<T extends { updatedAt?: string }>(
  current: Record<string, T> = {},
  incoming: Record<string, T> = {}
): Record<string, T> {
  const out: Record<string, T> = { ...current };
  for (const [k, item] of Object.entries(incoming)) {
    if (!item) continue;
    const prev = out[k];
    if (!prev || getTimeMs(item.updatedAt) >= getTimeMs(prev.updatedAt)) {
      out[k] = item;
    }
  }
  return out;
}

export function mergePersonalBackup(
  current: PersonalBackupPayload,
  incoming: PersonalBackupPayload
): PersonalBackupPayload {
  const mergedPostLoan: PostLoanState | undefined =
    current.postLoanState || incoming.postLoanState
      ? {
          check30CutoffDays:
            incoming.postLoanState?.check30CutoffDays ??
            current.postLoanState?.check30CutoffDays ??
            60,
          check30Records: mergeRecordByKeyWithUpdatedAt(
            current.postLoanState?.check30Records,
            incoming.postLoanState?.check30Records
          ),
          revalOverrides: mergeRecordByKeyWithUpdatedAt(
            current.postLoanState?.revalOverrides,
            incoming.postLoanState?.revalOverrides
          ),
          insuranceTasks: mergeByIdWithUpdatedAt(
            current.postLoanState?.insuranceTasks,
            incoming.postLoanState?.insuranceTasks
          ),
          periodicTasks: mergeByIdWithUpdatedAt(
            current.postLoanState?.periodicTasks,
            incoming.postLoanState?.periodicTasks
          ),
          pendingDocs: mergeByIdWithUpdatedAt(
            current.postLoanState?.pendingDocs,
            incoming.postLoanState?.pendingDocs
          ),
        }
      : undefined;

  const mergedCustomDocs = Array.from(
    new Set([...(current.customDocTypes || []), ...(incoming.customDocTypes || [])])
  );

  const pickNewerConfig = <T extends { updatedAt?: string }>(
    cur?: T,
    inc?: T
  ): T | undefined => {
    if (!cur) return inc;
    if (!inc) return cur;
    return getTimeMs(inc.updatedAt) > getTimeMs(cur.updatedAt) ? inc : cur;
  };

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    roleAtExport: current.roleAtExport,
    savedPlans: mergeByIdWithUpdatedAt(current.savedPlans, incoming.savedPlans),
    quickNotes: mergeByIdWithUpdatedAt(current.quickNotes, incoming.quickNotes),
    loanCases: mergeByIdWithUpdatedAt(current.loanCases, incoming.loanCases),
    promoPackages:
      current.promoPackages || incoming.promoPackages
        ? mergeByIdWithUpdatedAt(current.promoPackages, incoming.promoPackages)
        : undefined,
    depositRates: pickNewerConfig(current.depositRates, incoming.depositRates),
    ftpConfig: pickNewerConfig(current.ftpConfig, incoming.ftpConfig),
    ftpScenarios:
      current.ftpScenarios || incoming.ftpScenarios
        ? mergeByIdWithUpdatedAt(current.ftpScenarios, incoming.ftpScenarios)
        : undefined,
    bankScreens:
      current.bankScreens || incoming.bankScreens
        ? mergeByIdWithUpdatedAt(current.bankScreens, incoming.bankScreens)
        : undefined,
    policyRules:
      current.policyRules || incoming.policyRules
        ? mergeByIdWithUpdatedAt(current.policyRules, incoming.policyRules)
        : undefined,
    customDocTypes: mergedCustomDocs,
    postLoanState: mergedPostLoan,
    loanNotes:
      current.loanNotes || incoming.loanNotes
        ? mergeByIdWithUpdatedAt(current.loanNotes, incoming.loanNotes)
        : undefined,
    reminders:
      current.reminders || incoming.reminders
        ? mergeRecordByKeyWithUpdatedAt(current.reminders, incoming.reminders)
        : undefined,
  };
}

/**
 * Phát hiện người dùng đang mở app trên trình duyệt Safari iOS/iPadOS thường
 * (chưa cài "Thêm vào Màn hình chính") để nhắc nhở chống Safari tự xóa dữ liệu sau 7 ngày.
 */
export function isIosSafariBrowserMode(): boolean {
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isIosDevice =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!isIosDevice) return false;
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    if (!isSafari) return false;
    const nav = navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      Boolean(nav.standalone) ||
      Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    return !isStandalone;
  } catch {
    return false;
  }
}
