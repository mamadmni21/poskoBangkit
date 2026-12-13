import React, { useState } from 'react';
import { Globe, LocateFixed, MapPin, X } from 'lucide-react';
import {
  detectDeviceAreaAndLocation,
  findProvinceForRegency,
  INDONESIA_PROVINCES,
} from '../data/indonesiaRegions';
import { t } from '../i18n/translations';
import type { Language } from '../types/posko';

interface AreaSelectorModalProps {
  lang: Language;
  isOpen: boolean;
  currentArea: string; // 'ALL' or regency/city name
  onSelectArea: (area: string) => void;
  onClose: () => void;
}

export const AreaSelectorModal: React.FC<AreaSelectorModalProps> = ({
  lang,
  isOpen,
  currentArea,
  onSelectArea,
  onClose,
}) => {
  const dict = t(lang);

  const initialProv =
    currentArea !== 'ALL'
      ? findProvinceForRegency(currentArea) || INDONESIA_PROVINCES[13].province
      : INDONESIA_PROVINCES[13].province; // Jawa Tengah default

  const isPresetRegency =
    currentArea === 'ALL' ||
    INDONESIA_PROVINCES.some((p) =>
      p.regencies.some((r) => r.name.toLowerCase() === currentArea.toLowerCase())
    );

  const [selectedProvince, setSelectedProvince] = useState<string>(initialProv);
  const [selectedRegency, setSelectedRegency] = useState<string>(
    currentArea !== 'ALL' && isPresetRegency ? currentArea : 'Kabupaten Demak'
  );
  const [customMode, setCustomMode] = useState<boolean>(
    currentArea !== 'ALL' && !isPresetRegency
  );
  const [customRegency, setCustomRegency] = useState<string>(
    currentArea !== 'ALL' && !isPresetRegency ? currentArea : ''
  );
  const [detecting, setDetecting] = useState(false);
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const provinceObj =
    INDONESIA_PROVINCES.find((p) => p.province === selectedProvince) ||
    INDONESIA_PROVINCES[0];

  const handleProvinceChange = (nextProv: string) => {
    setSelectedProvince(nextProv);
    const obj = INDONESIA_PROVINCES.find((p) => p.province === nextProv);
    if (obj && obj.regencies[0]) {
      setSelectedRegency(obj.regencies[0].name);
      setCustomMode(false);
    }
  };

  const handleDetectGps = async () => {
    setDetecting(true);
    setGpsMessage(dict.detectingGps);
    try {
      const res = await detectDeviceAreaAndLocation();
      setSelectedProvince(res.province);
      setSelectedRegency(res.regency);
      const inList = INDONESIA_PROVINCES.some((p) =>
        p.regencies.some((r) => r.name.toLowerCase() === res.regency.toLowerCase())
      );
      if (!inList) {
        setCustomMode(true);
        setCustomRegency(res.regency);
      } else {
        setCustomMode(false);
      }
      setGpsMessage(
        `${dict.gpsDetectedPrefix}: ${res.regency}, ${res.province} (${res.lat.toFixed(4)}, ${res.lng.toFixed(4)})`
      );
      onSelectArea(res.regency);
      setTimeout(() => onClose(), 700);
    } catch {
      setGpsMessage(dict.gpsUnavailable);
    } finally {
      setDetecting(false);
    }
  };

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const target = customMode ? customRegency.trim() : selectedRegency;
    if (target.length >= 2) {
      onSelectArea(target);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl border border-slate-200 p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {dict.areaSelectorTitle}
            </h2>
            <p className="text-xs text-slate-600 mt-1">{dict.areaSelectorDesc}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label={dict.closeBtn}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Actions: GPS & Nationwide */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDetectGps}
            disabled={detecting}
            className="min-h-[46px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <LocateFixed className="w-4 h-4 shrink-0" />
            <span>{detecting ? dict.detectingGps : dict.detectGpsBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectArea('ALL');
              onClose();
            }}
            className={`min-h-[46px] px-4 py-2.5 text-xs font-semibold rounded-xl border flex items-center justify-center gap-2 cursor-pointer ${
              currentArea === 'ALL'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-900'
            }`}
          >
            <Globe className="w-4 h-4 shrink-0" />
            <span>{dict.allIndonesiaLabel}</span>
          </button>
        </div>

        {gpsMessage && (
          <p className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
            {gpsMessage}
          </p>
        )}

        {/* Province & Regency Picker (38 Provinces) */}
        <form onSubmit={handleApply} className="space-y-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {dict.provinceLabel} (38)
            </label>
            <select
              value={selectedProvince}
              onChange={(e) => handleProvinceChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            >
              {INDONESIA_PROVINCES.map((p) => (
                <option key={p.province} value={p.province}>
                  {p.province}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {dict.regencyLabel}
            </label>
            <select
              value={customMode ? '__custom__' : selectedRegency}
              onChange={(e) => {
                if (e.target.value === '__custom__') {
                  setCustomMode(true);
                } else {
                  setCustomMode(false);
                  setSelectedRegency(e.target.value);
                }
              }}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            >
              {provinceObj.regencies.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
              <option value="__custom__">+ {dict.customOptionLabel}</option>
            </select>
          </div>

          {customMode && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {dict.customRegencyLabel}
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={customRegency}
                onChange={(e) => setCustomRegency(e.target.value)}
                placeholder="Contoh: Kabupaten Garut / Kota Ambon"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              {dict.cancelBtn}
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <MapPin className="w-4 h-4" />
              <span>{dict.applyAreaBtn}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
