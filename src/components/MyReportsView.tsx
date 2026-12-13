import React, { useState } from 'react';
import { Camera, CheckCircle2, Home, PackageCheck, X } from 'lucide-react';
import { t } from '../i18n/translations';
import type {
  AidCommitment,
  DisasterReport,
  Language,
  NeedItem,
  RecoveryDamage,
} from '../types/posko';

interface MyReportsViewProps {
  lang: Language;
  reports: DisasterReport[];
  needs: NeedItem[];
  commitments: AidCommitment[];
  onConfirmReceipt: (
    commitment: AidCommitment,
    photoNote: string
  ) => Promise<void>;
  onSwitchToRecovery: (
    report: DisasterReport,
    damage: RecoveryDamage
  ) => Promise<void>;
  onSelectLocationDetail: (report: DisasterReport) => void;
}

export const MyReportsView: React.FC<MyReportsViewProps> = ({
  lang,
  reports,
  needs,
  commitments,
  onConfirmReceipt,
  onSwitchToRecovery,
  onSelectLocationDetail,
}) => {
  const dict = t(lang);

  const [confirmTarget, setConfirmTarget] = useState<AidCommitment | null>(null);
  const [photoNote, setPhotoNote] = useState('');
  const [photoFileName, setPhotoFileName] = useState('');
  const [recoveryTarget, setRecoveryTarget] = useState<DisasterReport | null>(null);
  const [damageForm, setDamageForm] = useState<RecoveryDamage>({
    housesDamaged: 34,
    schoolsDamaged: 1,
    clinicsDamaged: 1,
    bridgesDamaged: 0,
    marketsDamaged: 0,
    livelihoodsLost: 60,
    notes: '',
  });
  const [busy, setBusy] = useState(false);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmTarget || busy) return;
    setBusy(true);
    try {
      const combinedNote = [photoNote, photoFileName ? `Foto: ${photoFileName}` : '']
        .filter(Boolean)
        .join(' · ');
      await onConfirmReceipt(
        confirmTarget,
        combinedNote || (lang === 'id' ? 'Diterima di posko.' : 'Received at post.')
      );
      setConfirmTarget(null);
      setPhotoNote('');
      setPhotoFileName('');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryTarget || busy) return;
    setBusy(true);
    try {
      await onSwitchToRecovery(recoveryTarget, damageForm);
      setRecoveryTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          {dict.myReportsTitle}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{dict.myReportsSubtitle}</p>
      </div>

      {reports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          {dict.emptyState}
        </div>
      ) : (
        <div className="space-y-5">
          {reports.map((rep) => {
            const repNeeds = needs.filter((n) => n.reportId === rep.id);
            const repCommitments = commitments.filter((c) => c.reportId === rep.id);
            const pendingConfirm = repCommitments.filter(
              (c) => c.status === 'dispatched' || c.status === 'delivered'
            );

            return (
              <div
                key={rep.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500">
                      {rep.district} · {dict.phases[rep.phase]} ·{' '}
                      <span className="font-semibold text-slate-800">
                        {dict.reportStatuses[rep.status]}
                      </span>
                    </p>
                    <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                      {rep.locationName}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums flex flex-wrap items-center gap-2">
                      <span>
                        {rep.totalEvacuees} {dict.kpiAffected} · {rep.reporterName}
                      </span>
                      {rep.hasPhoto && (
                        <span className="inline-flex items-center gap-1 text-slate-800 font-medium">
                          <Camera className="w-3.5 h-3.5" />
                          {dict.photoProofBadge}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {rep.phase === 'emergency' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRecoveryTarget(rep);
                          setDamageForm(
                            rep.recoveryDamage.housesDamaged > 0
                              ? rep.recoveryDamage
                              : {
                                  housesDamaged: 34,
                                  schoolsDamaged: 1,
                                  clinicsDamaged: 1,
                                  bridgesDamaged: 0,
                                  marketsDamaged: 0,
                                  livelihoodsLost: 60,
                                  notes: '',
                                }
                          );
                        }}
                        className="min-h-[44px] px-3.5 py-2 bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Home className="w-4 h-4" />
                        <span>{dict.switchToRecoveryBtn}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectLocationDetail(rep)}
                      className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      {dict.viewDetailBtn}
                    </button>
                  </div>
                </div>

                {/* Incoming Deliveries Ready to Confirm */}
                {pendingConfirm.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-slate-700">
                      {lang === 'id'
                        ? 'Pengiriman Menunggu Konfirmasi Terima'
                        : 'Incoming Deliveries Ready to Confirm'}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {pendingConfirm.map((c) => (
                        <div
                          key={c.id}
                          className="p-3.5 bg-amber-50/50 border border-amber-200 rounded-xl flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {c.quantityCommitted} {lang === 'id' ? c.unitId : c.unitEn} ·{' '}
                              {lang === 'id' ? c.itemNameId : c.itemNameEn}
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {c.orgName} · {dict.commitmentStatuses[c.status]}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setConfirmTarget(c)}
                            className="min-h-[44px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <PackageCheck className="w-4 h-4" />
                            <span>{dict.confirmReceiptBtn}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Need Progress Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {repNeeds.map((n) => {
                    const pct =
                      n.quantityRequested > 0
                        ? Math.min(
                            100,
                            Math.round((n.quantityDelivered / n.quantityRequested) * 100)
                          )
                        : 0;
                    const commitPct =
                      n.quantityRequested > 0
                        ? Math.min(
                            100,
                            Math.round((n.quantityCommitted / n.quantityRequested) * 100)
                          )
                        : 0;
                    const unit = lang === 'id' ? n.unitId : n.unitEn;
                    return (
                      <div
                        key={n.id}
                        className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-slate-900">
                            {lang === 'id' ? n.itemNameId : n.itemNameEn}
                          </p>
                          <span className="text-xs font-mono tabular-nums font-semibold text-slate-700 shrink-0">
                            {commitPct}%
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden flex">
                          <div
                            className="h-full bg-emerald-600"
                            style={{ width: `${pct}%` }}
                          />
                          <div
                            className="h-full bg-amber-500"
                            style={{ width: `${Math.max(0, commitPct - pct)}%` }}
                          />
                        </div>
                        <p className="text-xs text-slate-600 tabular-nums">
                          {dict.deliveredCol}: {n.quantityDelivered} / {n.quantityRequested}{' '}
                          {unit} ({dict.committedCol}: {n.quantityCommitted})
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm Receipt Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleConfirm}
            className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {dict.confirmReceiptBtn}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">
                {confirmTarget.quantityCommitted}{' '}
                {lang === 'id' ? confirmTarget.unitId : confirmTarget.unitEn} ·{' '}
                {lang === 'id' ? confirmTarget.itemNameId : confirmTarget.itemNameEn}
              </p>
              <p>{confirmTarget.orgName}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {dict.attachPhotoNoteLabel}
              </label>
              <input
                type="text"
                value={photoNote}
                onChange={(e) => setPhotoNote(e.target.value)}
                placeholder={
                  lang === 'id'
                    ? 'Contoh: Paket lengkap diterima oleh Koordinator Posko'
                    : 'Example: Full shipment verified at post desk'
                }
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>

            <label className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-100">
              <Camera className="w-4 h-4 text-slate-600" />
              <span>
                {photoFileName ||
                  (lang === 'id'
                    ? 'Lampirkan Foto Serah Terima (Opsional)'
                    : 'Attach Handover Photo (Optional)')}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  setPhotoFileName(e.target.files?.[0]?.name || '')
                }
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                {dict.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{busy ? '...' : dict.confirmReceiptBtn}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Switch to Recovery Modal */}
      {recoveryTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleRecoverySubmit}
            className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl border border-slate-200 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {dict.recoveryModalTitle}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {recoveryTarget.locationName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecoveryTarget(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'housesDamaged', label: dict.housesDamagedLabel },
                { key: 'schoolsDamaged', label: dict.schoolsDamagedLabel },
                { key: 'clinicsDamaged', label: dict.clinicsDamagedLabel },
                { key: 'bridgesDamaged', label: dict.bridgesDamagedLabel },
                { key: 'marketsDamaged', label: dict.marketsDamagedLabel },
                { key: 'livelihoodsLost', label: dict.livelihoodsLostLabel },
              ].map((f) => (
                <div key={f.key}>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={damageForm[f.key as keyof RecoveryDamage] as number}
                    onChange={(e) =>
                      setDamageForm((prev) => ({
                        ...prev,
                        [f.key]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 font-mono tabular-nums font-semibold text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {dict.reportNotesLabel}
              </label>
              <textarea
                rows={2}
                value={damageForm.notes}
                onChange={(e) =>
                  setDamageForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRecoveryTarget(null)}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                {dict.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                {busy ? '...' : dict.saveRecoveryBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
