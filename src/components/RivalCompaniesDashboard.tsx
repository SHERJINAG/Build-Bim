import React, { useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  Building2,
  Flame,
  IndianRupee,
  Search,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  computeCompanyFinancialHealth,
  formatInrCompact,
  type CityCompanyProfile,
  type CityPlot,
  type CompanyId,
} from '../game/cityEngine';

interface RivalCompaniesDashboardProps {
  open: boolean;
  day: number;
  companies: Record<CompanyId, CityCompanyProfile>;
  plots: CityPlot[];
  onClose: () => void;
  onInspectPlotTender: (plotId: string) => void;
}

const ORDERED_COMPANIES: CompanyId[] = ['AI-CHOLA', 'AI-PALLAVA', 'AI-KONGU', 'PLAYER'];

function solvencyTextClass(status: string): string {
  if (status === 'Strong') return 'text-emerald-400';
  if (status === 'Balanced') return 'text-sky-300';
  if (status === 'Stretched') return 'text-amber-400';
  return 'text-rose-400';
}

function outcomeTextClass(outcome: string): string {
  if (outcome === 'won' || outcome === 'leading') return 'text-emerald-400';
  if (outcome === 'negotiating') return 'text-amber-300';
  if (outcome === 'outbid' || outcome === 'lost') return 'text-slate-400';
  return 'text-rose-400';
}

