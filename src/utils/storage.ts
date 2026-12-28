import { get, set } from 'idb-keyval';
import {
  DEFAULT_SETTINGS,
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
import { createDefaultDepositRateConfig, createDefaultFtpConfig, migrateFtpConfig } from './ratesEngine';
import {
  createDefaultBankScreens,
  createDefaultPromoPackages,
  migrateBankScreens,
  migratePromoPackages,
} from './workflowEngine';
import { createDefaultPolicyRules, migratePolicyRules } from './policyEngine';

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
  PROMO_SEED_VERSION: 'ahihi_promo_seed_v4',
  PROMO_GAS_SEED_VERSION: 'ahihi_promo_gas_seed_v4',
  FTP_SEED_VERSION: 'ahihi_ftp_seed_v2',
  FTP_GAS_SEED_VERSION: 'ahihi_ftp_gas_seed_v2',
  BANK_SCREENS_SEED_VERSION: 'ahihi_bank_screens_seed_v2',
  BANK_SCREENS_GAS_SEED_VERSION: 'ahihi_bank_screens_gas_seed_v2',
  POLICY_SEED_VERSION: 'ahihi_policy_seed_v2',
  POLICY_GAS_SEED_VERSION: 'ahihi_policy_gas_seed_v2',
};

export async function loadAllLocalState(): Promise<{
  loans: LoanRecord[];
  lnmaRecords: LnmaRecord[];
  reminders: Record<string, ReminderStatus>;
  settings: AppSettings;
  syncMeta: SyncMeta | null;
}> {
  const [loans, lnmaRecords, reminders, settings, syncMeta] = await Promise.all([
    get<LoanRecord[]>(KEYS.LOANS),
    get<LnmaRecord[]>(KEYS.LNMA),
    get<Record<string, ReminderStatus>>(KEYS.REMINDERS),
    get<AppSettings>(KEYS.SETTINGS),
    get<SyncMeta>(KEYS.SYNC_META),
  ]);

  return {
    loans: loans || [],
    lnmaRecords: lnmaRecords || [],
    reminders: reminders || {},
    settings: { ...DEFAULT_SETTINGS, ...(settings || {}) },
    syncMeta: syncMeta || null,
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
}

export async function saveSettingsLocal(settings: AppSettings): Promise<void> {
  await set(KEYS.SETTINGS, settings);
}

export async function loadSavedPlansLocal(): Promise<FinancialPlanInput[]> {
  return (await get<FinancialPlanInput[]>(KEYS.SAVED_PLANS)) || [];
}

export async function saveSavedPlansLocal(plans: FinancialPlanInput[]): Promise<void> {
  await set(KEYS.SAVED_PLANS, plans);
}

export async function loadPostLoanLocal(): Promise<{
  collaterals: CollateralRecord[];
  postLoanState: PostLoanState;
}> {
  const [collaterals, postLoanState] = await Promise.all([
    get<CollateralRecord[]>(KEYS.COLLATERALS),
    get<PostLoanState>(KEYS.POST_LOAN),
  ]);
  return {
    collaterals: collaterals || [],
    postLoanState: { ...DEFAULT_POST_LOAN_STATE, ...(postLoanState || {}) },
  };
}

export async function saveCollateralsLocal(collaterals: CollateralRecord[]): Promise<void> {
  await set(KEYS.COLLATERALS, collaterals);
}

export async function savePostLoanStateLocal(state: PostLoanState): Promise<void> {
  await set(KEYS.POST_LOAN, state);
}

export async function loadWorkspaceLocal(todayISO: string): Promise<WorkspaceData> {
  const [stored, migratedV2, migratedBankScreensV2, migratedFtpV2, migratedPolicyV1] =
    await Promise.all([
      get<Partial<WorkspaceData>>(KEYS.WORKSPACE),
      get<boolean>(KEYS.PROMO_SEED_VERSION),
      get<boolean>(KEYS.BANK_SCREENS_SEED_VERSION),
      get<boolean>(KEYS.FTP_SEED_VERSION),
      get<boolean>(KEYS.POLICY_SEED_VERSION),
    ]);

  const quickNotes = stored?.quickNotes || [];
  const loanCases = stored?.loanCases || [];
  const depositRates = stored?.depositRates || createDefaultDepositRateConfig();
  const ftpScenarios = stored?.ftpScenarios || [];
  const customDocTypes = stored?.customDocTypes || [];

  let ftpConfig: WorkspaceData['ftpConfig'];
  let ftpChanged = false;
  if (!stored?.ftpConfig) {
    ftpConfig = createDefaultFtpConfig();
    ftpChanged = Boolean(stored);
  } else if (!migratedFtpV2) {
    const migratedFtp = migrateFtpConfig(stored.ftpConfig);
    ftpConfig = migratedFtp.config;
    ftpChanged = migratedFtp.changed;
  } else {
    ftpConfig = stored.ftpConfig;
  }

  let bankScreens: WorkspaceData['bankScreens'];
  let bankScreensChanged = false;
  if (!stored?.bankScreens) {
    bankScreens = createDefaultBankScreens(todayISO);
    bankScreensChanged = Boolean(stored);
  } else if (!migratedBankScreensV2) {
    const migrated = migrateBankScreens(stored.bankScreens, todayISO);
    bankScreens = migrated.screens;
    bankScreensChanged = migrated.changed;
  } else {
    bankScreens = stored.bankScreens;
  }

  let promoPackages: WorkspaceData['promoPackages'];
  let promoChanged = false;
  if (!stored?.promoPackages || stored.promoPackages.length === 0) {
    promoPackages = createDefaultPromoPackages(todayISO);
    promoChanged = Boolean(stored);
  } else if (!migratedV2) {
    const migrated = migratePromoPackages(stored.promoPackages);
    promoPackages = migrated.packages;
    promoChanged = migrated.changed;
  } else {
    promoPackages = stored.promoPackages;
  }

  let policyRules: WorkspaceData['policyRules'];
  let policyChanged = false;
  if (!stored?.policyRules || stored.policyRules.length === 0) {
    policyRules = createDefaultPolicyRules(todayISO);
    policyChanged = Boolean(stored);
  } else if (!migratedPolicyV1) {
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

  if (promoChanged || bankScreensChanged || ftpChanged || policyChanged) {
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

  return nextWs;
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

export async function hasMigratedGasPolicyV2(): Promise<boolean> {
  return Boolean(await get<boolean>(KEYS.POLICY_GAS_SEED_VERSION));
}

export async function markMigratedGasPolicyV2(): Promise<void> {
  await set(KEYS.POLICY_GAS_SEED_VERSION, true);
}

export async function saveWorkspaceLocal(data: WorkspaceData): Promise<void> {
  await set(KEYS.WORKSPACE, data);
}

export async function loadLoanNotesLocal(): Promise<LoanNote[]> {
  return (await get<LoanNote[]>(KEYS.LOAN_NOTES)) || [];
}

export async function saveLoanNotesLocal(notes: LoanNote[]): Promise<void> {
  await set(KEYS.LOAN_NOTES, notes);
}
