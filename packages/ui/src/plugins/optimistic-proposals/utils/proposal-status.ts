import { ProposalStatus } from "@aragon/ods";

/**
 * The status of a community proposal from its onchain flags and the contract's veto verdict
 * (isMinVetoRatioReached). An executed proposal needs no verdict: a vetoed one cannot be executed.
 * Anything else is unknown until the verdict is.
 */
export function deriveProposalStatus(
  proposal: { active: boolean; executed: boolean },
  vetoed: boolean | undefined
): ProposalStatus | undefined {
  if (proposal.executed) return ProposalStatus.EXECUTED;
  if (vetoed === undefined) return undefined;
  if (vetoed) return ProposalStatus.VETOED;
  return proposal.active ? ProposalStatus.ACTIVE : ProposalStatus.ACCEPTED;
}
