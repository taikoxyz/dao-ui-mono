import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { OptimisticTokenVotingPluginAbi } from "../artifacts/OptimisticTokenVotingPlugin.sol";
import { AlertContextProps, useAlerts } from "@/context/Alerts";
import { useRouter } from "next/router";
import { PUB_CHAIN, PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS } from "@/constants";
import { useProposalId } from "./useProposalId";
import {
  CONNECT_WALLET_EXECUTE_ALERT_DESCRIPTION,
  CONNECT_WALLET_EXECUTE_ALERT_MESSAGE,
  isWalletDisconnectedError,
} from "@/utils/wallet-errors";

export function useProposalExecute(index: number) {
  const { reload } = useRouter();
  const { addAlert } = useAlerts() as AlertContextProps;
  const { isConnected } = useAccount();
  const { proposalId } = useProposalId(index);
  const [isExecuting, setIsExecuting] = useState(false);

  const {
    data: canExecute,
    isError: isCanVoteError,
    isLoading: isCanVoteLoading,
  } = useReadContract({
    address: PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS,
    abi: OptimisticTokenVotingPluginAbi,
    chainId: PUB_CHAIN.id,
    functionName: "canExecute",
    args: [proposalId ?? BigInt("0")],
  });
  const {
    writeContract: executeWrite,
    data: executeTxHash,
    error: executingError,
    status: executingStatus,
  } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    chainId: PUB_CHAIN.id,
    hash: executeTxHash,
  });

  const executeProposal = () => {
    if (!isConnected) {
      addAlert(CONNECT_WALLET_EXECUTE_ALERT_MESSAGE, {
        type: "error",
        description: CONNECT_WALLET_EXECUTE_ALERT_DESCRIPTION,
      });
      return;
    }
    if (!canExecute) return;
    if (typeof proposalId === "undefined") return;

    setIsExecuting(true);

    executeWrite({
      chainId: PUB_CHAIN.id,
      abi: OptimisticTokenVotingPluginAbi,
      address: PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS,
      functionName: "execute",
      args: [BigInt(proposalId)],
    });
  };

  useEffect(() => {
    if (executingStatus === "idle" || executingStatus === "pending") return;
    else if (executingStatus === "error") {
      if (executingError?.message?.startsWith("User rejected the request")) {
        addAlert("The transaction signature was declined", {
          description: "Nothing will be sent to the network",
          timeout: 4 * 1000,
        });
      } else if (isWalletDisconnectedError(executingError) || (!executingError?.message && !isConnected)) {
        addAlert(CONNECT_WALLET_EXECUTE_ALERT_MESSAGE, {
          type: "error",
          description: CONNECT_WALLET_EXECUTE_ALERT_DESCRIPTION,
        });
      } else {
        console.error(executingError);
        addAlert("Could not execute the proposal", {
          type: "error",
          description: "The proposal may contain actions with invalid operations",
        });
      }
      setIsExecuting(false);
      return;
    }

    // success
    if (!executeTxHash) return;
    else if (isConfirming) {
      addAlert("Transaction submitted", {
        description: "Waiting for the transaction to be validated",
        type: "info",
        txHash: executeTxHash,
      });
      return;
    } else if (!isConfirmed) return;

    addAlert("Proposal executed", {
      description: "The transaction has been validated",
      type: "success",
      txHash: executeTxHash,
    });

    setTimeout(() => reload(), 1000 * 2);
  }, [executingStatus, executeTxHash, isConfirming, isConfirmed, addAlert, executingError, isConnected, reload]);

  return {
    executeProposal,
    canExecute: isConnected && !isCanVoteError && !isCanVoteLoading && !isConfirmed && !!canExecute,
    isConfirming: isExecuting || isConfirming,
    isConfirmed,
  };
}
