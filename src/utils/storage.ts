import { get, set } from 'idb-keyval';
import {
  DEFAULT_SETTINGS,
  type AccessRole,
  type AppSettings,
  type LnmaRecord,
  type LoanNote,
  type LoanRecord,
  type ReminderStatus,
  type SyncMeta,
} from '../types/loan';
import type { FinancialPlanInput } from '../types/planner';
import {
  DEFAULT_POST_LOAN_STATE,
  type CollateralRecord,
  type PostLoanState,
} from '../types/postLoan';
import type { WorkspaceData } from '../types/workflow';
import { resolveInitialRoleForMigration } from './accessControl';
import {
  buildPersonalBackupJson,
  mergePersonalBackup,
  readPersonalMirror,
  savePreMigrationSnapshot,
  setLastBackupAt,
  writePersonalMirror,
  type PersonalBackupPayload,
} from './localVault';
import {
  createDefaultDepositRateConfig,
  createDefaultFtpConfig,
  migrateFtpConfig,
} from './ratesEngine';
import {
  createDefaultBankScreens,
  createDefaultPromoPackages,
  migrateBankScreens,
  migratePromoPackages,
} from './workflowEngine';
import { createDefaultPolicyRules, migratePolicyRules } from './policyEngine';
import type { SalaryKpiState } from '../types/salaryKpi';
import { normalizeSalaryKpiState } from './salaryKpiEngine';

const KEYS = {
  LOANS: 'ahihi_loans_v1',
  LNMA: 'ahihi_lnma_v1',
  REMINDERS: 'ahihi_reminders_v1',
  SETTINGS: 'ahihi_settings_v1',
  SYNC_META: 'ahihi_sync_meta_v1',
  SAVED_PLANS: 'ahihi_saved_plans_v1',
  COLLATERALS: 'ahihi_collaterals_v1',
  POST_LOAN: 'ahihi_post_loan_v1',
  WORKSPACE: 'ahihi_workspace_v1',
  LOAN_NOTES: 'ahihi_loan_notes_v1',
  SALARY_KPI: 'ahihi_salary_kpi_v1',
  PROMO_SEED_VERSION: 'ahihi_promo_seed_v4',
  PROMO_GAS_SEED_VERSION: 'ahihi_promo_gas_seed_v4',
  FTP_SEED_VERSION: 'ahihi_ftp_seed_v2',
  FTP_GAS_SEED_VERSION: 'ahihi_ftp_gas_seed_v2',
  BANK_SCREENS_SEED_VERSION: 'ahihi_bank_screens_seed_v2',
  BANK_SCREENS_GAS_SEED_VERSION: 'ahihi_bank_screens_gas_seed_v2',
  POLICY_SEED_VERSION: 'ahihi_policy_seed_v4',
  POLICY_GAS_SEED_VERSION: 'ahihi_policy_gas_seed_v4',
};

function hasPostLoanContent(state?: PostLoanState | null): boolean {
  if (!state) return false;
  return (
    Object.keys(state.check30Records || {}).length > 0 ||
    Object.keys(state.revalOverrides || {}).length > 0 ||
    (state.insuranceTasks || []).length > 0 ||
    (state.periodicTasks || []).length > 0 ||
    (state.pendingDocs || []).length > 0
  );
}

