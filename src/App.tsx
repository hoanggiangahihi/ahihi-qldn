import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type LnmaRecord,
  type LoanRecord,
  type ReminderStatus,
  type ScopeMode,
  type SyncMeta,
} from './types/loan';
import {
  loadAllLocalState,
  loadPostLoanLocal,
  loadSavedPlansLocal,
  saveCollateralsLocal,
  saveLoansLocal,
  savePostLoanStateLocal,
  saveRemindersLocal,
  saveSavedPlansLocal,
  saveSettingsLocal,
} from './utils/storage';
import {
  createDefaultFinancialPlan,
  type FinancialPlanInput,
} from './types/planner';
import {
  DEFAULT_POST_LOAN_STATE,
  type CollateralRecord,
  type PostLoanState,
} from './types/postLoan';
import { calculateFinancialPlan } from './utils/loanCalculator';
import {
  computeCheck30List,
  computePostLoanSummary,
  computeRevaluationList,
} from './utils/postLoanEngine';
import { buildPlannerAiContext, buildPostLoanAiContext } from './utils/aiContext';
import { LoanPlannerView } from './components/LoanPlannerView';
import { PostLoanView } from './components/PostLoanView';
import { mergeLoansWithLnma, parseXlsBuffer } from './utils/xlsParser';
import {
  computeKpi,
  computeTable1,
  computeTable2,
  filterByScope,
} from './utils/loanEngine';
import { getDeviceTodayISO } from './utils/vn';
import { savePostLoanToGas, saveReminderToGas, scanDriveAndSync } from './utils/gasClient';
import { PinLock } from './components/PinLock';
import { HomeDashboard, type ActiveRoute } from './components/HomeDashboard';
import { LoanManagementView } from './components/LoanManagementView';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { SettingsModal } from './components/SettingsModal';
import { ComingSoonView } from './components/ComingSoonView';

const COMING_SOON_INFO: Record<
  Exclude<ActiveRoute, 'HOME' | 'BTN1' | 'BTN4' | 'BTN5'>,
  { title: string; phaseLabel: string; highlights: string[] }
> = {
  BTN2: {
    title: '2. Note những việc đã chốt với khách hàng',
    phaseLabel: 'Giai đoạn 4',
    highlights: [
      'Nhận sẵn phương án vay đã tính từ Nút 1 để ghi các điều khoản chốt với khách hàng.',
      'Hỗ trợ nút Tạo ghi chú nhanh độc lập khi đang nghe điện thoại ngoài đường.',
      'Cho phép đẩy thẳng từ Ghi chú sang Hồ sơ cho vay 9 bước (Nút 3).',
    ],
  },
  BTN3: {
    title: '3. Tiến độ thực hiện cho vay (9 bước)',
    phaseLabel: 'Giai đoạn 4',
    highlights: [
      'Sắp xếp đúng thứ tự 5 → 2 → 1 → 3 → 4 → 6 → 7 → 8 → 9 Bạn đã chọn.',
      'Mỗi bước có bộ checklist giấy tờ/khâu làm chi tiết, cho phép làm dở từng phần rồi quay lại bổ sung dần.',
      'Tự gợi ý tạo mốc Kiểm tra sử dụng vốn 30 ngày ở Nút 5 khi hoàn tất Giải ngân.',
    ],
  },
  BTN6: {
    title: '6. Gói vay ưu đãi & Lãi suất',
    phaseLabel: 'Giai đoạn 3',
    highlights: [
      'Thẻ tra cứu nhanh (Flashcard) theo nhóm gói Ngắn hạn, Trung dài hạn BĐS, NĐ55, Doanh nghiệp.',
      'Hiển thị nhiều mốc lãi suất ưu đãi, lãi sau ưu đãi, phí trả nợ trước hạn và tự cảnh báo gói sắp hết hiệu lực.',
      'Nút 1 chạm đẩy thẳng lãi suất vào Máy tính Nút 1 và Copy gửi Zalo cho khách.',
    ],
  },
};

