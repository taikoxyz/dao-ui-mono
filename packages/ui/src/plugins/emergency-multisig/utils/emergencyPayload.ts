import { decodeAbiParameters, encodeAbiParameters, toHex, type Hex } from "viem";
import { hexToUint8Array } from "@/utils/hex";
import { decryptProposal, decryptSymmetricKey, encryptProposal, type KeyPair } from "@/utils/encryption";
import { encryptForRecipients } from "@/utils/encryption/recipients";
import type { ProposalMetadata, RawAction } from "@/utils/types";
import { RawActionListAbi } from "../artifacts/RawActionListAbi";
import type { EncryptedProposalMetadata } from "./types";
import { actionsCommitment, metadataCommitment } from "./commitments";

/** A creation failure whose message is safe and useful to show to the proposer. */
export class ProposalPreparationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ProposalPreparationError";
  }
}

export type EncryptedEmergencyProposal = {
  payload: EncryptedProposalMetadata;
  /** What createProposal commits to onchain. */
  hashed: { actions: Hex; metadataUri: Hex };
  /** Recipient keys libsodium rejected; those seats cannot decrypt this proposal. */
  skipped: Hex[];
};

/**
 * Encrypts an emergency proposal for its recipients and computes the onchain commitments
 * with the same helpers the signer-side check uses, so the two cannot drift apart.
 */
export async function buildEncryptedProposal(params: {
  metadata: ProposalMetadata;
  actions: readonly RawAction[];
  recipientKeys: readonly Hex[];
  minApprovals: number;
  getMetadataUri: (rawMetadata: string) => Promise<string>;
}): Promise<EncryptedEmergencyProposal> {
  const { metadata, actions, recipientKeys, minApprovals, getMetadataUri } = params;
  const actionsBytes = encodeAbiParameters(RawActionListAbi, [actions as RawAction[]]);
  const strMetadata = JSON.stringify(metadata);
  const { encrypted: cipherData, symmetricKey } = encryptProposal(strMetadata, hexToUint8Array(actionsBytes));

  // Encrypt the symmetric key for each member independently; a key libsodium rejects
  // (e.g. a low-order point) is skipped instead of aborting the whole proposal.
  const { encrypted: encryptedSymKeys, skipped } = encryptForRecipients(symmetricKey, recipientKeys);
  if (encryptedSymKeys.length < Math.max(1, minApprovals)) {
    throw new ProposalPreparationError(
      `Only ${encryptedSymKeys.length} signer(s) can decrypt this proposal, but ${minApprovals} approvals are required. ` +
        "Signers need a registered encryption key before an emergency proposal can be created."
    );
  }

  return {
    payload: {
      encrypted: {
        metadata: cipherData.metadata,
        actions: cipherData.actions,
        symmetricKeys: encryptedSymKeys.map((k) => toHex(k)),
      },
    },
    hashed: {
      actions: actionsCommitment(actionsBytes),
      metadataUri: await metadataCommitment(strMetadata, getMetadataUri),
    },
    skipped,
  };
}

export type DecryptedEmergencyProposal = {
  privateRawActions: Uint8Array;
  privateRawMetadata: string;
  privateMetadata: ProposalMetadata;
  privateActions: readonly RawAction[];
};

/** Decrypts an emergency proposal payload with the signer's derived key pair. Throws on failure. */
export function decryptEmergencyPayload(
  encryptedMetadata: EncryptedProposalMetadata,
  keyPair: Omit<KeyPair, "keyType">
): DecryptedEmergencyProposal {
  const encryptedKeys = encryptedMetadata.encrypted.symmetricKeys.map((pk) => hexToUint8Array(pk));
  const proposalSymKey = decryptSymmetricKey(encryptedKeys, keyPair);
  const result = decryptProposal(
    { metadata: encryptedMetadata.encrypted.metadata, actions: encryptedMetadata.encrypted.actions },
    proposalSymKey
  );
  const decoded = decodeAbiParameters(RawActionListAbi, result.rawActions);
  if (!decoded[0]) throw new Error("The actions parameter can't be recovered");

  return {
    privateRawActions: result.rawActions,
    privateRawMetadata: result.rawMetadata,
    privateMetadata: result.metadata as ProposalMetadata,
    privateActions: decoded[0],
  };
}