export async function loadAllLocalState(): Promise<{
  loans: LoanRecord[];
  lnmaRecords: LnmaRecord[];
  reminders: Record<string, ReminderStatus>;
  settings: AppSettings;
  syncMeta: SyncMeta | null;
  recoveredFromMirror: boolean;
}> {
  const [loans, lnmaRecords, remindersRaw, storedSettings, syncMeta] = await Promise.all([
    get<LoanRecord[]>(KEYS.LOANS),
    get<LnmaRecord[]>(KEYS.LNMA),
    get<Record<string, ReminderStatus>>(KEYS.REMINDERS),
    get<AppSettings>(KEYS.SETTINGS),
    get<SyncMeta>(KEYS.SYNC_META),
  ]);

  const hasLegacyOwnerData = Boolean(
    (loans && loans.length > 0) ||
      (storedSettings?.gasUrl && storedSettings.gasUrl.trim())
  );
  const resolvedRole = resolveInitialRoleForMigration(storedSettings, hasLegacyOwnerData);
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(storedSettings || {}),
    accessRole: resolvedRole,
  };

  // Nếu máy cũ đã có dữ liệu nhưng chưa ghi rõ accessRole thì lưu lại để khóa chắc chắn
  if (storedSettings && storedSettings.accessRole !== resolvedRole) {
    await set(KEYS.SETTINGS, settings);
  }

  let reminders = remindersRaw || {};
  let recoveredFromMirror = false;
  if (Object.keys(reminders).length === 0 && resolvedRole === 'OWNER') {
    const mirror = readPersonalMirror();
    if (mirror?.reminders && Object.keys(mirror.reminders).length > 0) {
      reminders = mirror.reminders;
      await set(KEYS.REMINDERS, reminders);
      recoveredFromMirror = true;
    }
  }

  return {
    loans: loans || [],
    lnmaRecords: lnmaRecords || [],
    reminders,
    settings,
    syncMeta: syncMeta || null,
    recoveredFromMirror,
  };
}

export async function saveLoansLocal(
  loans: LoanRecord[],
  lnmaRecords: LnmaRecord[],
  syncMeta: SyncMeta
): Promise<void> {
  await Promise.all([
    set(KEYS.LOANS, loans),
    set(KEYS.LNMA, lnmaRecords),
    set(KEYS.SYNC_META, syncMeta),
  ]);
}

export async function saveRemindersLocal(
  reminders: Record<string, ReminderStatus>
): Promise<void> {
  await set(KEYS.REMINDERS, reminders);
  writePersonalMirror({ reminders });
}

export async function saveSettingsLocal(settings: AppSettings): Promise<void> {
  await set(KEYS.SETTINGS, settings);
}

export async function loadSavedPlansLocal(): Promise<{
  plans: FinancialPlanInput[];
  recoveredFromMirror: boolean;
}> {
  const stored = await get<FinancialPlanInput[]>(KEYS.SAVED_PLANS);
  if (stored && stored.length > 0) {
    return { plans: stored, recoveredFromMirror: false };
  }
  const mirror = readPersonalMirror();
  if (mirror?.savedPlans && mirror.savedPlans.length > 0) {
    await set(KEYS.SAVED_PLANS, mirror.savedPlans);
    return { plans: mirror.savedPlans, recoveredFromMirror: true };
  }
  return { plans: stored || [], recoveredFromMirror: false };
}

export async function saveSavedPlansLocal(plans: FinancialPlanInput[]): Promise<void> {
  await set(KEYS.SAVED_PLANS, plans);
  writePersonalMirror({ savedPlans: plans });
}

export async function loadPostLoanLocal(): Promise<{
  collaterals: CollateralRecord[];
  postLoanState: PostLoanState;
  recoveredFromMirror: boolean;
}> {
  const [collaterals, postLoanRaw] = await Promise.all([
    get<CollateralRecord[]>(KEYS.COLLATERALS),
    get<PostLoanState>(KEYS.POST_LOAN),
  ]);
  let postLoanState: PostLoanState = { ...DEFAULT_POST_LOAN_STATE, ...(postLoanRaw || {}) };
  let recoveredFromMirror = false;

  if (!hasPostLoanContent(postLoanState)) {
    const mirror = readPersonalMirror();
    if (hasPostLoanContent(mirror?.postLoanState)) {
      postLoanState = { ...DEFAULT_POST_LOAN_STATE, ...(mirror!.postLoanState || {}) };
      await set(KEYS.POST_LOAN, postLoanState);
      recoveredFromMirror = true;
    }
  }

  return {
    collaterals: collaterals || [],
    postLoanState,
    recoveredFromMirror,
  };
}

export async function saveCollateralsLocal(collaterals: CollateralRecord[]): Promise<void> {
  await set(KEYS.COLLATERALS, collaterals);
}

export async function savePostLoanStateLocal(state: PostLoanState): Promise<void> {
  await set(KEYS.POST_LOAN, state);
  writePersonalMirror({ postLoanState: state });
}

export async function loadWorkspaceLocal(todayISO: string): Promise<
  WorkspaceData & { recoveredFromMirror: boolean }
