import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { t } from '../i18n/translations';
import type {
  AidCommitment,
  DisasterReport,
  Language,
  NeedItem,
} from '../types/posko';

export function exportToExcel(
  lang: Language,
  reports: DisasterReport[],
  needs: NeedItem[],
  commitments: AidCommitment[],
  areaLabel?: string
): void {
  const dict = t(lang);

  const reportRows = reports.map((r) => ({
    [dict.poskoNameLabel]: r.locationName,
    [dict.filterRegency]: r.regency,
    [dict.districtLabel]: r.district,
    [dict.filterPhase]: dict.phases[r.phase],
    Status: dict.reportStatuses[r.status],
    [dict.totalEvacueesLabel]: r.totalEvacuees,
    [dict.childrenLabel]: r.headcount.children,
    [dict.infantsLabel]: r.headcount.infants,
    [dict.womenLabel]: r.headcount.women,
    [dict.pregnantLabel]: r.headcount.pregnant,
    [dict.nursingLabel]: r.headcount.nursing,
    [dict.elderlyLabel]: r.headcount.elderly,
    [dict.disabledLabel]: r.headcount.disabled,
    [dict.housesDamagedLabel]: r.recoveryDamage.housesDamaged,
    [dict.livelihoodsLostLabel]: r.recoveryDamage.livelihoodsLost,
  }));

  const needRows = needs.map((n) => {
    const remaining = Math.max(0, n.quantityRequested - n.quantityCommitted);
    const pct =
      n.quantityRequested > 0
        ? Math.min(100, Math.round((n.quantityCommitted / n.quantityRequested) * 100))
        : 0;
    return {
      [dict.poskoNameLabel]: n.locationName,
      [dict.districtLabel]: n.district,
      [dict.filterPhase]: dict.phases[n.phase],
      [dict.filterCategory]: dict.categories[n.category],
      Item: lang === 'id' ? n.itemNameId : n.itemNameEn,
      Unit: lang === 'id' ? n.unitId : n.unitEn,
      [dict.requestedCol]: n.quantityRequested,
      [dict.committedCol]: n.quantityCommitted,
      [dict.deliveredCol]: n.quantityDelivered,
      [dict.remainingCol]: remaining,
      [`${dict.progressCol} (%)`]: pct,
    };
  });

  const commitmentRows = commitments.map((c) => ({
    [dict.selectOrgLabel]: c.orgName,
    [dict.poskoNameLabel]: c.locationName,
    Item: lang === 'id' ? c.itemNameId : c.itemNameEn,
    [dict.quantityCommitLabel]: c.quantityCommitted,
    Unit: lang === 'id' ? c.unitId : c.unitEn,
    [dict.expectedDateLabel]: c.expectedDate,
    Status: dict.commitmentStatuses[c.status],
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(reportRows), 'Posko');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(needRows), 'Kebutuhan');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(commitmentRows), 'Komitmen');

  const dateStamp = new Date().toISOString().slice(0, 10);
  const areaSlug =
    (areaLabel || 'indonesia')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'indonesia';
  XLSX.writeFile(wb, `posko-bangkit-${areaSlug}-${dateStamp}.xlsx`);
}

export function exportToPdf(
  lang: Language,
  reports: DisasterReport[],
  needs: NeedItem[],
  areaLabel?: string
): void {
  const dict = t(lang);
  const doc = new jsPDF({ orientation: 'landscape' });

  doc.setFontSize(16);
  doc.text(
    `Posko Bangkit — ${dict.dashboardTitle}${areaLabel ? ` (${areaLabel})` : ''}`,
    14,
    16
  );
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(
    `${new Date().toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')} · ${reports.length} ${dict.kpiLocations}`,
    14,
    23
  );

  autoTable(doc, {
    startY: 28,
    head: [
      [
        dict.poskoNameLabel,
        dict.filterRegency,
        dict.districtLabel,
        dict.filterPhase,
        'Status',
        dict.totalEvacueesLabel,
        dict.infantsLabel,
        `${dict.pregnantLabel}/${dict.nursingLabel}`,
        dict.elderlyLabel,
      ],
    ],
    body: reports.map((r) => [
      r.locationName,
      r.regency,
      r.district,
      dict.phases[r.phase],
      dict.reportStatuses[r.status],
      String(r.totalEvacuees),
      String(r.headcount.infants),
      String(r.headcount.pregnant + r.headcount.nursing),
      String(r.headcount.elderly),
    ]),
    styles: { fontSize: 8.5 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 75;

  autoTable(doc, {
    startY: finalY + 10,
    head: [
      [
        dict.poskoNameLabel,
        'Item',
        dict.requestedCol,
        dict.committedCol,
        dict.deliveredCol,
        dict.remainingCol,
        dict.progressCol,
      ],
    ],
    body: needs.map((n) => {
      const rem = Math.max(0, n.quantityRequested - n.quantityCommitted);
      const pct =
        n.quantityRequested > 0
          ? Math.min(100, Math.round((n.quantityCommitted / n.quantityRequested) * 100))
          : 0;
      const unit = lang === 'id' ? n.unitId : n.unitEn;
      return [
        n.locationName,
        lang === 'id' ? n.itemNameId : n.itemNameEn,
        `${n.quantityRequested} ${unit}`,
        `${n.quantityCommitted} ${unit}`,
        `${n.quantityDelivered} ${unit}`,
        `${rem} ${unit}`,
        `${pct}%`,
      ];
    }),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const areaSlug =
    (areaLabel || 'indonesia')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'indonesia';
  doc.save(`posko-bangkit-${areaSlug}-${dateStamp}.pdf`);
}
