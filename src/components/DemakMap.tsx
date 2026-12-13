import React from 'react';
import { t } from '../i18n/translations';
import type { DisasterReport, Language, NeedItem } from '../types/posko';

interface DemakMapProps {
  lang: Language;
  reports: DisasterReport[];
  needs: NeedItem[];
  selectedLocationId?: string | null;
  onSelectLocation?: (locationId: string) => void;
  interactivePinMode?: boolean;
  pinCoords?: { x: number; y: number };
  onPinChange?: (coords: { x: number; y: number }) => void;
}

export function getLocationFulfillmentPct(
  reportId: string,
  needs: NeedItem[]
): number {
  const rel = needs.filter((n) => n.reportId === reportId);
  if (rel.length === 0) return 0;
  let reqSum = 0;
  let comSum = 0;
  rel.forEach((n) => {
    reqSum += n.quantityRequested;
    comSum += Math.min(n.quantityRequested, n.quantityCommitted);
  });
  if (reqSum === 0) return 0;
  return Math.round((comSum / reqSum) * 100);
}

export const DemakMap: React.FC<DemakMapProps> = ({
  lang,
  reports,
  needs,
  selectedLocationId,
  onSelectLocation,
  interactivePinMode = false,
  pinCoords,
  onPinChange,
}) => {
  const dict = t(lang);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!interactivePinMode || !onPinChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 800);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 440);
    onPinChange({
      x: Math.max(40, Math.min(760, x)),
      y: Math.max(40, Math.min(400, y)),
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-900">
          {interactivePinMode ? dict.selectOrPinMap : dict.mapTitle}
        </span>
        {!interactivePinMode && (
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
              {dict.mapLegendUnmet}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
              {dict.mapLegendPartial}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
              {dict.mapLegendFulfilled}
            </span>
          </div>
        )}
      </div>

      <div className="relative bg-slate-50">
        <svg
          viewBox="0 0 800 440"
          className={`w-full h-auto block ${interactivePinMode ? 'cursor-crosshair' : ''}`}
          onClick={handleSvgClick}
          role="img"
          aria-label="Kabupaten Demak Evacuation Posts Map"
        >
          {/* Java Sea Coastline (North) */}
          <path
            d="M 0 0 L 800 0 L 800 135 Q 680 155 560 120 Q 430 90 310 140 Q 170 175 0 155 Z"
            fill="#E0F2FE"
          />
          <text x="585" y="65" fill="#0369A1" fontSize="13" fontWeight="600">
            Laut Jawa
          </text>

          {/* Landmass & Flood Zone Contours */}
          <path
            d="M 0 155 Q 170 175 310 140 Q 430 90 560 120 Q 680 155 800 135 L 800 440 L 0 440 Z"
            fill="#F8FAFC"
          />
          {/* Affected Floodplain */}
          <path
            d="M 110 165 Q 280 130 430 160 Q 590 190 670 280 Q 540 375 300 350 Q 130 330 110 165 Z"
            fill="#EFF6FF"
            stroke="#BFDBFE"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />

          {/* District Dividers */}
          <line x1="420" y1="120" x2="400" y2="430" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />
          <line x1="410" y1="295" x2="780" y2="335" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />

          {/* Rivers: Sungai Tuntang & Buyaran */}
          <path
            d="M 330 145 Q 360 230 310 315 Q 275 370 235 435"
            fill="none"
            stroke="#60A5FA"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M 520 125 Q 545 215 585 280 Q 640 345 715 415"
            fill="none"
            stroke="#60A5FA"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Jalur Pantura Arterial Road */}
          <path
            d="M 20 355 Q 260 325 490 295 Q 650 275 790 245"
            fill="none"
            stroke="#94A3B8"
            strokeWidth="2.5"
          />
          <text x="65" y="343" fill="#64748B" fontSize="11" fontWeight="500">
            Jalur Pantura (Semarang – Demak)
          </text>

          {/* District Labels */}
          <text x="155" y="210" fill="#475569" fontSize="13" fontWeight="600">
            KEC. SAYUNG
          </text>
          <text x="565" y="185" fill="#475569" fontSize="13" fontWeight="600">
            KEC. KARANGTENGAH
          </text>
          <text x="530" y="395" fill="#475569" fontSize="13" fontWeight="600">
            KEC. WONOSALAM
          </text>

          {/* Posko Markers */}
          {reports.map((rep) => {
            const pct = getLocationFulfillmentPct(rep.id, needs);
            const isSelected = selectedLocationId === rep.locationId;
            const color =
              pct >= 85 ? '#16A34A' : pct >= 35 ? '#D97706' : '#DC2626';
            const cx = rep.mapX || 260;
            const cy = rep.mapY || 280;

            return (
              <g
                key={rep.id}
                transform={`translate(${cx}, ${cy})`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectLocation?.(rep.locationId);
                }}
                className="cursor-pointer"
              >
                {isSelected && (
                  <circle r="24" fill="none" stroke="#0F172A" strokeWidth="2.5" strokeDasharray="4 2" />
                )}
                {rep.phase === 'recovery' && (
                  <circle r="19" fill="none" stroke="#0284C7" strokeWidth="2" />
                )}
                <circle r="14" fill={color} stroke="#FFFFFF" strokeWidth="3" />
                <text
                  textAnchor="middle"
                  dy="4"
                  fill="#FFFFFF"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {pct}%
                </text>
                <g transform="translate(0, 25)">
                  <rect
                    x="-82"
                    y="-9"
                    width="164"
                    height="22"
                    rx="6"
                    fill="#FFFFFF"
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                  <text
                    textAnchor="middle"
                    dy="5"
                    fill="#0F172A"
                    fontSize="10.5"
                    fontWeight="600"
                  >
                    {rep.locationName.length > 24
                      ? rep.locationName.slice(0, 22) + '…'
                      : rep.locationName}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Interactive Pin Drop Marker */}
          {interactivePinMode && pinCoords && (
            <g transform={`translate(${pinCoords.x}, ${pinCoords.y})`}>
              <circle r="16" fill="#0F172A" fillOpacity="0.15" />
              <circle r="8" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2.5" />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
