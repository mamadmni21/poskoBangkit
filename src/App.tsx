import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ClipboardList,
  Globe,
  HandHeart,
  LayoutDashboard,
  LocateFixed,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  buildRecoveryNeedsFromDamage,
  createDemoSeedBundle,
} from './data/catalog';
import { detectDeviceAreaAndLocation } from './data/indonesiaRegions';
import { auth, googleProvider, testConnection } from './firebase/config';
import { t } from './i18n/translations';
import {
  commitToNeed,
  confirmReceiptByReporter,
  createOrganizationRecord,
  ensureUserProfile,
  listUsersForAdmin,
  pingActorsForGap,
  seedDemoScenario,
  submitPoskoReport,
  subscribePoskoWorkspace,
  switchReportToRecovery,
  updateActiveDemoRole,
  updateCommitmentDeliveryStatus,
  updateUserCoordinationArea,
  updateUserRoleAdmin,
  verifyReportByGov,
  type SubmitReportPayload,
} from './services/poskoService';
import type {
  AidCommitment,
  AppScreen,
  AuditLogEntry,
  DisasterReport,
  Language,
  NeedItem,
  Organization,
  OrgType,
  PoskoLocation,
  RecoveryDamage,
  ReportMedia,
  UserProfile,
  UserRole,
} from './types/posko';
import { AdminView } from './components/AdminView';
import { AreaSelectorModal } from './components/AreaSelectorModal';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LocationDetailModal } from './components/LocationDetailModal';
import { LoginRoleScreen } from './components/LoginRoleScreen';
import { MyReportsView } from './components/MyReportsView';
import { OpenNeedsView } from './components/OpenNeedsView';
import { ReportFormView } from './components/ReportFormView';
import { WhoDoesWhatView } from './components/WhoDoesWhatView';

function defaultScreenForRole(role: UserRole): AppScreen {
  switch (role) {
    case 'community_reporter':
      return 'my_reports';
    case 'relief_actor':
      return 'open_needs';
    case 'government_coordinator':
      return 'dashboard';
    case 'admin':
      return 'dashboard';
  }
}