> {
  const [stored, migratedV2, migratedBankScreensV2, migratedFtpV2, migratedPolicyV1] =
    await Promise.all([
      get<Partial<WorkspaceData>>(KEYS.WORKSPACE),
      get<boolean>(KEYS.PROMO_SEED_VERSION),
      get<boolean>(KEYS.BANK_SCREENS_SEED_VERSION),
      get<boolean>(KEYS.FTP_SEED_VERSION),
      get<boolean>(KEYS.POLICY_SEED_VERSION),
    ]);

  const mirror = readPersonalMirror();
  let recoveredFromMirror = false;

  let quickNotes = stored?.quickNotes || [];
  if (quickNotes.length === 0 && mirror?.quickNotes && mirror.quickNotes.length > 0) {
    quickNotes = mirror.quickNotes;
    recoveredFromMirror = true;
  }

  let loanCases = stored?.loanCases || [];
  if (loanCases.length === 0 && mirror?.loanCases && mirror.loanCases.length > 0) {
    loanCases = mirror.loanCases;
    recoveredFromMirror = true;
  }

  let ftpScenarios = stored?.ftpScenarios || [];
  if (ftpScenarios.length === 0 && mirror?.ftpScenarios && mirror.ftpScenarios.length > 0) {
    ftpScenarios = mirror.ftpScenarios;
    recoveredFromMirror = true;
  }

  let customDocTypes = stored?.customDocTypes || [];
  if (customDocTypes.length === 0 && mirror?.customDocTypes && mirror.customDocTypes.length > 0) {
    customDocTypes = mirror.customDocTypes;
    recoveredFromMirror = true;
  }

  const depositRates =
    stored?.depositRates || mirror?.depositRates || createDefaultDepositRateConfig();

  let ftpConfig: WorkspaceData['ftpConfig'];
  let ftpChanged = false;
  if (!stored?.ftpConfig) {
    ftpConfig = mirror?.ftpConfig || createDefaultFtpConfig();
    ftpChanged = Boolean(stored);
  } else if (!migratedFtpV2) {
    savePreMigrationSnapshot(stored);
    const migratedFtp = migrateFtpConfig(stored.ftpConfig);
    ftpConfig = migratedFtp.config;
    ftpChanged = migratedFtp.changed;
  } else {
    ftpConfig = stored.ftpConfig;
  }

  let bankScreens: WorkspaceData['bankScreens'];
  let bankScreensChanged = false;
  if (!stored?.bankScreens) {
    bankScreens = mirror?.bankScreens || createDefaultBankScreens(todayISO);
    bankScreensChanged = Boolean(stored);
  } else if (!migratedBankScreensV2) {
    savePreMigrationSnapshot(stored);
    const migrated = migrateBankScreens(stored.bankScreens, todayISO);
    bankScreens = migrated.screens;
    bankScreensChanged = migrated.changed;
  } else {
    bankScreens = stored.bankScreens;
  }

  let promoPackages: WorkspaceData['promoPackages'];
  let promoChanged = false;
  if (!stored?.promoPackages || stored.promoPackages.length === 0) {
    promoPackages =
      mirror?.promoPackages && mirror.promoPackages.length > 0
        ? mirror.promoPackages
        : createDefaultPromoPackages(todayISO);
    promoChanged = Boolean(stored);
  } else if (!migratedV2) {
    savePreMigrationSnapshot(stored);
    const migrated = migratePromoPackages(stored.promoPackages);
    promoPackages = migrated.packages;
    promoChanged = migrated.changed;
  } else {
    promoPackages = stored.promoPackages;
  }

  let policyRules: WorkspaceData['policyRules'];
  let policyChanged = false;
  if (!stored?.policyRules || stored.policyRules.length === 0) {
    policyRules =
      mirror?.policyRules && mirror.policyRules.length > 0
        ? mirror.policyRules
        : createDefaultPolicyRules(todayISO);
    policyChanged = Boolean(stored);
  } else if (!migratedPolicyV1) {
    savePreMigrationSnapshot(stored);
    const migrated = migratePolicyRules(stored.policyRules, todayISO);
    policyRules = migrated.rules;
    policyChanged = migrated.changed;
  } else {
    policyRules = stored.policyRules;
  }

  const nextWs: WorkspaceData = {
    promoPackages,
    quickNotes,
    loanCases,
    depositRates,
    ftpConfig,
    ftpScenarios,
    bankScreens,
    customDocTypes,
    policyRules,
  };

  if (promoChanged || bankScreensChanged || ftpChanged || policyChanged || recoveredFromMirror) {
    await saveWorkspaceLocal(nextWs);
  }
  if (!migratedV2) {
    await set(KEYS.PROMO_SEED_VERSION, true);
  }
  if (!migratedBankScreensV2) {
    await set(KEYS.BANK_SCREENS_SEED_VERSION, true);
  }
  if (!migratedFtpV2) {
    await set(KEYS.FTP_SEED_VERSION, true);
  }
  if (!migratedPolicyV1) {
    await set(KEYS.POLICY_SEED_VERSION, true);
  }

  return { ...nextWs, recoveredFromMirror };
}

