import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceCityWorldSimulation,
  applyAwardToCityState,
  buildCityColliders,
  computeCompanyFinancialHealth,
  createAuctionForPlot,
  createInitialCityGameState,
  enterAuctionNegotiation,
  getLeaderboard,
  scoreBidsQCBS,
  stepAuctionWithPlayerBid,
  submitNegotiationCounterOffer,
} from './cityEngine';
import { BUILDING_MODEL_PRESETS } from '../bim/presets';
import { resolveWalkCollision } from '../bim/walkthrough';

test('cityEngine initializes 4 competitive companies with portfolios and 6 valid Tamil Nadu tender plots', () => {
  const state = createInitialCityGameState('Kaveri Builders & Infra');

  assert.equal(Object.keys(state.companies).length, 4);
  assert.ok(state.companies.PLAYER);
  assert.ok(state.companies['AI-CHOLA']);
  assert.ok(state.companies['AI-PALLAVA']);
  assert.ok(state.companies['AI-KONGU']);

  // Every AI rival has seeded financial health, aggressiveness, and past project portfolio
  for (const id of ['PLAYER', 'AI-CHOLA', 'AI-PALLAVA', 'AI-KONGU'] as const) {
    const comp = state.companies[id];
    assert.ok(comp.pastProjects.length >= 2, `${id} should have pre-campaign portfolio`);
    assert.ok(comp.aggressivenessIndex > 0);
    const health = computeCompanyFinancialHealth(comp, state.plots);
    assert.ok(['Strong', 'Balanced', 'Stretched', 'Under-Bidding Risk'].includes(health.solvencyStatus));
  }

  assert.equal(state.plots.length, 6);
  const presetIds = new Set(BUILDING_MODEL_PRESETS.map((p) => p.id));
  for (const plot of state.plots) {
    assert.equal(plot.status, 'open_tender');
    assert.equal(plot.ownerId, null);
    assert.ok(presetIds.has(plot.presetId), `Plot ${plot.id} references unknown preset ${plot.presetId}`);
  }
});

test('scoreBidsQCBS ranks bids accurately and penalizes over-budget offers', () => {
  const state = createInitialCityGameState();
  const plot = state.plots[0]; // Anna Nagar

  const scored = scoreBidsQCBS(
    [
      {
        companyId: 'PLAYER',
        companyName: 'Player Firm',
        accentColor: '#2563EB',
        bidAmountInr: plot.baseCostInr + 2_00_000, // under budget cap
        marginPct: 4.2,
        proposedDays: plot.baseDays - 8,
        reputation: 45,
        statusNote: 'Competitive offer',
        withdrawn: false,
      },
      {
        companyId: 'AI-CHOLA',
        companyName: 'Chola Infra Corp',
        accentColor: '#EA580C',
        bidAmountInr: plot.budgetCapInr + 12_00_000, // over cap!
        marginPct: 22,
        proposedDays: plot.baseDays + 5,
        reputation: 28,
        statusNote: 'Over cap',
        withdrawn: false,
      },
      {
        companyId: 'AI-KONGU',
        companyName: 'Kongu Works',
        accentColor: '#16A34A',
        bidAmountInr: plot.baseCostInr + 5_00_000,
        marginPct: 10,
        proposedDays: plot.baseDays,
        reputation: 40,
        statusNote: 'Withdrew',
        withdrawn: true,
      },
    ],
    plot
  );

  assert.equal(scored[0].companyId, 'PLAYER');
  assert.ok(scored[0].totalScore > scored[1].totalScore);
  const withdrawnRow = scored.find((b) => b.companyId === 'AI-KONGU');
  assert.equal(withdrawnRow?.totalScore, 0);
});