export const RivalCompaniesDashboard: React.FC<RivalCompaniesDashboardProps> = ({
  open,
  day,
  companies,
  plots,
  onClose,
  onInspectPlotTender,
}) => {
  const [selectedId, setSelectedId] = useState<CompanyId>('AI-CHOLA');
  const [portfolioSearch, setPortfolioSearch] = useState<string>('');

  const healthByCompany = useMemo(() => {
    const map: Record<CompanyId, ReturnType<typeof computeCompanyFinancialHealth>> = {
      PLAYER: computeCompanyFinancialHealth(companies.PLAYER, plots),
      'AI-CHOLA': computeCompanyFinancialHealth(companies['AI-CHOLA'], plots),
      'AI-PALLAVA': computeCompanyFinancialHealth(companies['AI-PALLAVA'], plots),
      'AI-KONGU': computeCompanyFinancialHealth(companies['AI-KONGU'], plots),
    };
    return map;
  }, [companies, plots]);

  const selectedCompany = companies[selectedId];
  const selectedHealth = healthByCompany[selectedId];

  const filteredProjects = useMemo(() => {
    const q = portfolioSearch.trim().toLowerCase();
    if (!q) return selectedCompany.pastProjects;
    return selectedCompany.pastProjects.filter(
      (p) =>
        p.projectName.toLowerCase().includes(q) ||
        p.district.toLowerCase().includes(q) ||
        p.buildingType.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q)
    );
  }, [selectedCompany.pastProjects, portfolioSearch]);

  const openTendersWithLiveBids = useMemo(
    () => plots.filter((p) => p.status === 'open_tender'),
    [plots]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2.5 sm:p-5 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Rival AI Contractors Financial & Bidding Intelligence Dashboard"
      data-testid="rivals-dashboard-modal"
    >
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Top Bar Contract: Context on left, primary close action on right */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 sm:px-5 py-3.5 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-400">
              Market Intelligence · Day {day} · Chennai–Sriperumbudur Construction League
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              Rival AI Contractors · Financial Health, Portfolio &amp; Bidding Telemetry
            </h2>
          </div>
          <button
            type="button"
            data-testid="close-rivals-dashboard-btn"
            onClick={onClose}
            aria-label="Close AI Rivals Dashboard"
            className="whitespace-nowrap shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Scrollable Workspace Content */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-5">
          {/* 1. Market Comparison Matrix (High-Density Single-Elevation Grid) */}
          <section className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-2.5 border-b border-slate-800 bg-slate-900/70">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Activity className="w-4 h-4 text-sky-400" />
                Live Contractor Solvency &amp; Aggressiveness Matrix
              </div>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Click any contractor row to inspect financials &amp; past portfolio
              </span>
              <span className="text-[10px] text-slate-400 sm:hidden">
                Swipe table →
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-slate-900/40 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-3 sm:px-4 py-2.5">Contractor</th>
                    <th className="px-2.5 sm:px-3 py-2.5">Financial Health</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Working Cash</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Net Profit (ROI)</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Floor / Avg Cut</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Win Rate</th>
                    <th className="px-3 sm:px-4 py-2.5 whitespace-nowrap">Bidding Aggressiveness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {ORDERED_COMPANIES.map((id) => {
                    const comp = companies[id];
                    const health = healthByCompany[id];
                    const isSelected = selectedId === id;
                    return (
                      <tr
                        key={id}
                        data-testid={`rival-matrix-row-${id}`}
                        onClick={() => setSelectedId(id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-slate-800/80' : 'hover:bg-slate-900/70'
                        }`}
                      >
                        <td className="px-3 sm:px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: comp.accentColor }}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-white whitespace-nowrap">
                                {comp.shortName} <span className="hidden sm:inline">{comp.name.replace(comp.shortName, '').trim()}</span>
                              </div>
                              <div className="text-[11px] text-slate-400 whitespace-nowrap">
                                {comp.stanceLabel} · Rep {comp.reputation}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2.5 sm:px-3 py-2.5 whitespace-nowrap">
                          <div className={`font-semibold ${solvencyTextClass(health.solvencyStatus)}`}>
                            {health.solvencyStatus}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-400">
                            Liq {health.liquidityRatio.toFixed(2)}x · {comp.activeCount} act
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-100">
                          {formatInrCompact(comp.cashInr)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <span className={comp.netProfitInr >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                            {formatInrCompact(comp.netProfitInr)}
                          </span>
                          <div className="text-[11px] text-slate-400">
                            {health.roiPct >= 0 ? `+${health.roiPct}%` : `${health.roiPct}%`}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {comp.floorMarginPct.toFixed(1)}% min · -{comp.avgBidDiscountPct.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {health.winRatePct}% ({comp.bidsWon}/{comp.bidsSubmitted})
                        </td>
                        <td className="px-4 py-2.5 min-w-[160px]">
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                            <span className="text-amber-300 font-semibold">{comp.aggressivenessIndex}/100</span>
                            <span className="text-slate-400">{Math.round((1 / comp.speedFactor) * 100)}% speed</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full transition-all"
                              style={{
                                width: `${comp.aggressivenessIndex}%`,
                                backgroundColor:
                                  comp.aggressivenessIndex >= 75
                                    ? '#EA580C'
                                    : comp.aggressivenessIndex >= 55
                                      ? '#D97706'
                                      : '#0284C7',
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 2. Contractor Profile Selector Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
            {ORDERED_COMPANIES.map((id) => {
              const comp = companies[id];
              const active = selectedId === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`rival-tab-${id}`}
                  onClick={() => setSelectedId(id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    active
                      ? 'border-amber-500/60 bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: comp.accentColor }}
                  />
                  <span>{comp.shortName}</span>
                </button>
              );
            })}
          </div>

          {/* 3. Selected Contractor Financial Health & Stance Strip */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">{selectedCompany.name}</h3>
                <p className="text-xs text-slate-400">
                  {selectedCompany.tagline} · Specialties: {selectedCompany.specialtyTypes.join(', ')}
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-300">
                Rep <strong className="text-white">{selectedCompany.reputation}/100</strong> · Credit Reserve{' '}
                <strong className="text-sky-300">{formatInrCompact(selectedCompany.debtReserveInr)}</strong>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="text-slate-400 flex items-center gap-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-emerald-400" /> Liquid Working Capital
                </div>
                <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-white">
                  {formatInrCompact(selectedCompany.cashInr)}
                </div>
                <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-400">
                  Started at {formatInrCompact(selectedCompany.startingCashInr)}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="text-slate-400 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-amber-400" /> Active Site Backlog
                </div>
                <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-white">
                  {formatInrCompact(selectedHealth.activeBacklogInr)}
                </div>
                <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-400">
                  Burn {formatInrCompact(selectedHealth.burnRatePerDayInr)}/day · {selectedCompany.activeCount} sites
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="text-slate-400 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-orange-400" /> Bid Aggressiveness
                </div>
                <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-amber-300">
                  {selectedCompany.aggressivenessIndex}/100
                </div>
                <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-400">
                  Floor {selectedCompany.floorMarginPct.toFixed(1)}% · Avg -{selectedCompany.avgBidDiscountPct.toFixed(1)}% vs Cap
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="text-slate-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-sky-400" /> Portfolio Track Record
                </div>
                <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-white">
                  {selectedCompany.pastProjects.length} Projects
                </div>
                <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-400">
                  Solvency:{' '}
                  <span className={solvencyTextClass(selectedHealth.solvencyStatus)}>
                    {selectedHealth.solvencyStatus}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Past Project Portfolio + Live Competitive Bids Log */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Past Project Portfolio (7 cols) */}
            <section className="lg:col-span-7 rounded-lg border border-slate-800 bg-slate-950 flex flex-col overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800 bg-slate-900/70">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Building2 className="w-4 h-4 text-amber-400" />
                  Past Project Portfolio ({filteredProjects.length})
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={portfolioSearch}
                    onChange={(e) => setPortfolioSearch(e.target.value)}
                    placeholder="Filter projects or districts..."
                    aria-label="Filter past projects"
                    className="pl-7 pr-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none w-48"
                  />
                </div>
              </div>

              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                {filteredProjects.length > 0 ? (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 bg-slate-900/40 text-[10px] uppercase text-slate-400">
                      <tr>
                        <th className="px-3.5 py-2">Project &amp; Client</th>
                        <th className="px-3 py-2">Sector</th>
                        <th className="px-3 py-2 text-right">Contract</th>
                        <th className="px-3 py-2 text-right">Margin</th>
                        <th className="px-3 py-2 text-right">Timeline</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredProjects.map((proj) => (
                        <tr key={proj.id} className="hover:bg-slate-900/70">
                          <td className="px-3.5 py-2">
                            <div className="font-semibold text-white">{proj.projectName}</div>
                            <div className="text-[11px] text-slate-400">
                              {proj.district} · {proj.clientName}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-[11px] text-slate-300">
                            {proj.buildingType} · {proj.completedLabel}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-100">
                            {formatInrCompact(proj.contractValueInr)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-400">
                            {proj.realizedMarginPct.toFixed(1)}%
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-300">
                            {proj.completionDays}d · {proj.qualityRating.toFixed(1)}★
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No matching projects in portfolio. Clear search or complete more city contracts.
                  </div>
                )}
              </div>
            </section>

            {/* Real-Time Competitive Bid Log (5 cols) */}
            <section className="lg:col-span-5 rounded-lg border border-slate-800 bg-slate-950 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-slate-900/70">
                <span className="text-xs font-semibold text-white">
                  Real-Time Bid Telemetry Log
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {selectedCompany.bidHistory.length} recent bids
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/70 text-xs">
                {selectedCompany.bidHistory.length > 0 ? (
                  selectedCompany.bidHistory.map((bid) => (
                    <div key={bid.id} className="px-3.5 py-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-100 truncate">
                          {bid.plotName}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          Day {bid.day} · {bid.note}
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="font-semibold text-white">
                          {formatInrCompact(bid.bidAmountInr)} · {bid.proposedDays}d
                        </div>
                        <div className={`text-[11px] uppercase font-bold ${outcomeTextClass(bid.outcome)}`}>
                          {bid.outcome} ({bid.marginPct.toFixed(1)}%)
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400">
                    {selectedId === 'PLAYER'
                      ? 'Submit a tender bid or enter negotiation on any open city plot to record live bid history.'
                      : 'Advance city simulation time to observe live AI bid revisions across open plots.'}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* 5. Open City Tenders · Live AI Standings & Jump-to-Bid */}
          <section className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-slate-900/70">
              <span className="text-xs font-semibold text-white">
                Open City Land Tenders · Live AI Leading Quotes ({openTendersWithLiveBids.length} Active)
              </span>
              <span className="text-[11px] text-slate-400">
                Select any open tender to counter-bid or negotiate directly
              </span>
            </div>

            {openTendersWithLiveBids.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3">
                {openTendersWithLiveBids.map((plot) => {
                  const topAi = (plot.liveAiBids ?? []).find((b) => !b.withdrawn);
                  const topComp = topAi ? companies[topAi.companyId] : null;
                  return (
                    <div
                      key={plot.id}
                      className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span className="truncate">{plot.district}</span>
                          <span className="font-mono tabular-nums text-amber-300 shrink-0">
                            {Math.ceil(plot.tenderTimerSec)}s left
                          </span>
                        </div>
                        <div className="mt-0.5 font-semibold text-xs text-white truncate">
                          {plot.name}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-300 font-mono tabular-nums">
                          {topAi && topComp
                            ? `Lead: ${topComp.shortName} · ${formatInrCompact(topAi.bidAmountInr)} (${topAi.proposedDays}d)`
                            : `Est: ${formatInrCompact(plot.baseCostInr)} · Preparing AI quotes`}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`dashboard-bid-plot-${plot.id}`}
                        onClick={() => onInspectPlotTender(plot.id)}
                        className="w-full py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
                      >
                        Bid / Negotiate Tender
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 text-center text-xs text-slate-400">
                All city land tenders have been awarded and are currently under construction or completed.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
