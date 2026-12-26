import { useEffect } from "react";
import { BaseError, ChainMismatchError } from "viem";
import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { useProposal } from "./useProposal";
import { useUserHasVetoed } from "@/plugins/optimistic-proposals/hooks/useUserHasVetoed";
import { useUserCanVeto } from "@/plugins/optimistic-proposals/hooks/useUserCanVeto";
import { OptimisticTokenVotingPluginAbi } from "@/plugins/optimistic-proposals/artifacts/OptimisticTokenVotingPlugin.sol";
import { useAlerts, type AlertContextProps } from "@/context/Alerts";
import { PUB_CHAIN, PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS } from "@/constants";
import { useProposalId } from "./useProposalId";

export function useProposalVeto(index: number) {
  const { proposalId } = useProposalId(index);

  const { proposal, status: proposalFetchStatus, refetch: refetchProposal } = useProposal(proposalId, true);
  const { hasVetoed, refetch: refetchHasVetoed } = useUserHasVetoed(proposalId);

  const { addAlert } = useAlerts() as AlertContextProps;
  const { writeContract: vetoWrite, data: vetoTxHash, error: vetoingError, status: vetoingStatus } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    chainId: PUB_CHAIN.id,
    hash: vetoTxHash,
  });
  const { canVeto, refetch: refetchCanVeto } = useUserCanVeto(proposalId);

  useEffect(() => {
    if (vetoingStatus === "idle" || vetoingStatus === "pending") return;
    else if (vetoingStatus === "error") {
      if (vetoingError?.message?.startsWith("User rejected the request")) {
        addAlert("The transaction signature was declined", {
          description: "Nothing will be sent to the network",
          timeout: 4 * 1000,
        });
      } else {
        const isWrongChain =
          vetoingError instanceof BaseError && vetoingError.walk((err) => err instanceof ChainMismatchError);
        addAlert("Could not register the veto", {
          type: "error",
          description: isWrongChain ? `Switch your wallet to ${PUB_CHAIN.name} and try again` : undefined,
        });
      }
      return;
    }

    // success
    if (!vetoTxHash) return;
    else if (isConfirming) {
      addAlert("Veto submitted", {
        description: "Waiting for the transaction to be validated",
        txHash: vetoTxHash,
      });
      return;
    } else if (!isConfirmed) return;

    addAlert("Veto registered", {
      description: "The transaction has been validated",
      type: "success",
      txHash: vetoTxHash,
    });
    refetchCanVeto();
    refetchProposal();
    refetchHasVetoed();
  }, [
    vetoingStatus,
    vetoTxHash,
    isConfirming,
    isConfirmed,
    addAlert,
    refetchCanVeto,
    refetchProposal,
    refetchHasVetoed,
    vetoingError,
  ]);

  const vetoProposal = () => {
    vetoWrite({
      chainId: PUB_CHAIN.id,
      abi: OptimisticTokenVotingPluginAbi,
      address: PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS,
      functionName: "veto",
      args: [proposalId ?? BigInt(0)],
    });
  };

  return {
    proposal,
    proposalFetchStatus,
    hasVetoed,
    canVeto: !!canVeto,
    isConfirming: vetoingStatus === "pending" || isConfirming,
    isConfirmed,
    vetoProposal,
  };
}