test('stepAuctionWithPlayerBid triggers adaptive AI counter-bids and resolves competitive winner', () => {
  const state = createInitialCityGameState();
  const plot = state.plots[0]; // Anna Nagar
  let auction = createAuctionForPlot(state, plot.id);

  assert.equal(auction.round, 1);
  assert.equal(auction.bids.length, 4);

  // Player submits an aggressive 4.5% margin & fast 84-day schedule
  auction = stepAuctionWithPlayerBid(state, auction, 4.5, 84, false);
  assert.equal(auction.round, 2);
  assert.ok(auction.feedLog.length >= 2);

  // At least one AI competitor must respond (either counter-bidding lower or holding/withdrawing)
  const aiEntriesR2 = auction.bids.filter((b) => b.companyId !== 'PLAYER');
  assert.ok(
    aiEntriesR2.some((b) => b.marginPct < 10.5 || b.withdrawn),
    'Expected AI competitors to react competitively to aggressive player bid'
  );

  // AI competitors never breach their floorMarginPct
  for (const aiBid of aiEntriesR2) {
    const floor = state.companies[aiBid.companyId].floorMarginPct;
    assert.ok(
      aiBid.marginPct >= floor - 0.01,
      `${aiBid.companyId} margin ${aiBid.marginPct} fell below floor ${floor}`
    );
  }

  // Opening high-margin bid should lose to AI competition
  assert.notEqual(createAuctionForPlot(state, plot.id).bids[0].companyId, 'PLAYER');

  // Round 3 sharp lean bid + fast schedule beats AI counter-bids
  auction = stepAuctionWithPlayerBid(state, auction, 3.5, 74, false);
  auction = stepAuctionWithPlayerBid(state, auction, 3.5, 74, true);
  assert.ok(auction.resolvedWinnerId !== null);
  assert.equal(auction.resolvedWinnerId, 'PLAYER');
});

test('proactive AI competitive bidding updates plot liveAiBids and rival bidHistory in real time', () => {
  let state = createInitialCityGameState();
  const initialCholaBids = state.companies['AI-CHOLA'].bidsSubmitted;

  // Step simulation across mid-tender timer thresholds
  state.simSpeed = 5;
  for (let i = 0; i < 65; i++) {
    state = advanceCityWorldSimulation(state, 0.25);
  }

  const tambaram = state.plots.find((p) => p.id === 'PLOT-TAMBARAM')!;
  assert.ok((tambaram.liveAiBids?.length ?? 0) === 3, 'AI rivals should actively post live competitive bids on open tenders');
  assert.ok(state.companies['AI-CHOLA'].bidsSubmitted > initialCholaBids);
  assert.ok(state.companies['AI-CHOLA'].bidHistory.length >= 2);
});

test('interactive tender negotiation step applies concessions, evaluates AI reaction, and awards contract', () => {
  const state = createInitialCityGameState();
  const plot = state.plots[1]; // T. Nagar Retail Plaza
  let auction = createAuctionForPlot(state, plot.id);

  // Step 1: Enter Round 2 and switch to Negotiation Phase
  auction = stepAuctionWithPlayerBid(state, auction, 9.0, plot.baseDays - 4, false);
  auction = enterAuctionNegotiation(state, auction);
  assert.equal(auction.phase, 'negotiation');

  // Step 2: Submit counter-offer with BIM Value Engineering + 24m DLP Warranty + Penalty Guarantee
  auction = submitNegotiationCounterOffer(state, auction, {
    marginPct: 6.5,
    proposedDays: plot.baseDays - 8,
    concessions: ['bim_value_eng', 'extended_dlp', 'penalty_accel'],
    finalizeNow: false,
  });

  assert.equal(auction.negotiationRound, 2);
  assert.ok(auction.negotiationBonusScore >= 10, 'Concessions should grant client evaluation bonus score');
  assert.ok(auction.rivalNegotiationNote && auction.rivalNegotiationNote.length > 0);
  const playerRow = auction.bids.find((b) => b.companyId === 'PLAYER')!;
  assert.equal(playerRow.companyId, 'PLAYER');

  // Step 3: Finalize negotiated deal
  auction = submitNegotiationCounterOffer(state, auction, {
    marginPct: 6.0,
    proposedDays: plot.baseDays - 8,
    concessions: ['bim_value_eng', 'extended_dlp', 'penalty_accel'],
    finalizeNow: true,
  });
  assert.equal(auction.phase, 'awarded');
  assert.ok(auction.resolvedWinnerId !== null);
});

