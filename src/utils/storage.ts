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
import { createDefaultDepositRateConfig, createDefaultFtpConfig } from './ratesEngine';
import {
  createDefaultBankScreens,
  createDefaultPromoPackages,
  migratePromoPackages,
} from './workflowEngine';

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
  PROMO_SEED_VERSION: 'ahihi_promo_seed_v3',
  PROMO_GAS_SEED_VERSION: 'ahihi_promo_gas_seed_v3',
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
  const [stored, migratedV2] = await Promise.all([
    get<Partial<WorkspaceData>>(KEYS.WORKSPACE),
    get<boolean>(KEYS.PROMO_SEED_VERSION),
  ]);

  const quickNotes = stored?.quickNotes || [];
  const loanCases = stored?.loanCases || [];
  const depositRates = stored?.depositRates || createDefaultDepositRateConfig();
  const ftpConfig = stored?.ftpConfig || createDefaultFtpConfig();
  const bankScreens = stored?.bankScreens ?? createDefaultBankScreens(todayISO);
  const customDocTypes = stored?.customDocTypes || [];

  if (!stored?.promoPackages || stored.promoPackages.length === 0) {
    const promoPackages = createDefaultPromoPackages(todayISO);
    if (!migratedV2) {
      await set(KEYS.PROMO_SEED_VERSION, true);
    }
    return { promoPackages, quickNotes, loanCases, depositRates, ftpConfig, bankScreens, customDocTypes };
  }

  if (!migratedV2) {
    const { packages, changed } = migratePromoPackages(stored.promoPackages);
    const nextWs: WorkspaceData = {
      promoPackages: packages,
      quickNotes,
      loanCases,
      depositRates,
      ftpConfig,
      bankScreens,
      customDocTypes,
    };
    if (changed) {
      await saveWorkspaceLocal(nextWs);
    }
    await set(KEYS.PROMO_SEED_VERSION, true);
    return nextWs;
  }

  return {
    promoPackages: stored.promoPackages,
    quickNotes,
    loanCases,
    depositRates,
    ftpConfig,
    bankScreens,
    customDocTypes,
  };
}

export async function hasMigratedGasPromosV3(): Promise<boolean> {
  return Boolean(await get<boolean>(KEYS.PROMO_GAS_SEED_VERSION));
}

export async function markMigratedGasPromosV3(): Promise<void> {
  await set(KEYS.PROMO_GAS_SEED_VERSION, true);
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
