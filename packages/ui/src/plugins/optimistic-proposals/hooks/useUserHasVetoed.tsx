import { useAccount, useReadContract } from "wagmi";
import { OptimisticTokenVotingPluginAbi } from "@/plugins/optimistic-proposals/artifacts/OptimisticTokenVotingPlugin.sol";
import { PUB_CHAIN, PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS } from "@/constants";

export function useUserHasVetoed(proposalId?: bigint) {
  const { address } = useAccount();

  const { data: hasVetoed, refetch } = useReadContract({
    chainId: PUB_CHAIN.id,
    address: PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS,
    abi: OptimisticTokenVotingPluginAbi,
    functionName: "hasVetoed",
    args: [proposalId ?? BigInt(0), address!],
    query: {
      enabled: !!address && proposalId !== undefined,
    },
  });

  return { hasVetoed, refetch };
}