export async function hasMigratedGasPromosV4(): Promise<boolean> {
  return Boolean(await get<boolean>(KEYS.PROMO_GAS_SEED_VERSION));
}

export async function markMigratedGasPromosV4(): Promise<void> {
  await set(KEYS.PROMO_GAS_SEED_VERSION, true);
}

export async function hasMigratedGasFtpV2(): Promise<boolean> {
  return Boolean(await get<boolean>(KEYS.FTP_GAS_SEED_VERSION));
}

export async function markMigratedGasFtpV2(): Promise<void> {
  await set(KEYS.FTP_GAS_SEED_VERSION, true);
}

export async function hasMigratedGasBankScreensV2(): Promise<boolean> {
  return Boolean(await get<boolean>(KEYS.BANK_SCREENS_GAS_SEED_VERSION));
}

export async function markMigratedGasBankScreensV2(): Promise<void> {
  await set(KEYS.BANK_SCREENS_GAS_SEED_VERSION, true);
}

export async function hasMigratedGasPolicyV3(): Promise<boolean> {
  return Boolean(await get<boolean>(KEYS.POLICY_GAS_SEED_VERSION));
}

export async function markMigratedGasPolicyV3(): Promise<void> {
  await set(KEYS.POLICY_GAS_SEED_VERSION, true);
}

export async function saveWorkspaceLocal(data: WorkspaceData): Promise<void> {
  await set(KEYS.WORKSPACE, data);
  writePersonalMirror({
    quickNotes: data.quickNotes,
    loanCases: data.loanCases,
    promoPackages: data.promoPackages,
    depositRates: data.depositRates,
    ftpConfig: data.ftpConfig,
    ftpScenarios: data.ftpScenarios,
    bankScreens: data.bankScreens,
    policyRules: data.policyRules,
    customDocTypes: data.customDocTypes,
  });
}

export async function loadLoanNotesLocal(): Promise<{
  notes: LoanNote[];
  recoveredFromMirror: boolean;
}> {
  const stored = await get<LoanNote[]>(KEYS.LOAN_NOTES);
  if (stored && stored.length > 0) {
    return { notes: stored, recoveredFromMirror: false };
  }
  const mirror = readPersonalMirror();
  if (mirror?.loanNotes && mirror.loanNotes.length > 0) {
    await set(KEYS.LOAN_NOTES, mirror.loanNotes);
    return { notes: mirror.loanNotes, recoveredFromMirror: true };
  }
  return { notes: stored || [], recoveredFromMirror: false };
}

export async function saveLoanNotesLocal(notes: LoanNote[]): Promise<void> {
  await set(KEYS.LOAN_NOTES, notes);
  writePersonalMirror({ loanNotes: notes });
}