function PoskoAppInner() {
  const [lang, setLang] = useState<Language>('id');
  const dict = t(lang);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [enteredSandbox, setEnteredSandbox] = useState(false);
  const [activeRole, setActiveRole] = useState<UserRole>('government_coordinator');
  const [activeScreen, setActiveScreen] = useState<AppScreen>('dashboard');
  const [coordinationArea, setCoordinationArea] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('posko_coordination_area') || 'ALL';
    }
    return 'ALL';
  });
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [detectingTopGps, setDetectingTopGps] = useState(false);
  const [gpsToast, setGpsToast] = useState<string | null>(null);

  const [locations, setLocations] = useState<PoskoLocation[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [reports, setReports] = useState<DisasterReport[]>([]);
  const [needs, setNeeds] = useState<NeedItem[]>([]);
  const [commitments, setCommitments] = useState<AidCommitment[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [localMediaMap, setLocalMediaMap] = useState<Record<string, ReportMedia>>({});

  const [detailReportId, setDetailReportId] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<Error | null>(null);

  if (cloudError) {
    throw cloudError;
  }

  // Test connection on boot
  useEffect(() => {
    testConnection();
  }, []);

  // Load initial local demo bundle for sandbox mode
  const loadLocalSandboxBundle = useCallback(() => {
    const bundle = createDemoSeedBundle('demo_local_uid');
    setLocations(bundle.locations);
    setOrganizations(bundle.organizations);
    setReports(bundle.reports);
    setNeeds(bundle.needs);
    setCommitments(bundle.commitments);
    setAuditLogs(bundle.auditLogs);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      if (u) {
        try {
          const prof = await ensureUserProfile(u, lang);
          setUserProfile(prof);
          const effectiveRole = prof.activeDemoRole || prof.role;
          setActiveRole(effectiveRole);
          setActiveScreen(defaultScreenForRole(effectiveRole));
          if (prof.locationName) {
            setCoordinationArea(prof.locationName);
            localStorage.setItem('posko_coordination_area', prof.locationName);
          }
          setEnteredSandbox(false);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : String(err));
        }
      } else {
        setUserProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [lang]);

  // Firestore real-time workspace subscription when authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile) return;

    const unsub = subscribePoskoWorkspace(firebaseUser.uid, userProfile.role, {
      onLocations: setLocations,
      onOrganizations: setOrganizations,
      onReports: async (rows) => {
        // Seed demo data once automatically for Admin if database is empty
        if (
          rows.length === 0 &&
          (userProfile.role === 'admin' ||
            firebaseUser.email === 'mamad.ismanto@gmail.com')
        ) {
          const seededFlagKey = `posko_seeded_${firebaseUser.uid}`;
          if (!localStorage.getItem(seededFlagKey)) {
            localStorage.setItem(seededFlagKey, '1');
            try {
              await seedDemoScenario(firebaseUser.uid);
            } catch {
              // ignore if permission restricted
            }
          }
        }
        setReports(rows);
      },
      onNeeds: setNeeds,
      onCommitments: setCommitments,
      onAuditLogs: setAuditLogs,
      onError: setCloudError,
    });

    return unsub;
  }, [authReady, firebaseUser, userProfile]);

  const handleSignInGoogle = async () => {
    setAuthError(null);
    setIsAuthenticating(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleEnterLocalPreview = () => {
    loadLocalSandboxBundle();
    setEnteredSandbox(true);
    setActiveScreen(defaultScreenForRole(activeRole));
  };

  const handleExpressReport = () => {
    loadLocalSandboxBundle();
    setEnteredSandbox(true);
    setActiveRole('community_reporter');
    setActiveScreen('report');
  };

  const handleSwitchRole = async (nextRole: UserRole) => {
    setActiveRole(nextRole);
    setActiveScreen(defaultScreenForRole(nextRole));
    if (firebaseUser) {
      await updateActiveDemoRole(firebaseUser.uid, nextRole, lang);
    }
  };

  const handleChangeLang = async (nextLang: Language) => {
    setLang(nextLang);
    if (firebaseUser) {
      await updateActiveDemoRole(firebaseUser.uid, activeRole, nextLang);
    }
  };

  const handleSelectCoordinationArea = async (nextArea: string) => {
    const clean = nextArea.trim() || 'ALL';
    setCoordinationArea(clean);
    if (typeof window !== 'undefined') {
      localStorage.setItem('posko_coordination_area', clean);
    }
    if (firebaseUser) {
      try {
        await updateUserCoordinationArea(firebaseUser.uid, clean);
      } catch {
        // non-blocking if offline
      }
    }
  };

  const handleQuickGpsArea = async () => {
    setDetectingTopGps(true);
    try {
      const res = await detectDeviceAreaAndLocation();
      await handleSelectCoordinationArea(res.regency);
      setGpsToast(`${dict.gpsAreaToast}: ${res.district}, ${res.regency}`);
      setTimeout(() => setGpsToast(null), 4500);
    } catch {
      setGpsToast(dict.gpsUnavailable);
      setAreaModalOpen(true);
      setTimeout(() => setGpsToast(null), 4500);
    } finally {
      setDetectingTopGps(false);
    }
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setEnteredSandbox(false);
  };

  // --- Handlers supporting live cloud database & Local Preview ---
  const isCloudMode = Boolean(firebaseUser);
  const actorDisplayName =
    userProfile?.displayName ||
    (activeRole === 'community_reporter'
      ? 'Koordinator Posko'
      : activeRole === 'relief_actor'
      ? 'Tim Relawan'
      : coordinationArea === 'ALL'
      ? 'Petugas BPBD'
      : `Petugas BPBD ${coordinationArea}`);

  const handleSubmitReport = async (payload: SubmitReportPayload) => {
    if (isCloudMode) {
      const createdId = await submitPoskoReport(payload);
      if (payload.photoDataUrl && firebaseUser) {
        setLocalMediaMap((prev) => ({
          ...prev,
          [createdId]: {
            id: 'proof',
            reportId: createdId,
            uploaderUid: firebaseUser.uid,
            photoDataUrl: payload.photoDataUrl!,
            caption: payload.photoCaption || '',
          },
        }));
      }
      return;
    }
    const repId = `rep_local_${Date.now()}`;
    const locId = payload.existingLocation?.id || `loc_local_${Date.now()}`;
    const locName = payload.existingLocation
      ? payload.existingLocation.name
      : payload.newLocationName;
    const regencyName = payload.existingLocation?.regency || payload.regency || 'Kabupaten Demak';
    const districtName = payload.existingLocation?.district || payload.district;
    if (!payload.existingLocation) {
      setLocations((prev) => [
        ...prev,
        {
          id: locId,
          name: locName,
          type: 'posko',
          regency: regencyName,
          district: districtName,
          lat: payload.lat,
          lng: payload.lng,
          mapX: payload.mapX,
          mapY: payload.mapY,
          isVerified: payload.autoVerify,
          createdByUid: 'demo_local_uid',
        },
      ]);
    }
    if (payload.photoDataUrl) {
      setLocalMediaMap((prev) => ({
        ...prev,
        [repId]: {
          id: 'proof',
          reportId: repId,
          uploaderUid: 'demo_local_uid',
          photoDataUrl: payload.photoDataUrl!,
          caption: payload.photoCaption || '',
        },
      }));
    }
    setReports((prev) => [
      {
        id: repId,
        locationId: locId,
        locationName: locName,
        regency: regencyName,
        district: districtName,
        mapX: payload.mapX,
        mapY: payload.mapY,
        reporterUid: 'demo_local_uid',
        reporterName: payload.reporterName,
        status: payload.autoVerify ? 'verified' : 'submitted',
        phase: payload.phase,
        disasterType: payload.disasterType,
        hasPhoto: Boolean(payload.photoDataUrl),
        photoCaption: payload.photoCaption,
        totalEvacuees: payload.totalEvacuees,
        headcount: payload.headcount,
        recoveryDamage: payload.recoveryDamage,
        notes: payload.notes,
      },
      ...prev,
    ]);
    setNeeds((prev) => [
      ...payload.needsInput.map((n, i) => ({
        id: `need_local_${Date.now()}_${i}`,
        reportId: repId,
        locationId: locId,
        locationName: locName,
        district: districtName,
        isVerifiedReport: payload.autoVerify,
        isClosed: false,
        phase: payload.phase,
        category: n.category,
        itemKey: n.itemKey,
        itemNameId: n.itemNameId,
        itemNameEn: n.itemNameEn,
        unitId: n.unitId,
        unitEn: n.unitEn,
        quantityRequested: n.quantityRequested,
        quantityCommitted: 0,
        quantityDelivered: 0,
        urgency: n.urgency,
        vulnerableGroup: n.vulnerableGroup,
        createdByUid: 'demo_local_uid',
      })),
      ...prev,
    ]);
  };

  const handleVerifyReport = async (rep: DisasterReport) => {
    const related = needs.filter((n) => n.reportId === rep.id);
    if (isCloudMode) {
      await verifyReportByGov(rep, related, actorDisplayName);
      return;
    }
    setReports((prev) =>
      prev.map((r) => (r.id === rep.id ? { ...r, status: 'verified' } : r))
    );
    setNeeds((prev) =>
      prev.map((n) =>
        n.reportId === rep.id ? { ...n, isVerifiedReport: true } : n
      )
    );
  };

  const handleCommitNeed = async (
    need: NeedItem,
    org: Organization,
    qty: number,
    expectedDate: string
  ) => {
    const rep = reports.find((r) => r.id === need.reportId);
    if (isCloudMode) {
      await commitToNeed(need, rep, org, qty, expectedDate, actorDisplayName);
      return;
    }
    const comId = `com_local_${Date.now()}`;
    setCommitments((prev) => [
      {
        id: comId,
        needId: need.id,
        reportId: need.reportId,
        locationId: need.locationId,
        locationName: need.locationName,
        itemNameId: need.itemNameId,
        itemNameEn: need.itemNameEn,
        unitId: need.unitId,
        unitEn: need.unitEn,
        orgId: org.id,
        orgName: org.name,
        orgType: org.type,
        actorUid: 'demo_local_uid',
        actorName: actorDisplayName,
        quantityCommitted: qty,
        expectedDate,
        status: 'committed',
        deliveryPhotoNote: '',
        visibility: 'shared',
      },
      ...prev,
    ]);
    setNeeds((prev) =>
      prev.map((n) =>
        n.id === need.id
          ? { ...n, quantityCommitted: n.quantityCommitted + qty }
          : n
      )
    );
  };

  const handleUpdateDeliveryStatus = async (
    commitment: AidCommitment,
    status: 'dispatched' | 'delivered',
    note: string
  ) => {
    if (isCloudMode) {
      await updateCommitmentDeliveryStatus(
        commitment,
        status,
        note,
        actorDisplayName
      );
      return;
    }
    setCommitments((prev) =>
      prev.map((c) =>
        c.id === commitment.id
          ? { ...c, status, deliveryPhotoNote: note }
          : c
      )
    );
  };

  const handleConfirmReceipt = async (
    commitment: AidCommitment,
    photoNote: string
  ) => {
    const need = needs.find((n) => n.id === commitment.needId);
    const rep = reports.find((r) => r.id === commitment.reportId);
    const allRepNeeds = needs.filter((n) => n.reportId === commitment.reportId);
    if (isCloudMode) {
      await confirmReceiptByReporter(
        commitment,
        need,
        rep,
        allRepNeeds,
        photoNote,
        actorDisplayName
      );
      return;
    }
    setCommitments((prev) =>
      prev.map((c) =>
        c.id === commitment.id
          ? { ...c, status: 'confirmed', deliveryPhotoNote: photoNote }
          : c
      )
    );
    if (need) {
      setNeeds((prev) =>
        prev.map((n) =>
          n.id === need.id
            ? {
                ...n,
                quantityDelivered: Math.min(
                  n.quantityRequested,
                  n.quantityDelivered + commitment.quantityCommitted
                ),
              }
            : n
        )
      );
    }
  };

  const handleSwitchToRecovery = async (
    report: DisasterReport,
    damage: RecoveryDamage
  ) => {
    if (isCloudMode) {
      await switchReportToRecovery(report, damage, actorDisplayName);
      return;
    }
    const newRecNeeds = buildRecoveryNeedsFromDamage(
      report.id,
      report.locationId,
      report.locationName,
      report.district,
      damage,
      'demo_local_uid',
      report.status !== 'submitted'
    );
    setReports((prev) =>
      prev.map((r) =>
        r.id === report.id
          ? { ...r, phase: 'recovery', recoveryDamage: damage }
          : r
      )
    );
    setNeeds((prev) => [...newRecNeeds, ...prev]);
  };

  const handlePingGap = async (need: NeedItem) => {
    if (isCloudMode) {
      await pingActorsForGap(need, actorDisplayName);
      return;
    }
    setAuditLogs((prev) => [
      {
        id: `log_local_${Date.now()}`,
        entityType: 'need',
        entityId: need.id,
        action: 'gap_alert_ping',
        actorUid: 'demo_local_uid',
        actorName: actorDisplayName,
        actorRole: 'government_coordinator',
        summaryId: `BPBD mengirim peringatan kesenjangan untuk ${need.itemNameId} di ${need.locationName}.`,
        summaryEn: `BPBD sent gap alert for ${need.itemNameEn} at ${need.locationName}.`,
        visibility: 'shared',
      },
      ...prev,
    ]);
  };

  const handleResetDemo = async () => {
    if (isCloudMode && firebaseUser) {
      await seedDemoScenario(firebaseUser.uid);
      return;
    }
    loadLocalSandboxBundle();
  };

  const handleCreateOrg = async (
    name: string,
    type: OrgType,
    contact: string,
    area: string
  ) => {
    if (isCloudMode) {
      await createOrganizationRecord(
        name,
        type,
        contact,
        area,
        activeRole === 'admin' || activeRole === 'government_coordinator',
        actorDisplayName
      );
      return;
    }
    setOrganizations((prev) => [
      ...prev,
      {
        id: `org_local_${Date.now()}`,
        name,
        type,
        contact,
        areaOfOperation: area,
        isVerified: true,
        isActive: true,
        createdByUid: 'demo_local_uid',
      },
    ]);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm font-medium text-slate-500">Posko Bangkit...</p>
      </div>
    );
  }

  if (!firebaseUser && !enteredSandbox) {
    return (
      <>
        <LoginRoleScreen
          lang={lang}
          onChangeLang={handleChangeLang}
          selectedRole={activeRole}
          onSelectRole={setActiveRole}
          coordinationArea={coordinationArea}
          onOpenAreaSelector={() => setAreaModalOpen(true)}
          onQuickGpsDetect={handleQuickGpsArea}
          detectingGps={detectingTopGps}
          onSignInGoogle={handleSignInGoogle}
          onEnterLocalPreview={handleEnterLocalPreview}
          onExpressReport={handleExpressReport}
          isAuthenticating={isAuthenticating}
          authError={authError}
        />
        {areaModalOpen && (
          <AreaSelectorModal
            lang={lang}
            isOpen={areaModalOpen}
            currentArea={coordinationArea}
            onSelectArea={handleSelectCoordinationArea}
            onClose={() => setAreaModalOpen(false)}
          />
        )}
      </>
    );
  }

  const navItems: Array<{
    id: AppScreen;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'dashboard', label: dict.navDashboard, icon: LayoutDashboard },
    { id: 'report', label: dict.navReport, icon: PlusCircle },
    { id: 'open_needs', label: dict.navOpenNeeds, icon: HandHeart },
    { id: 'who_does_what', label: dict.navWhoDoesWhat, icon: Users },
    { id: 'my_reports', label: dict.navMyReports, icon: ClipboardList },
  ];

  if (activeRole === 'admin') {
    navItems.push({ id: 'admin', label: dict.navAdmin, icon: ShieldCheck });
  }

  const detailReport =
    reports.find((r) => r.id === detailReportId) || null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 lg:pb-8">
      {/* Strict 3-Zone Top Bar */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveScreen('dashboard')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display cursor-pointer"
          >
            {dict.appTitle}
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navItems.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveScreen(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                  activeScreen === item.id
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => setActiveScreen('report')}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {dict.primaryActionReport}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignInGoogle}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {dict.primaryActionSignIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Workspace Control Strip (below header, per Top Bar Contract) */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 flex items-center gap-2">
            <span className="font-medium text-slate-800">
              {isCloudMode ? dict.cloudConnected : dict.demoModeBanner}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Coordination Area Selector + Quick Device GPS */}
            <button
              type="button"
              onClick={() => setAreaModalOpen(true)}
              className="min-h-[36px] px-2.5 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-slate-900 flex items-center gap-1.5 max-w-[230px] cursor-pointer"
              title={dict.coordinationAreaLabel}
            >
              <Globe className="w-3.5 h-3.5 text-slate-700 shrink-0" />
              <span className="truncate">
                {coordinationArea === 'ALL'
                  ? dict.allIndonesiaLabel
                  : coordinationArea}
              </span>
            </button>

            <button
              type="button"
              onClick={handleQuickGpsArea}
              disabled={detectingTopGps}
              className="min-h-[36px] px-2.5 py-1 text-xs font-semibold bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-900 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title={dict.detectGpsBtn}
            >
              <LocateFixed className="w-3.5 h-3.5 text-slate-700 shrink-0" />
              <span className="hidden md:inline">
                {detectingTopGps ? '...' : dict.gpsQuickBtn}
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              <label className="text-xs text-slate-500 hidden sm:inline">
                {dict.roleLabel}:
              </label>
              <select
                value={activeRole}
                onChange={(e) => handleSwitchRole(e.target.value as UserRole)}
                className="min-h-[36px] px-2.5 py-1 text-xs font-semibold bg-slate-100 border border-slate-200 rounded-lg text-slate-900"
              >
                {Object.entries(dict.roles).map(([rk, label]) => (
                  <option key={rk} value={rk}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {activeRole === 'admin' && (
              <button
                type="button"
                onClick={() => setActiveScreen('admin')}
                className="min-h-[36px] px-3 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-lg whitespace-nowrap cursor-pointer"
              >
                {dict.navAdmin}
              </button>
            )}

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => handleChangeLang('id')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  lang === 'id' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => handleChangeLang('en')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
              title={dict.signOut}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{dict.signOut}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 lg:py-8">
        {gpsToast && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-900">
            {gpsToast}
          </div>
        )}

        {activeScreen === 'dashboard' && (
          <DashboardView
            lang={lang}
            activeRole={activeRole}
            coordinationArea={coordinationArea}
            locations={locations}
            reports={reports}
            needs={needs}
            commitments={commitments}
            organizations={organizations}
            onVerifyReport={handleVerifyReport}
            onPingGap={handlePingGap}
            onSelectLocationDetail={(r) => setDetailReportId(r.id)}
            onQuickReport={() => setActiveScreen('report')}
            onResetToAllIndonesia={() => handleSelectCoordinationArea('ALL')}
            onOpenAreaSelector={() => setAreaModalOpen(true)}
          />
        )}

        {activeScreen === 'report' && (
          <ReportFormView
            lang={lang}
            activeRole={activeRole}
            coordinationArea={coordinationArea}
            defaultReporterName={actorDisplayName}
            locations={locations}
            reports={reports}
            onSubmitReport={handleSubmitReport}
            onSuccessRedirect={() => setActiveScreen('my_reports')}
          />
        )}

        {activeScreen === 'my_reports' && (
          <MyReportsView
            lang={lang}
            reports={reports}
            needs={needs}
            commitments={commitments}
            onConfirmReceipt={handleConfirmReceipt}
            onSwitchToRecovery={handleSwitchToRecovery}
            onSelectLocationDetail={(r) => setDetailReportId(r.id)}
          />
        )}

        {activeScreen === 'open_needs' && (
          <OpenNeedsView
            lang={lang}
            coordinationArea={coordinationArea}
            locations={locations}
            reports={reports}
            needs={needs}
            commitments={commitments}
            organizations={organizations}
            onCommitNeed={handleCommitNeed}
            onUpdateDeliveryStatus={handleUpdateDeliveryStatus}
            onSelectLocationDetail={(r) => setDetailReportId(r.id)}
          />
        )}

        {activeScreen === 'who_does_what' && (
          <WhoDoesWhatView
            lang={lang}
            commitments={commitments}
            organizations={organizations}
            auditLogs={auditLogs}
          />
        )}

        {activeScreen === 'admin' && (
          <AdminView
            lang={lang}
            coordinationArea={coordinationArea}
            isCloudMode={isCloudMode}
            organizations={organizations}
            onResetDemoData={handleResetDemo}
            onCreateOrganization={handleCreateOrg}
            onLoadUsers={listUsersForAdmin}
            onUpdateUserRole={(uid, r) =>
              updateUserRoleAdmin(uid, r, actorDisplayName)
            }
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone, compact <=15% height) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 h-16"
        aria-label="Mobile Navigation"
      >
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveScreen(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] px-1 cursor-pointer ${
                active ? 'text-slate-900 font-semibold' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] mt-1 truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Location Detail Overlay */}
      <LocationDetailModal
        lang={lang}
        report={detailReport}
        needs={needs}
        commitments={commitments}
        auditLogs={auditLogs}
        localMedia={detailReport ? localMediaMap[detailReport.id] || null : null}
        isCloudMode={isCloudMode}
        onClose={() => setDetailReportId(null)}
      />

      {/* Area Selector Modal (All Indonesia / 38 Provinces / GPS) */}
      {areaModalOpen && (
        <AreaSelectorModal
          lang={lang}
          isOpen={areaModalOpen}
          currentArea={coordinationArea}
          onSelectArea={handleSelectCoordinationArea}
          onClose={() => setAreaModalOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PoskoAppInner />
    </ErrorBoundary>
  );
}
