import { useReadContracts } from "wagmi";
import { PUB_CHAIN, PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS } from "@/constants";
import type { OptimisticProposal } from "@/plugins/optimistic-proposals/utils/types";
import { OptimisticTokenVotingPluginAbi } from "../artifacts/OptimisticTokenVotingPlugin.sol";
import { getL2WindowPhase, resolveEffectiveVotingPower, type VetoContext } from "../utils/veto-progress";
import { useGovernanceSettings } from "./useGovernanceSettings";

export interface VetoState {
  /** The voting power the veto is measured against; undefined while it loads or if it failed. */
  effectiveVotingPower?: bigint;
  /** isMinVetoRatioReached from the contract; undefined while it loads or if it failed. */
  thresholdReached?: boolean;
  /** The plugin reads failed after wagmi's retries; show an error instead of waiting forever. */
  isError: boolean;
}

/**
 * Veto figures for a community proposal, read from the OptimisticTokenVoting plugin itself rather than
 * derived from the token: the plugin's effectiveVotingPower excludes the bridge's votes by its own
 * rule, and isMinVetoRatioReached is the onchain verdict, rounding included.
 */
export function useVetoState(proposal: OptimisticProposal | null | undefined): VetoState {
  const { governanceSettings, error: settingsError } = useGovernanceSettings();
  const snapshotTimestamp = proposal?.parameters.snapshotTimestamp ?? BigInt(0);
  const proposalId = proposal?.id ?? BigInt(0);
  const plugin = {
    chainId: PUB_CHAIN.id,
    address: PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS,
    abi: OptimisticTokenVotingPluginAbi,
  };

  const context: VetoContext | undefined = proposal
    ? {
        unavailableL2: proposal.parameters.unavailableL2,
        vetoEndDate: proposal.parameters.vetoEndDate,
        l2AggregationGracePeriod: governanceSettings.l2AggregationGracePeriod,
        nowSeconds: Date.now() / 1000,
        vetoTally: proposal.vetoTally,
        minVetoRatio: proposal.parameters.minVetoRatio,
      }
    : undefined;
  const windowPhase = context && getL2WindowPhase(context);

  const { data, isSuccess, isError } = useReadContracts({
    allowFailure: false,
    // The verdict changes as vetoes arrive, and when the L2 aggregation window closes. The proposal is
    // refetched every block, re-rendering this hook, so keying on both re-reads the plugin exactly
    // when either changes, shared by every component using this hook.
    scopeKey: `veto-state-${proposal?.vetoTally ?? ""}-${windowPhase ?? "unknown"}`,
    contracts: [
      { ...plugin, functionName: "effectiveVotingPower", args: [snapshotTimestamp, true] },
      { ...plugin, functionName: "effectiveVotingPower", args: [snapshotTimestamp, false] },
      { ...plugin, functionName: "isMinVetoRatioReached", args: [proposalId] },
    ],
    // Keep showing the previous figures while a new tally is re-read, instead of flashing back to "-".
    query: { enabled: !!proposal, placeholderData: (previous) => previous },
  });

  if (!context || !isSuccess || !data) return { isError: isError || !!settingsError };

  const [powerWithL2, powerWithoutL2, minVetoRatioReached] = data;
  const effectiveVotingPower = resolveEffectiveVotingPower(context, {
    powerWithL2,
    powerWithoutL2,
    minVetoRatioReached,
  });

  return { effectiveVotingPower, thresholdReached: minVetoRatioReached, isError: !!settingsError };
}
