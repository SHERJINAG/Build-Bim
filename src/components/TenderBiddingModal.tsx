import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Building2,
  Check,
  Clock,
  Handshake,
  IndianRupee,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  NEGOTIATION_CONCESSIONS,
  computeEffectiveConcessionMetrics,
  formatInrCompact,
  scoreBidsQCBS,
  type ActiveAuctionState,
  type CityCompanyProfile,
  type CityPlot,
  type CompanyId,
  type NegotiationConcessionId,
} from '../game/cityEngine';

interface TenderBiddingModalProps {
  plot: CityPlot | null;
  companies: Record<CompanyId, CityCompanyProfile>;
  auction: ActiveAuctionState | null;
  onClose: () => void;
  onStepBid: (marginPct: number, days: number, finalizeNow: boolean) => void;
  onEnterNegotiation: () => void;
  onSubmitNegotiation: (
    marginPct: number,
    days: number,
    concessions: NegotiationConcessionId[],
    finalizeNow: boolean
  ) => void;
  onClaimAward: () => void;
  onOpenInBim: (presetId: string, plotName: string) => void;
}

export const TenderBiddingModal: React.FC<TenderBiddingModalProps> = ({
  plot,
  companies,
  auction,
  onClose,
  onStepBid,
  onEnterNegotiation,
  onSubmitNegotiation,
  onClaimAward,
  onOpenInBim,
}) => {
  const [marginPct, setMarginPct] = useState<number>(11.5);
  const [days, setDays] = useState<number>(95);
  const [concessions, setConcessions] = useState<NegotiationConcessionId[]>([]);

  useEffect(() => {
    if (auction) {
      setMarginPct(auction.playerMarginPct);
      setDays(auction.playerDays);
      setConcessions(auction.selectedConcessions);
    } else if (plot) {
      setMarginPct(11.5);
      setDays(plot.baseDays);
      setConcessions([]);
    }
  }, [plot?.id, auction?.plotId]);

  const concessionMetrics = useMemo(() => {
    if (!plot) return null;
    const minDays = Math.round(plot.baseDays * 0.68);
    return computeEffectiveConcessionMetrics(
      plot.baseCostInr,
      marginPct,
      days,
      concessions,
      minDays
    );
  }, [plot, marginPct, days, concessions]);

  const previewNegotiationScores = useMemo(() => {
    if (!plot || !auction || !concessionMetrics) return null;
    const raw = auction.bids.map((b) =>
      b.companyId === 'PLAYER'
        ? {
            ...b,
            bidAmountInr: concessionMetrics.effectiveBidInr,
            marginPct,
            proposedDays: concessionMetrics.effectiveDays,
          }
        : b
    );
    return scoreBidsQCBS(raw, plot, concessionMetrics.scoreBonus);
  }, [plot, auction, concessionMetrics, marginPct]);

  if (!plot) return null;

  const player = companies.PLAYER;
  const minDays = Math.round(plot.baseDays * 0.72);
  const maxDays = Math.round(plot.baseDays * 1.25);
  const projectedBid =
    auction?.phase === 'negotiation' && concessionMetrics
      ? concessionMetrics.effectiveBidInr
      : Math.round(plot.baseCostInr * (1 + marginPct / 100));
  const projectedProfit =
    auction?.phase === 'negotiation' && concessionMetrics
      ? Math.round(
          concessionMetrics.effectiveBidInr -
            concessionMetrics.effectiveBaseCostInr * (1 + concessionMetrics.reserveDeductionPct / 100)
        )
      : projectedBid - plot.baseCostInr;
  const repLocked = plot.status === 'open_tender' && player.reputation < plot.minReputation;
  const overCap = projectedBid > plot.budgetCapInr;
  const owner = plot.ownerId ? companies[plot.ownerId] : null;

  const topAiBid = auction?.bids.find((b) => b.companyId !== 'PLAYER' && !b.withdrawn) ?? null;
  const previewPlayerScored = previewNegotiationScores?.find((b) => b.companyId === 'PLAYER') ?? null;
  const previewTopAiScored = previewNegotiationScores?.find((b) => b.companyId !== 'PLAYER' && !b.withdrawn) ?? null;

  const toggleConcession = (id: NegotiationConcessionId) => {
    setConcessions((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2.5 sm:p-4 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Tender and Site Console for ${plot.name}`}
      data-testid="tender-bidding-modal"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Clean Single-Elevation Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-4 sm:px-5 py-3.5 bg-slate-950 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-400">
              <span className="text-amber-400 font-semibold uppercase tracking-wide">{plot.district}</span>
              {' · '}
              <span>{plot.buildingType} ({plot.floors} Floors)</span>
              {plot.status === 'open_tender' && (
                <>
                  {' · '}
                  <span className="font-mono tabular-nums text-emerald-400">
                    Closing in {Math.ceil(plot.tenderTimerSec)}s
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1 text-lg font-bold text-white truncate">{plot.name}</h2>
            <p className="text-xs text-slate-400 truncate">Client: {plot.clientName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tender modal"
            className="whitespace-nowrap shrink-0 p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-4 border-b border-slate-800 bg-slate-900 text-xs">
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
              <div className="text-slate-400 flex items-center gap-1">
                <IndianRupee className="w-3.5 h-3.5 text-amber-400" /> Est. Base Cost
              </div>
              <div className="mt-1 font-bold font-mono text-sm text-white tabular-nums">
                {formatInrCompact(plot.baseCostInr)}
              </div>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
              <div className="text-slate-400 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-sky-400" /> Budget Cap
              </div>
              <div className="mt-1 font-bold font-mono text-sm text-white tabular-nums">
                {formatInrCompact(plot.budgetCapInr)}
              </div>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
              <div className="text-slate-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> QCBS Weight
              </div>
              <div className="mt-1 font-bold font-mono text-xs text-slate-100 tabular-nums">
                {Math.round(plot.weights.price * 100)}% Price · {Math.round(plot.weights.rep * 100)}% Rep · {Math.round(plot.weights.speed * 100)}% Time
              </div>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
              <div className="text-slate-400 flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-violet-400" /> Min Reputation
              </div>
              <div className={`mt-1 font-bold font-mono text-sm tabular-nums ${repLocked ? 'text-rose-400' : 'text-emerald-300'}`}>
                {plot.minReputation} (Yours: {player.reputation})
              </div>
            </div>
          </div>

          {/* Open Tender Competitive Bidding & Interactive Negotiation Hall */}
          {plot.status === 'open_tender' && auction ? (
            <div className="p-4 space-y-4">
              {/* Stage Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div className="flex items-center gap-3 text-xs">
                  <span
                    className={`flex items-center gap-1.5 font-semibold ${
                      auction.phase === 'bidding' ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    1. Competitive Bidding (Round {auction.round}/{auction.maxRounds})
                  </span>
                  <span className="text-slate-600">→</span>
                  <span
                    className={`flex items-center gap-1.5 font-semibold ${
                      auction.phase === 'negotiation' ? 'text-sky-300' : 'text-slate-400'
                    }`}
                  >
                    <Handshake className="w-4 h-4" />
                    2. Tender Negotiation {auction.negotiationRound > 0 ? `(Step ${auction.negotiationRound})` : ''}
                  </span>
                </div>

                {auction.resolvedWinnerId && (
                  <div className="text-xs font-bold text-emerald-400">
                    Awarded: {companies[auction.resolvedWinnerId].name}
                  </div>
                )}
              </div>

              {repLocked && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                  Your company reputation ({player.reputation}) is below this tender&apos;s pre-qualification threshold ({plot.minReputation}). Complete earlier projects first to qualify.
                </div>
              )}

              {/* Competitive QCBS Standings Table */}
              <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Rank</th>
                      <th className="px-3 py-2">Bidder</th>
                      <th className="px-3 py-2 text-right">Quote (₹)</th>
                      <th className="px-3 py-2 text-right">Margin</th>
                      <th className="px-3 py-2 text-right">Days</th>
                      <th className="px-3 py-2 text-right">QCBS</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {auction.bids.map((b, idx) => {
                      const isPlayer = b.companyId === 'PLAYER';
                      return (
                        <tr
                          key={b.companyId}
                          className={`${isPlayer ? 'bg-blue-950/45 font-semibold' : ''} ${b.withdrawn ? 'opacity-50' : ''}`}
                        >
                          <td className="px-3 py-2 font-mono tabular-nums">
                            {b.withdrawn ? '—' : `#${idx + 1}`}
                          </td>
                          <td className="px-3 py-2">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: b.accentColor }}
                              />
                              <span className="text-white">{b.companyName}</span>
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-100">
                            {formatInrCompact(b.bidAmountInr)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {b.marginPct.toFixed(1)}%
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {b.proposedDays}d
                          </td>
                          <td className="px-3 py-2 text-right font-bold font-mono tabular-nums text-amber-300">
                            {b.totalScore.toFixed(1)}
                          </td>
                          <td className="px-3 py-2 text-[11px] text-slate-300">
                            {b.statusNote}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* STAGE 1: Competitive Bidding Controls */}
              {!auction.resolvedWinnerId && !repLocked && auction.phase === 'bidding' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3.5">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300 font-medium">Profit Margin %</span>
                      <span className={`font-mono font-bold tabular-nums ${marginPct < 0 ? 'text-rose-400' : 'text-emerald-300'}`}>
                        {marginPct.toFixed(1)}% ({formatInrCompact(projectedBid)})
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Player bid profit margin percentage"
                      min={-5}
                      max={25}
                      step={0.5}
                      value={marginPct}
                      onChange={(e) => setMarginPct(Number(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                    <div className="flex justify-between text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                      <span>Net Profit: {formatInrCompact(projectedProfit)}</span>
                      {overCap && <span className="text-rose-400 font-semibold">Over Budget Cap!</span>}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300 font-medium flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-sky-400" /> Schedule Duration
                      </span>
                      <span className="font-mono font-bold tabular-nums text-sky-300">
                        {days} Days
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Player proposed schedule days"
                      min={minDays}
                      max={maxDays}
                      step={1}
                      value={days}
                      onChange={(e) => setDays(Number(e.target.value))}
                      className="w-full accent-sky-500"
                    />
                    <div className="flex justify-between text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                      <span>Fast-Track: {minDays}d</span>
                      <span>Baseline: {plot.baseDays}d</span>
                    </div>
                  </div>
                </div>
              )}

              {/* STAGE 2: Interactive Tender Negotiation Table (Counter-Offers & Concessions) */}
              {!auction.resolvedWinnerId && !repLocked && auction.phase === 'negotiation' && (
                <div
                  className="rounded-lg border border-sky-500/40 bg-slate-950 p-4 space-y-4"
                  data-testid="negotiation-panel"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-800 pb-2.5">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                        <Handshake className="w-4 h-4 text-sky-400" />
                        Interactive Tender Negotiation Table
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Submit targeted commercial or technical concessions against{' '}
                        <strong className="text-slate-200">{topAiBid?.companyName ?? 'leading AI bidder'}</strong> to close the QCBS gap.
                      </p>
                    </div>
                    {concessionMetrics && (
                      <div className="sm:text-right font-mono tabular-nums text-xs shrink-0">
                        <div className="text-sky-300 font-bold">
                          Projected QCBS: {previewPlayerScored?.totalScore.toFixed(1) ?? '—'} vs Rival {previewTopAiScored?.totalScore.toFixed(1) ?? '—'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Concession Bonus: +{concessionMetrics.scoreBonus.toFixed(1)} pts · Net Est: {formatInrCompact(projectedProfit)}
                        </div>
                      </div>
                    )}
                  </div>

                  {auction.rivalNegotiationNote && (
                    <div
                      data-testid="rival-negotiation-reply"
                      className="rounded border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-200"
                    >
                      <strong>AI Counter-Response:</strong> {auction.rivalNegotiationNote}
                    </div>
                  )}

                  {/* Concession Levers Grid */}
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Select Client Concessions &amp; Value Engineering Terms
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {NEGOTIATION_CONCESSIONS.map((item) => {
                        const checked = concessions.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`concession-toggle-${item.id}`}
                            onClick={() => toggleConcession(item.id)}
                            className={`text-left rounded-lg border p-2.5 transition-colors ${
                              checked
                                ? 'border-sky-500 bg-sky-950/45 text-white'
                                : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-semibold leading-snug">{item.label}</span>
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                  checked
                                    ? 'bg-sky-500 border-sky-400 text-slate-950'
                                    : 'border-slate-600 bg-slate-950'
                                }`}
                              >
                                {checked && <Check className="w-3 h-3 stroke-[3]" />}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400 leading-snug">{item.shortDesc}</p>
                            <div className="mt-1.5 text-[10px] font-mono tabular-nums text-emerald-400">
                              +{item.scoreBonus.toFixed(1)} QCBS pts
                              {item.costReductionPct > 0 ? ` · -${item.costReductionPct}% direct cost` : ''}
                              {item.dayOffset !== 0 ? ` · ${item.dayOffset}d handover` : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fine-Tune Counter-Offer Sliders */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-300 font-medium">Counter-Offer Margin %</span>
                        <span className={`font-mono font-bold tabular-nums ${marginPct < 0 ? 'text-rose-400' : 'text-emerald-300'}`}>
                          {marginPct.toFixed(1)}% ({formatInrCompact(projectedBid)})
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Negotiation counter-offer margin percentage"
                        min={-5}
                        max={22}
                        step={0.5}
                        value={marginPct}
                        onChange={(e) => setMarginPct(Number(e.target.value))}
                        className="w-full accent-sky-500"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-300 font-medium">Base Duration (Pre-Concession)</span>
                        <span className="font-mono font-bold tabular-nums text-sky-300">
                          {days}d → {concessionMetrics?.effectiveDays ?? days}d effective
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Negotiation counter-offer days"
                        min={minDays}
                        max={maxDays}
                        step={1}
                        value={days}
                        onChange={(e) => setDays(Number(e.target.value))}
                        className="w-full accent-sky-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Live AI Counter-Bid & Negotiation Feed */}
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 max-h-24 overflow-y-auto space-y-1 text-[11px] text-slate-300">
                {auction.feedLog.map((line, i) => (
                  <div key={i} className="leading-snug">
                    <span className="text-amber-400 mr-1.5">•</span>
                    {line}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Active / Completed Site Inspection Panel */
            <div className="p-4 space-y-4">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-400">Awarded Contractor</div>
                  <div className="text-base font-bold text-white flex items-center gap-2 mt-0.5">
                    <span
                      className="w-3 h-3 rounded-sm"
                      style={{ backgroundColor: owner?.accentColor ?? '#64748b' }}
                    />
                    {owner?.name ?? 'Unassigned'}
                  </div>
                  <div className="text-xs text-slate-300 mt-1 font-mono tabular-nums">
                    Contract Value: {formatInrCompact(plot.awardedBidInr ?? plot.baseCostInr)} · Target: {plot.awardedDays ?? plot.baseDays} days
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-400">Site Progress</div>
                  <div className="text-2xl font-extrabold text-amber-300 font-mono tabular-nums">
                    {Math.round(plot.constructionPct)}%
                  </div>
                </div>
              </div>

              <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${Math.min(100, plot.constructionPct)}%`,
                    backgroundColor: owner?.accentColor ?? '#2563eb',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Action Bar */}
        <div className="shrink-0 border-t border-slate-800 bg-slate-950 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          {plot.status === 'open_tender' && auction ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
              >
                Walk Away
              </button>

              {!auction.resolvedWinnerId ? (
                auction.phase === 'bidding' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={repLocked}
                      data-testid="submit-round-bid-btn"
                      onClick={() => onStepBid(marginPct, days, false)}
                      className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-xs font-bold text-white"
                    >
                      {auction.round < auction.maxRounds ? `Submit Round ${auction.round} Bid` : 'Final Round Bid'}
                    </button>
                    <button
                      type="button"
                      disabled={repLocked}
                      data-testid="enter-negotiation-btn"
                      onClick={onEnterNegotiation}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-500/60 bg-sky-950/60 hover:bg-sky-900/70 disabled:opacity-40 text-xs font-bold text-sky-200"
                    >
                      <Handshake className="w-3.5 h-3.5" />
                      Negotiate Counter-Offer
                    </button>
                    <button
                      type="button"
                      disabled={repLocked}
                      data-testid="lock-award-btn"
                      onClick={() => onStepBid(marginPct, days, true)}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-xs font-bold text-slate-950"
                    >
                      Lock &amp; Award Tender
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="submit-counter-offer-btn"
                      onClick={() => onSubmitNegotiation(marginPct, days, concessions, false)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
                      Submit Counter-Offer
                    </button>
                    <button
                      type="button"
                      data-testid="finalize-negotiated-award-btn"
                      onClick={() => onSubmitNegotiation(marginPct, days, concessions, true)}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950"
                    >
                      Finalize Negotiated Award
                    </button>
                  </div>
                )
              ) : (
                <button
                  type="button"
                  data-testid="confirm-award-btn"
                  onClick={onClaimAward}
                  className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
                >
                  Confirm &amp; Mobilize Site
                </button>
              )}
            </>
          ) : (
            <div className="w-full flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
              >
                Close
              </button>
              {plot.ownerId === 'PLAYER' && (
                <button
                  type="button"
                  onClick={() => onOpenInBim(plot.presetId, plot.name)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
                >
                  <Building2 className="w-4 h-4" />
                  Inspect Engineering in BIM Studio
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