export function App() {
  const [ready, setReady] = useState(false);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [lnmaRecords, setLnmaRecords] = useState<LnmaRecord[]>([]);
  const [reminders, setReminders] = useState<Record<string, ReminderStatus>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [syncMeta, setSyncMeta] = useState<SyncMeta | null>(null);

  const [scope, setScope] = useState<ScopeMode>('MINE');
  const [privacyMode, setPrivacyMode] = useState(false);
  const [locked, setLocked] = useState(false);
  const [route, setRoute] = useState<ActiveRoute>('HOME');
  const [aiOpen, setAiOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [currentPlan, setCurrentPlan] = useState<FinancialPlanInput>(() =>
    createDefaultFinancialPlan()
  );
  const [savedPlans, setSavedPlans] = useState<FinancialPlanInput[]>([]);
  const [collaterals, setCollaterals] = useState<CollateralRecord[]>([]);
  const [postLoanState, setPostLoanState] = useState<PostLoanState>(DEFAULT_POST_LOAN_STATE);

  const todayISO = getDeviceTodayISO();

  useEffect(() => {
    Promise.all([loadAllLocalState(), loadSavedPlansLocal(), loadPostLoanLocal()]).then(
      ([state, plans, postLoan]) => {
        setLoans(state.loans);
        setLnmaRecords(state.lnmaRecords);
        setReminders(state.reminders);
        setSettings(state.settings);
        setSyncMeta(state.syncMeta);
        setSavedPlans(plans);
        setCollaterals(postLoan.collaterals);
        setPostLoanState(postLoan.postLoanState);
        if (state.settings.pinEnabled && /^\d{6}$/.test(state.settings.pinCode)) {
          setLocked(true);
        }
        setReady(true);
      }
    );
  }, []);

  const plannerResult = useMemo(() => calculateFinancialPlan(currentPlan), [currentPlan]);

  const mergedLoans = useMemo(
    () => mergeLoansWithLnma(loans, lnmaRecords),
    [loans, lnmaRecords]
  );

  const scoped = useMemo(
    () => filterByScope(mergedLoans, scope, settings),
    [mergedLoans, scope, settings]
  );

  const table1Rows = useMemo(
    () => computeTable1(scoped.loans, todayISO),
    [scoped.loans, todayISO]
  );

  const table2Rows = useMemo(
    () => computeTable2(scoped.loans, todayISO),
    [scoped.loans, todayISO]
  );

  const kpi = useMemo(
    () => computeKpi(scoped.loans, table1Rows, table2Rows),
    [scoped.loans, table1Rows, table2Rows]
  );

  const check30List = useMemo(
    () => computeCheck30List(scoped.loans, postLoanState, todayISO),
    [scoped.loans, postLoanState, todayISO]
  );

  const revalList = useMemo(
    () =>
      computeRevaluationList(collaterals, scoped.loans, scope, postLoanState, todayISO, false),
    [collaterals, scoped.loans, scope, postLoanState, todayISO]
  );

  const postLoanSummary = useMemo(
    () => computePostLoanSummary(check30List, revalList, postLoanState, todayISO),
    [check30List, revalList, postLoanState, todayISO]
  );

  const handleImportLocalFiles = async (fileList: FileList): Promise<string> => {
    let nextLoans = loans;
    let nextLnma = lnmaRecords;
    let nextCollaterals = collaterals;
    const loadedNames: string[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const buf = await file.arrayBuffer();
      const parsed = parseXlsBuffer(buf, file.name);
      loadedNames.push(file.name);

      if (parsed.reportType === 'SK_DN' && parsed.loans.length > 0) {
        nextLoans = parsed.loans;
      } else if (
        (parsed.reportType === 'GOC_DEN_HAN' || parsed.reportType === 'LAI_DEN_HAN') &&
        parsed.lnmaRecords.length > 0
      ) {
        const keepOther = nextLnma.filter((x) =>
          parsed.reportType === 'GOC_DEN_HAN' ? x.type !== 'GOC' : x.type !== 'LAI'
        );
        nextLnma = [...keepOther, ...parsed.lnmaRecords];
      } else if (parsed.reportType === 'SK_TSBD' && parsed.collaterals.length > 0) {
        nextCollaterals = parsed.collaterals;
      }
    }

    const meta: SyncMeta = {
      lastSyncedAt: new Date().toISOString(),
      source: 'LOCAL_XLS',
      fileNames: loadedNames,
      totalRawRows: nextLoans.length,
    };

    setLoans(nextLoans);
    setLnmaRecords(nextLnma);
    setCollaterals(nextCollaterals);
    setSyncMeta(meta);
    await Promise.all([
      saveLoansLocal(nextLoans, nextLnma, meta),
      saveCollateralsLocal(nextCollaterals),
    ]);

    return `Đã nạp thành công ${loadedNames.length} file (${nextLoans.length} LDS, ${nextCollaterals.length} TSBD).`;
  };

  const handleSyncDrive = async (): Promise<string> => {
    if (!settings.gasUrl) {
      throw new Error('Chưa cấu hình URL Google Apps Script.');
    }
    setSyncing(true);
    try {
      const res = await scanDriveAndSync(settings.gasUrl, settings.gasApiKey);
      const nextLoans = res.loans || loans;
      const nextLnma = res.lnmaRecords || lnmaRecords;
      const nextCollaterals = res.collaterals || collaterals;
      const nextReminders = { ...(res.reminders || {}), ...reminders };
      const nextPostLoan = res.postLoanState
        ? {
            ...DEFAULT_POST_LOAN_STATE,
            ...res.postLoanState,
            check30Records: {
              ...res.postLoanState.check30Records,
              ...postLoanState.check30Records,
            },
            revalOverrides: {
              ...res.postLoanState.revalOverrides,
              ...postLoanState.revalOverrides,
            },
          }
        : postLoanState;
      const meta: SyncMeta = res.syncMeta || {
        lastSyncedAt: new Date().toISOString(),
        source: 'GOOGLE_DRIVE',
        fileNames: ['Google Drive'],
        totalRawRows: nextLoans.length,
      };

      setLoans(nextLoans);
      setLnmaRecords(nextLnma);
      setCollaterals(nextCollaterals);
      setReminders(nextReminders);
      setPostLoanState(nextPostLoan);
      setSyncMeta(meta);

      await Promise.all([
        saveLoansLocal(nextLoans, nextLnma, meta),
        saveCollateralsLocal(nextCollaterals),
        saveRemindersLocal(nextReminders),
        savePostLoanStateLocal(nextPostLoan),
      ]);

      return (
        res.message ||
        `Đã đồng bộ từ Drive (${nextLoans.length} LDS, ${nextCollaterals.length} TSBD).`
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveReminder = async (rem: ReminderStatus) => {
    const next = { ...reminders, [rem.ldsNo]: rem };
    setReminders(next);
    await saveRemindersLocal(next);
    if (settings.gasUrl) {
      saveReminderToGas(settings.gasUrl, settings.gasApiKey, rem).catch(() => {});
    }
  };

  const handleSaveSettings = async (next: AppSettings) => {
    setSettings(next);
    await saveSettingsLocal(next);
  };

  const handleSaveCurrentPlan = async () => {
    const planToSave: FinancialPlanInput = {
      ...currentPlan,
      updatedAt: new Date().toISOString(),
    };
    const filtered = savedPlans.filter((p) => p.id !== planToSave.id);
    const next = [planToSave, ...filtered];
    setSavedPlans(next);
    await saveSavedPlansLocal(next);
  };

  const handleDeletePlan = async (id: string) => {
    const next = savedPlans.filter((p) => p.id !== id);
    setSavedPlans(next);
    await saveSavedPlansLocal(next);
  };

  const handleUpdatePostLoanState = async (next: PostLoanState) => {
    setPostLoanState(next);
    await savePostLoanStateLocal(next);
    if (settings.gasUrl) {
      savePostLoanToGas(settings.gasUrl, settings.gasApiKey, next).catch(() => {});
    }
  };

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#8B1D3B] text-white flex items-center justify-center text-sm font-semibold">
        Đang khởi động AHihi QLDN...
      </div>
    );
  }

  if (locked && settings.pinEnabled && /^\d{6}$/.test(settings.pinCode)) {
    return <PinLock expectedPin={settings.pinCode} onUnlock={() => setLocked(false)} />;
  }

  const activeTabLabel =
    route === 'HOME'
      ? 'Trang chủ'
      : route === 'BTN1'
        ? '1. Dự kiến khoản vay & Tài chính trả nợ'
        : route === 'BTN4'
          ? '4. Quản lý toàn bộ khoản vay'
          : route === 'BTN5'
            ? '5. Theo dõi công việc sau cho vay'
            : COMING_SOON_INFO[route].title;

  return (
    <>
      {route === 'HOME' && (
        <HomeDashboard
          scope={scope}
          onChangeScope={setScope}
          privacyMode={privacyMode}
          onTogglePrivacy={() => setPrivacyMode((v) => !v)}
          pinEnabled={settings.pinEnabled && /^\d{6}$/.test(settings.pinCode)}
          onLockNow={() => setLocked(true)}
          onNavigate={setRoute}
          onOpenAi={() => setAiOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onImportLocalFiles={async (files) => {
            await handleImportLocalFiles(files);
          }}
          onSyncDrive={async () => {
            await handleSyncDrive();
          }}
          hasGasConfigured={Boolean(settings.gasUrl)}
          syncing={syncing}
          kpi={kpi}
          syncMeta={syncMeta}
          todayISO={todayISO}
          hasData={loans.length > 0}
          savedPlansCount={savedPlans.length}
          postLoanSummary={postLoanSummary}
        />
      )}

      {route === 'BTN1' && (
        <LoanPlannerView
          plan={currentPlan}
          onChangePlan={setCurrentPlan}
          result={plannerResult}
          savedPlans={savedPlans}
          onSaveCurrentPlan={handleSaveCurrentPlan}
          onLoadPlan={(p) => setCurrentPlan(p)}
          onDeletePlan={handleDeletePlan}
          onBack={() => setRoute('HOME')}
          onOpenAi={() => setAiOpen(true)}
        />
      )}

      {route === 'BTN4' && (
        <LoanManagementView
          scope={scope}
          onChangeScope={setScope}
          fallbackScopeUsed={scoped.fallbackUsed}
          privacyMode={privacyMode}
          onTogglePrivacy={() => setPrivacyMode((v) => !v)}
          kpi={kpi}
          table1Rows={table1Rows}
          table2Rows={table2Rows}
          reminders={reminders}
          onSaveReminder={handleSaveReminder}
          onBack={() => setRoute('HOME')}
          onOpenAi={() => setAiOpen(true)}
          onImportLocalFiles={async (files) => {
            await handleImportLocalFiles(files);
          }}
          onSyncDrive={async () => {
            await handleSyncDrive();
          }}
          hasGasConfigured={Boolean(settings.gasUrl)}
          syncing={syncing}
          todayISO={todayISO}
        />
      )}

      {route === 'BTN5' && (
        <PostLoanView
          scope={scope}
          onChangeScope={setScope}
          privacyMode={privacyMode}
          onTogglePrivacy={() => setPrivacyMode((v) => !v)}
          scopedLoans={scoped.loans}
          collaterals={collaterals}
          postLoanState={postLoanState}
          onUpdatePostLoanState={handleUpdatePostLoanState}
          onImportLocalFiles={async (files) => {
            await handleImportLocalFiles(files);
          }}
          onSyncDrive={async () => {
            await handleSyncDrive();
          }}
          hasGasConfigured={Boolean(settings.gasUrl)}
          syncing={syncing}
          todayISO={todayISO}
          onBack={() => setRoute('HOME')}
          onOpenAi={() => setAiOpen(true)}
        />
      )}

      {route !== 'HOME' && route !== 'BTN1' && route !== 'BTN4' && route !== 'BTN5' && (
        <ComingSoonView
          title={COMING_SOON_INFO[route].title}
          phaseLabel={COMING_SOON_INFO[route].phaseLabel}
          highlights={COMING_SOON_INFO[route].highlights}
          onBack={() => setRoute('HOME')}
          onOpenAi={() => setAiOpen(true)}
        />
      )}

      <AiAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        tabName={activeTabLabel}
        kpi={kpi}
        table1Rows={table1Rows}
        table2Rows={table2Rows}
        todayISO={todayISO}
        settings={settings}
        onOpenSettings={() => {
          setAiOpen(false);
          setSettingsOpen(true);
        }}
        customContextBuilder={
          route === 'BTN1'
            ? (anon) => buildPlannerAiContext(currentPlan, plannerResult, anon)
            : route === 'BTN5'
              ? (anon) =>
                  buildPostLoanAiContext(
                    postLoanSummary,
                    check30List,
                    revalList,
                    postLoanState,
                    anon,
                    todayISO
                  )
              : undefined
        }
        customPrompts={
          route === 'BTN1'
            ? [
                'Đánh giá rủi ro và điểm mạnh/yếu của phương án vay này.',
                'Nếu khách thấy áp lực trả nợ cao sau ưu đãi, tôi nên tư vấn điều chỉnh kỳ hạn hay số tiền vay thế nào?',
                'Viết giúp tôi tin nhắn Zalo ngắn gọn, lịch sự giải thích phương án vay này cho khách.',
                'Kiểm tra nhanh xem còn cần lưu ý giấy tờ chứng minh thu nhập hoặc mục đích vay nào không.',
              ]
            : route === 'BTN5'
              ? [
                  'Lập thứ tự ưu tiên xử lý các việc sau cho vay (KT 30 ngày & ĐGL 12 tháng) trong tuần này.',
                  'Soạn mẫu tin nhắn Zalo hẹn khách hàng đi kiểm tra sử dụng vốn sau giải ngân 30 ngày.',
                  'Soạn mẫu tin nhắn hẹn khách hàng phối hợp định giá lại TSBD định kỳ 12 tháng.',
                  'Gợi ý quy trình kiểm tra nhanh hồ sơ nợ sau giải ngân để tránh sót chứng từ khi kiểm toán.',
                ]
              : undefined
        }
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        onImportLocalFiles={handleImportLocalFiles}
        onSyncDrive={handleSyncDrive}
      />
    </>
  );
}

export default App;
