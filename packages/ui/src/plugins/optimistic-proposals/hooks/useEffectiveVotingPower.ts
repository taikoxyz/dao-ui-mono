import { PUB_TAIKO_BRIDGE_ADDRESS } from "@/constants";
import type { OptimisticProposal } from "@/plugins/optimistic-proposals/utils/types";
import { computeEffectiveVotingPower } from "../utils/veto-progress";
import { usePastSupply } from "./usePastSupply";
import { useTokenPastVotes } from "./useTokenPastVotes";

/** The voting power the proposal's veto threshold is measured against, or undefined while it loads. */
export function useEffectiveVotingPower(proposal: OptimisticProposal | null | undefined): bigint | undefined {
  const snapshotTimestamp = proposal?.parameters?.snapshotTimestamp ?? BigInt(0);
  const pastSupply = usePastSupply(snapshotTimestamp);
  const { votes: bridgedVotes, status } = useTokenPastVotes(PUB_TAIKO_BRIDGE_ADDRESS, snapshotTimestamp);

  // useTokenPastVotes reports 0 while loading; that must not read as "the bridge holds no votes".
  const bridgedLoaded = !status.isLoading && !status.isError;

  return computeEffectiveVotingPower(
    pastSupply,
    bridgedLoaded ? bridgedVotes : undefined,
    proposal?.parameters?.unavailableL2
  );
}
