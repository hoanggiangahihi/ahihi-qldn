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
  hasMigratedGasBankScreensV2,
  hasMigratedGasFtpV2,
  hasMigratedGasPolicyV3,
  hasMigratedGasPromosV4,
  loadAllLocalState,
  loadLoanNotesLocal,
  loadPostLoanLocal,
  loadSavedPlansLocal,
  loadWorkspaceLocal,
  markMigratedGasBankScreensV2,
  markMigratedGasFtpV2,
  markMigratedGasPolicyV3,
  markMigratedGasPromosV4,
  saveCollateralsLocal,
  saveLoanNotesLocal,
  saveLoansLocal,
  savePostLoanStateLocal,
  saveRemindersLocal,
  saveSavedPlansLocal,
  saveSettingsLocal,
  saveWorkspaceLocal,
} from './utils/storage';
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
  migrateFtpConfig,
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
  hasLegacySamplePromos,
  migrateBankScreens,
  migratePromoPackages,
  needsPromoV4Migration,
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
  migratePolicyRules,
} from './utils/policyEngine';
import { LoanPlannerView } from './components/LoanPlannerView';
import { PostLoanView } from './components/PostLoanView';
import { PromoPackagesView } from './components/PromoPackagesView';
import { CustomerNotesView } from './components/CustomerNotesView';
import { LoanPipelineView } from './components/LoanPipelineView';
import { BankScreensView } from './components/BankScreensView';
import { PolicyLibraryView } from './components/PolicyLibraryView';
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
import {
  saveLoanNoteToGas,
  savePostLoanToGas,
  saveReminderToGas,
  saveWorkspaceToGas,
  scanDriveAndSync,
} from './utils/gasClient';
import { PinLock } from './components/PinLock';
import { HomeDashboard, type ActiveRoute } from './components/HomeDashboard';
import { LoanManagementView } from './components/LoanManagementView';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { SettingsModal } from './components/SettingsModal';
import { GlassySidebar } from './components/GlassySidebar';
import { GlobalSearchModal } from './components/GlobalSearchModal';

