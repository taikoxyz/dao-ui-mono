import { useEffect } from "react";
import { useBlockNumber, useReadContract } from "wagmi";
import { fromHex } from "viem";
import { ProposalMetadata, type RawAction } from "@/utils/types";
import { type OptimisticProposal, type OptimisticProposalResultType } from "@/plugins/optimistic-proposals/utils/types";
import { PUB_CHAIN, PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS } from "@/constants";
import { useMetadata } from "@/hooks/useMetadata";
import { OptimisticTokenVotingPluginAbi } from "../artifacts/OptimisticTokenVotingPlugin.sol";
import { parseProposalId } from "../utils/proposal-id";
import { sanitizeProposalMetadata } from "@/utils/proposalMetadata";

export function useProposal(proposalId?: bigint, autoRefresh = false) {
  const { data: blockNumber } = useBlockNumber({ chainId: PUB_CHAIN.id, watch: true });

  // Proposal onchain data
  const {
    data: proposalResult,
    error: proposalError,
    fetchStatus: proposalFetchStatus,
    refetch: proposalRefetch,
  } = useReadContract({
    address: PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS,
    abi: OptimisticTokenVotingPluginAbi,
    functionName: "getProposal",
    args: [proposalId ?? BigInt(0)],
    chainId: PUB_CHAIN.id,
  });

  useEffect(() => {
    if (autoRefresh) proposalRefetch();
  }, [blockNumber, autoRefresh, proposalRefetch]);

  // JSON metadata
  const metadataUri = fromHex(proposalResult?.[4] ?? "0x", "string");
  const {
    data: metadataContent,
    isLoading: metadataLoading,
    error: metadataError,
  } = useMetadata<ProposalMetadata>(metadataUri);

  const proposal = arrangeProposalData(proposalId, proposalResult, sanitizeProposalMetadata(metadataContent));

  return {
    proposal,
    refetch: proposalRefetch,
    status: {
      proposalReady: proposalFetchStatus === "idle",
      proposalLoading: proposalFetchStatus === "fetching",
      proposalError,
      metadataReady: !metadataError && !metadataLoading && !!metadataContent,
      metadataLoading,
      // react-query reports no error as null, so compare truthiness, not against undefined.
      metadataError: !!metadataError,
    },
  };
}

// Helpers

function arrangeProposalData(
  proposalId?: bigint,
  proposalResult?: OptimisticProposalResultType,
  metadata?: ProposalMetadata
): OptimisticProposal | null {
  if (!proposalResult || !proposalId) return null;

  const { index, startDate: vetoStartDate, endDate: vetoEndDate } = parseProposalId(proposalId);

  return {
    id: proposalId,
    index,
    actions: proposalResult[5] as Array<RawAction>,
    active: proposalResult[0],
    executed: proposalResult[1],
    parameters: {
      minVetoRatio: proposalResult[2].minVetoRatio,
      unavailableL2: proposalResult[2].unavailableL2,
      snapshotTimestamp: proposalResult[2].snapshotTimestamp,
      vetoStartDate: BigInt(vetoStartDate),
      vetoEndDate: BigInt(vetoEndDate),
    },
    vetoTally: proposalResult[3],
    allowFailureMap: proposalResult[6],
    title: metadata?.title ?? "",
    summary: metadata?.summary ?? "",
    description: metadata?.description ?? "",
    resources: metadata?.resources ?? [],
  };
}
