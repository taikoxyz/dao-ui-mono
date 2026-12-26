import { useEffect } from "react";
import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { useProposal } from "./useProposal";
import { useUserCanApprove } from "@/plugins/multisig/hooks/useUserCanApprove";
import { MultisigPluginAbi } from "@/plugins/multisig/artifacts/MultisigPlugin";
import { useAlerts, AlertContextProps } from "@/context/Alerts";
import { PUB_CHAIN, PUB_MULTISIG_PLUGIN_ADDRESS } from "@/constants";
import { useProposalApprovals } from "./useProposalApprovals";
import { useRouter } from "next/router";

export function useProposalApprove(proposalId: string) {
  const { push } = useRouter();

  const { proposal, status: proposalFetchStatus, refetch: refetchProposal } = useProposal(proposalId, true);
  const { data: approvals, refetch: refetchApprovals } = useProposalApprovals(
    proposalId,
    proposal?.parameters.snapshotBlock
  );

  const { addAlert } = useAlerts() as AlertContextProps;
  const {
    writeContract: approveWrite,
    data: approveTxHash,
    error: approveError,
    status: approveStatus,
  } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    chainId: PUB_CHAIN.id,
    hash: approveTxHash,
  });
  const {
    canApprove,
    isFetching: canApproveFetching,
    error: canApproveError,
    refetch: refetchCanApprove,
  } = useUserCanApprove(proposalId);

  useEffect(() => {
    if (approveStatus === "idle" || approveStatus === "pending") return;
    else if (approveStatus === "error") {
      if (approveError?.message?.startsWith("User rejected the request")) {
        addAlert("The transaction signature was declined", {
          description: "Nothing will be sent to the network",
          timeout: 4 * 1000,
        });
      } else {
        console.error(approveError);
        addAlert("Could not approve the proposal", {
          type: "error",
          description:
            "Check that you were part of the multisig when the proposal was created and that the proposal doesn't contain actions that could revert",
        });
      }
      return;
    }

    // success
    if (!approveTxHash) return;
    else if (isConfirming) {
      addAlert("Approval submitted", {
        description: "Waiting for the transaction to be validated",
        txHash: approveTxHash,
      });
      return;
    } else if (!isConfirmed) return;

    addAlert("Approval registered", {
      description: "The transaction has been validated",
      type: "success",
      txHash: approveTxHash,
    });

    setTimeout(() => {
      push("/");
      window.scroll(0, 0);
    }, 1000 * 2);
    refetchCanApprove();
    refetchProposal();
    refetchApprovals();
  }, [
    approveStatus,
    approveTxHash,
    isConfirming,
    isConfirmed,
    addAlert,
    approveError,
    push,
    refetchApprovals,
    refetchCanApprove,
    refetchProposal,
  ]);

  const approveProposal = () => {
    approveWrite({
      chainId: PUB_CHAIN.id,
      abi: MultisigPluginAbi,
      address: PUB_MULTISIG_PLUGIN_ADDRESS,
      functionName: "approve",
      args: [BigInt(proposalId), true],
    });
  };

  return {
    proposal,
    proposalFetchStatus,
    approvals,
    // tri-state: undefined = eligibility never determined; do not collapse to false
    canApprove,
    canApproveFetching,
    canApproveError,
    refetchCanApprove,
    isConfirming: approveStatus === "pending" || isConfirming,
    isConfirmed,
    approveProposal,
  };
}
