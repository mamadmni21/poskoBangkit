import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, HandHeart, Map as MapIcon, Truck, X } from 'lucide-react';
import { t } from '../i18n/translations';
import type {
  AidCommitment,
  DisasterReport,
  Language,
  NeedItem,
  Organization,
  PoskoLocation,
} from '../types/posko';
import { DemakMap } from './DemakMap';

interface OpenNeedsViewProps {
  lang: Language;
  coordinationArea: string;
  locations: PoskoLocation[];
  reports: DisasterReport[];
  needs: NeedItem[];
  commitments: AidCommitment[];
  organizations: Organization[];
  onCommitNeed: (
    need: NeedItem,
    org: Organization,
    quantity: number,
    expectedDate: string
  ) => Promise<void>;
  onUpdateDeliveryStatus: (
    commitment: AidCommitment,
    status: 'dispatched' | 'delivered',
    note: string
  ) => Promise<void>;
  onSelectLocationDetail: (report: DisasterReport) => void;
}

export const OpenNeedsView: React.FC<OpenNeedsViewProps> = ({
  lang,
  coordinationArea,
  locations,
  reports,
  needs,
  commitments,
  organizations,
  onCommitNeed,
  onUpdateDeliveryStatus,
  onSelectLocationDetail,
}) => {
  const dict = t(lang);

  const [activeTab, setActiveTab] = useState<'unclaimed' | 'all' | 'mine'>('unclaimed');
  const [scopeToArea, setScopeToArea] = useState<boolean>(coordinationArea !== 'ALL');
  useEffect(() => {
    setScopeToArea(coordinationArea !== 'ALL');
  }, [coordinationArea]);
  const [showMap, setShowMap] = useState(true);
  const [claimNeedTarget, setClaimNeedTarget] = useState<NeedItem | null>(null);
  const [selectedOrgId, setSelectedOrgId] = useState<string>(
    organizations.find((o) => o.type === 'ngo')?.id || organizations[0]?.id || ''
  );
  const [commitQty, setCommitQty] = useState<number>(10);
  const [expectedDate, setExpectedDate] = useState<string>('2026-12-10 10:00');
  const [busy, setBusy] = useState(false);

  const scopedReportIds = useMemo(() => {
    if (!scopeToArea || coordinationArea === 'ALL') return null;
    const norm = coordinationArea.trim().toLowerCase();
    return new Set(
      reports
        .filter((r) => r.regency.trim().toLowerCase() === norm)
        .map((r) => r.id)
    );
  }, [reports, scopeToArea, coordinationArea]);

  const openNeeds = useMemo(() => {
    const urgencyRank = { critical: 0, high: 1, medium: 2 };
    return needs
      .filter(
        (n) =>
          n.isVerifiedReport &&
          n.quantityCommitted < n.quantityRequested &&
          (!scopedReportIds || scopedReportIds.has(n.reportId))
      )
      .sort((a, b) => {
        if (urgencyRank[a.urgency] !== urgencyRank[b.urgency]) {
          return urgencyRank[a.urgency] - urgencyRank[b.urgency];
        }
        const pctA = a.quantityCommitted / Math.max(1, a.quantityRequested);
        const pctB = b.quantityCommitted / Math.max(1, b.quantityRequested);
        return pctA - pctB;
      });
  }, [needs, scopedReportIds]);

  const unclaimedNeeds = useMemo(
    () => openNeeds.filter((n) => n.quantityCommitted === 0),
    [openNeeds]
  );

  const displayedNeeds = activeTab === 'unclaimed' ? unclaimedNeeds : openNeeds;

  const openClaimModal = (need: NeedItem) => {
    const remaining = Math.max(1, need.quantityRequested - need.quantityCommitted);
    setClaimNeedTarget(need);
    setCommitQty(remaining);
    if (!selectedOrgId && organizations[0]) {
      setSelectedOrgId(organizations[0].id);
    }
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimNeedTarget || busy) return;
    const org =
      organizations.find((o) => o.id === selectedOrgId) || organizations[0];
    if (!org) return;
    setBusy(true);
    try {
      await onCommitNeed(claimNeedTarget, org, commitQty, expectedDate);
      setClaimNeedTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {dict.openNeedsTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{dict.openNeedsSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowMap((v) => !v)}
          className="min-h-[44px] px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-xs font-semibold rounded-xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MapIcon className="w-4 h-4" />
          <span>{showMap ? dict.closeBtn : dict.mapTitle}</span>
        </button>
      </div>

      {/* Segmented Tabs + Area Scope Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('unclaimed')}
            className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              activeTab === 'unclaimed'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {dict.tabUnclaimed} ({unclaimedNeeds.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              activeTab === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {dict.tabAllNeeds} ({openNeeds.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mine')}
            className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              activeTab === 'mine'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {dict.tabMyCommitments} ({commitments.length})
          </button>
        </div>

        {coordinationArea !== 'ALL' && (
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setScopeToArea(true)}
              className={`min-h-[36px] px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer ${
                scopeToArea ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {coordinationArea}
            </button>
            <button
              type="button"
              onClick={() => setScopeToArea(false)}
              className={`min-h-[36px] px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer ${
                !scopeToArea ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {dict.allIndonesiaLabel}
            </button>
          </div>
        )}
      </div>

      {showMap && activeTab !== 'mine' && (
        <DemakMap
          lang={lang}
          reports={reports.filter(
            (r) =>
              r.status !== 'submitted' &&
              (!scopedReportIds || scopedReportIds.has(r.id))
          )}
          needs={needs}
          locations={locations}
          activeArea={scopeToArea ? coordinationArea : 'ALL'}
          onSelectLocation={(locId) => {
            const rep = reports.find((r) => r.locationId === locId);
            if (rep) onSelectLocationDetail(rep);
          }}
        />
      )}

      {activeTab !== 'mine' ? (
        displayedNeeds.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
            {dict.emptyState}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedNeeds.map((n) => {
              const remaining = Math.max(0, n.quantityRequested - n.quantityCommitted);
              const unit = lang === 'id' ? n.unitId : n.unitEn;
              const pct =
                n.quantityRequested > 0
                  ? Math.round((n.quantityCommitted / n.quantityRequested) * 100)
                  : 0;
              const urgencyColor =
                n.urgency === 'critical'
                  ? 'text-red-700'
                  : n.urgency === 'high'
                  ? 'text-amber-700'
                  : 'text-slate-600';

              return (
                <div
                  key={n.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500">
                        {n.locationName} · {dict.phases[n.phase]}
                      </span>
                      <span className={`font-semibold ${urgencyColor}`}>
                        {dict.urgencies[n.urgency]}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      {lang === 'id' ? n.itemNameId : n.itemNameEn}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {dict.categories[n.category]} · {dict.vulnerableGroups[n.vulnerableGroup]}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${pct === 0 ? 'bg-red-600' : 'bg-amber-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="text-xs text-slate-600 tabular-nums">
                        <span>
                          {dict.remainingCol}:{' '}
                          <strong className="text-slate-900">
                            {remaining} {unit}
                          </strong>
                        </span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span>
                          {dict.committedCol}: {n.quantityCommitted}/{n.quantityRequested}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openClaimModal(n)}
                        className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <HandHeart className="w-4 h-4" />
                        <span>{dict.claimNeedBtn}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {commitments.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">{dict.emptyState}</p>
          ) : (
            commitments.map((c) => (
              <div
                key={c.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs text-slate-500">
                    {c.orgName} · {c.locationName} · {c.expectedDate}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                    {c.quantityCommitted} {lang === 'id' ? c.unitId : c.unitEn} ·{' '}
                    {lang === 'id' ? c.itemNameId : c.itemNameEn}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Status: <strong>{dict.commitmentStatuses[c.status]}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {c.status === 'committed' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDeliveryStatus(
                          c,
                          'dispatched',
                          lang === 'id'
                            ? 'Armada logistik dalam perjalanan ke posko.'
                            : 'Logistics vehicle dispatched to post.'
                        )
                      }
                      className="min-h-[44px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <Truck className="w-4 h-4" />
                      <span>{dict.markDispatchedBtn}</span>
                    </button>
                  )}
                  {c.status === 'dispatched' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDeliveryStatus(
                          c,
                          'delivered',
                          lang === 'id'
                            ? 'Bantuan telah tiba di posko, menunggu konfirmasi koordinator.'
                            : 'Aid arrived at post, awaiting coordinator confirmation.'
                        )
                      }
                      className="min-h-[44px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{dict.markDeliveredBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Claim / Commit Modal */}
      {claimNeedTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleClaimSubmit}
            className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {dict.commitModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setClaimNeedTarget(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
              <p className="font-semibold text-slate-900">
                {lang === 'id'
                  ? claimNeedTarget.itemNameId
                  : claimNeedTarget.itemNameEn}
              </p>
              <p className="text-slate-600">{claimNeedTarget.locationName}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {dict.selectOrgLabel}
              </label>
              <select
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({dict.orgTypes[org.type]})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {dict.quantityCommitLabel} (
                  {lang === 'id' ? claimNeedTarget.unitId : claimNeedTarget.unitEn})
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={commitQty}
                  onChange={(e) =>
                    setCommitQty(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-full min-h-[44px] px-3 py-2 font-mono tabular-nums font-semibold text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {dict.expectedDateLabel}
                </label>
                <input
                  type="text"
                  required
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setClaimNeedTarget(null)}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                {dict.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                {busy ? '...' : dict.confirmCommitBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