test('multi-site non-linear simulation runs concurrent builds, claims expired tenders for AI, and updates portfolios', () => {
  let state = createInitialCityGameState();
  const anna = state.plots.find((p) => p.id === 'PLOT-ANNA')!;
  const tnagar = state.plots.find((p) => p.id === 'PLOT-TNAGAR')!;

  const playerStartCash = state.companies.PLAYER.cashInr;
  const playerInitialHistoryLen = state.companies.PLAYER.pastProjects.length;
  const annaBid = anna.baseCostInr + 5_00_000;
  const tnagarBid = tnagar.baseCostInr + 12_00_000;

  state = applyAwardToCityState(state, anna.id, 'PLAYER', annaBid, 90);
  state = applyAwardToCityState(state, tnagar.id, 'AI-CHOLA', tnagarBid, 130);

  assert.equal(state.companies.PLAYER.activeCount, 1);
  assert.equal(state.companies['AI-CHOLA'].activeCount, 1);
  assert.equal(
    state.companies.PLAYER.cashInr,
    playerStartCash + Math.round(annaBid * 0.2),
    'Mobilization advance (20%) must be credited immediately'
  );

  // Advance world simulation until Anna Nagar finishes & other expired tenders auto-award to AI rivals
  state.simSpeed = 5;
  for (let i = 0; i < 650; i++) {
    state = advanceCityWorldSimulation(state, 0.25);
    if (state.gameOutcome !== 'ongoing') break;
  }

  const finishedAnna = state.plots.find((p) => p.id === 'PLOT-ANNA')!;
  assert.equal(finishedAnna.status, 'completed');
  assert.equal(finishedAnna.settled, true);
  assert.ok(state.companies.PLAYER.completedCount >= 1);
  assert.ok(state.companies.PLAYER.pastProjects.length > playerInitialHistoryLen, 'Completed project appended to portfolio');
  assert.ok(state.companies.PLAYER.netProfitInr > 0);

  const aiOwnedCount = state.plots.filter((p) => p.ownerId && p.ownerId !== 'PLAYER').length;
  assert.ok(aiOwnedCount >= 4, `Expected AI rivals to claim expired tenders, got ${aiOwnedCount}`);

  assert.notEqual(state.gameOutcome, 'ongoing');
  const board = getLeaderboard(state.companies, state.plots);
  assert.equal(board.length, 4);
  assert.equal(board[0].rank, 1);
});

test('insolvency defeat condition triggers when player working capital drops below -5L', () => {
  let state = createInitialCityGameState();
  state.companies.PLAYER.cashInr = -6_00_000;
  state = advanceCityWorldSimulation(state, 0.1);
  assert.equal(state.gameOutcome, 'defeat');
  assert.ok(state.outcomeReason?.toLowerCase().includes('insolvency'));
});

test('city spawn point (-14, 9.5) and vehicle spot (-10, 8.2) are clear of colliders', () => {
  const state = createInitialCityGameState();
  const colliders = buildCityColliders(state.plots).map((c) => ({
    minX: c.minX,
    maxX: c.maxX,
    minZ: c.minZ,
    maxZ: c.maxZ,
    kind: 'wall' as const,
  }));
  const bounds = { minX: -128, maxX: 128, minZ: -128, maxZ: 128 };

  const playerPos = resolveWalkCollision(-14, 9.5, -14, 9.5, 0.45, colliders, bounds);
  assert.ok(Math.abs(playerPos.x - -14) < 0.01);
  assert.ok(Math.abs(playerPos.z - 9.5) < 0.01);

  const suvPos = resolveWalkCollision(-10, 8.2, -10, 8.2, 1.3, colliders, bounds);
  assert.ok(Math.abs(suvPos.x - -10) < 0.01);
  assert.ok(Math.abs(suvPos.z - 8.2) < 0.01);
});

