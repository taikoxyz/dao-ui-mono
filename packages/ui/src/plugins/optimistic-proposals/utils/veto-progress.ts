/** minVetoRatio is expressed in parts per million, like the contract's RATIO_BASE. */
export const VETO_RATIO_BASE = 1_000_000n;

/**
 * The voting power a veto is measured against: the snapshot supply, minus the bridge's votes when L2
 * voting power is unavailable for the proposal. This is the same rule the proposal status hooks use
 * to decide whether a proposal is vetoed, so the veto card and the status tag agree.
 *
 * Returns undefined until every input it depends on has loaded. A snapshot supply of 0 means "not
 * loaded": a proposal cannot be created with zero voting power.
 */
export function computeEffectiveVotingPower(
  pastSupply: bigint | undefined,
  bridgedVotes: bigint | undefined,
  unavailableL2: boolean | undefined
): bigint | undefined {
  if (!pastSupply || unavailableL2 === undefined) return undefined;
  if (!unavailableL2) return pastSupply;
  if (bridgedVotes === undefined) return undefined;
  return bridgedVotes >= pastSupply ? 0n : pastSupply - bridgedVotes;
}

export interface VetoProgress {
  /** Both the voting power and the ratio are known, so every figure below is defined. */
  loaded: boolean;
  requiredToVeto?: bigint;
  /** The veto threshold as a percentage of voting power; known as soon as the proposal loads. */
  thresholdPercentage?: number;
  /** Vetoes cast as a percentage of voting power. */
  vetoPercentage?: number;
  /** How far vetoes have got towards the threshold, capped at 100. */
  progressPercentage?: number;
  thresholdReached: boolean;
}

export function getVetoProgress(
  vetoCount: bigint,
  effectiveVotingPower: bigint | undefined,
  minVetoRatio: number | undefined
): VetoProgress {
  const thresholdPercentage = minVetoRatio === undefined ? undefined : minVetoRatio / 10_000;
  if (!effectiveVotingPower || minVetoRatio === undefined) {
    return { loaded: false, thresholdPercentage, thresholdReached: false };
  }

  // Integer math end to end, exactly as the contract computes its minimum veto voting power.
  const requiredToVeto = (effectiveVotingPower * BigInt(minVetoRatio)) / VETO_RATIO_BASE;
  const thresholdReached = vetoCount >= requiredToVeto;
  const vetoPercentage = Number((10_000n * vetoCount) / effectiveVotingPower) / 100;
  const progressPercentage =
    requiredToVeto > 0n ? Math.min(Number((10_000n * vetoCount) / requiredToVeto) / 100, 100) : 100;

  return { loaded: true, requiredToVeto, thresholdPercentage, vetoPercentage, progressPercentage, thresholdReached };
}
