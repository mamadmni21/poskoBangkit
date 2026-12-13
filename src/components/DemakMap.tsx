import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Focus, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import {
  findCoordsForRegency,
  mapXYToLatLng,
  projectLatLngToMapXY,
} from '../data/indonesiaRegions';
import { t } from '../i18n/translations';
import type {
  DisasterReport,
  Language,
  NeedItem,
  PoskoLocation,
} from '../types/posko';

interface DemakMapProps {
  lang: Language;
  reports: DisasterReport[];
  needs: NeedItem[];
  locations?: PoskoLocation[];
  activeArea?: string; // 'ALL' or regency name
  selectedLocationId?: string | null;
  onSelectLocation?: (locationId: string) => void;
  interactivePinMode?: boolean;
  pinCoords?: { x: number; y: number };
  onPinChange?: (coords: { x: number; y: number }) => void;
  onLatLngPick?: (lat: number, lng: number) => void;
}

interface ViewBoxState {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SVG_W = 800;
const SVG_H = 440;
const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
const DEFAULT_VIEWBOX: ViewBoxState = { x: 0, y: 0, w: SVG_W, h: SVG_H };

function clampViewBox(x: number, y: number, w: number): ViewBoxState {
  const cw = Math.max(SVG_W / MAX_ZOOM, Math.min(SVG_W, w));
  const ch = cw * (SVG_H / SVG_W);
  const cx = Math.max(0, Math.min(SVG_W - cw, x));
  const cy = Math.max(0, Math.min(SVG_H - ch, y));
  return { x: cx, y: cy, w: cw, h: ch };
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
  locations = [],
  activeArea = 'ALL',
  selectedLocationId,
  onSelectLocation,
  interactivePinMode = false,
  pinCoords,
  onPinChange,
  onLatLngPick,
}) => {
  const dict = t(lang);

  const isDemakFocused = activeArea.toLowerCase().includes('demak');
  const [mapMode, setMapMode] = useState<'indonesia' | 'local'>(
    interactivePinMode ? 'indonesia' : isDemakFocused ? 'local' : 'indonesia'
  );
  const [viewBox, setViewBox] = useState<ViewBoxState>(DEFAULT_VIEWBOX);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pointersRef = useRef<Map<number, { clientX: number; clientY: number }>>(new Map());
  const panOriginRef = useRef<{
    clientX: number;
    clientY: number;
    vbX: number;
    vbY: number;
  } | null>(null);
  const pinchOriginRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    vb: ViewBoxState;
  } | null>(null);
  const didDragRef = useRef(false);

  const zoom = Number((SVG_W / viewBox.w).toFixed(2));
  const markerScale = Math.max(0.26, 1 / Math.pow(zoom, 0.72));

  // Sync mapMode automatically when activeArea changes (non-pinning mode)
  useEffect(() => {
    if (!interactivePinMode) {
      setMapMode(activeArea.toLowerCase().includes('demak') ? 'local' : 'indonesia');
    }
  }, [activeArea, interactivePinMode]);

  const locationMap = useMemo(() => {
    const m = new Map<string, PoskoLocation>();
    locations.forEach((l) => m.set(l.id, l));
    return m;
  }, [locations]);

  const markerPositions = useMemo(() => {
    if (mapMode === 'local' && isDemakFocused) {
      return reports.map((rep) => ({
        rep,
        cx: rep.mapX || 260,
        cy: rep.mapY || 280,
      }));
    }

    if (mapMode === 'local') {
      // Tactical area grid centered around activeArea posts
      return reports.map((rep, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const defaultX = 200 + col * 200;
        const defaultY = 140 + row * 120;
        return {
          rep,
          cx: rep.mapX && rep.mapX <= 760 && rep.mapY <= 400 ? rep.mapX : defaultX,
          cy: rep.mapY && rep.mapX <= 760 && rep.mapY <= 400 ? rep.mapY : defaultY,
        };
      });
    }

    // Nationwide Indonesia mode: project actual lat/lng of each location onto Indonesia archipelago SVG
    const raw = reports.map((rep) => {
      const loc = locationMap.get(rep.locationId);
      let lat = loc?.lat;
      let lng = loc?.lng;
      if (lat === undefined || lng === undefined) {
        const fallback = findCoordsForRegency(rep.regency);
        lat = fallback?.lat ?? -6.9125;
        lng = fallback?.lng ?? 110.56;
      }
      const pt = projectLatLngToMapXY(lat, lng);
      return { rep, cx: pt.x, cy: pt.y };
    });

    // De-overlap markers in close proximity
    const placed: Array<{ rep: DisasterReport; cx: number; cy: number }> = [];
    raw.forEach((item) => {
      let cx = item.cx;
      let cy = item.cy;
      let attempts = 0;
      while (
        attempts < 8 &&
        placed.some((p) => Math.hypot(p.cx - cx, p.cy - cy) < 18)
      ) {
        const angle = (attempts * Math.PI) / 3;
        cx = Math.max(40, Math.min(760, Math.round(item.cx + Math.cos(angle) * 18)));
        cy = Math.max(40, Math.min(400, Math.round(item.cy + Math.sin(angle) * 14)));
        attempts += 1;
      }
      placed.push({ rep: item.rep, cx, cy });
    });

    return placed;
  }, [reports, locationMap, mapMode, isDemakFocused]);

  const zoomAt = useCallback((nextZoom: number, normX = 0.5, normY = 0.5) => {
    const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    setViewBox((prev) => {
      const nextW = SVG_W / clampedZoom;
      const anchorX = prev.x + normX * prev.w;
      const anchorY = prev.y + normY * prev.h;
      return clampViewBox(
        anchorX - normX * nextW,
        anchorY - normY * (nextW * (SVG_H / SVG_W)),
        nextW
      );
    });
  }, []);

  const focusOnPoint = useCallback((svgX: number, svgY: number, targetZoom = 3.2) => {
    const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
    const nextW = SVG_W / clampedZoom;
    const nextH = nextW * (SVG_H / SVG_W);
    setViewBox(clampViewBox(svgX - nextW / 2, svgY - nextH / 2, nextW));
  }, []);

  const handleResetZoom = useCallback(() => {
    setViewBox(DEFAULT_VIEWBOX);
  }, []);

  const handleFocusActiveArea = useCallback(() => {
    if (pinCoords && interactivePinMode) {
      focusOnPoint(pinCoords.x, pinCoords.y, 3.2);
      return;
    }
    if (selectedLocationId) {
      const found = markerPositions.find((m) => m.rep.locationId === selectedLocationId);
      if (found) {
        focusOnPoint(found.cx, found.cy, 3.5);
        return;
      }
    }
    if (activeArea && activeArea !== 'ALL' && mapMode === 'indonesia') {
      const coords = findCoordsForRegency(activeArea);
      if (coords) {
        const pt = projectLatLngToMapXY(coords.lat, coords.lng);
        focusOnPoint(pt.x, pt.y, 3.2);
        return;
      }
    }
    if (markerPositions.length > 0) {
      const avgX =
        markerPositions.reduce((s, m) => s + m.cx, 0) / markerPositions.length;
      const avgY =
        markerPositions.reduce((s, m) => s + m.cy, 0) / markerPositions.length;
      focusOnPoint(avgX, avgY, 2.5);
      return;
    }
    handleResetZoom();
  }, [
    pinCoords,
    interactivePinMode,
    selectedLocationId,
    markerPositions,
    activeArea,
    mapMode,
    focusOnPoint,
    handleResetZoom,
  ]);

  // Auto-focus gently when activeArea changes to a specific city/regency in Indonesia mode
  useEffect(() => {
    if (mapMode !== 'indonesia') {
      setViewBox(DEFAULT_VIEWBOX);
      return;
    }
    if (!activeArea || activeArea === 'ALL') {
      setViewBox(DEFAULT_VIEWBOX);
      return;
    }
    const coords = findCoordsForRegency(activeArea);
    if (coords) {
      const pt = projectLatLngToMapXY(coords.lat, coords.lng);
      focusOnPoint(pt.x, pt.y, 2.8);
    }
  }, [activeArea, mapMode, focusOnPoint]);

  // Wheel zoom anchored under cursor (passive: false to prevent page scroll while zooming map)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const factor = e.deltaY < 0 ? 1.25 : 0.8;

      setViewBox((prev) => {
        const curZoom = SVG_W / prev.w;
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, curZoom * factor));
        const nextW = SVG_W / nextZoom;
        const nextH = nextW * (SVG_H / SVG_W);
        const anchorX = prev.x + normX * prev.w;
        const anchorY = prev.y + normY * prev.h;
        return clampViewBox(
          anchorX - normX * nextW,
          anchorY - normY * nextH,
          nextW
        );
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY);
      const midX = (pts[0].clientX + pts[1].clientX) / 2;
      const midY = (pts[0].clientY + pts[1].clientY) / 2;
      pinchOriginRef.current = { dist, midX, midY, vb: viewBox };
      panOriginRef.current = null;
      didDragRef.current = true;
      return;
    }

    if (pointersRef.current.size === 1) {
      didDragRef.current = false;
      panOriginRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        vbX: viewBox.x,
        vbY: viewBox.y,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    // 2-finger pinch-to-zoom
    if (pointersRef.current.size === 2 && pinchOriginRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const newDist = Math.hypot(
        pts[1].clientX - pts[0].clientX,
        pts[1].clientY - pts[0].clientY
      );
      if (pinchOriginRef.current.dist > 0) {
        const scaleFactor = newDist / pinchOriginRef.current.dist;
        const baseVb = pinchOriginRef.current.vb;
        const baseZoom = SVG_W / baseVb.w;
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, baseZoom * scaleFactor));
        const nextW = SVG_W / nextZoom;
        const normX = Math.max(
          0,
          Math.min(1, (pinchOriginRef.current.midX - rect.left) / rect.width)
        );
        const normY = Math.max(
          0,
          Math.min(1, (pinchOriginRef.current.midY - rect.top) / rect.height)
        );
        const anchorX = baseVb.x + normX * baseVb.w;
        const anchorY = baseVb.y + normY * baseVb.h;
        setViewBox(
          clampViewBox(
            anchorX - normX * nextW,
            anchorY - normY * (nextW * (SVG_H / SVG_W)),
            nextW
          )
        );
      }
      didDragRef.current = true;
      return;
    }

    // 1-finger / mouse drag pan (only when zoomed in > 1x)
    const origin = panOriginRef.current;
    if (pointersRef.current.size === 1 && origin) {
      const dxPx = e.clientX - origin.clientX;
      const dyPx = e.clientY - origin.clientY;
      if (Math.hypot(dxPx, dyPx) > 5) {
        didDragRef.current = true;
      }
      if (zoom > 1 && didDragRef.current) {
        const dxSvg = (dxPx / rect.width) * viewBox.w;
        const dySvg = (dyPx / rect.height) * viewBox.h;
        setViewBox((prev) =>
          clampViewBox(
            origin.vbX - dxSvg,
            origin.vbY - dySvg,
            prev.w
          )
        );
      }
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchOriginRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      panOriginRef.current = null;
    }
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    if (!interactivePinMode || !onPinChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const svgX = viewBox.x + ((e.clientX - rect.left) / rect.width) * viewBox.w;
    const svgY = viewBox.y + ((e.clientY - rect.top) / rect.height) * viewBox.h;

    const x = Math.max(30, Math.min(770, Math.round(svgX)));
    const y = Math.max(30, Math.min(410, Math.round(svgY)));
    onPinChange({ x, y });
    if (mapMode === 'indonesia' && onLatLngPick) {
      const { lat, lng } = mapXYToLatLng(x, y);
      onLatLngPick(lat, lng);
    }
  };

  const canFocusArea =
    (activeArea !== 'ALL' && mapMode === 'indonesia') ||
    markerPositions.length > 0 ||
    Boolean(interactivePinMode && pinCoords);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-slate-900">
            {interactivePinMode ? dict.selectOrPinMap : dict.mapTitle}
          </span>
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMapMode('indonesia');
                setViewBox(DEFAULT_VIEWBOX);
              }}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                mapMode === 'indonesia'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {dict.mapModeIndonesia}
            </button>
            <button
              type="button"
              onClick={() => {
                setMapMode('local');
                setViewBox(DEFAULT_VIEWBOX);
              }}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                mapMode === 'local'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {dict.mapModeLocal}
            </button>
          </div>
        </div>

        {!interactivePinMode && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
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

      <div
        ref={containerRef}
        className="relative bg-slate-50 select-none overflow-hidden"
      >
        <svg
          ref={svgRef}
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
          className={`w-full h-auto block ${
            zoom > 1 ? 'touch-none' : 'touch-pan-y'
          } ${
            interactivePinMode
              ? 'cursor-crosshair'
              : zoom > 1
              ? 'cursor-grab active:cursor-grabbing'
              : 'cursor-default'
          }`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onClick={handleSvgClick}
          role="img"
          aria-label={
            mapMode === 'indonesia'
              ? 'Peta Koordinasi Bencana Seluruh Indonesia'
              : 'Peta Area Lokal Posko Bangkit'
          }
        >
          {mapMode === 'indonesia' ? (
            <>
              {/* Ocean background & Subtle Geographic Graticule */}
              <rect x="0" y="0" width="800" height="440" fill="#EFF6FF" />
              {[160, 320, 480, 640].map((gx) => (
                <line
                  key={`gx-${gx}`}
                  x1={gx}
                  y1="0"
                  x2={gx}
                  y2="440"
                  stroke="#DBEAFE"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {[110, 220, 330].map((gy) => (
                <line
                  key={`gy-${gy}`}
                  x1="0"
                  y1={gy}
                  x2="800"
                  y2={gy}
                  stroke="#DBEAFE"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <text
                x="20"
                y="215"
                fill="#93C5FD"
                fontSize={Math.max(4, 10 / Math.sqrt(zoom))}
                fontWeight="600"
              >
                0° KHATULISTIWA
              </text>

              {/* Sumatra */}
              <path
                d="M 42 48 L 62 56 L 96 86 L 128 134 L 154 166 L 182 198 L 204 238 L 208 274 L 194 288 L 166 254 L 136 210 L 104 164 L 74 114 L 38 66 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
              {/* Kepulauan Riau / Bangka Belitung */}
              <circle cx="182" cy="144" r="5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
              <circle cx="212" cy="208" r="6" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
              <circle cx="234" cy="220" r="5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />

              {/* Jawa */}
              <path
                d="M 212 304 L 245 298 L 295 308 L 332 320 L 348 338 L 342 350 L 302 344 L 252 332 L 210 318 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />

              {/* Bali & Nusa Tenggara */}
              <path
                d="M 353 344 L 365 344 L 364 354 L 352 352 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M 371 346 L 384 347 L 383 356 L 370 355 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M 390 347 L 418 349 L 417 358 L 389 357 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M 432 348 L 480 350 L 478 360 L 430 358 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M 426 370 L 456 376 L 452 386 L 424 380 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M 476 382 L 516 370 L 518 384 L 480 394 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
              />

              {/* Kalimantan */}
              <path
                d="M 264 156 L 292 132 L 338 118 L 378 88 L 402 104 L 392 146 L 394 184 L 374 226 L 348 246 L 308 242 L 274 224 L 258 186 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />

              {/* Sulawesi */}
              <path
                d="M 426 172 L 454 150 L 494 146 L 512 130 L 518 142 L 482 162 L 456 178 L 456 212 L 482 224 L 474 258 L 454 248 L 444 224 L 434 254 L 432 282 L 416 280 L 418 232 L 424 198 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />

              {/* Maluku & Maluku Utara */}
              <path
                d="M 546 130 L 564 134 L 560 166 L 544 162 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M 556 226 L 592 228 L 590 244 L 554 242 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
              />

              {/* Papua */}
              <path
                d="M 604 180 L 636 174 L 664 192 L 686 212 L 728 208 L 762 218 L 764 294 L 758 354 L 732 346 L 704 316 L 666 282 L 634 254 L 614 224 L 596 202 Z"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />

              {/* Archipelago Labels */}
              <text x="108" y="218" fill="#64748B" fontSize={Math.max(4.5, 10 / Math.sqrt(zoom))} fontWeight="600">
                SUMATERA
              </text>
              <text x="262" y="358" fill="#64748B" fontSize={Math.max(4.5, 10 / Math.sqrt(zoom))} fontWeight="600">
                JAWA
              </text>
              <text x="304" y="185" fill="#64748B" fontSize={Math.max(4.5, 10 / Math.sqrt(zoom))} fontWeight="600">
                KALIMANTAN
              </text>
              <text x="430" y="210" fill="#64748B" fontSize={Math.max(4.5, 10 / Math.sqrt(zoom))} fontWeight="600">
                SULAWESI
              </text>
              <text x="676" y="264" fill="#64748B" fontSize={Math.max(4.5, 10 / Math.sqrt(zoom))} fontWeight="600">
                PAPUA
              </text>
              <text x="380" y="376" fill="#64748B" fontSize={Math.max(4, 9.5 / Math.sqrt(zoom))} fontWeight="600">
                BALI & NUSA TENGGARA
              </text>
            </>
          ) : isDemakFocused ? (
            <>
              {/* Java Sea Coastline (North) */}
              <path
                d="M 0 0 L 800 0 L 800 135 Q 680 155 560 120 Q 430 90 310 140 Q 170 175 0 155 Z"
                fill="#E0F2FE"
              />
              <text x="585" y="65" fill="#0369A1" fontSize="13" fontWeight="600">
                Laut Jawa
              </text>
              <path
                d="M 0 155 Q 170 175 310 140 Q 430 90 560 120 Q 680 155 800 135 L 800 440 L 0 440 Z"
                fill="#F8FAFC"
              />
              <path
                d="M 110 165 Q 280 130 430 160 Q 590 190 670 280 Q 540 375 300 350 Q 130 330 110 165 Z"
                fill="#EFF6FF"
                stroke="#BFDBFE"
                strokeWidth="1.5"
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
              />
              <line x1="420" y1="120" x2="400" y2="430" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
              <line x1="410" y1="295" x2="780" y2="335" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
              <path
                d="M 330 145 Q 360 230 310 315 Q 275 370 235 435"
                fill="none"
                stroke="#60A5FA"
                strokeWidth="3"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M 520 125 Q 545 215 585 280 Q 640 345 715 415"
                fill="none"
                stroke="#60A5FA"
                strokeWidth="2.5"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M 20 355 Q 260 325 490 295 Q 650 275 790 245"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
              />
              <text x="65" y="343" fill="#64748B" fontSize="11" fontWeight="500">
                Jalur Pantura (Semarang – Demak)
              </text>
              <text x="155" y="210" fill="#475569" fontSize="13" fontWeight="600">
                KEC. SAYUNG
              </text>
              <text x="565" y="185" fill="#475569" fontSize="13" fontWeight="600">
                KEC. KARANGTENGAH
              </text>
              <text x="530" y="395" fill="#475569" fontSize="13" fontWeight="600">
                KEC. WONOSALAM
              </text>
            </>
          ) : (
            <>
              {/* Clean Tactical Grid for Any Regional Area in Indonesia */}
              <rect x="0" y="0" width="800" height="440" fill="#F8FAFC" />
              {[100, 200, 300, 400, 500, 600, 700].map((gx) => (
                <line key={`lgx-${gx}`} x1={gx} y1="0" x2={gx} y2="440" stroke="#E2E8F0" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              ))}
              {[88, 176, 264, 352].map((gy) => (
                <line key={`lgy-${gy}`} x1="0" y1={gy} x2="800" y2={gy} stroke="#E2E8F0" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              ))}
              <text x="24" y="32" fill="#475569" fontSize={Math.max(6, 13 / Math.sqrt(zoom))} fontWeight="700">
                {(activeArea === 'ALL' ? dict.allIndonesiaLabel : activeArea).toUpperCase()}
              </text>
            </>
          )}

          {/* Posko Markers */}
          {markerPositions.map(({ rep, cx, cy }) => {
            const pct = getLocationFulfillmentPct(rep.id, needs);
            const isSelected = selectedLocationId === rep.locationId;
            const color =
              pct >= 85 ? '#16A34A' : pct >= 35 ? '#D97706' : '#DC2626';

            return (
              <g
                key={rep.id}
                transform={`translate(${cx}, ${cy}) scale(${markerScale})`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (didDragRef.current) {
                    didDragRef.current = false;
                    return;
                  }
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
            <g transform={`translate(${pinCoords.x}, ${pinCoords.y}) scale(${markerScale})`}>
              <circle r="18" fill="#DC2626" fillOpacity="0.18" />
              <circle r="8" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2.5" />
            </g>
          )}
        </svg>

        {/* Bottom-left subtle pan/zoom guidance when zoomed */}
        {zoom > 1 && (
          <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1.5 bg-white/90 backdrop-blur-xs border border-slate-200 rounded-lg text-[11px] font-medium text-slate-700 shadow-xs">
            {dict.mapPanHint}
          </div>
        )}

        {/* Floating Zoom & Focus Controls */}
        <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
          {canFocusArea && (
            <button
              type="button"
              onClick={handleFocusActiveArea}
              title={dict.zoomFocusAreaLabel}
              aria-label={dict.zoomFocusAreaLabel}
              className="min-h-[38px] px-2.5 bg-white/95 hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Focus className="w-3.5 h-3.5 text-slate-700" />
              <span className="hidden sm:inline">{dict.zoomFocusAreaLabel}</span>
            </button>
          )}

          <div className="flex items-center bg-white/95 border border-slate-200 rounded-lg shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => zoomAt(zoom / 1.4)}
              disabled={zoom <= MIN_ZOOM}
              title={dict.zoomOutLabel}
              aria-label={dict.zoomOutLabel}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <span className="px-2 text-[11px] font-semibold text-slate-700 tabular-nums border-x border-slate-200 min-w-[46px] text-center">
              {Math.round(zoom * 100)}%
            </span>

            <button
              type="button"
              onClick={() => zoomAt(zoom * 1.4)}
              disabled={zoom >= MAX_ZOOM}
              title={dict.zoomInLabel}
              aria-label={dict.zoomInLabel}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            {zoom > 1 && (
              <button
                type="button"
                onClick={handleResetZoom}
                title={dict.zoomResetLabel}
                aria-label={dict.zoomResetLabel}
                className="min-h-[38px] px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 border-l border-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">1x</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