export async function exportAllPersonalBackup(
  role: AccessRole,
  todayISO: string
): Promise<{ json: string; fileName: string }> {
  const [plansRes, postLoanRes, wsRes, notesRes, remindersRaw] = await Promise.all([
    loadSavedPlansLocal(),
    loadPostLoanLocal(),
    loadWorkspaceLocal(todayISO),
    loadLoanNotesLocal(),
    get<Record<string, ReminderStatus>>(KEYS.REMINDERS),
  ]);

  const json = buildPersonalBackupJson({
    roleAtExport: role,
    savedPlans: plansRes.plans,
    quickNotes: wsRes.quickNotes,
    loanCases: wsRes.loanCases,
    promoPackages: wsRes.promoPackages,
    depositRates: wsRes.depositRates,
    ftpConfig: wsRes.ftpConfig,
    ftpScenarios: wsRes.ftpScenarios,
    bankScreens: wsRes.bankScreens,
    policyRules: wsRes.policyRules,
    customDocTypes: wsRes.customDocTypes,
    ...(role === 'OWNER'
      ? {
          postLoanState: postLoanRes.postLoanState,
          loanNotes: notesRes.notes,
          reminders: remindersRaw || {},
        }
      : {}),
  });

  setLastBackupAt(new Date().toISOString());
  return {
    json,
    fileName: `AHihi_Backup_${todayISO}.json`,
  };
}

export async function restorePersonalBackup(
  incoming: PersonalBackupPayload,
  mode: 'MERGE' | 'OVERWRITE',
  role: AccessRole,
  todayISO: string
): Promise<PersonalBackupPayload> {
  const [plansRes, postLoanRes, wsRes, notesRes, remindersRaw] = await Promise.all([
    loadSavedPlansLocal(),
    loadPostLoanLocal(),
    loadWorkspaceLocal(todayISO),
    loadLoanNotesLocal(),
    get<Record<string, ReminderStatus>>(KEYS.REMINDERS),
  ]);

  const current: PersonalBackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    roleAtExport: role,
    savedPlans: plansRes.plans,
    quickNotes: wsRes.quickNotes,
    loanCases: wsRes.loanCases,
    promoPackages: wsRes.promoPackages,
    depositRates: wsRes.depositRates,
    ftpConfig: wsRes.ftpConfig,
    ftpScenarios: wsRes.ftpScenarios,
    bankScreens: wsRes.bankScreens,
    policyRules: wsRes.policyRules,
    customDocTypes: wsRes.customDocTypes,
    postLoanState: postLoanRes.postLoanState,
    loanNotes: notesRes.notes,
    reminders: remindersRaw || {},
  };

  // Lưu bản snapshot an toàn trước khi khôi phục
  savePreMigrationSnapshot(current);

  const next = mode === 'MERGE' ? mergePersonalBackup(current, incoming) : incoming;

  const nextWs: WorkspaceData = {
    promoPackages:
      next.promoPackages && next.promoPackages.length > 0
        ? next.promoPackages
        : wsRes.promoPackages,
    quickNotes: next.quickNotes || [],
    loanCases: next.loanCases || [],
    depositRates: next.depositRates || wsRes.depositRates,
    ftpConfig: next.ftpConfig || wsRes.ftpConfig,
    ftpScenarios: next.ftpScenarios || [],
    bankScreens:
      next.bankScreens && next.bankScreens.length > 0
        ? next.bankScreens
        : wsRes.bankScreens,
    policyRules:
      next.policyRules && next.policyRules.length > 0
        ? next.policyRules
        : wsRes.policyRules,
    customDocTypes: next.customDocTypes || [],
  };

  const tasks: Promise<void>[] = [
    saveSavedPlansLocal(next.savedPlans || []),
    saveWorkspaceLocal(nextWs),
  ];

  if (role === 'OWNER') {
    if (next.postLoanState) {
      tasks.push(savePostLoanStateLocal(next.postLoanState));
    }
    if (next.loanNotes) {
      tasks.push(saveLoanNotesLocal(next.loanNotes));
    }
    if (next.reminders) {
      tasks.push(saveRemindersLocal(next.reminders));
    }
  }

  await Promise.all(tasks);
  return next;
}

export async function loadSalaryKpiLocal(): Promise<SalaryKpiState | null> {
  const stored = await get<SalaryKpiState>(KEYS.SALARY_KPI);
  return stored ? normalizeSalaryKpiState(stored) : null;
}

export async function saveSalaryKpiLocal(state: SalaryKpiState): Promise<void> {
  await set(KEYS.SALARY_KPI, state);
}
