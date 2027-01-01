import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type AccessRole,
  type AppSettings,
  type LnmaRecord,
  type LoanNote,
  type LoanRecord,
  type ReminderStatus,
  type ScopeMode,
  type SyncMeta,
} from './types/loan';
import {
  exportAllPersonalBackup,
  loadAllLocalState,
  loadLoanNotesLocal,
  loadPostLoanLocal,
  loadSalaryKpiLocal,
  loadSavedPlansLocal,
  loadWorkspaceLocal,
  restorePersonalBackup,
  saveCollateralsLocal,
  saveLoanNotesLocal,
  saveLoansLocal,
  savePostLoanStateLocal,
  saveRemindersLocal,
  saveSalaryKpiLocal,
  saveSavedPlansLocal,
  saveSettingsLocal,
  saveWorkspaceLocal,
} from './utils/storage';
import {
  VIEWER_ALLOWED_ROUTES,
  isOwnerLockedRoute,
  normalizeAccessRole,
} from './utils/accessControl';
import {
  getLastBackupAt,
  parsePersonalBackupJson,
  requestPersistentStorage,
} from './utils/localVault';
import {
  applyAppUpdate,
  checkForAppUpdate,
  getCurrentAppVersion,
} from './utils/appUpdater';
import {
  createDefaultFinancialPlan,
  type FinancialPlanInput,
  type RepaymentMethod,
} from './types/planner';
import {
  DEFAULT_POST_LOAN_STATE,
  type CollateralRecord,
  type PostLoanState,
} from './types/postLoan';
import type { DepositRateConfig, FtpConfig, FtpPricingScenario } from './types/rates';
import type { CollateralTypeKey, PolicyCategory, PolicyRuleItem } from './types/policy';
import type {
  BankScreenItem,
  LoanCase,
  PromoPackage,
  QuickNote,
  WorkspaceData,
} from './types/workflow';
import {
  createDefaultDepositRateConfig,
  createDefaultFtpConfig,
} from './utils/ratesEngine';
import { calculateFinancialPlan } from './utils/loanCalculator';
import { normalizeFinancialPlan } from './utils/loanPurpose';
import {
  addDaysISO,
  computeCheck30List,
  computePostLoanSummary,
  computeRevaluationList,
} from './utils/postLoanEngine';
import {
  createCaseFromPlan,
  createCaseFromQuickNote,
  createDefaultBankScreens,
  createDefaultPromoPackages,
  migrateBankScreens,
} from './utils/workflowEngine';
import {
  buildNotesAiContext,
  buildPipelineAiContext,
  buildPlannerAiContext,
  buildPolicyAiContext,
  buildPostLoanAiContext,
  buildPromoAiContext,
} from './utils/aiContext';
import {
  createDefaultCollateralLtvRules,
  createDefaultPolicyRules,
} from './utils/policyEngine';
import { LoanPlannerView } from './components/LoanPlannerView';
import { PostLoanView } from './components/PostLoanView';
import { PromoPackagesView } from './components/PromoPackagesView';
import { CustomerNotesView } from './components/CustomerNotesView';
import { LoanPipelineView } from './components/LoanPipelineView';
import { BankScreensView } from './components/BankScreensView';
import { PolicyLibraryView } from './components/PolicyLibraryView';
import { SalaryKpiView } from './components/SalaryKpiView';
import { createDefaultSalaryKpiState } from './utils/salaryKpiEngine';
import type { SalaryKpiState } from './types/salaryKpi';
import { filterLoanNotesByOfficer, mergeLoanNotes } from './utils/loanNotesEngine';
import { mergeLoansWithLnma, parseXlsBuffer } from './utils/xlsParser';
import {
  computeKpi,
  computeOfficerSummaries,
  computePortfolioBreakdown,
  computeTable1,
  computeTable2,
  filterByScope,
} from './utils/loanEngine';
import { getDeviceTodayISO } from './utils/vn';
import { scanDriveAndSync } from './utils/gasClient';
import { PinLock } from './components/PinLock';
import { HomeDashboard, type ActiveRoute } from './components/HomeDashboard';
import { LoanManagementView } from './components/LoanManagementView';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { SettingsModal } from './components/SettingsModal';
import { GlassySidebar } from './components/GlassySidebar';
import { GlobalSearchModal } from './components/GlobalSearchModal';

