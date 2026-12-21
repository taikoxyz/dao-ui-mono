/** minVetoRatio is expressed in parts per million, like the contract's RATIO_BASE. */
export const VETO_RATIO_BASE = 1_000_000n;

/** The contract's _applyRatioCeiled: value * ratio / RATIO_BASE, rounded up. */
export function applyRatioCeiled(value: bigint, ratio: number): bigint {
  const product = value * BigInt(ratio);
  return product / VETO_RATIO_BASE + (product % VETO_RATIO_BASE === 0n ? 0n : 1n);
}

function ceilDiv(numerator: bigint, denominator: bigint): bigint {
  return numerator / denominator + (numerator % denominator === 0n ? 0n : 1n);
}

/** Values read from the OptimisticTokenVoting plugin; undefined while they load. */
export interface VetoReads {
  /** effectiveVotingPower(snapshotTimestamp, true) */
  powerWithL2?: bigint;
  /** effectiveVotingPower(snapshotTimestamp, false): the bridge's votes excluded */
  powerWithoutL2?: bigint;
  /** isMinVetoRatioReached(proposalId) */
  minVetoRatioReached?: boolean;
}

export interface VetoContext {
  unavailableL2: boolean;
  vetoEndDate: bigint;
  /** Governance setting, in seconds; undefined while it loads. */
  l2AggregationGracePeriod?: number | bigint;
  nowSeconds: number;
  vetoTally: bigint;
  minVetoRatio: number;
}

export type L2WindowPhase = "no-l2" | "open" | "closed";

/**
 * Where the proposal stands relative to the L2 aggregation window. The contract's verdict can change
 * when the window closes even without new vetoes, so this is part of what the verdict depends on.
 * Undefined while the grace period is loading.
 */
export function getL2WindowPhase(
  context: Pick<VetoContext, "unavailableL2" | "vetoEndDate" | "l2AggregationGracePeriod" | "nowSeconds">
): L2WindowPhase | undefined {
  if (context.unavailableL2) return "no-l2";
  if (context.l2AggregationGracePeriod === undefined) return undefined;
  const windowEnd = context.vetoEndDate + BigInt(context.l2AggregationGracePeriod);
  return BigInt(Math.floor(context.nowSeconds)) < windowEnd ? "open" : "closed";
}

/**
 * Mirrors the contract's _proposalUsesL2Vetoes. It counts L2 voting power when L2 vetoes can still be
 * aggregated, and afterwards only if any were aggregated. aggregatedL2Balance is not exposed by the
 * contract, so once the window has closed the answer is taken from whichever measure agrees with
 * isMinVetoRatioReached; when both agree, the bridge-excluded measure (no L2 vetoes, the common case).
 */
export function resolveUsesL2Vetoes(context: VetoContext, reads: VetoReads): boolean | undefined {
  const phase = getL2WindowPhase(context);
  if (phase === undefined) return undefined;
  if (phase !== "closed") return phase === "open";

  const { powerWithL2, powerWithoutL2, minVetoRatioReached } = reads;
  if (powerWithL2 !== undefined && powerWithoutL2 !== undefined && minVetoRatioReached !== undefined) {
    const reachedWithL2 = context.vetoTally >= applyRatioCeiled(powerWithL2, context.minVetoRatio);
    const reachedWithoutL2 = context.vetoTally >= applyRatioCeiled(powerWithoutL2, context.minVetoRatio);
    if (reachedWithL2 === minVetoRatioReached && reachedWithoutL2 !== minVetoRatioReached) return true;
  }
  return false;
}

/** The voting power the proposal's veto is measured against, or undefined while it loads. */
export function resolveEffectiveVotingPower(context: VetoContext, reads: VetoReads): bigint | undefined {
  const usesL2 = resolveUsesL2Vetoes(context, reads);
  if (usesL2 === undefined) return undefined;
  return usesL2 ? reads.powerWithL2 : reads.powerWithoutL2;
}

export interface VetoProgress {
  /** Both the voting power and the ratio are known, so every figure below is defined. */
  loaded: boolean;
  requiredToVeto?: bigint;
  /** The veto threshold as a percentage of voting power; known as soon as the proposal loads. */
  thresholdPercentage?: number;
  /** Vetoes cast as a percentage of voting power. */
  vetoPercentage?: number;
  /** Further vetoes needed, as a percentage of voting power, rounded up so it never reads 0 early. */
  remainingPercentage?: number;
  /** How far vetoes have got towards the threshold: 100 only once it is reached, below 100 until then. */
  progressPercentage?: number;
  thresholdReached: boolean;
}

/**
 * @param contractReached isMinVetoRatioReached from the contract; it decides when given, so the card
 *   always agrees with the chain even where the voting power shown is an inference.
 */
export function getVetoProgress(
  vetoCount: bigint,
  effectiveVotingPower: bigint | undefined,
  minVetoRatio: number | undefined,
  contractReached?: boolean
): VetoProgress {
  const thresholdPercentage = minVetoRatio === undefined ? undefined : minVetoRatio / 10_000;
  if (effectiveVotingPower === undefined || minVetoRatio === undefined) {
    return { loaded: false, thresholdPercentage, thresholdReached: contractReached ?? false };
  }

  const requiredToVeto = applyRatioCeiled(effectiveVotingPower, minVetoRatio);
  const thresholdReached = contractReached ?? vetoCount >= requiredToVeto;
  const percentOfPower = (amount: bigint) =>
    effectiveVotingPower > 0n ? Number((10_000n * amount) / effectiveVotingPower) / 100 : 0;
  const remaining = requiredToVeto > vetoCount ? requiredToVeto - vetoCount : 0n;
  const remainingPercentage =
    remaining > 0n && effectiveVotingPower > 0n ? Number(ceilDiv(10_000n * remaining, effectiveVotingPower)) / 100 : 0;
  const rawProgress = requiredToVeto > 0n ? Number((10_000n * vetoCount) / requiredToVeto) / 100 : 100;
  const progressPercentage = thresholdReached ? 100 : Math.min(rawProgress, 99.99);

  return {
    loaded: true,
    requiredToVeto,
    thresholdPercentage,
    vetoPercentage: percentOfPower(vetoCount),
    remainingPercentage,
    progressPercentage,
    thresholdReached,
  };
}

/** A percentage rounded down to `decimals`, so a figure just short of a threshold never displays as it. */
export function formatPercentDown(value: number, decimals: number): string {
  const scale = 10 ** decimals;
  return (Math.floor(value * scale + 1e-9) / scale).toFixed(decimals);
}
