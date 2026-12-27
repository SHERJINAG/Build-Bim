import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ComplianceSeverity,
  IfcComplianceReport,
} from '../bim/ifcComplianceChecker';

interface IfcComplianceModalProps {
  open: boolean;
  onClose: () => void;
  report: IfcComplianceReport;
  onExportPdf: () => void;
  onExportIfc: () => void;
  onHighlightElements?: (ids: string[]) => void;
}

export const IfcComplianceModal: React.FC<IfcComplianceModalProps> = ({
  open,
  onClose,
  report,
  onExportPdf,
  onExportIfc,
  onHighlightElements,
}) => {
  const [filter, setFilter] = useState<'ALL' | ComplianceSeverity>('ALL');

  const filteredChecks = useMemo(() => {
    if (filter === 'ALL') return report.checks;
    return report.checks.filter((c) => c.severity === filter);
  }, [filter, report.checks]);

  if (!open) return null;

  const badgeClass =
    report.summary.status === 'COMPLIANT'
      ? 'bg-emerald-600 text-white'
      : report.summary.status === 'CONDITIONAL'
        ? 'bg-amber-500 text-white'
        : 'bg-rose-600 text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="IFC Structural Compliance Report"
    >
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-start justify-between gap-4 border-b-2 border-blue-600">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-blue-300">
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Automated IFC4 Structural & Clearance Compliance Check</span>
            </div>
            <h2 className="text-lg font-bold truncate mt-0.5">{report.projectName}</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {report.buildingType} • {report.location} • {report.schemaVersion} •{' '}
              {report.revisionCode}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className={`px-3 py-1.5 rounded-lg text-center ${badgeClass}`}>
              <div className="text-xl font-black leading-none">{report.summary.score}%</div>
              <div className="text-[10px] font-bold tracking-wide mt-0.5">
                {report.summary.grade} • {report.summary.status}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close compliance report"
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* KPI Bar & Actions */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  key: 'ALL',
                  label: `All (${report.summary.totalChecks})`,
                  cls: 'border-slate-300 text-slate-700 bg-white',
                  activeCls: 'border-slate-900 bg-slate-900 text-white',
                },
                {
                  key: 'VIOLATION',
                  label: `Violations (${report.summary.violationCount})`,
                  cls: 'border-rose-200 text-rose-700 bg-rose-50',
                  activeCls: 'border-rose-600 bg-rose-600 text-white',
                },
                {
                  key: 'WARNING',
                  label: `Warnings (${report.summary.warningCount})`,
                  cls: 'border-amber-200 text-amber-800 bg-amber-50',
                  activeCls: 'border-amber-500 bg-amber-500 text-white',
                },
                {
                  key: 'PASS',
                  label: `Passed (${report.summary.passCount})`,
                  cls: 'border-emerald-200 text-emerald-700 bg-emerald-50',
                  activeCls: 'border-emerald-600 bg-emerald-600 text-white',
                },
              ] as const
            ).map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setFilter(btn.key)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition ${
                  filter === btn.key ? btn.activeCls : btn.cls
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportIfc}
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 bg-white hover:border-blue-500 text-slate-800"
            >
              Export IFC4 (.ifc)
            </button>
            <button
              type="button"
              data-testid="modal-export-compliance-pdf-btn"
              onClick={onExportPdf}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Export Compliance PDF
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {filteredChecks.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No compliance items match the selected filter.
            </div>
          ) : (
            filteredChecks.map((check) => {
              const Icon =
                check.severity === 'PASS'
                  ? CheckCircle2
                  : check.severity === 'WARNING'
                    ? AlertTriangle
                    : XCircle;
              const rowCls =
                check.severity === 'PASS'
                  ? 'border-slate-200 bg-white'
                  : check.severity === 'WARNING'
                    ? 'border-amber-300 bg-amber-50/60'
                    : 'border-rose-300 bg-rose-50/70';
              const iconCls =
                check.severity === 'PASS'
                  ? 'text-emerald-600'
                  : check.severity === 'WARNING'
                    ? 'text-amber-600'
                    : 'text-rose-600';
              const tagCls =
                check.severity === 'PASS'
                  ? 'bg-emerald-100 text-emerald-800'
                  : check.severity === 'WARNING'
                    ? 'bg-amber-200 text-amber-900'
                    : 'bg-rose-600 text-white';

              return (
                <div key={check.id} className={`rounded-lg border p-3 ${rowCls}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconCls}`} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono font-bold text-slate-600">
                            {check.id}
                          </span>
                          <span className="text-xs font-bold text-slate-900">{check.title}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                            {check.ifcEntity}
                          </span>
                          <span className="text-[10px] text-slate-500">{check.codeRef}</span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1">{check.description}</p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-[11px]">
                          <span className="text-slate-700">
                            <span className="font-semibold">Measured:</span> {check.measured}
                          </span>
                          <span className="text-slate-700">
                            <span className="font-semibold">Required:</span> {check.required}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1">
                          <span className="font-semibold text-slate-800">Recommendation:</span>{' '}
                          {check.recommendation}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${tagCls}`}>
                        {check.severity}
                      </span>
                      {check.elementIds.length > 0 && onHighlightElements && (
                        <button
                          type="button"
                          onClick={() => {
                            onHighlightElements(check.elementIds);
                            onClose();
                          }}
                          className="text-[10px] font-semibold text-blue-700 hover:underline flex items-center gap-1"
                        >
                          <ShieldAlert className="w-3 h-3" />
                          Highlight ({check.elementIds.length})
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {/* IFC4 Entity Breakdown */}
          <div className="pt-2">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
              IFC4 Entity Mapping ({report.summary.totalElementsChecked} Elements Across{' '}
              {report.summary.mappedIfcEntities} Classes)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {report.entityBreakdown.map((ent) => (
                <div
                  key={ent.ifcClass}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 text-xs"
                >
                  <span className="font-mono text-[11px] font-semibold text-blue-700 truncate">
                    {ent.ifcClass}
                  </span>
                  <span className="font-bold text-slate-900 ml-2">{ent.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>Standards checked: {report.standards.join(' • ')}</span>
          <span>Advisory automated check — verify final design with licensed structural engineer.</span>
        </div>
      </div>
    </div>
  );
};
