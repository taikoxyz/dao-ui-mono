import { getAbiItem } from "viem";
import { EmergencyMultisigPluginAbi } from "../artifacts/EmergencyMultisigPlugin";
import { getLogsUntilNow } from "@/utils/evm";
import { usePublicClient } from "wagmi";
import { PUB_CHAIN, PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS } from "@/constants";
import { useQuery } from "@tanstack/react-query";

const approvedEvent = getAbiItem({
  abi: EmergencyMultisigPluginAbi,
  name: "Approved",
});

export function useProposalApprovals(
  proposalId: string,
  snapshotBlock: bigint | undefined,
  approvalCount: number | undefined
) {
  const publicClient = usePublicClient({ chainId: PUB_CHAIN.id });

  return useQuery({
    queryKey: [
      "emergency-proposal-approved-event",
      PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS,
      proposalId.toString(),
      snapshotBlock?.toString() ?? "",
      approvalCount ?? 0,
      !!publicClient,
    ],
    queryFn: () => {
      if (!publicClient || !snapshotBlock || !approvalCount) return [];

      return getLogsUntilNow(
        PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS,
        approvedEvent,
        {
          // viem drops a bare 0n from the filter, which would match every proposal
          proposalId: [BigInt(proposalId)],
        },
        publicClient,
        snapshotBlock,
        approvalCount
      ).then((logs) => {
        return logs.flatMap((log) => log.args);
      });
    },
    retry: true,
    refetchOnMount: false,
    refetchOnReconnect: false,
    retryOnMount: true,
    staleTime: 1000 * 60 * 3,
  });
}
