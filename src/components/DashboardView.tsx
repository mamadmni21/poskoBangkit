import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Camera,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import { t } from '../i18n/translations';
import type {
  AidCommitment,
  DisasterPhase,
  DisasterReport,
  Language,
  NeedCategory,
  NeedItem,
  Organization,
  PoskoLocation,
  UserRole,
  VulnerableGroup,
} from '../types/posko';
import { exportToExcel, exportToPdf } from '../utils/exportReports';
import { DemakMap, getLocationFulfillmentPct } from './DemakMap';

interface DashboardViewProps {
  lang: Language;
  activeRole: UserRole;
  coordinationArea: string;
  locations: PoskoLocation[];
  reports: DisasterReport[];
  needs: NeedItem[];
  commitments: AidCommitment[];
  organizations: Organization[];
  onVerifyReport: (report: DisasterReport) => void;
  onPingGap: (need: NeedItem) => void;
  onSelectLocationDetail: (report: DisasterReport) => void;
  onQuickReport: () => void;
  onResetToAllIndonesia: () => void;
  onOpenAreaSelector: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  lang,
  activeRole,
  coordinationArea,
  locations,
  reports,
  needs,
  commitments,
  organizations,
  onVerifyReport,
  onPingGap,
  onSelectLocationDetail,
  onQuickReport,
  onResetToAllIndonesia,
  onOpenAreaSelector,
}) => {
  const dict = t(lang);

  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<NeedCategory | 'all'>('all');
  const [orgFilter, setOrgFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<VulnerableGroup | 'all'>('all');
  const [phaseFilter, setPhaseFilter] = useState<DisasterPhase | 'all'>('all');
  const [selectedLocId, setSelectedLocId] = useState<string | null>(null);
  const [pingNotice, setPingNotice] = useState<string | null>(null);

  const activeAreaLabel =
    coordinationArea === 'ALL' ? dict.allIndonesiaLabel : coordinationArea;

  const areaScopedReports = useMemo(() => {
    if (coordinationArea === 'ALL') return reports;
    const norm = coordinationArea.trim().toLowerCase();
    return reports.filter((r) => r.regency.trim().toLowerCase() === norm);
  }, [reports, coordinationArea]);

  const availableDistricts = useMemo(() => {
    const set = new Set<string>();
    areaScopedReports.forEach((r) => {
      if (r.district) set.add(r.district);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [areaScopedReports]);

  const filteredReports = useMemo(() => {
    return areaScopedReports.filter((r) => {
      if (districtFilter !== 'all' && r.district !== districtFilter) return false;
      if (phaseFilter !== 'all' && r.phase !== phaseFilter) return false;
      if (orgFilter !== 'all') {
        const hasOrg = commitments.some(
          (c) => c.reportId === r.id && c.orgId === orgFilter
        );
        if (!hasOrg) return false;
      }
      return true;
    });
  }, [areaScopedReports, districtFilter, phaseFilter, orgFilter, commitments]);

  const filteredNeeds = useMemo(() => {
    const allowedReportIds = new Set(filteredReports.map((r) => r.id));
    return needs.filter((n) => {
      if (!allowedReportIds.has(n.reportId)) return false;
      if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
      if (groupFilter !== 'all' && n.vulnerableGroup !== groupFilter) return false;
      if (phaseFilter !== 'all' && n.phase !== phaseFilter) return false;
      return true;
    });
  }, [needs, filteredReports, categoryFilter, groupFilter, phaseFilter]);

  const totalAffected = useMemo(
    () => filteredReports.reduce((acc, r) => acc + r.totalEvacuees, 0),
    [filteredReports]
  );

  const overallFulfilledPct = useMemo(() => {
    let req = 0;
    let com = 0;
    filteredNeeds.forEach((n) => {
      req += n.quantityRequested;
      com += Math.min(n.quantityRequested, n.quantityCommitted);
    });
    return req > 0 ? Math.round((com / req) * 100) : 0;
  }, [filteredNeeds]);

  const topGaps = useMemo(() => {
    return [...filteredNeeds]
      .filter((n) => n.isVerifiedReport && n.quantityCommitted < n.quantityRequested)
      .sort((a, b) => {
        const pctA = a.quantityRequested > 0 ? a.quantityCommitted / a.quantityRequested : 1;
        const pctB = b.quantityRequested > 0 ? b.quantityCommitted / b.quantityRequested : 1;
        return pctA - pctB;
      })
      .slice(0, 3);
  }, [filteredNeeds]);

  const pendingReports = useMemo(
    () => reports.filter((r) => r.status === 'submitted'),
    [reports]
  );

  const canGovActions =
    activeRole === 'government_coordinator' || activeRole === 'admin';

  const handlePing = (need: NeedItem) => {
    onPingGap(need);
    setPingNotice(dict.pingSentToast);
    setTimeout(() => setPingNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {dict.dashboardTitle} — {activeAreaLabel}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{dict.dashboardSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAreaSelector}
            className="min-h-[44px] px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-xs font-semibold rounded-xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-4 h-4 text-slate-700" />
            <span>{dict.chooseAreaBtn}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportToExcel(lang, filteredReports, filteredNeeds, commitments, activeAreaLabel)
            }
            className="min-h-[44px] px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-xs font-semibold rounded-xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>{dict.exportExcel}</span>
          </button>
          <button
            type="button"
            onClick={() => exportToPdf(lang, filteredReports, filteredNeeds, activeAreaLabel)}
            className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{dict.exportPdf}</span>
          </button>
        </div>
      </div>

      {/* Nearby Disaster Quick Report Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {dict.quickReportBannerTitle}
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            {dict.quickReportBannerDesc}
          </p>
        </div>
        <button
          type="button"
          onClick={onQuickReport}
          className="min-h-[44px] px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Camera className="w-4 h-4" />
          <span>{dict.quickReportBtn}</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{dict.kpiAffected}</p>
          <p className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
            {totalAffected.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}
          </p>
          <p className="text-xs text-slate-500 mt-1 truncate">{activeAreaLabel}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{dict.kpiLocations}</p>
          <p className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
            {filteredReports.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {pendingReports.length} {dict.reportStatuses.submitted}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{dict.kpiFulfilledPct}</p>
          <p className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
            {overallFulfilledPct}%
          </p>
          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
            <div
              className={`h-full ${
                overallFulfilledPct >= 85
                  ? 'bg-emerald-600'
                  : overallFulfilledPct >= 35
                  ? 'bg-amber-500'
                  : 'bg-red-600'
              }`}
              style={{ width: `${overallFulfilledPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{dict.kpiTopGaps}</p>
          <p className="text-3xl font-bold text-red-600 tabular-nums mt-2">
            {topGaps.length}
          </p>
          <p className="text-xs text-slate-600 mt-1 truncate">
            {topGaps[0]
              ? lang === 'id'
                ? topGaps[0].itemNameId
                : topGaps[0].itemNameEn
              : '0% gap'}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">
            {dict.filterDistrict}
          </label>
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
          >
            <option value="all">{dict.filterAll}</option>
            {availableDistricts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">
            {dict.filterPhase}
          </label>
          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value as DisasterPhase | 'all')}
            className="w-full min-h-[40px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
          >
            <option value="all">{dict.filterAll}</option>
            <option value="emergency">{dict.phases.emergency}</option>
            <option value="recovery">{dict.phases.recovery}</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">
            {dict.filterCategory}
          </label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as NeedCategory | 'all')}
            className="w-full min-h-[40px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
          >
            <option value="all">{dict.filterAll}</option>
            {Object.entries(dict.categories).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">
            {dict.filterGroup}
          </label>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value as VulnerableGroup | 'all')}
            className="w-full min-h-[40px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
          >
            <option value="all">{dict.filterAll}</option>
            {Object.entries(dict.vulnerableGroups).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">
            {dict.filterOrg}
          </label>
          <select
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
          >
            <option value="all">{dict.filterAll}</option>
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split: Map + Posko List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <DemakMap
            lang={lang}
            reports={filteredReports}
            needs={needs}
            locations={locations}
            activeArea={coordinationArea}
            selectedLocationId={selectedLocId}
            onSelectLocation={(locId) => {
              setSelectedLocId(locId);
              const found = filteredReports.find((r) => r.locationId === locId);
              if (found) onSelectLocationDetail(found);
            }}
          />
        </div>

        <div className="lg:col-span-5 space-y-3">
          {filteredReports.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <p className="text-sm text-slate-600">
                {coordinationArea !== 'ALL' ? dict.noReportsInAreaHint : dict.emptyState}
              </p>
              <div className="flex flex-wrap gap-2">
                {coordinationArea !== 'ALL' && (
                  <button
                    type="button"
                    onClick={onResetToAllIndonesia}
                    className="min-h-[40px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {dict.showAllIndonesiaBtn}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onQuickReport}
                  className="min-h-[40px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {dict.reportFirstInAreaBtn}
                </button>
              </div>
            </div>
          ) : (
            filteredReports.map((rep) => {
              const pct = getLocationFulfillmentPct(rep.id, needs);
              const statusColor =
                pct >= 85
                  ? 'text-emerald-700'
                  : pct >= 35
                  ? 'text-amber-700'
                  : 'text-red-700';

              return (
                <div
                  key={rep.id}
                  className={`bg-white border rounded-xl p-4 transition-colors ${
                    selectedLocId === rep.locationId
                      ? 'border-slate-900'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        {rep.district}, {rep.regency} · {dict.phases[rep.phase]} ·{' '}
                        {dict.reportStatuses[rep.status]}
                      </p>
                      <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                        {rep.locationName}
                      </h3>
                    </div>
                    <span className={`text-sm font-bold font-mono tabular-nums ${statusColor}`}>
                      {pct}%
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
                    <span>
                      {dict.totalEvacueesLabel}: <strong>{rep.totalEvacuees}</strong>
                    </span>
                    <span>
                      {dict.infantsLabel}: <strong>{rep.headcount.infants}</strong>
                    </span>
                    <span>
                      {dict.pregnantLabel}/{dict.nursingLabel}:{' '}
                      <strong>{rep.headcount.pregnant + rep.headcount.nursing}</strong>
                    </span>
                    <span>
                      {dict.elderlyLabel}: <strong>{rep.headcount.elderly}</strong>
                    </span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
                      <span className="truncate">{rep.reporterName}</span>
                      {rep.hasPhoto && (
                        <span className="inline-flex items-center gap-1 text-slate-700 font-medium shrink-0">
                          <Camera className="w-3.5 h-3.5" />
                          {dict.photoProofBadge}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectLocationDetail(rep)}
                      className="text-xs font-semibold text-slate-900 hover:underline whitespace-nowrap shrink-0 cursor-pointer py-1 px-2"
                    >
                      {dict.viewDetailBtn} →
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Top 3 Unmet Gaps + Pending Verification Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Top 3 Gaps */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900">
                {dict.topGapsTitle}
              </h2>
            </div>
            {pingNotice && (
              <span className="text-xs font-medium text-emerald-700">
                {pingNotice}
              </span>
            )}
          </div>

          {topGaps.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-700 py-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{dict.emptyState}</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {topGaps.map((gap) => {
                const unit = lang === 'id' ? gap.unitId : gap.unitEn;
                const pct =
                  gap.quantityRequested > 0
                    ? Math.round((gap.quantityCommitted / gap.quantityRequested) * 100)
                    : 0;
                const remaining = Math.max(0, gap.quantityRequested - gap.quantityCommitted);
                return (
                  <div
                    key={gap.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs text-slate-500">
                        {gap.locationName} · {dict.vulnerableGroups[gap.vulnerableGroup]}
                      </p>
                      <p className="text-sm font-semibold text-slate-900 mt-0.5">
                        {lang === 'id' ? gap.itemNameId : gap.itemNameEn}
                      </p>
                      <p className="text-xs text-red-700 font-medium tabular-nums mt-0.5">
                        {pct}% {dict.progressCol} · {dict.remainingCol}: {remaining} {unit}
                      </p>
                    </div>
                    {canGovActions && (
                      <button
                        type="button"
                        onClick={() => handlePing(gap)}
                        className="min-h-[40px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>{dict.pingActorsBtn}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pending Verification Queue */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">
              {dict.pendingVerificationTitle}
            </h2>
          </div>
          <p className="text-xs text-slate-500">{dict.pendingVerificationDesc}</p>

          {pendingReports.length === 0 ? (
            <p className="text-sm text-slate-500 py-2">
              {lang === 'id'
                ? 'Semua laporan posko telah terverifikasi.'
                : 'All submitted post reports have been verified.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingReports.map((rep) => (
                <div
                  key={rep.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {rep.locationName}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {rep.district} · {rep.totalEvacuees} {dict.kpiAffected} · {rep.reporterName}
                    </p>
                  </div>
                  {canGovActions ? (
                    <button
                      type="button"
                      onClick={() => onVerifyReport(rep)}
                      className="min-h-[40px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {dict.verifyReportBtn}
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-amber-700">
                      {dict.reportStatuses.submitted}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
