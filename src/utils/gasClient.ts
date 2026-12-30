import type {
  AccessRole,
  LnmaRecord,
  LoanNote,
  LoanRecord,
  ReminderStatus,
  SyncMeta,
} from '../types/loan';
import type { CollateralRecord, PostLoanState } from '../types/postLoan';
import type { WorkspaceData } from '../types/workflow';

export interface GasSyncResponse {
  ok: boolean;
  role?: AccessRole;
  backendVersion?: string;
  message?: string;
  loans?: LoanRecord[];
  lnmaRecords?: LnmaRecord[];
  collaterals?: CollateralRecord[];
  reminders?: Record<string, ReminderStatus>;
  postLoanState?: PostLoanState;
  loanNotes?: LoanNote[];
  workspace?: Partial<WorkspaceData>;
  syncMeta?: SyncMeta;
}

async function postToGas<T>(
  gasUrl: string,
  apiKey: string,
  action: string,
  payload?: unknown
): Promise<T> {
  if (!gasUrl.trim()) {
    throw new Error('Chưa cấu hình URL Google Apps Script trong Cài đặt.');
  }

  // Dùng text/plain để tránh CORS preflight OPTIONS trên Google Apps Script
  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      apiKey: apiKey.trim(),
      action,
      payload: payload ?? {},
    }),
  });

  if (!res.ok) {
    throw new Error(`Lỗi kết nối Apps Script (HTTP ${res.status})`);
  }

  const data = (await res.json()) as T & { ok?: boolean; error?: string };
  if (data && data.ok === false) {
    throw new Error(data.error || 'Apps Script từ chối yêu cầu (kiểm tra lại API Key).');
  }
  return data;
}

export async function pingGas(
  gasUrl: string,
  apiKey: string
): Promise<{ ok: boolean; message: string; role?: AccessRole; backendVersion?: string }> {
  return postToGas(gasUrl, apiKey, 'ping');
}

export async function scanDriveAndSync(gasUrl: string, apiKey: string): Promise<GasSyncResponse> {
  return postToGas(gasUrl, apiKey, 'scanAndSync');
}

export async function syncFromGas(gasUrl: string, apiKey: string): Promise<GasSyncResponse> {
  return postToGas(gasUrl, apiKey, 'sync');
}

export async function saveReminderToGas(
  gasUrl: string,
  apiKey: string,
  reminder: ReminderStatus
): Promise<{ ok: boolean }> {
  return postToGas(gasUrl, apiKey, 'saveReminder', reminder);
}

export async function savePostLoanToGas(
  gasUrl: string,
  apiKey: string,
  state: PostLoanState
): Promise<{ ok: boolean }> {
  return postToGas(gasUrl, apiKey, 'savePostLoan', state);
}

export async function saveWorkspaceToGas(
  gasUrl: string,
  apiKey: string,
  workspace: WorkspaceData
): Promise<{ ok: boolean }> {
  return postToGas(gasUrl, apiKey, 'saveWorkspace', workspace);
}

export async function saveLoanNoteToGas(
  gasUrl: string,
  apiKey: string,
  note: LoanNote
): Promise<{ ok: boolean }> {
  return postToGas(gasUrl, apiKey, 'saveLoanNote', note);
}
