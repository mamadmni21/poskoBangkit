import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { t } from '../i18n/translations';
import type {
  Language,
  Organization,
  OrgType,
  UserProfile,
  UserRole,
} from '../types/posko';

interface AdminViewProps {
  lang: Language;
  coordinationArea?: string;
  isCloudMode: boolean;
  organizations: Organization[];
  onResetDemoData: () => Promise<void>;
  onCreateOrganization: (
    name: string,
    type: OrgType,
    contact: string,
    area: string
  ) => Promise<void>;
  onLoadUsers: () => Promise<UserProfile[]>;
  onUpdateUserRole: (uid: string, role: UserRole) => Promise<void>;
}

export const AdminView: React.FC<AdminViewProps> = ({
  lang,
  coordinationArea = 'ALL',
  isCloudMode,
  organizations,
  onResetDemoData,
  onCreateOrganization,
  onLoadUsers,
  onUpdateUserRole,
}) => {
  const dict = t(lang);

  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState<OrgType>('ngo');
  const [orgContact, setOrgContact] = useState('');
  const [orgArea, setOrgArea] = useState(
    coordinationArea !== 'ALL' ? coordinationArea : 'Seluruh Indonesia'
  );
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isCloudMode) {
      onLoadUsers()
        .then(setUsers)
        .catch(() => setUsers([]));
    }
  }, [isCloudMode, onLoadUsers]);

  const handleReset = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onResetDemoData();
      setNotice(
        lang === 'id'
          ? 'Data skenario demo 3 Posko & 7 Organisasi berhasil dimuat ulang.'
          : '3-Post & 7-Organization demo scenario data reloaded.'
      );
      setTimeout(() => setNotice(null), 4000);
    } finally {
      setBusy(false);
    }
  };

  const handleAddOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim() || busy) return;
    setBusy(true);
    try {
      await onCreateOrganization(orgName, orgType, orgContact, orgArea);
      setOrgName('');
      setOrgContact('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {dict.adminTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{dict.adminSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={busy}
          className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
          <span>{dict.resetDemoBtn}</span>
        </button>
      </div>

      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Organization */}
        <form
          onSubmit={handleAddOrg}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            {dict.addOrgBtn}
          </h2>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {dict.selectOrgLabel}
            </label>
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Tipe / Type
            </label>
            <select
              value={orgType}
              onChange={(e) => setOrgType(e.target.value as OrgType)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
            >
              {Object.entries(dict.orgTypes).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Kontak / Contact
            </label>
            <input
              type="text"
              required
              value={orgContact}
              onChange={(e) => setOrgContact(e.target.value)}
              placeholder="0812-xxxx / email"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Wilayah Operasi / Area
            </label>
            <input
              type="text"
              required
              value={orgArea}
              onChange={(e) => setOrgArea(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{dict.addOrgBtn}</span>
          </button>
        </form>

        {/* Registered Users & Orgs */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-slate-700" />
              <h2 className="text-base font-semibold text-slate-900">
                {lang === 'id' ? 'Manajemen Peran Pengguna' : 'User Role Management'}
              </h2>
            </div>
            {!isCloudMode ? (
              <p className="text-xs text-slate-500">{dict.demoModeBanner}</p>
            ) : users.length === 0 ? (
              <p className="text-xs text-slate-500">{dict.emptyState}</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {users.map((u) => (
                  <div
                    key={u.uid}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {u.displayName}
                      </p>
                      <p className="text-xs text-slate-500 font-mono">{u.uid}</p>
                    </div>
                    <select
                      value={u.role}
                      onChange={(e) =>
                        onUpdateUserRole(u.uid, e.target.value as UserRole)
                      }
                      className="min-h-[40px] px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      {Object.entries(dict.roles).map(([rk, label]) => (
                        <option key={rk} value={rk}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              {dict.orgDirectoryTitle} ({organizations.length})
            </h2>
            <div className="divide-y divide-slate-100">
              {organizations.map((o) => (
                <div key={o.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">{o.name}</span>
                  <span className="text-slate-500">{dict.orgTypes[o.type]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
