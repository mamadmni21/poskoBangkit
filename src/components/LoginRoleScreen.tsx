import React from 'react';
import {
  ArrowRight,
  Building2,
  Camera,
  ClipboardCheck,
  Globe,
  LocateFixed,
  ShieldCheck,
  Truck,
  Users,
} from 'lucide-react';
import { t } from '../i18n/translations';
import type { Language, UserRole } from '../types/posko';

interface LoginRoleScreenProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  selectedRole: UserRole;
  onSelectRole: (role: UserRole) => void;
  coordinationArea: string;
  onOpenAreaSelector: () => void;
  onQuickGpsDetect: () => void;
  detectingGps?: boolean;
  onSignInGoogle: () => void;
  onEnterLocalPreview: () => void;
  onExpressReport: () => void;
  isAuthenticating: boolean;
  authError: string | null;
}

const ROLE_ORDER: UserRole[] = [
  'community_reporter',
  'relief_actor',
  'government_coordinator',
  'admin',
];

export const LoginRoleScreen: React.FC<LoginRoleScreenProps> = ({
  lang,
  onChangeLang,
  selectedRole,
  onSelectRole,
  coordinationArea,
  onOpenAreaSelector,
  onQuickGpsDetect,
  detectingGps = false,
  onSignInGoogle,
  onEnterLocalPreview,
  onExpressReport,
  isAuthenticating,
  authError,
}) => {
  const dict = t(lang);
  const activeAreaLabel =
    coordinationArea === 'ALL' ? dict.allIndonesiaLabel : coordinationArea;

  const roleIcon = (role: UserRole) => {
    switch (role) {
      case 'community_reporter':
        return <Users className="w-5 h-5 text-slate-700" />;
      case 'relief_actor':
        return <Truck className="w-5 h-5 text-slate-700" />;
      case 'government_coordinator':
        return <Building2 className="w-5 h-5 text-slate-700" />;
      case 'admin':
        return <ShieldCheck className="w-5 h-5 text-slate-700" />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Minimal 3-Zone Top Bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display">
            {dict.appTitle}
          </span>
          <div className="hidden md:flex items-center gap-4 text-sm text-slate-500">
            <span>{dict.coordinationAreaLabel}: {activeAreaLabel}</span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => onChangeLang('id')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                lang === 'id'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                lang === 'en'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Hero Column */}
        <div className="lg:col-span-5 space-y-6">
          <p className="text-xs font-semibold tracking-wide text-slate-500">
            {dict.appTagline}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
            {dict.loginHeroTitle}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {dict.loginHeroSubtitle}
          </p>

          {/* Indonesia Area & Device GPS Selector */}
          <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  {dict.coordinationAreaLabel}
                </p>
                <p className="text-sm font-bold text-slate-900 truncate mt-0.5">
                  {activeAreaLabel}
                </p>
              </div>
              <Globe className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenAreaSelector}
                className="min-h-[44px] px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{dict.chooseAreaBtn}</span>
              </button>
              <button
                type="button"
                onClick={onQuickGpsDetect}
                disabled={detectingGps}
                className="min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {detectingGps ? dict.detectingGps : dict.gpsQuickBtn}
                </span>
              </button>
            </div>
          </div>

          <div className="pt-1 space-y-3">
            <button
              type="button"
              onClick={onExpressReport}
              className="w-full min-h-[48px] px-5 py-3 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>{dict.expressReportSandboxBtn}</span>
            </button>

            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={isAuthenticating}
              className="w-full min-h-[48px] px-5 py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4 shrink-0" />
              <span>
                {isAuthenticating ? '...' : dict.signInWithGoogle}
              </span>
            </button>

            <button
              type="button"
              onClick={onEnterLocalPreview}
              className="w-full min-h-[48px] px-5 py-3 bg-white hover:bg-slate-100 text-slate-900 border border-slate-200 text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{dict.exploreOfflineSandbox}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>

          {authError && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
              {authError}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 grid grid-cols-3 gap-4 text-left">
            <div>
              <p className="text-xl font-bold text-slate-900 tabular-nums">395</p>
              <p className="text-xs text-slate-500">{dict.kpiAffected}</p>
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900 tabular-nums">3</p>
              <p className="text-xs text-slate-500">{dict.kpiLocations}</p>
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900 tabular-nums">7</p>
              <p className="text-xs text-slate-500">{dict.filterOrg}</p>
            </div>
          </div>
        </div>

        {/* Right Role Selection Grid */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {dict.selectDemoPersona}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {dict.regencyScenarioTitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {ROLE_ORDER.map((role) => {
              const active = selectedRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => onSelectRole(role)}
                  className={`text-left p-4 rounded-xl border transition-colors min-h-[120px] flex flex-col justify-between cursor-pointer ${
                    active
                      ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    {roleIcon(role)}
                    <span className="text-xs font-medium text-slate-500">
                      {active ? 'Dipilih / Selected' : ''}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {dict.roles[role]}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {dict.roleDescriptions[role]}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
};
