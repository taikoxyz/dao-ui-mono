import type { ProposalMetadata, RawAction } from "@/utils/types";
import { recipientPublicKeys } from "@/utils/encryption/recipients";
import { getContentCid } from "@/utils/ipfs";
import { useApproverWalletList } from "@/plugins/security-council/hooks/useSignerList";
import { useEncryptionAccounts } from "@/plugins/security-council/hooks/useEncryptionAccounts";
import { readMultisigSettings } from "./useMultisigSettings";
import { useConfig } from "wagmi";
import type { Config } from "@wagmi/core";
import { buildEncryptedProposal, ProposalPreparationError } from "../utils/emergencyPayload";

export function useEncryptedData() {
  const {
    data: encryptionRecipients, // Filtering out former members
    isLoading: isLoadingSigners,
    error: signerListError,
  } = useApproverWalletList();
  const { data: encryptionAccounts, isLoading: isLoadingPubKeys } = useEncryptionAccounts();
  const config = useConfig() as Config;

  const encryptProposalData = async (privateMetadata: ProposalMetadata, actions: RawAction[]) => {
    if (signerListError) {
      throw new ProposalPreparationError("Could not load the list of signers; try again", { cause: signerListError });
    } else if (isLoadingPubKeys || isLoadingSigners || !encryptionRecipients) {
      throw new ProposalPreparationError("The list of signers is not available yet; try again in a moment");
    }

    // Only those who are on the signerList (encryptionRecipients) and have a usable key.
    // Seats without a registered key (publicKey == 0) are skipped, not fatal.
    const recipientKeys = recipientPublicKeys(encryptionRecipients, encryptionAccounts ?? []);

    // Read the threshold fresh: a cached or missing value must not let a proposal through
    // that too few signers can decrypt (and therefore approve).
    const minApprovals = await readMinApprovals(config);

    const result = await buildEncryptedProposal({
      metadata: privateMetadata,
      actions,
      recipientKeys,
      minApprovals,
      getMetadataUri: getContentCid,
    });
    if (result.skipped.length > 0) {
      console.warn(`Skipped ${result.skipped.length} signer public key(s) that cannot be encrypted to`, result.skipped);
    }
    return result;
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
    throw new ProposalPreparationError("Could not read the multisig approval threshold; try again", { cause: error });
  }
  const minApprovals = Number(settings[1]);
  if (!Number.isInteger(minApprovals) || minApprovals < 1) {
    throw new ProposalPreparationError("The multisig approval threshold is not available; try again");
  }
  return minApprovals;
}
