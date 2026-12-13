import React, { useMemo, useState } from 'react';
import { Building2, CheckCircle2, Clock, Truck } from 'lucide-react';
import { t } from '../i18n/translations';
import type {
  AidCommitment,
  AuditLogEntry,
  CommitmentStatus,
  Language,
  Organization,
} from '../types/posko';

interface WhoDoesWhatViewProps {
  lang: Language;
  commitments: AidCommitment[];
  organizations: Organization[];
  auditLogs: AuditLogEntry[];
}

export const WhoDoesWhatView: React.FC<WhoDoesWhatViewProps> = ({
  lang,
  commitments,
  organizations,
  auditLogs,
}) => {
  const dict = t(lang);
  const [statusFilter, setStatusFilter] = useState<CommitmentStatus | 'all'>('all');
  const [orgFilter, setOrgFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    return commitments.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (orgFilter !== 'all' && c.orgId !== orgFilter) return false;
      return true;
    });
  }, [commitments, statusFilter, orgFilter]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          {dict.whoTitle}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{dict.whoSubtitle}</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
          {(['all', 'committed', 'dispatched', 'delivered', 'confirmed'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? dict.filterAll : dict.commitmentStatuses[st]}
              </button>
            )
          )}
        </div>

        <select
          value={orgFilter}
          onChange={(e) => setOrgFilter(e.target.value)}
          className="min-h-[42px] px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-900"
        >
          <option value="all">{dict.filterAll} ({dict.filterOrg})</option>
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </div>

      {/* Commitments Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">{dict.selectOrgLabel}</th>
                <th className="py-3 px-4">{dict.poskoNameLabel}</th>
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4 text-right">{dict.quantityCommitLabel}</th>
                <th className="py-3 px-4">{dict.expectedDateLabel}</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 text-sm">
                    {dict.emptyState}
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const statusColor =
                    c.status === 'confirmed'
                      ? 'text-emerald-700'
                      : c.status === 'delivered'
                      ? 'text-sky-700'
                      : c.status === 'dispatched'
                      ? 'text-amber-700'
                      : 'text-slate-700';

                  return (
                    <tr key={c.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">{c.orgName}</p>
                        <p className="text-xs text-slate-500">{dict.orgTypes[c.orgType]}</p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-800">{c.locationName}</td>
                      <td className="py-3.5 px-4 text-slate-900">
                        {lang === 'id' ? c.itemNameId : c.itemNameEn}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {c.quantityCommitted} {lang === 'id' ? c.unitId : c.unitEn}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600">
                        {c.expectedDate}
                      </td>
                      <td className={`py-3.5 px-4 text-xs font-semibold ${statusColor}`}>
                        <span className="inline-flex items-center gap-1.5">
                          {c.status === 'confirmed' ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Truck className="w-4 h-4" />
                          )}
                          {dict.commitmentStatuses[c.status]}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Organization Directory & Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">
              {dict.orgDirectoryTitle} ({organizations.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {organizations.map((org) => (
              <div key={org.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{org.name}</p>
                  <p className="text-xs text-slate-500">
                    {dict.orgTypes[org.type]} · {org.areaOfOperation}
                  </p>
                </div>
                <p className="text-xs text-slate-600 font-mono">{org.contact}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">
              {dict.auditTrailTitle}
            </h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-2.5 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">{log.actorName}</p>
                <p className="mt-0.5 leading-relaxed">
                  {lang === 'id' ? log.summaryId : log.summaryEn}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