const VIEWER_ALLOWED_ROUTES: ActiveRoute[] = ['HOME', 'BTN1', 'BTN4', 'BTN6', 'BTN7', 'BTN8'];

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

  useEffect(() => {
    Promise.all([
      loadAllLocalState(),
      loadSavedPlansLocal(),
      loadPostLoanLocal(),
      loadWorkspaceLocal(todayISO),
      loadLoanNotesLocal(),
    ]).then(([state, plans, postLoan, ws, notesLocal]) => {
      setLoans(state.loans);
      setLnmaRecords(state.lnmaRecords);
      setReminders(state.reminders);
      setSettings(state.settings);
      setSyncMeta(state.syncMeta);
      setSavedPlans(plans.map(normalizeFinancialPlan));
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
      setLoanNotes(state.settings.accessRole === 'VIEWER' ? [] : notesLocal);
      if (state.settings.accessRole === 'VIEWER') {
        setScope('ALL');
      }
      if (state.settings.pinEnabled && /^\d{6}$/.test(state.settings.pinCode)) {
        setLocked(true);
      }
      setReady(true);
    });
  }, [todayISO]);

  const isViewer = settings.accessRole === 'VIEWER';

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

  const persistWorkspace = async (nextWs: WorkspaceData) => {
    if (isViewer) return;
    const full: WorkspaceData = { bankScreens, customDocTypes, ftpScenarios, ...nextWs };
    await saveWorkspaceLocal(full);
    if (settings.gasUrl) {
      saveWorkspaceToGas(settings.gasUrl, settings.gasApiKey, full).catch(() => {});
    }
  };

  const handleImportLocalFiles = async (fileList: FileList): Promise<string> => {
    if (isViewer) {
      throw new Error('Chế độ Chỉ xem (Trưởng/Phó phòng) không hỗ trợ nạp file thủ công.');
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

      const remotePromos = res.workspace?.promoPackages;
      let syncedPromos =
        remotePromos && remotePromos.length > 0 ? remotePromos : promoPackages;
      let migratedRemotePromos = false;
      if (remotePromos && remotePromos.length > 0) {
        const gasV4Done = await hasMigratedGasPromosV4();
        const needsV4 = !gasV4Done && needsPromoV4Migration(remotePromos);
        if (hasLegacySamplePromos(remotePromos) || needsV4) {
          const migrated = migratePromoPackages(remotePromos);
          syncedPromos = migrated.packages;
          migratedRemotePromos = migrated.changed;
        }
        if (!gasV4Done) {
          await markMigratedGasPromosV4();
        }
      }

      const remoteBankScreens = res.workspace?.bankScreens;
      let syncedBankScreens =
        remoteBankScreens && remoteBankScreens.length > 0 ? remoteBankScreens : bankScreens;
      let migratedRemoteBankScreens = false;
      if (remoteBankScreens && remoteBankScreens.length > 0) {
        const gasBankScreensV2Done = await hasMigratedGasBankScreensV2();
        if (!gasBankScreensV2Done) {
          const migrated = migrateBankScreens(remoteBankScreens, todayISO);
          syncedBankScreens = migrated.screens;
          migratedRemoteBankScreens = migrated.changed;
          await markMigratedGasBankScreensV2();
        }
      }

      const remoteFtpConfig = res.workspace?.ftpConfig;
      let syncedFtpConfig = remoteFtpConfig || ftpConfig;
      let migratedRemoteFtp = false;
      if (remoteFtpConfig) {
        const gasFtpV2Done = await hasMigratedGasFtpV2();
        if (!gasFtpV2Done) {
          const migrated = migrateFtpConfig(remoteFtpConfig);
          syncedFtpConfig = migrated.config;
          migratedRemoteFtp = migrated.changed;
          await markMigratedGasFtpV2();
        }
      }

      const remotePolicyRules = res.workspace?.policyRules;
      let syncedPolicyRules =
        remotePolicyRules && remotePolicyRules.length > 0 ? remotePolicyRules : policyRules;
      let migratedRemotePolicy = false;
      if (remotePolicyRules && remotePolicyRules.length > 0) {
        const gasPolicyV3Done = await hasMigratedGasPolicyV3();
        if (!gasPolicyV3Done) {
          const migrated = migratePolicyRules(remotePolicyRules, todayISO);
          syncedPolicyRules = migrated.rules;
          migratedRemotePolicy = migrated.changed;
          await markMigratedGasPolicyV3();
        }
      }

      const nextWs: WorkspaceData = {
        promoPackages: syncedPromos,
        quickNotes:
          res.workspace?.quickNotes && res.workspace.quickNotes.length > 0
            ? res.workspace.quickNotes
            : quickNotes,
        loanCases:
          res.workspace?.loanCases && res.workspace.loanCases.length > 0
            ? res.workspace.loanCases
            : loanCases,
        depositRates: res.workspace?.depositRates || depositRates,
        ftpConfig: syncedFtpConfig,
        ftpScenarios:
          res.workspace?.ftpScenarios && res.workspace.ftpScenarios.length > 0
            ? res.workspace.ftpScenarios
            : ftpScenarios,
        bankScreens: syncedBankScreens,
        customDocTypes: res.workspace?.customDocTypes || customDocTypes,
        policyRules: syncedPolicyRules,
      };
      const nextNotes = mergeLoanNotes(loanNotes, res.loanNotes || []);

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
      setPromoPackages(nextWs.promoPackages);
      setQuickNotes(nextWs.quickNotes);
      setLoanCases(nextWs.loanCases);
      setLoanNotes(nextNotes);
      setBankScreens(nextWs.bankScreens || bankScreens);
      setPolicyRules(nextWs.policyRules || policyRules);
      setCustomDocTypes(nextWs.customDocTypes || []);
      if (nextWs.depositRates) setDepositRates(nextWs.depositRates);
      if (nextWs.ftpConfig) setFtpConfig(nextWs.ftpConfig);
      setFtpScenarios(nextWs.ftpScenarios || []);
      setSyncMeta(meta);

      await Promise.all([
        saveLoansLocal(nextLoans, nextLnma, meta),
        saveCollateralsLocal(nextCollaterals),
        saveRemindersLocal(nextReminders),
        savePostLoanStateLocal(nextPostLoan),
        saveWorkspaceLocal(nextWs),
        saveLoanNotesLocal(nextNotes),
      ]);

      if (
        migratedRemotePromos ||
        migratedRemoteBankScreens ||
        migratedRemoteFtp ||
        migratedRemotePolicy
      ) {
        saveWorkspaceToGas(activeSettings.gasUrl, activeSettings.gasApiKey, nextWs).catch(() => {});
      }

      return (
        res.message ||
        `Đã đồng bộ từ Drive (${nextLoans.length} LDS, ${nextCollaterals.length} TSBD).`
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveReminder = async (rem: ReminderStatus) => {
    if (isViewer) return;
    const next = { ...reminders, [rem.ldsNo]: rem };
    setReminders(next);
    await saveRemindersLocal(next);
    if (settings.gasUrl) {
      saveReminderToGas(settings.gasUrl, settings.gasApiKey, rem).catch(() => {});
    }
  };

  const handleSaveLoanNote = async (note: LoanNote) => {
    if (isViewer) return;
    const next = mergeLoanNotes(loanNotes, [note]);
    setLoanNotes(next);
    await saveLoanNotesLocal(next);
    if (settings.gasUrl) {
      saveLoanNoteToGas(settings.gasUrl, settings.gasApiKey, note).catch(() => {});
    }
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
    if (isViewer) return;
    setPostLoanState(next);
    await savePostLoanStateLocal(next);
    if (settings.gasUrl) {
      savePostLoanToGas(settings.gasUrl, settings.gasApiKey, next).catch(() => {});
    }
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
  };

  const activeCasesCount = loanCases.filter((c) => c.status === 'ACTIVE').length;

  return (
    <div className={showHomeTiles ? '' : 'md:pl-[204px]'}>
      {route === 'HOME' && (
        <HomeDashboard
          isViewer={isViewer}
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
          hasGasConfigured={Boolean(settings.gasUrl)}
          syncing={syncing}
          kpi={kpi}
          syncMeta={syncMeta}
          todayISO={todayISO}
          hasData={loans.length > 0}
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
          onPushToPostLoan={async (c) => {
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

      {route === 'BTN4' && (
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
          onSyncDrive={async () => {
            await handleSyncDrive();
          }}
          hasGasConfigured={Boolean(settings.gasUrl)}
          syncing={syncing}
          todayISO={todayISO}
          allScopedLoans={scoped.loans}
          loanNotes={scopedNotes}
          customDocTypes={customDocTypes}
          onSaveLoanNote={handleSaveLoanNote}
          onAddCustomDocType={handleAddCustomDocType}
          jumpTarget={loanJumpTarget}
        />
      )}

      {!isViewer && route === 'BTN5' && (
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

      <GlassySidebar
        isViewer={isViewer}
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
        hasData={loans.length > 0}
        overdueCount={kpi.overdueLdss}
        postLoanUrgentCount={isViewer ? 0 : postLoanSummary.totalUrgent}
        privacyMode={privacyMode}
        onTogglePrivacy={() => setPrivacyMode((v) => !v)}
        onOpenAi={() => setAiOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        hasGasConfigured={Boolean(settings.gasUrl)}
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
        privacyMode={privacyMode}
        loans={scoped.loans}
        overdueLdsSet={new Set(table1Rows.filter((r) => r.isOverdue).map((r) => r.ldsNo))}
        policyRules={policyRules}
        ltvRules={createDefaultCollateralLtvRules()}
        promoPackages={promoPackages}
        quickNotes={quickNotes}
        loanCases={loanCases}
        bankScreens={bankScreens}
        hasGasConfigured={Boolean(settings.gasUrl)}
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
          route === 'BTN1'
            ? (anon) => buildPlannerAiContext(currentPlan, plannerResult, anon)
            : !isViewer && route === 'BTN2'
              ? (anon) => buildNotesAiContext(quickNotes, loanCases, anon)
              : !isViewer && route === 'BTN3'
                ? (anon) => buildPipelineAiContext(loanCases, anon)
                : !isViewer && route === 'BTN5'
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
          route === 'BTN1'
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

      {settingsOpen && (
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={settings}
          isViewer={isViewer}
          onSaveSettings={handleSaveSettings}
          onImportLocalFiles={handleImportLocalFiles}
          onSyncDrive={handleSyncDrive}
        />
      )}
    </div>
  );
}

export default App;
