import React, { useState } from 'react';
import {
  Calculator,
  Camera,
  Check,
  LocateFixed,
  Minus,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import {
  buildRecoveryNeedsFromDamage,
  EMERGENCY_NEED_TEMPLATES,
} from '../data/catalog';
import {
  detectDeviceAreaAndLocation,
  findCoordsForRegency,
  findNearestRegion,
  findProvinceForRegency,
  INDONESIA_PROVINCES,
  projectLatLngToMapXY,
} from '../data/indonesiaRegions';
import { t } from '../i18n/translations';
import type {
  DisasterPhase,
  DisasterReport,
  DisasterType,
  HeadcountBreakdown,
  Language,
  NeedCategory,
  PoskoLocation,
  RecoveryDamage,
  UrgencyLevel,
  UserRole,
  VulnerableGroup,
} from '../types/posko';
import type { SubmitReportPayload } from '../services/poskoService';
import { compressImageToDataUrl } from '../utils/imageCompress';
import { DemakMap } from './DemakMap';

interface ReportFormViewProps {
  lang: Language;
  activeRole: UserRole;
  coordinationArea: string;
  defaultReporterName: string;
  locations: PoskoLocation[];
  reports: DisasterReport[];
  onSubmitReport: (payload: SubmitReportPayload) => Promise<void>;
  onSuccessRedirect: () => void;
}

interface NeedDraftItem {
  selected: boolean;
  category: NeedCategory;
  itemKey: string;
  itemNameId: string;
  itemNameEn: string;
  unitId: string;
  unitEn: string;
  quantityRequested: number;
  urgency: UrgencyLevel;
  vulnerableGroup: VulnerableGroup;
}

const DISASTER_TYPES: DisasterType[] = [
  'flood',
  'tidal_flood',
  'storm',
  'landslide',
  'fire',
  'other',
];

export const ReportFormView: React.FC<ReportFormViewProps> = ({
  lang,
  activeRole,
  coordinationArea,
  defaultReporterName,
  locations,
  reports,
  onSubmitReport,
  onSuccessRedirect,
}) => {
  const dict = t(lang);

  const initialRegency =
    coordinationArea && coordinationArea !== 'ALL'
      ? coordinationArea
      : 'Kabupaten Demak';
  const initialProvince =
    findProvinceForRegency(initialRegency) || 'Jawa Tengah';
  const initialCoords = findCoordsForRegency(initialRegency) || {
    lat: -6.9125,
    lng: 110.56,
  };
  const initialInPreset = INDONESIA_PROVINCES.some((p) =>
    p.regencies.some((r) => r.name.toLowerCase() === initialRegency.toLowerCase())
  );
  const initialProvinceObj =
    INDONESIA_PROVINCES.find((p) => p.province === initialProvince) ||
    INDONESIA_PROVINCES[13];
  const initialRegObj = initialProvinceObj.regencies.find(
    (r) => r.name.toLowerCase() === initialRegency.toLowerCase()
  );

  const [selectedExistingLocId, setSelectedExistingLocId] = useState<string>('new');
  const [newLocationName, setNewLocationName] = useState(
    lang === 'id' ? 'Posko Warga Terdekat' : 'Nearby Citizen Post'
  );
  const [province, setProvince] = useState<string>(initialProvince);
  const [regency, setRegency] = useState<string>(initialRegency);
  const [customRegencyMode, setCustomRegencyMode] = useState<boolean>(!initialInPreset);
  const [district, setDistrict] = useState<string>(
    initialRegObj?.sampleDistricts?.[0] ||
      initialRegency.replace(/^(Kota|Kabupaten)\s+/i, '')
  );
  const [latLng, setLatLng] = useState<{ lat: number; lng: number }>(initialCoords);
  const [pinCoords, setPinCoords] = useState<{ x: number; y: number }>(() =>
    projectLatLngToMapXY(initialCoords.lat, initialCoords.lng)
  );
  const [phase, setPhase] = useState<DisasterPhase>('emergency');
  const [disasterType, setDisasterType] = useState<DisasterType>('flood');
  const [reporterName, setReporterName] = useState(
    defaultReporterName || 'Warga / Koordinator Lapangan'
  );
  const [notes, setNotes] = useState('');

  // Photo Impact Proof state
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [photoSizeKb, setPhotoSizeKb] = useState<number>(0);
  const [photoCaption, setPhotoCaption] = useState<string>('');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);

  const [totalEvacuees, setTotalEvacuees] = useState<number>(100);
  const [headcount, setHeadcount] = useState<HeadcountBreakdown>({
    children: 24,
    infants: 5,
    women: 36,
    pregnant: 3,
    nursing: 4,
    elderly: 12,
    disabled: 2,
  });

  const [damage, setDamage] = useState<RecoveryDamage>({
    housesDamaged: 34,
    schoolsDamaged: 1,
    clinicsDamaged: 1,
    bridgesDamaged: 0,
    marketsDamaged: 0,
    livelihoodsLost: 60,
    notes: '',
  });

  const buildInitialNeeds = (
    tot: number,
    hc: HeadcountBreakdown
  ): NeedDraftItem[] =>
    EMERGENCY_NEED_TEMPLATES.map((tpl) => {
      const qty = tpl.calcQuantity(tot, hc);
      return {
        selected: qty > 0,
        category: tpl.category,
        itemKey: tpl.itemKey,
        itemNameId: tpl.itemNameId,
        itemNameEn: tpl.itemNameEn,
        unitId: tpl.unitId,
        unitEn: tpl.unitEn,
        quantityRequested: Math.max(1, qty),
        urgency: tpl.defaultUrgency,
        vulnerableGroup: tpl.vulnerableGroup,
      };
    });

  const [needDrafts, setNeedDrafts] = useState<NeedDraftItem[]>(() =>
    buildInitialNeeds(100, {
      children: 24,
      infants: 5,
      women: 36,
      pregnant: 3,
      nursing: 4,
      elderly: 12,
      disabled: 2,
    })
  );

  const [submitting, setSubmitting] = useState(false);

  const recalculateFromHeadcount = (
    overrideTotal?: number,
    overrideHc?: HeadcountBreakdown
  ) => {
    const tVal = overrideTotal ?? totalEvacuees;
    const hVal = overrideHc ?? headcount;
    setNeedDrafts((prev) =>
      prev.map((item) => {
        const tpl = EMERGENCY_NEED_TEMPLATES.find((x) => x.itemKey === item.itemKey);
        if (!tpl) return item;
        const qty = tpl.calcQuantity(tVal, hVal);
        return {
          ...item,
          selected: qty > 0,
          quantityRequested: Math.max(1, qty),
        };
      })
    );
  };

  const applyQuickScale = (preset: 'small' | 'medium' | 'large') => {
    const presets: Record<
      'small' | 'medium' | 'large',
      { total: number; hc: HeadcountBreakdown }
    > = {
      small: {
        total: 35,
        hc: {
          children: 8,
          infants: 2,
          women: 12,
          pregnant: 1,
          nursing: 2,
          elderly: 5,
          disabled: 1,
        },
      },
      medium: {
        total: 100,
        hc: {
          children: 24,
          infants: 5,
          women: 36,
          pregnant: 3,
          nursing: 4,
          elderly: 12,
          disabled: 2,
        },
      },
      large: {
        total: 180,
        hc: {
          children: 42,
          infants: 9,
          women: 65,
          pregnant: 6,
          nursing: 8,
          elderly: 23,
          disabled: 5,
        },
      },
    };
    const chosen = presets[preset];
    setTotalEvacuees(chosen.total);
    setHeadcount(chosen.hc);
    recalculateFromHeadcount(chosen.total, chosen.hc);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    try {
      const res = await compressImageToDataUrl(file);
      setPhotoDataUrl(res.dataUrl);
      setPhotoSizeKb(res.sizeKb);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    }
  };

  const currentProvinceObj =
    INDONESIA_PROVINCES.find((p) => p.province === province) ||
    INDONESIA_PROVINCES[0];
  const currentRegencyObj = currentProvinceObj.regencies.find(
    (r) => r.name.toLowerCase() === regency.toLowerCase()
  );

  const handleProvinceSelect = (nextProv: string) => {
    setProvince(nextProv);
    const pObj = INDONESIA_PROVINCES.find((p) => p.province === nextProv);
    if (pObj && pObj.regencies[0]) {
      const firstReg = pObj.regencies[0];
      setCustomRegencyMode(false);
      setRegency(firstReg.name);
      setDistrict(
        firstReg.sampleDistricts?.[0] ||
          firstReg.name.replace(/^(Kota|Kabupaten)\s+/i, '')
      );
      setLatLng({ lat: firstReg.lat, lng: firstReg.lng });
      setPinCoords(projectLatLngToMapXY(firstReg.lat, firstReg.lng));
    }
  };

  const handleRegencySelect = (nextVal: string) => {
    if (nextVal === '__custom__') {
      setCustomRegencyMode(true);
      setRegency('');
      return;
    }
    setCustomRegencyMode(false);
    setRegency(nextVal);
    const found = currentProvinceObj.regencies.find((r) => r.name === nextVal);
    if (found) {
      setDistrict(
        found.sampleDistricts?.[0] ||
          found.name.replace(/^(Kota|Kabupaten)\s+/i, '')
      );
      setLatLng({ lat: found.lat, lng: found.lng });
      setPinCoords(projectLatLngToMapXY(found.lat, found.lng));
    }
  };

  const handleDetectGps = async () => {
    setDetectingGps(true);
    setGpsStatus(dict.detectingGps);
    try {
      const res = await detectDeviceAreaAndLocation();
      setSelectedExistingLocId('new');
      setProvince(res.province);
      setRegency(res.regency);
      const isPreset = INDONESIA_PROVINCES.some((p) =>
        p.regencies.some((r) => r.name.toLowerCase() === res.regency.toLowerCase())
      );
      setCustomRegencyMode(!isPreset);
      setDistrict(res.district);
      setLatLng({ lat: res.lat, lng: res.lng });
      setPinCoords(projectLatLngToMapXY(res.lat, res.lng));
      setGpsStatus(
        `${dict.gpsDetectedPrefix}: ${res.district}, ${res.regency} (${res.lat.toFixed(4)}, ${res.lng.toFixed(4)})`
      );
    } catch {
      setGpsStatus(dict.gpsUnavailable);
    } finally {
      setDetectingGps(false);
    }
  };

  const handleMapLatLngPick = (pickedLat: number, pickedLng: number) => {
    setLatLng({ lat: pickedLat, lng: pickedLng });
    const nearest = findNearestRegion(pickedLat, pickedLng);
    setProvince(nearest.province);
    setRegency(nearest.regency);
    setCustomRegencyMode(false);
    setDistrict(nearest.districtHint);
    setGpsStatus(
      `${nearest.regency}, ${nearest.province} (${pickedLat.toFixed(3)}, ${pickedLng.toFixed(3)})`
    );
  };

  const adjustHeadcount = (key: keyof HeadcountBreakdown | 'total', delta: number) => {
    if (key === 'total') {
      setTotalEvacuees((v) => Math.max(0, v + delta));
    } else {
      setHeadcount((prev) => ({
        ...prev,
        [key]: Math.max(0, prev[key] + delta),
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const existingLoc = locations.find((l) => l.id === selectedExistingLocId);
      const needsInput =
        phase === 'emergency'
          ? needDrafts
              .filter((n) => n.selected && n.quantityRequested > 0)
              .map(({ selected: _s, ...rest }) => rest)
          : buildRecoveryNeedsFromDamage(
              'tmp',
              existingLoc?.id || 'tmp',
              existingLoc?.name || newLocationName,
              existingLoc?.district || district,
              damage,
              'tmp',
              false
            ).map((n) => ({
              category: n.category,
              itemKey: n.itemKey,
              itemNameId: n.itemNameId,
              itemNameEn: n.itemNameEn,
              unitId: n.unitId,
              unitEn: n.unitEn,
              quantityRequested: n.quantityRequested,
              urgency: n.urgency,
              vulnerableGroup: n.vulnerableGroup,
            }));

      await onSubmitReport({
        existingLocation: existingLoc,
        newLocationName: existingLoc ? existingLoc.name : newLocationName,
        regency: existingLoc ? existingLoc.regency : regency || province,
        district: existingLoc ? existingLoc.district : district,
        lat: existingLoc ? existingLoc.lat : latLng.lat,
        lng: existingLoc ? existingLoc.lng : latLng.lng,
        mapX: existingLoc ? existingLoc.mapX : pinCoords.x,
        mapY: existingLoc ? existingLoc.mapY : pinCoords.y,
        phase,
        disasterType,
        photoDataUrl: photoDataUrl || undefined,
        photoCaption: photoCaption || undefined,
        reporterName,
        totalEvacuees,
        headcount,
        recoveryDamage:
          phase === 'recovery'
            ? damage
            : {
                housesDamaged: 0,
                schoolsDamaged: 0,
                clinicsDamaged: 0,
                bridgesDamaged: 0,
                marketsDamaged: 0,
                livelihoodsLost: 0,
                notes: '',
              },
        notes,
        autoVerify:
          activeRole === 'government_coordinator' || activeRole === 'admin',
        needsInput,
      });
      onSuccessRedirect();
    } finally {
      setSubmitting(false);
    }
  };

  const stepperRow = (
    label: string,
    value: number,
    onChange: (val: number) => void,
    onStep: (delta: number) => void
  ) => (
    <div className="flex items-center justify-between gap-3 py-2.5 border-b border-slate-100 last:border-b-0">
      <span className="text-sm font-medium text-slate-800">{label}</span>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onStep(-5)}
          className="min-h-[44px] min-w-[44px] px-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
        >
          -5
        </button>
        <button
          type="button"
          onClick={() => onStep(-1)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-lg cursor-pointer"
          aria-label={`Kurangi ${label}`}
        >
          <Minus className="w-4 h-4" />
        </button>
        <input
          type="number"
          min={0}
          value={value}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
          className="w-16 min-h-[44px] text-center font-mono tabular-nums font-bold text-slate-900 bg-white border border-slate-200 rounded-lg"
        />
        <button
          type="button"
          onClick={() => onStep(1)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-lg cursor-pointer"
          aria-label={`Tambah ${label}`}
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onStep(5)}
          className="min-h-[44px] min-w-[44px] px-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
        >
          +5
        </button>
      </div>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          {dict.reportFormTitle}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{dict.reportFormSubtitle}</p>
      </div>

      {/* Step 1: Photo Proof, Incident Type & Nearest Location */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">{dict.step1Title}</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setPhase('emergency')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                phase === 'emergency'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              {dict.phases.emergency}
            </button>
            <button
              type="button"
              onClick={() => setPhase('recovery')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                phase === 'recovery'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              {dict.phases.recovery}
            </button>
          </div>
        </div>

        {/* Camera / Photo Impact Proof Box */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {dict.photoProofTitle}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{dict.photoUploadHint}</p>
            </div>
            {photoDataUrl && (
              <span className="text-xs font-mono text-emerald-700 font-semibold">
                {photoSizeKb} KB
              </span>
            )}
          </div>

          {!photoDataUrl ? (
            <label className="min-h-[88px] border-2 border-dashed border-slate-300 hover:border-slate-900 bg-white rounded-xl p-4 flex flex-col sm:flex-row items-center justify-center gap-3 cursor-pointer transition-colors">
              <Camera className="w-6 h-6 text-slate-700 shrink-0" />
              <span className="text-sm font-semibold text-slate-900 text-center">
                {dict.photoUploadPrompt}
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
          ) : (
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900/5 max-h-72 flex items-center justify-center">
                <img
                  src={photoDataUrl}
                  alt={photoCaption || dict.photoProofBadge}
                  className="max-h-72 w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoDataUrl('');
                    setPhotoSizeKb(0);
                    setPhotoCaption('');
                  }}
                  className="absolute top-3 right-3 min-h-[40px] px-3 py-1.5 bg-white/95 hover:bg-white text-red-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{dict.removePhotoBtn}</span>
                </button>
              </div>
              <input
                type="text"
                maxLength={240}
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                placeholder={dict.photoCaptionLabel}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900"
              />
            </div>
          )}
          {photoError && (
            <p className="text-xs text-red-600 font-medium">{photoError}</p>
          )}
        </div>

        {/* Nearby Incident Type Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-600">
            {dict.disasterTypeLabel}
          </label>
          <div className="flex flex-wrap gap-2">
            {DISASTER_TYPES.map((dt) => (
              <button
                key={dt}
                type="button"
                onClick={() => setDisasterType(dt)}
                className={`min-h-[42px] px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                  disasterType === dt
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {dict.disasterTypes[dt]}
              </button>
            ))}
          </div>
        </div>

        {/* GPS Locate + Location Inputs */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDetectGps}
            disabled={detectingGps}
            className="min-h-[44px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-xl flex items-center gap-2 cursor-pointer"
          >
            <LocateFixed className="w-4 h-4" />
            <span>{detectingGps ? dict.detectingGps : dict.detectGpsBtn}</span>
          </button>
          {gpsStatus && (
            <span className="text-xs font-mono text-slate-600">{gpsStatus}</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {dict.poskoNameLabel}
            </label>
            <select
              value={selectedExistingLocId}
              onChange={(e) => setSelectedExistingLocId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            >
              <option value="new">
                + {lang === 'id' ? 'Buat Titik Posko / Lokasi Baru' : 'New Location Pin'}
              </option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.district}, {loc.regency})
                </option>
              ))}
            </select>
          </div>

          {selectedExistingLocId === 'new' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {dict.poskoNameLabel}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newLocationName}
                  onChange={(e) => setNewLocationName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {dict.provinceLabel}
                </label>
                <select
                  value={province}
                  onChange={(e) => handleProvinceSelect(e.target.value)}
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
                  value={customRegencyMode ? '__custom__' : regency}
                  onChange={(e) => handleRegencySelect(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                >
                  {currentProvinceObj.regencies.map((r) => (
                    <option key={r.name} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                  <option value="__custom__">+ {dict.customOptionLabel}</option>
                </select>
                {customRegencyMode && (
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={regency}
                    onChange={(e) => setRegency(e.target.value)}
                    placeholder="Contoh: Kabupaten Cianjur"
                    className="mt-2 w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {dict.districtLabel}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  list="district-suggestions"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Contoh: Cugenang / Sayung"
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900"
                />
                <datalist id="district-suggestions">
                  {(currentRegencyObj?.sampleDistricts || []).map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {dict.roles.community_reporter}
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900"
            />
          </div>
        </div>

        {selectedExistingLocId === 'new' && (
          <DemakMap
            lang={lang}
            reports={reports}
            needs={[]}
            locations={locations}
            activeArea={regency || 'ALL'}
            interactivePinMode
            pinCoords={pinCoords}
            onPinChange={setPinCoords}
            onLatLngPick={handleMapLatLngPick}
          />
        )}
      </section>

      {/* Step 2: Headcount OR Recovery Damage */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            {phase === 'emergency' ? dict.step2Title : dict.recoveryModalTitle}
          </h2>
          {phase === 'emergency' && (
            <button
              type="button"
              onClick={() => recalculateFromHeadcount()}
              className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-2 cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
              <span>{dict.recalculateBtn}</span>
            </button>
          )}
        </div>

        {phase === 'emergency' && (
          <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-slate-100">
            <span className="text-xs font-medium text-slate-500 mr-1">
              {dict.quickScaleLabel}:
            </span>
            <button
              type="button"
              onClick={() => applyQuickScale('small')}
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer"
            >
              {dict.quickScaleSmall}
            </button>
            <button
              type="button"
              onClick={() => applyQuickScale('medium')}
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer"
            >
              {dict.quickScaleMedium}
            </button>
            <button
              type="button"
              onClick={() => applyQuickScale('large')}
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer"
            >
              {dict.quickScaleLarge}
            </button>
          </div>
        )}

        {phase === 'emergency' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
            <div>
              {stepperRow(
                dict.totalEvacueesLabel,
                totalEvacuees,
                setTotalEvacuees,
                (d) => adjustHeadcount('total', d)
              )}
              {stepperRow(
                dict.childrenLabel,
                headcount.children,
                (v) => setHeadcount((p) => ({ ...p, children: v })),
                (d) => adjustHeadcount('children', d)
              )}
              {stepperRow(
                dict.infantsLabel,
                headcount.infants,
                (v) => setHeadcount((p) => ({ ...p, infants: v })),
                (d) => adjustHeadcount('infants', d)
              )}
              {stepperRow(
                dict.womenLabel,
                headcount.women,
                (v) => setHeadcount((p) => ({ ...p, women: v })),
                (d) => adjustHeadcount('women', d)
              )}
            </div>
            <div>
              {stepperRow(
                dict.pregnantLabel,
                headcount.pregnant,
                (v) => setHeadcount((p) => ({ ...p, pregnant: v })),
                (d) => adjustHeadcount('pregnant', d)
              )}
              {stepperRow(
                dict.nursingLabel,
                headcount.nursing,
                (v) => setHeadcount((p) => ({ ...p, nursing: v })),
                (d) => adjustHeadcount('nursing', d)
              )}
              {stepperRow(
                dict.elderlyLabel,
                headcount.elderly,
                (v) => setHeadcount((p) => ({ ...p, elderly: v })),
                (d) => adjustHeadcount('elderly', d)
              )}
              {stepperRow(
                dict.disabledLabel,
                headcount.disabled,
                (v) => setHeadcount((p) => ({ ...p, disabled: v })),
                (d) => adjustHeadcount('disabled', d)
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { key: 'housesDamaged', label: dict.housesDamagedLabel },
              { key: 'schoolsDamaged', label: dict.schoolsDamagedLabel },
              { key: 'clinicsDamaged', label: dict.clinicsDamagedLabel },
              { key: 'bridgesDamaged', label: dict.bridgesDamagedLabel },
              { key: 'marketsDamaged', label: dict.marketsDamagedLabel },
              { key: 'livelihoodsLost', label: dict.livelihoodsLostLabel },
            ].map((field) => (
              <div key={field.key}>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {field.label}
                </label>
                <input
                  type="number"
                  min={0}
                  value={damage[field.key as keyof RecoveryDamage] as number}
                  onChange={(e) =>
                    setDamage((prev) => ({
                      ...prev,
                      [field.key]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full min-h-[44px] px-3 py-2 font-mono tabular-nums font-semibold bg-white border border-slate-200 rounded-xl text-slate-900"
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Step 3: Needs Checklist */}
      {phase === 'emergency' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">{dict.step3Title}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {needDrafts.map((item, idx) => (
              <div
                key={item.itemKey}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  item.selected
                    ? 'border-slate-900 bg-slate-50/70'
                    : 'border-slate-200 bg-white opacity-70'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setNeedDrafts((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, selected: !x.selected } : x
                      )
                    )
                  }
                  className="flex items-center gap-3 text-left min-h-[44px] flex-1 cursor-pointer"
                >
                  <span
                    className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                      item.selected
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {item.selected && <Check className="w-4 h-4" />}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {lang === 'id' ? item.itemNameId : item.itemNameEn}
                    </p>
                    <p className="text-xs text-slate-500">
                      {dict.categories[item.category]} · {dict.vulnerableGroups[item.vulnerableGroup]}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    min={1}
                    disabled={!item.selected}
                    value={item.quantityRequested}
                    onChange={(e) =>
                      setNeedDrafts((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                quantityRequested: Math.max(
                                  1,
                                  Number(e.target.value) || 1
                                ),
                              }
                            : x
                        )
                      )
                    }
                    className="w-20 min-h-[44px] px-2 text-right font-mono tabular-nums font-bold text-sm bg-white border border-slate-200 rounded-lg"
                  />
                  <span className="text-xs text-slate-500 w-12">
                    {lang === 'id' ? item.unitId : item.unitEn}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Notes & Submit */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {dict.reportNotesLabel}
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              lang === 'id'
                ? 'Contoh: Akses jalan tergenang 70cm, butuh perahu karet & kontak 0812-xxxx'
                : 'Example: Access road flooded 70cm, contact post coordinator at 0812-xxxx'
            }
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>{submitting ? '...' : dict.submitReportBtn}</span>
        </button>
      </section>
    </form>
  );
};
