import { useEffect } from "react";
import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { useProposal } from "./useProposal";
import { useUserCanApprove } from "@/plugins/emergency-multisig/hooks/useUserCanApprove";
import { EmergencyMultisigPluginAbi } from "@/plugins/emergency-multisig/artifacts/EmergencyMultisigPlugin";
import { useAlerts, AlertContextProps } from "@/context/Alerts";
import { PUB_CHAIN, PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS } from "@/constants";
import { useProposalApprovals } from "./useProposalApprovals";
import { useRouter } from "next/router";

export function useProposalApprove(proposalId: string) {
  const { push } = useRouter();
  const { proposal, integrity, status: proposalFetchStatus, refetch: refetchProposal } = useProposal(proposalId, true);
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
    hash: approveTxHash,
    chainId: PUB_CHAIN.id,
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
          description: "Check that you were part of the multisig when the proposal was created",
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
    // Never approve a payload that was not checked against the onchain commitments:
    // approval is by proposalId, so a decoy payload would approve the committed actions.
    if (integrity.status !== "verified") {
      addAlert("Cannot approve this proposal", {
        type: "error",
        description: "The decrypted proposal could not be matched to what was committed onchain",
      });
      return;
    }
    approveWrite({
      abi: EmergencyMultisigPluginAbi,
      address: PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS,
      functionName: "approve",
      args: [BigInt(proposalId)],
      // The commitments were read and verified on PUB_CHAIN; never approve on another chain.
      chainId: PUB_CHAIN.id,
    });
  };

  return {
    proposal,
    integrity,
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
