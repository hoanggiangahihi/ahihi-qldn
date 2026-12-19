import { get, set } from 'idb-keyval';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type LnmaRecord,
  type LoanRecord,
  type ReminderStatus,
  type SyncMeta,
} from '../types/loan';
import type { FinancialPlanInput } from '../types/planner';

const KEYS = {
  LOANS: 'ahihi_loans_v1',
  LNMA: 'ahihi_lnma_v1',
  REMINDERS: 'ahihi_reminders_v1',
  SETTINGS: 'ahihi_settings_v1',
  SYNC_META: 'ahihi_sync_meta_v1',
  SAVED_PLANS: 'ahihi_saved_plans_v1',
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
