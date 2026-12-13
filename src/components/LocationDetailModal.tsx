import React, { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Clock, Home, MapPin, Users, X } from 'lucide-react';
import { t } from '../i18n/translations';
import { fetchReportMedia } from '../services/poskoService';
import type {
  AidCommitment,
  AuditLogEntry,
  DisasterReport,
  Language,
  NeedItem,
  ReportMedia,
} from '../types/posko';

interface LocationDetailModalProps {
  lang: Language;
  report: DisasterReport | null;
  needs: NeedItem[];
  commitments: AidCommitment[];
  auditLogs: AuditLogEntry[];
  localMedia?: ReportMedia | null;
  isCloudMode: boolean;
  onClose: () => void;
}

export const LocationDetailModal: React.FC<LocationDetailModalProps> = ({
  lang,
  report,
  needs,
  commitments,
  auditLogs,
  localMedia,
  isCloudMode,
  onClose,
}) => {
  const [cloudMedia, setCloudMedia] = useState<ReportMedia | null>(null);

  useEffect(() => {
    let active = true;
    setCloudMedia(null);
    if (report?.hasPhoto && isCloudMode && !localMedia) {
      fetchReportMedia(report.id).then((m) => {
        if (active && m) setCloudMedia(m);
      });
    }
    return () => {
      active = false;
    };
  }, [report?.id, report?.hasPhoto, isCloudMode, localMedia]);

  if (!report) return null;
  const dict = t(lang);

  const activeMedia = localMedia || cloudMedia;
  const reportNeeds = needs.filter((n) => n.reportId === report.id);
  const reportCommitments = commitments.filter((c) => c.reportId === report.id);
  const relatedLogs = auditLogs.filter(
    (l) =>
      l.entityId === report.id ||
      reportCommitments.some((c) => c.id === l.entityId)
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 flex flex-col">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-4 z-10">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <MapPin className="w-3.5 h-3.5" />
              <span>{report.district}, {report.regency}</span>
              <span aria-hidden="true">·</span>
              <span>
                {report.disasterType
                  ? dict.disasterTypes[report.disasterType]
                  : dict.disasterTypes.flood}
              </span>
              <span aria-hidden="true">·</span>
              <span>{dict.phases[report.phase]}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-800">
                {dict.reportStatuses[report.status]}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">
              {report.locationName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label={dict.closeBtn}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-8">
          {/* Field Photo Impact Proof */}
          {activeMedia?.photoDataUrl && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Camera className="w-4 h-4 text-slate-600" />
                <span>{dict.photoProofBadge}</span>
              </div>
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                <img
                  src={activeMedia.photoDataUrl}
                  alt={activeMedia.caption || report.locationName}
                  className="w-full max-h-80 object-cover"
                />
                {(activeMedia.caption || report.photoCaption) && (
                  <p className="px-4 py-2.5 text-xs text-slate-700 border-t border-slate-200 bg-white">
                    {activeMedia.caption || report.photoCaption}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Disaggregated Headcount Strip */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Users className="w-4 h-4 text-slate-600" />
              <span>{dict.step2Title}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {[
                { label: dict.totalEvacueesLabel, val: report.totalEvacuees },
                { label: dict.childrenLabel, val: report.headcount.children },
                { label: dict.infantsLabel, val: report.headcount.infants },
                { label: dict.womenLabel, val: report.headcount.women },
                { label: dict.pregnantLabel, val: report.headcount.pregnant },
                { label: dict.nursingLabel, val: report.headcount.nursing },
                { label: dict.elderlyLabel, val: report.headcount.elderly },
                { label: dict.disabledLabel, val: report.headcount.disabled },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <p className="text-xl font-bold text-slate-900 tabular-nums">
                    {stat.val}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
            {report.notes && (
              <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                {report.notes}
              </p>
            )}
          </section>

          {/* Recovery Damage Section (if recovery or populated) */}
          {(report.phase === 'recovery' ||
            report.recoveryDamage.housesDamaged > 0 ||
            report.recoveryDamage.livelihoodsLost > 0) && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Home className="w-4 h-4 text-sky-700" />
                <span>{dict.recoveryModalTitle}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: dict.housesDamagedLabel, val: report.recoveryDamage.housesDamaged },
                  { label: dict.schoolsDamagedLabel, val: report.recoveryDamage.schoolsDamaged },
                  { label: dict.clinicsDamagedLabel, val: report.recoveryDamage.clinicsDamaged },
                  { label: dict.bridgesDamagedLabel, val: report.recoveryDamage.bridgesDamaged },
                  { label: dict.marketsDamagedLabel, val: report.recoveryDamage.marketsDamaged },
                  { label: dict.livelihoodsLostLabel, val: report.recoveryDamage.livelihoodsLost },
                ].map((d) => (
                  <div
                    key={d.label}
                    className="p-3 bg-sky-50/50 border border-sky-200 rounded-xl"
                  >
                    <p className="text-xl font-bold text-slate-900 tabular-nums">
                      {d.val}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{d.label}</p>
                  </div>
                ))}
              </div>
              {report.recoveryDamage.notes && (
                <p className="text-xs text-slate-600">{report.recoveryDamage.notes}</p>
              )}
            </section>
          )}

          {/* ERP-lite Needs-vs-Supply Table */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              {dict.detailTitle}
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-3 text-right">{dict.requestedCol}</th>
                    <th className="py-3 px-3 text-right">{dict.committedCol}</th>
                    <th className="py-3 px-3 text-right">{dict.deliveredCol}</th>
                    <th className="py-3 px-3 text-right">{dict.remainingCol}</th>
                    <th className="py-3 px-4 w-36">{dict.progressCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportNeeds.map((n) => {
                    const unit = lang === 'id' ? n.unitId : n.unitEn;
                    const remaining = Math.max(0, n.quantityRequested - n.quantityCommitted);
                    const pct =
                      n.quantityRequested > 0
                        ? Math.min(100, Math.round((n.quantityCommitted / n.quantityRequested) * 100))
                        : 0;
                    const barColor =
                      pct >= 85 ? 'bg-emerald-600' : pct >= 35 ? 'bg-amber-500' : 'bg-red-600';

                    return (
                      <tr key={n.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">
                            {lang === 'id' ? n.itemNameId : n.itemNameEn}
                          </p>
                          <p className="text-xs text-slate-500">
                            {dict.categories[n.category]} · {dict.phases[n.phase]}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-slate-800">
                          {n.quantityRequested} {unit}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-slate-800">
                          {n.quantityCommitted} {unit}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-emerald-700 font-medium">
                          {n.quantityDelivered} {unit}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums font-semibold text-red-700">
                          {remaining} {unit}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${barColor}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-xs font-mono tabular-nums text-slate-700 w-9 text-right">
                              {pct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Commitments from Organizations */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              {dict.whoTitle}
            </h3>
            {reportCommitments.length === 0 ? (
              <p className="text-sm text-slate-500 py-3">{dict.emptyState}</p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                {reportCommitments.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {c.orgName}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {c.quantityCommitted} {lang === 'id' ? c.unitId : c.unitEn} ·{' '}
                        {lang === 'id' ? c.itemNameId : c.itemNameEn} ·{' '}
                        {c.expectedDate}
                      </p>
                      {c.deliveryPhotoNote && (
                        <p className="text-xs text-slate-500 mt-1">
                          {c.deliveryPhotoNote}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>{dict.commitmentStatuses[c.status]}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Emergency-to-Recovery Timeline */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Clock className="w-4 h-4 text-slate-600" />
              <span>{dict.timelineTitle}</span>
            </div>
            <div className="space-y-2 border border-slate-200 rounded-xl p-4 bg-slate-50">
              {relatedLogs.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {report.reporterName} · {dict.reportStatuses[report.status]}
                </p>
              ) : (
                relatedLogs.map((l) => (
                  <div key={l.id} className="text-xs text-slate-700 py-1.5 border-b last:border-b-0 border-slate-200">
                    <span className="font-semibold text-slate-900">{l.actorName}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span>{lang === 'id' ? l.summaryId : l.summaryEn}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
