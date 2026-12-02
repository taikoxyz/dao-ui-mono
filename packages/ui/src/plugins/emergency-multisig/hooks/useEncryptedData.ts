import { encodeAbiParameters, keccak256, toHex } from "viem";
import { EncryptedProposalMetadata } from "../utils/types";
import { hexToUint8Array } from "@/utils/hex";
import { encryptProposal } from "@/utils/encryption";
import { encryptForRecipients, recipientPublicKeys } from "@/utils/encryption/recipients";
import type { ProposalMetadata, RawAction } from "@/utils/types";
import { RawActionListAbi } from "../artifacts/RawActionListAbi";
import { getContentCid } from "@/utils/ipfs";
import { useApproverWalletList } from "@/plugins/security-council/hooks/useSignerList";
import { useEncryptionAccounts } from "@/plugins/security-council/hooks/useEncryptionAccounts";
import { readMultisigSettings } from "./useMultisigSettings";
import { useConfig } from "wagmi";
import type { Config } from "@wagmi/core";

export function useEncryptedData() {
  const {
    data: encryptionRecipients, // Filtering out former members
    isLoading: isLoadingSigners,
    error: signerListError,
  } = useApproverWalletList();
  const { data: encryptionAccounts, isLoading: isLoadingPubKeys } = useEncryptionAccounts();
  const config = useConfig() as Config;

  const encryptProposalData = async (privateMetadata: ProposalMetadata, actions: RawAction[]) => {
    const actionsBytes = encodeAbiParameters(RawActionListAbi, [actions]);
    if (isLoadingPubKeys || isLoadingSigners || !encryptionRecipients) {
      throw new Error("The list of signers is not available yet");
    } else if (signerListError) {
      throw signerListError;
    }

    // Encrypt data and generate an ephemeral symkey
    const strMetadata = JSON.stringify(privateMetadata);
    const { encrypted: cipherData, symmetricKey } = encryptProposal(strMetadata, hexToUint8Array(actionsBytes));

    // Only those who are on the signerList (encryptionRecipients) and have a usable key.
    // Seats without a registered key (publicKey == 0) are skipped, not fatal.
    const encryptionPubKeys = recipientPublicKeys(encryptionRecipients, encryptionAccounts ?? []);

    // Encrypt the symmetric key for each member independently; a key libsodium rejects
    // (e.g. a low-order point) is skipped instead of aborting the whole proposal.
    const { encrypted: encryptedSymKeys, skipped } = encryptForRecipients(symmetricKey, encryptionPubKeys);
    if (skipped.length > 0) {
      console.warn(`Skipped ${skipped.length} signer public key(s) that cannot be encrypted to`, skipped);
    }
    // Read the threshold fresh: a cached or missing value must not let a proposal through
    // that too few signers can decrypt (and therefore approve).
    const minApprovals = await readMinApprovals(config);
    if (encryptedSymKeys.length < Math.max(1, minApprovals)) {
      throw new Error(
        `Only ${encryptedSymKeys.length} signer(s) could receive the proposal, but ${minApprovals} approvals are required`
      );
    }

    // Hash the raw actions
    const hashedActions = keccak256(actionsBytes);

    // Compute the CiD of the private metadata and hash it
    const metadataUri = await getContentCid(strMetadata);
    const hashedMetadataUri = keccak256(toHex(metadataUri));

    // Result
    const payload: EncryptedProposalMetadata = {
      encrypted: {
        metadata: cipherData.metadata,
        actions: cipherData.actions,
        symmetricKeys: encryptedSymKeys.map((k) => toHex(k)),
      },
    };
    const hashed = {
      actions: hashedActions,
      metadataUri: hashedMetadataUri,
    };
    return {
      payload,
      hashed,
    };
  };

  return {
    encryptProposalData,
  };
}

export async function readMinApprovals(config: Config): Promise<number> {
  let settings: Awaited<ReturnType<typeof readMultisigSettings>>;
  try {
    settings = await readMultisigSettings(config);
  } catch (error) {
    throw new Error("Could not read the multisig approval threshold; try again", { cause: error });
  }
  const minApprovals = Number(settings[1]);
  if (!Number.isInteger(minApprovals) || minApprovals < 1) {
    throw new Error("The multisig approval threshold is not available; try again");
  }
  return minApprovals;
}