export function App() {
  const [ready, setReady] = useState(false);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [lnmaRecords, setLnmaRecords] = useState<LnmaRecord[]>([]);
  const [reminders, setReminders] = useState<Record<string, ReminderStatus>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [syncMeta, setSyncMeta] = useState<SyncMeta | null>(null);

  const [scope, setScope] = useState<ScopeMode>('MINE');
  const [selectedOfficer, setSelectedOfficer] = useState<string>('');
  const [privacyMode, setPrivacyMode] = useState(false);
  const [locked, setLocked] = useState(false);
  const [route, setRoute] = useState<ActiveRoute>('HOME');
  const [aiOpen, setAiOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lockedFeatureModal, setLockedFeatureModal] = useState<'BTN4' | 'BTN5' | null>(null);
  const [recoveryBanner, setRecoveryBanner] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState<{
    remoteVersion?: string;
    builtAt?: string;
  } | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => getLastBackupAt());
  const appVersion = getCurrentAppVersion();
  const [loanJumpTarget, setLoanJumpTarget] = useState<{
    tab?: 'NEED' | 'ALL' | 'NOTES';
    search?: string;
    cif?: string;
    nonce: number;
  } | null>(null);
  const [promoInitialSearch, setPromoInitialSearch] = useState('');
  const [policyInitialSearch, setPolicyInitialSearch] = useState('');
  const [bankScreenInitialSearch, setBankScreenInitialSearch] = useState('');
  const [showHomeTiles, setShowHomeTiles] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ahihi_show_home_tiles') === '1';
    } catch {
      return false;
    }
  });

  const handleToggleHomeTiles = () => {
    setShowHomeTiles((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('ahihi_show_home_tiles', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const [currentPlan, setCurrentPlan] = useState<FinancialPlanInput>(() =>
    createDefaultFinancialPlan()
  );
  const [savedPlans, setSavedPlans] = useState<FinancialPlanInput[]>([]);
  const [collaterals, setCollaterals] = useState<CollateralRecord[]>([]);
  const [postLoanState, setPostLoanState] = useState<PostLoanState>(DEFAULT_POST_LOAN_STATE);

  const todayISO = getDeviceTodayISO();

  const [promoPackages, setPromoPackages] = useState<PromoPackage[]>(() =>
    createDefaultPromoPackages(todayISO)
  );
  const [quickNotes, setQuickNotes] = useState<QuickNote[]>([]);
  const [loanCases, setLoanCases] = useState<LoanCase[]>([]);
  const [depositRates, setDepositRates] = useState<DepositRateConfig>(() =>
    createDefaultDepositRateConfig()
  );
  const [ftpConfig, setFtpConfig] = useState<FtpConfig>(() => createDefaultFtpConfig());
  const [ftpScenarios, setFtpScenarios] = useState<FtpPricingScenario[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [loanNotes, setLoanNotes] = useState<LoanNote[]>([]);
  const [bankScreens, setBankScreens] = useState<BankScreenItem[]>(() =>
    createDefaultBankScreens(todayISO)
  );
  const [policyRules, setPolicyRules] = useState<PolicyRuleItem[]>(() =>
    createDefaultPolicyRules(todayISO)
  );
  const [promoInitialTab, setPromoInitialTab] = useState<'PROMOS' | 'FEES' | 'DEPOSIT' | 'FTP'>(
    'PROMOS'
  );
  const [policyInitialCategory, setPolicyInitialCategory] = useState<PolicyCategory | 'ALL'>('ALL');
  const [plannerLoanCategory, setPlannerLoanCategory] = useState<PolicyCategory>(
    'CHO_VAY_THONG_THUONG'
  );
  const [plannerCollateralType, setPlannerCollateralType] = useState<CollateralTypeKey>('BDS');
  const [customDocTypes, setCustomDocTypes] = useState<string[]>([]);
  const [salaryKpi, setSalaryKpi] = useState<SalaryKpiState>(() =>
    createDefaultSalaryKpiState(todayISO)
  );

  useEffect(() => {
    Promise.all([
      loadAllLocalState(),
      loadSavedPlansLocal(),
      loadPostLoanLocal(),
      loadWorkspaceLocal(todayISO),
      loadLoanNotesLocal(),
      loadSalaryKpiLocal(),
    ]).then(([state, plansRes, postLoan, ws, notesRes, salaryRes]) => {
      if (salaryRes) setSalaryKpi(salaryRes);
      const role = normalizeAccessRole(state.settings.accessRole);
      setLoans(state.loans);
      setLnmaRecords(state.lnmaRecords);
      setReminders(state.reminders);
      setSettings({ ...state.settings, accessRole: role });
      setSyncMeta(state.syncMeta);
      setSavedPlans(plansRes.plans.map(normalizeFinancialPlan));
      setCollaterals(postLoan.collaterals);
      setPostLoanState(postLoan.postLoanState);
      setPromoPackages(ws.promoPackages);
      setQuickNotes(ws.quickNotes);
      setLoanCases(ws.loanCases);
      if (ws.depositRates) setDepositRates(ws.depositRates);
      if (ws.ftpConfig) setFtpConfig(ws.ftpConfig);
      setFtpScenarios(ws.ftpScenarios || []);
      if (ws.bankScreens) setBankScreens(ws.bankScreens);
      if (ws.policyRules) setPolicyRules(ws.policyRules);
      setCustomDocTypes(ws.customDocTypes || []);
      setLoanNotes(role === 'VIEWER' ? [] : notesRes.notes);
      if (role === 'VIEWER') {
        setScope('ALL');
      }
      if (
        state.recoveredFromMirror ||
        plansRes.recoveredFromMirror ||
        postLoan.recoveredFromMirror ||
        ws.recoveredFromMirror ||
        notesRes.recoveredFromMirror
      ) {
        setRecoveryBanner(true);
      }
      if (state.settings.pinEnabled && /^\d{6}$/.test(state.settings.pinCode)) {
        setLocked(true);
      }
      setReady(true);
      void requestPersistentStorage();
    });
  }, [todayISO]);

  // Đồng bộ theme giao diện lên <html>, localStorage và meta theme-color
  useEffect(() => {
    const activeTheme = settings.uiTheme === 'liquid-mono' ? 'liquid-mono' : 'agribank-mono';
    document.documentElement.setAttribute('data-theme', activeTheme);
    try {
      window.localStorage.setItem('ahihi_ui_theme', activeTheme);
    } catch {
      // ignore storage errors
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', '#AE1C3F');
    }
  }, [settings.uiTheme]);

  // Kiểm tra bản cập nhật mới từ GitHub Pages khi mở app & khi quay lại tab
  useEffect(() => {
    let lastChecked = 0;
    const runCheck = () => {
      const now = Date.now();
      if (now - lastChecked < 5 * 60 * 1000) return;
      lastChecked = now;
      checkForAppUpdate()
        .then((info) => {
          if (info.hasUpdate) {
            setUpdateAvailable({ remoteVersion: info.remoteVersion, builtAt: info.builtAt });
          }
        })
        .catch(() => {});
    };
    runCheck();
    const onVis = () => {
      if (document.visibilityState === 'visible') runCheck();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const accessRole: AccessRole = normalizeAccessRole(settings.accessRole);
  const isOwner = accessRole === 'OWNER';
  const isViewer = accessRole === 'VIEWER';
  const isShared = accessRole === 'SHARED';

  const plannerResult = useMemo(() => calculateFinancialPlan(currentPlan), [currentPlan]);

  const mergedLoans = useMemo(
    () => mergeLoansWithLnma(loans, lnmaRecords),
    [loans, lnmaRecords]
  );

  const officers = useMemo(
    () => computeOfficerSummaries(mergedLoans, todayISO),
    [mergedLoans, todayISO]
  );

  const effectiveScope: ScopeMode = isViewer ? 'ALL' : scope;

  const effectiveOfficer = useMemo(() => {
    if (effectiveScope !== 'ALL' || !selectedOfficer) return '';
    return officers.some((o) => o.officerCode === selectedOfficer) ? selectedOfficer : '';
  }, [effectiveScope, selectedOfficer, officers]);

  const scoped = useMemo(
    () => filterByScope(mergedLoans, effectiveScope, settings, effectiveOfficer),
    [mergedLoans, effectiveScope, settings, effectiveOfficer]
  );

  const activeOfficerObj = useMemo(
    () => officers.find((o) => o.officerCode === effectiveOfficer) || null,
    [officers, effectiveOfficer]
  );

  const scopeLabel =
    effectiveScope === 'MINE'
      ? 'Danh mục cá nhân'
      : activeOfficerObj
        ? `CBTD ${activeOfficerObj.officerName}${
            activeOfficerObj.officerCode && !activeOfficerObj.officerCode.startsWith('NAME:')
              ? ` (${activeOfficerObj.officerCode})`
              : ''
          }`
        : 'Toàn PGD';

  const handleChangeScope = (nextScope: ScopeMode) => {
    if (isViewer) {
      setScope('ALL');
      return;
    }
    setScope(nextScope);
    if (nextScope === 'MINE') {
      setSelectedOfficer('');
    }
  };

  const handleNavigate = (nextRoute: ActiveRoute) => {
    if (isOwnerLockedRoute(accessRole, nextRoute)) {
      setLockedFeatureModal(nextRoute as 'BTN4' | 'BTN5');
      return;
    }
    if (isViewer && !VIEWER_ALLOWED_ROUTES.includes(nextRoute)) {
      setRoute('HOME');
      return;
    }
    setRoute(nextRoute);
  };

  const scopedNotes = useMemo(
    () =>
      isViewer
        ? []
        : filterLoanNotesByOfficer(loanNotes, effectiveScope, settings, effectiveOfficer),
    [isViewer, loanNotes, effectiveScope, settings, effectiveOfficer]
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

  const breakdown = useMemo(
    () => computePortfolioBreakdown(scoped.loans),
    [scoped.loans]
  );

  const check30List = useMemo(
    () => computeCheck30List(scoped.loans, postLoanState, todayISO),
    [scoped.loans, postLoanState, todayISO]
  );

  const revalList = useMemo(
    () =>
      computeRevaluationList(collaterals, scoped.loans, effectiveScope, postLoanState, todayISO, false),
    [collaterals, scoped.loans, effectiveScope, postLoanState, todayISO]
  );

  const postLoanSummary = useMemo(
    () => computePostLoanSummary(check30List, revalList, postLoanState, todayISO),
    [check30List, revalList, postLoanState, todayISO]
  );

  // Cô lập 100% dữ liệu thao tác cá nhân theo từng thiết bị: CHỈ lưu local, KHÔNG đẩy lên Google Drive
  const persistWorkspace = async (nextWs: WorkspaceData) => {
    if (isViewer) return;
    const full: WorkspaceData = {
      bankScreens,
      customDocTypes,
      ftpScenarios,
      policyRules,
      ...nextWs,
    };
    await saveWorkspaceLocal(full);
  };

  const handleImportLocalFiles = async (fileList: FileList): Promise<string> => {
    if (!isOwner) {
      throw new Error('Chỉ Chủ sở hữu mới có quyền nạp file Sao kê .XLS.');
    }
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

  const handleSyncDrive = async (overrideSettings?: AppSettings): Promise<string> => {
    const activeSettings = overrideSettings || settings;
    if (!activeSettings.gasUrl) {
      throw new Error('Chưa cấu hình URL Google Apps Script.');
    }
    setSyncing(true);
    try {
      const res = await scanDriveAndSync(activeSettings.gasUrl, activeSettings.gasApiKey);
      const detectedRole: AccessRole = res.role === 'VIEWER' ? 'VIEWER' : 'OWNER';

      if (detectedRole !== activeSettings.accessRole) {
        const nextSettings: AppSettings = { ...activeSettings, accessRole: detectedRole };
        setSettings(nextSettings);
        await saveSettingsLocal(nextSettings);
      }

      const nextLoans = res.loans || loans;
      const nextLnma = res.lnmaRecords || lnmaRecords;

      if (detectedRole === 'VIEWER') {
        const remotePromos = res.workspace?.promoPackages;
        const syncedPromos =
          remotePromos && remotePromos.length > 0 ? remotePromos : promoPackages;
        const remoteBankScreens = res.workspace?.bankScreens;
        const syncedBankScreens =
          remoteBankScreens && remoteBankScreens.length > 0
            ? migrateBankScreens(remoteBankScreens, todayISO).screens
            : bankScreens;
        const nextWs: WorkspaceData = {
          promoPackages: syncedPromos,
          quickNotes: [],
          loanCases: [],
          depositRates: res.workspace?.depositRates || depositRates,
          ftpConfig: res.workspace?.ftpConfig || ftpConfig,
          ftpScenarios: [],
          bankScreens: syncedBankScreens,
          policyRules,
          customDocTypes: [],
        };
        const meta: SyncMeta = res.syncMeta || {
          lastSyncedAt: new Date().toISOString(),
          source: 'GOOGLE_DRIVE',
          fileNames: ['Google Drive'],
          totalRawRows: nextLoans.length,
        };

        setScope('ALL');
        setSelectedOfficer('');
        if (!VIEWER_ALLOWED_ROUTES.includes(route)) {
          setRoute('HOME');
        }

        setLoans(nextLoans);
        setLnmaRecords(nextLnma);
        setCollaterals([]);
        setReminders({});
        setPostLoanState(DEFAULT_POST_LOAN_STATE);
        setPromoPackages(nextWs.promoPackages);
        setQuickNotes([]);
        setLoanCases([]);
        setLoanNotes([]);
        setBankScreens(nextWs.bankScreens || bankScreens);
        setCustomDocTypes([]);
        setFtpScenarios([]);
        if (nextWs.depositRates) setDepositRates(nextWs.depositRates);
        if (nextWs.ftpConfig) setFtpConfig(nextWs.ftpConfig);
        setSyncMeta(meta);

        await Promise.all([
          saveLoansLocal(nextLoans, nextLnma, meta),
          saveCollateralsLocal([]),
          saveRemindersLocal({}),
          savePostLoanStateLocal(DEFAULT_POST_LOAN_STATE),
          saveWorkspaceLocal(nextWs),
          saveLoanNotesLocal([]),
        ]);

        return (
          res.message ||
          `Đã đồng bộ dữ liệu từ Drive (${nextLoans.length} LDS — Chế độ Chỉ xem).`
        );
      }

      // Chế độ OWNER: CHỈ đồng bộ 4 file Sao kê Excel từ Drive (loans, lnmaRecords, collaterals, syncMeta).
      // Tuyệt đối giữ nguyên dữ liệu riêng trên thiết bị (Việc sau cho vay Nút 5, Ghi chú Nút 4,
      // Note chốt KH Nút 2, Hồ sơ Nút 3, Phương án Nút 1 và tùy chỉnh Nút 6/7/8).
      const nextCollaterals = res.collaterals || collaterals;
      const meta: SyncMeta = res.syncMeta || {
        lastSyncedAt: new Date().toISOString(),
        source: 'GOOGLE_DRIVE',
        fileNames: ['Google Drive'],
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

      const scopedCount = nextCollaterals.filter((c) => (c.guaranteeScope ?? 0) > 0).length;
      const versionNote = res.backendVersion
        ? ` [GAS ${res.backendVersion}]`
        : ' ⚠️ Apps Script trên Google Sheet vẫn là bản cũ — hãy dán lại apps-script/Code.gs và Triển khai Phiên bản mới.';
      const summary = `${res.message || 'Đã đồng bộ từ Drive.'} (${nextLoans.length} LDS, ${nextCollaterals.length} TSBD, ${scopedCount} có Phạm vi BĐ)${versionNote}`;

      return summary;
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveReminder = async (rem: ReminderStatus) => {
    if (!isOwner) return;
    const next = { ...reminders, [rem.ldsNo]: rem };
    setReminders(next);
    await saveRemindersLocal(next);
  };

  const handleSaveLoanNote = async (note: LoanNote) => {
    if (!isOwner) return;
    const next = mergeLoanNotes(loanNotes, [note]);
    setLoanNotes(next);
    await saveLoanNotesLocal(next);
  };

  const handleAddCustomDocType = async (label: string) => {
    const clean = label.trim();
    if (!clean || customDocTypes.includes(clean)) return;
    const next = [...customDocTypes, clean];
    setCustomDocTypes(next);
    await persistWorkspace({
      promoPackages,
      quickNotes,
      loanCases,
      depositRates,
      ftpConfig,
      bankScreens,
      customDocTypes: next,
    });
  };

  const handleSaveBankScreens = async (next: BankScreenItem[]) => {
    setBankScreens(next);
    await persistWorkspace({
      promoPackages,
      quickNotes,
      loanCases,
      depositRates,
      ftpConfig,
      ftpScenarios,
      bankScreens: next,
      customDocTypes,
      policyRules,
    });
  };

  const handleSavePolicyRules = async (next: PolicyRuleItem[]) => {
    setPolicyRules(next);
    await persistWorkspace({
      promoPackages,
      quickNotes,
      loanCases,
      depositRates,
      ftpConfig,
      ftpScenarios,
      bankScreens,
      customDocTypes,
      policyRules: next,
    });
  };

  const handleSaveSettings = async (next: AppSettings) => {
    setSettings(next);
    await saveSettingsLocal(next);
    if (next.accessRole === 'VIEWER') {
      setScope('ALL');
      setSelectedOfficer('');
      if (!VIEWER_ALLOWED_ROUTES.includes(route)) {
        setRoute('HOME');
      }
    }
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
    if (!isOwner) return;
    setPostLoanState(next);
    await savePostLoanStateLocal(next);
  };

  const handleSwitchToSharedMode = async () => {
    const next: AppSettings = {
      ...settings,
      accessRole: 'SHARED',
      gasUrl: '',
      gasApiKey: '',
    };
    setSettings(next);
    await saveSettingsLocal(next);
    if (route === 'BTN4' || route === 'BTN5') {
      setRoute('HOME');
    }
  };

  const handleExportBackup = async () => {
    const { json, fileName } = await exportAllPersonalBackup(accessRole, todayISO);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setLastBackupAt(getLastBackupAt());
  };

  const handleImportBackup = async (
    file: File,
    mode: 'MERGE' | 'OVERWRITE'
  ): Promise<string> => {
    const text = await file.text();
    const incoming = parsePersonalBackupJson(text);
    const next = await restorePersonalBackup(incoming, mode, accessRole, todayISO);
    setSavedPlans((next.savedPlans || []).map(normalizeFinancialPlan));
    setQuickNotes(next.quickNotes || []);
    setLoanCases(next.loanCases || []);
    if (next.promoPackages) setPromoPackages(next.promoPackages);
    if (next.depositRates) setDepositRates(next.depositRates);
    if (next.ftpConfig) setFtpConfig(next.ftpConfig);
    if (next.ftpScenarios) setFtpScenarios(next.ftpScenarios);
    if (next.bankScreens) setBankScreens(next.bankScreens);
    if (next.policyRules) setPolicyRules(next.policyRules);
    if (next.customDocTypes) setCustomDocTypes(next.customDocTypes);
    if (isOwner) {
      if (next.postLoanState) setPostLoanState(next.postLoanState);
      if (next.loanNotes) setLoanNotes(next.loanNotes);
      if (next.reminders) setReminders(next.reminders);
    }
    return mode === 'MERGE'
      ? `Đã gộp an toàn dữ liệu (${next.savedPlans.length} phương án, ${next.quickNotes.length} note KH, ${next.loanCases.length} hồ sơ).`
      : `Đã khôi phục toàn bộ dữ liệu (${next.savedPlans.length} phương án, ${next.quickNotes.length} note KH, ${next.loanCases.length} hồ sơ).`;
  };

  const handleCheckUpdate = async (): Promise<string> => {
    const info = await checkForAppUpdate();
    if (info.hasUpdate) {
      setUpdateAvailable({ remoteVersion: info.remoteVersion, builtAt: info.builtAt });
      return `Đã phát hiện bản cập nhật mới (${info.remoteVersion}). Bấm "Cập nhật ngay" trên thanh thông báo.`;
    }
    return `Bạn đang dùng phiên bản mới nhất (${info.currentVersion}).`;
  };

  const handleSaveCase = async (updated: LoanCase) => {
    const exists = loanCases.some((c) => c.id === updated.id);
    const nextCases = exists
      ? loanCases.map((c) => (c.id === updated.id ? updated : c))
      : [updated, ...loanCases];
    setLoanCases(nextCases);
    await persistWorkspace({
      promoPackages,
      quickNotes,
      loanCases: nextCases,
      depositRates,
      ftpConfig,
    });
  };

  const handleDeleteCase = async (id: string) => {
    const nextCases = loanCases.filter((c) => c.id !== id);
    setLoanCases(nextCases);
    if (selectedCaseId === id) setSelectedCaseId(null);
    await persistWorkspace({
      promoPackages,
      quickNotes,
      loanCases: nextCases,
      depositRates,
      ftpConfig,
    });
  };

  const handleSaveQuickNotes = async (nextNotes: QuickNote[]) => {
    setQuickNotes(nextNotes);
    await persistWorkspace({
      promoPackages,
      quickNotes: nextNotes,
      loanCases,
      depositRates,
      ftpConfig,
    });
  };

  const handleSavePromos = async (nextPromos: PromoPackage[]) => {
    setPromoPackages(nextPromos);
    await persistWorkspace({
      promoPackages: nextPromos,
      quickNotes,
      loanCases,
      depositRates,
      ftpConfig,
    });
  };

  const handleSaveDepositRates = async (nextDeposit: DepositRateConfig) => {
    setDepositRates(nextDeposit);
    await persistWorkspace({
      promoPackages,
      quickNotes,
      loanCases,
      depositRates: nextDeposit,
      ftpConfig,
    });
  };

  const handleSaveFtpConfig = async (nextFtp: FtpConfig) => {
    setFtpConfig(nextFtp);
    await persistWorkspace({
      promoPackages,
      quickNotes,
      loanCases,
      depositRates,
      ftpConfig: nextFtp,
      ftpScenarios,
    });
  };

  const handleSaveFtpScenarios = async (nextScenarios: FtpPricingScenario[]) => {
    setFtpScenarios(nextScenarios);
    await persistWorkspace({
      promoPackages,
      quickNotes,
      loanCases,
      depositRates,
      ftpConfig,
      ftpScenarios: nextScenarios,
    });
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

  const routeTitles: Record<ActiveRoute, string> = {
    HOME: 'Trang chủ',
    BTN1: '1. Dự kiến khoản vay & Tài chính trả nợ',
    BTN2: '2. Note những việc đã chốt với KH',
    BTN3: '3. Tiến độ thực hiện cho vay (9 bước)',
    BTN4: '4. Quản lý toàn bộ khoản vay',
    BTN5: '5. Theo dõi công việc sau cho vay',
    BTN6: '6. Thư viện gói vay ưu đãi & Lãi suất',
    BTN7: '7. Các màn hình ít dùng',
    BTN8: '8. Quy chế - Quy định & TSBĐ',
    BTN9: '9. Khoán KPI & Lương 2027',
  };

  const activeCasesCount = loanCases.filter((c) => c.status === 'ACTIVE').length;
  const postLoanItemsCount =
    Object.keys(postLoanState.check30Records || {}).length +
    Object.keys(postLoanState.revalOverrides || {}).length +
    (postLoanState.insuranceTasks || []).length +
    (postLoanState.periodicTasks || []).length +
    (postLoanState.pendingDocs || []).length;

  return (
    <div className={showHomeTiles ? '' : 'md:pl-[158px]'}>
      {/* Thanh thông báo khi có bản cập nhật mới từ GitHub Pages */}
      {updateAvailable && (
        <div className="sticky top-0 z-[55] bg-gradient-to-r from-[#8B1D3B] to-[#6E142D] text-white px-4 py-2.5 shadow-md">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold">
              ✨ Đã có bản cập nhật mới — dữ liệu riêng trên máy được giữ nguyên 100%.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void applyAppUpdate()}
                className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-extrabold hover:bg-amber-300"
              >
                Cập nhật ngay
              </button>
              <button
                type="button"
                onClick={() => setUpdateAvailable(null)}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-semibold"
              >
                Để sau
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Thông báo đã tự phục hồi từ bản gương localStorage */}
      {recoveryBanner && (
        <div className="sticky top-0 z-[54] bg-emerald-700 text-white px-4 py-2 text-xs">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
            <span className="font-semibold">
              🛡️ Đã tự động khôi phục dữ liệu cá nhân từ bản sao lưu dự phòng trên thiết bị này.
            </span>
            <button
              type="button"
              onClick={() => setRecoveryBanner(false)}
              className="px-2.5 py-0.5 rounded-lg bg-white/20 font-bold"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {route === 'HOME' && (
        <HomeDashboard
          isViewer={isViewer}
          isShared={isShared}
          scope={effectiveScope}
          onChangeScope={handleChangeScope}
          officers={officers}
          selectedOfficer={effectiveOfficer}
          onChangeOfficer={setSelectedOfficer}
          privacyMode={privacyMode}
          onTogglePrivacy={() => setPrivacyMode((v) => !v)}
          pinEnabled={settings.pinEnabled && /^\d{6}$/.test(settings.pinCode)}
          onLockNow={() => setLocked(true)}
          onNavigate={handleNavigate}
          onOpenAi={() => setAiOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onImportLocalFiles={async (files) => {
            await handleImportLocalFiles(files);
          }}
          onSyncDrive={async () => {
            await handleSyncDrive();
          }}
          hasGasConfigured={isOwner || isViewer ? Boolean(settings.gasUrl) : false}
          syncing={syncing}
          kpi={kpi}
          syncMeta={syncMeta}
          todayISO={todayISO}
          hasData={isShared ? false : loans.length > 0}
          savedPlansCount={savedPlans.length}
          postLoanSummary={postLoanSummary}
          notesCount={quickNotes.length}
          activeCasesCount={activeCasesCount}
          promoCount={promoPackages.length}
          bankScreensCount={bankScreens.length}
          policyCount={policyRules.length}
          showHomeTiles={showHomeTiles}
          onToggleHomeTiles={handleToggleHomeTiles}
        />
      )}

      {route === 'BTN1' && (
        <LoanPlannerView
          readOnly={isViewer}
          plan={currentPlan}
          onChangePlan={setCurrentPlan}
          result={plannerResult}
          savedPlans={savedPlans}
          onSaveCurrentPlan={handleSaveCurrentPlan}
          onLoadPlan={(p) => setCurrentPlan(normalizeFinancialPlan(p))}
          onDeletePlan={handleDeletePlan}
          onCreateCaseFromPlan={async () => {
            if (isViewer) return;
            const newCase = createCaseFromPlan(currentPlan);
            await handleSaveCase(newCase);
            setSelectedCaseId(newCase.id);
            setRoute('BTN2');
          }}
          policyRules={policyRules}
          loanCategory={plannerLoanCategory}
          collateralType={plannerCollateralType}
          onChangeLoanCategory={setPlannerLoanCategory}
          onChangeCollateralType={setPlannerCollateralType}
          onOpenPolicyLibrary={(cat) => {
            setPolicyInitialCategory(cat || 'ALL');
            setRoute('BTN8');
          }}
          onBack={() => setRoute('HOME')}
          onOpenAi={() => setAiOpen(true)}
        />
      )}

      {!isViewer && route === 'BTN2' && (
        <CustomerNotesView
          loanCases={loanCases}
          quickNotes={quickNotes}
          onSaveCase={handleSaveCase}
          onSaveQuickNotes={handleSaveQuickNotes}
          onConvertNoteToCase={async (note) => {
            const newCase = createCaseFromQuickNote(note);
            await handleSaveCase(newCase);
            setSelectedCaseId(newCase.id);
            setRoute('BTN3');
          }}
          onOpenPipelineForCase={(id) => {
            setSelectedCaseId(id);
            setRoute('BTN3');
          }}
          onBack={() => setRoute('HOME')}
          onOpenAi={() => setAiOpen(true)}
        />
      )}

      {!isViewer && route === 'BTN3' && (
        <LoanPipelineView
          loanCases={loanCases}
          selectedCaseId={selectedCaseId}
          onSelectCaseId={setSelectedCaseId}
          onSaveCase={handleSaveCase}
          onDeleteCase={handleDeleteCase}
          onOpenNotes={() => setRoute('BTN2')}
          allowPushToPostLoan={isOwner}
          onPushToPostLoan={async (c) => {
            if (!isOwner) return;
            const nextDocs = [
              {
                id: `doc_${Date.now()}`,
                customerName: c.customerName,
                docName:
                  c.agreedTerms.missingDocsNote ||
                  'Kiểm tra sử dụng vốn sau giải ngân 30 ngày & hoàn thiện chứng từ',
                dueDate: addDaysISO(todayISO, 30),
                done: false,
                updatedAt: new Date().toISOString(),
              },
              ...postLoanState.pendingDocs,
            ];
            await handleUpdatePostLoanState({ ...postLoanState, pendingDocs: nextDocs });
          }}
          onBack={() => setRoute('HOME')}
          onOpenAi={() => setAiOpen(true)}
        />
      )}

      {!isShared && route === 'BTN4' && (
        <LoanManagementView
          readOnly={isViewer}
          scope={effectiveScope}
          onChangeScope={handleChangeScope}
          officers={officers}
          selectedOfficer={effectiveOfficer}
          onChangeOfficer={setSelectedOfficer}
          scopeLabel={scopeLabel}
          fallbackScopeUsed={scoped.fallbackUsed}
          privacyMode={privacyMode}
          onTogglePrivacy={() => setPrivacyMode((v) => !v)}
          kpi={kpi}
          breakdown={breakdown}
          table1Rows={table1Rows}
          table2Rows={table2Rows}
          reminders={reminders}
          onSaveReminder={handleSaveReminder}
          onBack={() => setRoute('HOME')}
          onOpenAi={() => setAiOpen(true)}
          onImportLocalFiles={async (files) => {
            await handleImportLocalFiles(files);
          }}
          onSyncDrive={() => handleSyncDrive()}
          hasGasConfigured={Boolean(settings.gasUrl)}
          syncing={syncing}
          todayISO={todayISO}
          allScopedLoans={scoped.loans}
          collaterals={collaterals}
          loanNotes={scopedNotes}
          customDocTypes={customDocTypes}
          onSaveLoanNote={handleSaveLoanNote}
          onAddCustomDocType={handleAddCustomDocType}
          jumpTarget={loanJumpTarget}
        />
      )}

      {isOwner && route === 'BTN5' && (
        <PostLoanView
          scope={effectiveScope}
          onChangeScope={handleChangeScope}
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

      {route === 'BTN6' && (
        <PromoPackagesView
          key={`${promoInitialTab}:${promoInitialSearch}`}
          readOnly={isViewer}
          initialTab={promoInitialTab}
          initialSearch={promoInitialSearch}
          packages={promoPackages}
          onSavePackages={handleSavePromos}
          depositRates={depositRates}
          onSaveDepositRates={handleSaveDepositRates}
          ftpConfig={ftpConfig}
          onSaveFtpConfig={handleSaveFtpConfig}
          ftpScenarios={ftpScenarios}
          onSaveFtpScenarios={handleSaveFtpScenarios}
          policyRules={policyRules}
          onOpenPolicyLibrary={(cat) => {
            setPolicyInitialCategory(cat || 'ALL');
            setRoute('BTN8');
          }}
          onApplyToPlanner={(
            promoRate,
            promoMonths,
            regularRate,
            minTermMonths,
            extra?: { loanAmount?: number; termMonths?: number; repaymentMethod?: RepaymentMethod }
          ) => {
            setCurrentPlan((prev) => {
              const targetTerm = extra?.termMonths ?? prev.termMonths;
              const nextTerm =
                minTermMonths && targetTerm < minTermMonths ? minTermMonths : targetTerm;
              return {
                ...prev,
                loanAmount: extra?.loanAmount ?? prev.loanAmount,
                repaymentMethod: extra?.repaymentMethod ?? prev.repaymentMethod,
                promoRate,
                promoMonths,
                hasPromo: promoMonths > 0,
                regularRate,
                termMonths: nextTerm,
                updatedAt: new Date().toISOString(),
              };
            });
            setRoute('BTN1');
          }}
          todayISO={todayISO}
          onBack={() => setRoute('HOME')}
          onOpenAi={() => setAiOpen(true)}
        />
      )}

      {route === 'BTN7' && (
        <BankScreensView
          key={bankScreenInitialSearch}
          readOnly={isViewer}
          screens={bankScreens}
          initialSearch={bankScreenInitialSearch}
          onSaveScreens={handleSaveBankScreens}
          onBack={() => setRoute('HOME')}
        />
      )}

      {route === 'BTN8' && (
        <PolicyLibraryView
          key={`${policyInitialCategory}:${policyInitialSearch}`}
          readOnly={isViewer}
          rules={policyRules}
          ltvRules={createDefaultCollateralLtvRules()}
          initialCategory={policyInitialCategory}
          initialSearch={policyInitialSearch}
          onSaveRules={handleSavePolicyRules}
          onApplyToPlanner={({ loanCategory, collateralType, loanAmount, collateralValue }) => {
            setPlannerLoanCategory(loanCategory);
            setPlannerCollateralType(collateralType);
            if (loanAmount || collateralValue) {
              setCurrentPlan((prev) => ({
                ...prev,
                loanAmount: loanAmount ?? prev.loanAmount,
                collateralValue: collateralValue ?? prev.collateralValue,
                updatedAt: new Date().toISOString(),
              }));
            }
            setRoute('BTN1');
          }}
          onOpenFtpTab={() => {
            setPromoInitialTab('FTP');
            setRoute('BTN6');
          }}
          todayISO={todayISO}
          onBack={() => setRoute('HOME')}
          onOpenAi={() => setAiOpen(true)}
        />
      )}

      {route === 'BTN9' && (
        <SalaryKpiView
          state={salaryKpi}
          onChangeState={(next) => {
            setSalaryKpi(next);
            void saveSalaryKpiLocal(next);
          }}
          loans={scoped.loans}
          check30List={check30List}
          revalList={revalList}
          loanCases={loanCases}
          todayISO={todayISO}
          onBack={() => setRoute('HOME')}
        />
      )}

      <GlassySidebar
        isViewer={isViewer}
        isShared={isShared}
        sharedNotesCount={quickNotes.length}
        sharedCasesCount={activeCasesCount}
        activeRoute={route}
        onNavigate={handleNavigate}
        onOpenPromoTab={(tab) => {
          setPromoInitialTab(tab);
          handleNavigate('BTN6');
        }}
        onOpenPolicyCategory={(cat) => {
          setPolicyInitialCategory(cat);
          handleNavigate('BTN8');
        }}
        scopeLabel={scopeLabel}
        kpi={kpi}
        hasData={isShared ? false : loans.length > 0}
        overdueCount={isShared ? 0 : kpi.overdueLdss}
        postLoanUrgentCount={isOwner ? postLoanSummary.totalUrgent : 0}
        privacyMode={privacyMode}
        onTogglePrivacy={() => setPrivacyMode((v) => !v)}
        onOpenAi={() => setAiOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        hasGasConfigured={!isShared && Boolean(settings.gasUrl)}
        syncing={syncing}
        onSyncDrive={async () => {
          await handleSyncDrive();
        }}
        pinEnabled={settings.pinEnabled && /^\d{6}$/.test(settings.pinCode)}
        onLockNow={() => setLocked(true)}
        onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
        onHideSidebarShowTiles={() => {
          if (!showHomeTiles) handleToggleHomeTiles();
        }}
        hidden={showHomeTiles || aiOpen || settingsOpen || globalSearchOpen}
      />

      <GlobalSearchModal
        open={globalSearchOpen}
        onClose={() => setGlobalSearchOpen(false)}
        isViewer={isViewer}
        isShared={isShared}
        privacyMode={privacyMode}
        loans={isShared ? [] : scoped.loans}
        overdueLdsSet={
          isShared ? new Set() : new Set(table1Rows.filter((r) => r.isOverdue).map((r) => r.ldsNo))
        }
        policyRules={policyRules}
        ltvRules={createDefaultCollateralLtvRules()}
        promoPackages={promoPackages}
        quickNotes={quickNotes}
        loanCases={loanCases}
        bankScreens={bankScreens}
        hasGasConfigured={!isShared && Boolean(settings.gasUrl)}
        onSelectCustomer={({ cif, customerName }) => {
          setLoanJumpTarget({
            tab: 'ALL',
            search: customerName,
            cif,
            nonce: Date.now(),
          });
          handleNavigate('BTN4');
        }}
        onSelectPolicy={({ category, searchTerm }) => {
          setPolicyInitialCategory(category);
          setPolicyInitialSearch(searchTerm);
          handleNavigate('BTN8');
        }}
        onSelectPromo={({ searchTerm }) => {
          setPromoInitialTab('PROMOS');
          setPromoInitialSearch(searchTerm);
          handleNavigate('BTN6');
        }}
        onSelectCase={(caseId) => {
          setSelectedCaseId(caseId);
          handleNavigate('BTN3');
        }}
        onSelectNote={() => handleNavigate('BTN2')}
        onSelectScreen={(code) => {
          setBankScreenInitialSearch(code);
          handleNavigate('BTN7');
        }}
        onSelectRoute={handleNavigate}
        onQuickAction={(action) => {
          if (action === 'AI') setAiOpen(true);
          else if (action === 'SETTINGS') setSettingsOpen(true);
          else if (action === 'PRIVACY') setPrivacyMode((v) => !v);
          else if (action === 'SYNC') void handleSyncDrive();
        }}
      />

      <AiAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        tabName={
          route === 'HOME' || route === 'BTN4'
            ? `${routeTitles[route]} (${scopeLabel})`
            : routeTitles[route]
        }
        kpi={kpi}
        breakdown={breakdown}
        table1Rows={table1Rows}
        table2Rows={table2Rows}
        todayISO={todayISO}
        settings={settings}
        onOpenSettings={() => {
          setAiOpen(false);
          setSettingsOpen(true);
        }}
        customContextBuilder={
          isShared && route === 'HOME'
            ? () =>
                [
                  `Ngữ cảnh: Trang chủ AHihi QLDN (Chế độ Người dùng — dữ liệu lưu riêng trên thiết bị).`,
                  `- Phương án vay đã lưu (Mục 1): ${savedPlans.length}`,
                  `- Ghi chú khách hàng (Mục 2): ${quickNotes.length}`,
                  `- Hồ sơ đang chạy (Mục 3): ${activeCasesCount}`,
                  `- Gói vay ưu đãi (Mục 6): ${promoPackages.length}`,
                  `- Văn bản quy chế / TSBĐ (Mục 8): ${policyRules.length}`,
                  `Lưu ý: Mục 4 và Mục 5 bị khóa cho Chủ sở hữu nên không có dữ liệu sao kê dư nợ.`,
                ].join('\n')
            : route === 'BTN1'
            ? (anon) => buildPlannerAiContext(currentPlan, plannerResult, anon)
            : !isViewer && route === 'BTN2'
              ? (anon) => buildNotesAiContext(quickNotes, loanCases, anon)
              : !isViewer && route === 'BTN3'
                ? (anon) => buildPipelineAiContext(loanCases, anon)
                : isOwner && route === 'BTN5'
                  ? (anon) =>
                      buildPostLoanAiContext(
                        postLoanSummary,
                        check30List,
                        revalList,
                        postLoanState,
                        anon,
                        todayISO
                      )
                  : route === 'BTN6'
                    ? () =>
                        buildPromoAiContext(
                          promoPackages,
                          todayISO,
                          depositRates,
                          ftpConfig,
                          ftpScenarios
                        )
                    : route === 'BTN8'
                      ? () =>
                          buildPolicyAiContext(
                            policyRules,
                            createDefaultCollateralLtvRules(),
                            todayISO
                          )
                      : undefined
        }
        customPrompts={
          isShared && route === 'HOME'
            ? [
                'Gợi ý cách chọn gói vay ưu đãi và tính phương án trả nợ hợp lý cho khách mua nhà.',
                'Soạn mẫu tin nhắn Zalo chuyên nghiệp gửi khách hàng chốt các điều kiện làm hồ sơ vay.',
                'Tóm tắt những giấy tờ cơ bản cần chuẩn bị trước khi trình duyệt một hồ sơ thế chấp BĐS.',
              ]
            : route === 'BTN1'
            ? [
                'Đánh giá rủi ro và điểm mạnh/yếu của phương án vay này.',
                'Nếu khách thấy áp lực trả nợ cao sau ưu đãi, tôi nên tư vấn điều chỉnh kỳ hạn hay số tiền vay thế nào?',
                'Viết giúp tôi tin nhắn Zalo ngắn gọn, lịch sự giải thích phương án vay này cho khách.',
                'Kiểm tra nhanh xem còn cần lưu ý giấy tờ chứng minh thu nhập hoặc mục đích vay nào không.',
              ]
            : !isViewer && route === 'BTN2'
              ? [
                  'Tóm tắt các đầu việc gấp cần nhắc khách hàng dựa trên ghi chú đã chốt.',
                  'Soạn mẫu tin nhắn Zalo lịch sự xác nhận lại các điều khoản vay vừa chốt với khách.',
                ]
              : !isViewer && route === 'BTN3'
                ? [
                    'Rà soát các hồ sơ đang chạy xem bước nào dễ bị ách tắc nhất để ưu tiên xử lý trước.',
                    'Gợi ý checklist kiểm tra kỹ trước khi trình ký công chứng HĐTC và đăng ký GDBĐ.',
                  ]
                : !isViewer && route === 'BTN5'
                  ? [
                      'Lập thứ tự ưu tiên xử lý các việc sau cho vay (KT 30 ngày & ĐGL 12 tháng) trong tuần này.',
                      'Soạn mẫu tin nhắn Zalo hẹn khách hàng đi kiểm tra sử dụng vốn sau giải ngân 30 ngày.',
                      'Soạn mẫu tin nhắn hẹn khách hàng phối hợp định giá lại TSBD định kỳ 12 tháng.',
                    ]
                  : route === 'BTN6'
                    ? [
                        'So sánh ưu nhược điểm giữa các gói ưu đãi hiện có để tư vấn cho khách mua nhà.',
                        'Viết đoạn giới thiệu ngắn gọn các gói lãi suất ưu đãi để đăng/gửi Zalo khách hàng.',
                      ]
                    : route === 'BTN8'
                      ? [
                          'Khách hỏi vay mua nhà/đất thế chấp QSDĐ, tỷ lệ LTV tối đa và hồ sơ cần lưu ý những gì?',
                          'Khách muốn vay trả nợ trước hạn TCTD khác hoặc cầm cố sổ tiết kiệm thì điều kiện cốt lõi là gì?',
                          'Tóm tắt các lưu ý bảo hiểm TSBĐ và quyền thu giữ TSBĐ theo CV 15266 để kiểm tra HĐTC.',
                        ]
                    : isViewer && (route === 'HOME' || route === 'BTN4')
                      ? [
                          `Đánh giá tổng quan chất lượng tín dụng, nợ xấu và tỷ lệ Nhóm 2 của ${scopeLabel}.`,
                          `Phân tích cơ cấu dư nợ theo thời hạn và ngành kinh tế TT 15/2023 của ${scopeLabel}.`,
                          `Liệt kê các khoản LDS quá hạn và hợp đồng LAV sắp hết hạn cần chỉ đạo đôn đốc ngay.`,
                        ]
                      : undefined
        }
      />

      {/* Modal chặn Nút 4 & Nút 5 cho chế độ dùng chung */}
      {lockedFeatureModal && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setLockedFeatureModal(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#BA2045] to-[#8A1432] text-white font-bold text-base border-b border-[#6E0F27]">
              🔒 Chức năng dành riêng cho Chủ sở hữu
            </div>
            <div className="p-5 space-y-3 text-sm text-slate-700 leading-relaxed">
              <p>
                <b>
                  {lockedFeatureModal === 'BTN4'
                    ? '4. Quản lý toàn bộ khoản vay'
                    : '5. Theo dõi công việc sau cho vay'}
                </b>{' '}
                sử dụng dữ liệu sao kê riêng của Chủ sở hữu nên tạm khóa trên chế độ dùng chung.
              </p>
              <p className="text-xs text-slate-600">
                Bạn vẫn có thể sử dụng hoàn toàn tự do các <b>Mục 1, 2, 3, 6, 7, 8</b> — mọi ghi chú, phương án và hồ sơ đều được lưu riêng trên thiết bị này, không đồng bộ sang thiết bị khác.
              </p>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLockedFeatureModal(null)}
                className="px-4 py-2 rounded-xl btn-3d-secondary text-xs font-bold"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  setLockedFeatureModal(null);
                  setSettingsOpen(true);
                }}
                className="px-4 py-2 rounded-xl btn-3d-primary text-xs font-bold"
              >
                Tôi là Chủ sở hữu (Cài đặt)
              </button>
            </div>
          </div>
        </div>
      )}

      {settingsOpen && (
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={settings}
          accessRole={accessRole}
          isViewer={isViewer}
          backupStats={{
            savedPlans: savedPlans.length,
            quickNotes: quickNotes.length,
            loanCases: loanCases.length,
            postLoanItems: postLoanItemsCount,
            loanNotes: loanNotes.filter((n) => !n.deleted).length,
            lastBackupAt,
          }}
          appVersion={appVersion}
          onSaveSettings={handleSaveSettings}
          onImportLocalFiles={handleImportLocalFiles}
          onSyncDrive={handleSyncDrive}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onSwitchToShared={handleSwitchToSharedMode}
          onCheckUpdate={handleCheckUpdate}
        />
      )}
    </div>
  );
}

export default App;
