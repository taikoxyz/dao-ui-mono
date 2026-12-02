import { useEffect } from "react";
import { useBlockNumber, useReadContract } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { keccak256, toHex } from "viem";
import { NO_PERSIST_META } from "@/utils/queryPersistence";
import { EmergencyMultisigPluginAbi } from "@/plugins/emergency-multisig/artifacts/EmergencyMultisigPlugin";
import { RawAction, ProposalMetadata } from "@/utils/types";
import {
  EncryptedProposalMetadata,
  EmergencyProposal,
  EmergencyProposalResultType,
} from "@/plugins/emergency-multisig/utils/types";
import { PUB_CHAIN, PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS, PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS } from "@/constants";
import { useDecryptedData } from "./useDecryptedData";
import { useIpfsJsonData } from "@/hooks/useMetadata";
import { getContentCid } from "@/utils/ipfs";
import { checkEmergencyCommitments, type CommitmentIssue } from "../utils/commitments";

/**
 * Whether the decrypted payload matches the proposal's onchain commitments.
 *  - unavailable: nothing decrypted (not a signer, not signed in, or still loading)
 *  - checking:    decrypted, verification in flight
 *  - verified:    actions, metadata and destination plugin all match
 *  - mismatch:    something differs; the displayed payload must not be trusted
 */
export type ProposalIntegrity =
  | { status: "unavailable" }
  | { status: "checking" }
  | { status: "verified" }
  | { status: "mismatch"; issues: CommitmentIssue[] };

export function useProposal(proposalId: string, autoRefresh = false) {
  const { data: blockNumber } = useBlockNumber({ watch: true });

  // Proposal onchain data
  const {
    data: proposalResult,
    error: proposalError,
    fetchStatus: proposalFetchStatus,
    refetch: proposalRefetch,
  } = useReadContract({
    address: PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS,
    abi: EmergencyMultisigPluginAbi,
    functionName: "getProposal",
    args: [BigInt(proposalId)],
    chainId: PUB_CHAIN.id,
  });

  const proposalData = decodeProposalResultData(proposalResult);

  useEffect(() => {
    if (autoRefresh) proposalRefetch();
  }, [blockNumber, proposalRefetch, autoRefresh]);

  // JSON data
  const {
    data: encryptedProposalData,
    isLoading: metadataLoading,
    error: metadataError,
  } = useIpfsJsonData<EncryptedProposalMetadata>(proposalData?.encryptedPayloadUri);

  // Decrypt metadata and actions
  const { privateActions, privateMetadata, raw: rawPrivateData } = useDecryptedData(encryptedProposalData);

  const integrity = useCommitmentIntegrity(proposalId, proposalData, privateActions, rawPrivateData);

  const proposal = arrangeProposalData(
    proposalData,
    (privateActions ?? undefined) as any,
    privateMetadata ?? undefined
  );

  return {
    proposal,
    integrity,
    rawPrivateData,
    refetch: proposalRefetch,
    status: {
      proposalReady: proposalFetchStatus === "idle",
      proposalLoading: proposalFetchStatus === "fetching",
      proposalError,
      metadataReady: !metadataError && !metadataLoading && !!privateMetadata,
      metadataLoading,
      metadataError: metadataError !== undefined,
    },
  };
}

function useCommitmentIntegrity(
  proposalId: string,
  proposalData: ReturnType<typeof decodeProposalResultData>,
  privateActions: readonly RawAction[] | null,
  raw: { privateRawActions: Uint8Array | null; privateRawMetadata: string | null }
): ProposalIntegrity {
  const { privateRawActions, privateRawMetadata } = raw;
  const ready = !!proposalData && !!privateActions && !!privateRawActions && privateRawMetadata !== null;

  const { data, isError } = useQuery({
    queryKey: [
      "emergency-proposal-integrity",
      PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS,
      proposalId,
      proposalData?.destActionsHash,
      proposalData?.publicMetadataUriHash,
      proposalData?.destinationPlugin,
      // Digests only: the decrypted payload itself must never appear in a query key.
      privateRawActions ? keccak256(privateRawActions) : null,
      privateRawMetadata !== null ? keccak256(toHex(privateRawMetadata)) : null,
    ],
    // Recompute every session instead of restoring a verdict from localStorage.
    meta: NO_PERSIST_META,
    queryFn: () =>
      checkEmergencyCommitments(
        { rawActions: privateRawActions!, actions: privateActions!, rawMetadata: privateRawMetadata! },
        {
          destActionsHash: proposalData!.destActionsHash,
          publicMetadataUriHash: proposalData!.publicMetadataUriHash,
          destinationPlugin: proposalData!.destinationPlugin,
        },
        PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS,
        getContentCid
      ),
    enabled: ready,
    staleTime: Infinity,
    retry: false,
  });

  if (!ready) return { status: "unavailable" };
  // checkEmergencyCommitments never throws; treat an unexpected failure as a mismatch (fail closed).
  if (isError) return { status: "mismatch", issues: ["check-failed"] };
  if (!data) return { status: "checking" };
  return data.ok ? { status: "verified" } : { status: "mismatch", issues: data.issues };
}

function decodeProposalResultData(data?: EmergencyProposalResultType) {
  if (!data?.length) return null;

  return {
    executed: data[0],
    approvals: data[1],
    parameters: data[2],
    encryptedPayloadUri: data[3],
    publicMetadataUriHash: data[4],
    destActionsHash: data[5],
    destinationPlugin: data[6],
  };
}

function arrangeProposalData(
  proposalData?: ReturnType<typeof decodeProposalResultData>,
  actions?: RawAction[],
  metadata?: ProposalMetadata
): EmergencyProposal | null {
  if (!proposalData) return null;

  return {
    actions: actions ?? [],
    executed: proposalData.executed,
    parameters: {
      snapshotBlock: proposalData.parameters.snapshotBlock,
      expirationDate: proposalData.parameters.expirationDate,
      minApprovals: proposalData.parameters.minApprovals,
    },
    approvals: proposalData.approvals,
    allowFailureMap: BigInt(0),
    creator: "",
    title: metadata?.title ?? "",
    summary: metadata?.summary ?? "",
    description: metadata?.description ?? "",
    resources: metadata?.resources ?? [],
  };
}
