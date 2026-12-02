import { type Address, type Hex, encodeAbiParameters, isAddressEqual, keccak256, toHex } from "viem";
import type { RawAction } from "@/utils/types";
import { RawActionListAbi } from "../artifacts/RawActionListAbi";

/**
 * What the chain committed to when the emergency proposal was created.
 * `execute()` only succeeds with actions/metadata matching these, so the decrypted
 * payload a signer reviews must match them too, or the signer is approving something
 * other than what will run.
 */
export type EmergencyCommitments = {
  destActionsHash: Hex;
  publicMetadataUriHash: Hex;
  destinationPlugin: Address;
};

export type DecryptedEmergencyPayload = {
  rawActions: Uint8Array;
  actions: readonly RawAction[];
  rawMetadata: string;
};

export type CommitmentIssue =
  | "actions-hash"
  | "actions-encoding"
  | "metadata-hash"
  | "destination-plugin"
  | "check-failed";

export type CommitmentCheckResult = { ok: true } | { ok: false; issues: CommitmentIssue[] };

export const COMMITMENT_ISSUE_TEXT: Record<CommitmentIssue, string> = {
  "actions-hash": "The decrypted actions do not match the actions hash committed onchain.",
  "actions-encoding": "The decoded actions do not re-encode to the committed actions hash.",
  "metadata-hash": "The decrypted title and description do not match the metadata hash committed onchain.",
  "destination-plugin":
    "The proposal executes through an unexpected plugin instead of the DAO's dual governance plugin.",
  "check-failed": "The proposal could not be checked against its onchain commitments.",
};

/** keccak256 of the ABI-encoded action list: createProposal's `destActionsHash`. */
export function actionsCommitment(rawActions: Hex | Uint8Array): Hex {
  return keccak256(rawActions);
}

/** keccak256 of the `ipfs://<cid>` URI of the private metadata: createProposal's `publicMetadataUriHash`. */
export async function metadataCommitment(
  rawMetadata: string,
  getMetadataUri: (rawMetadata: string) => Promise<string>
): Promise<Hex> {
  return keccak256(toHex(await getMetadataUri(rawMetadata)));
}

/**
 * Fail-closed check of a decrypted emergency proposal against its onchain commitments.
 * `getMetadataUri` must compute the same `ipfs://<cid>` string used at creation and execution.
 */
export async function checkEmergencyCommitments(
  payload: DecryptedEmergencyPayload,
  commitments: EmergencyCommitments,
  expectedDestinationPlugin: Address,
  getMetadataUri: (rawMetadata: string) => Promise<string>
): Promise<CommitmentCheckResult> {
  const issues: CommitmentIssue[] = [];

  if (!sameHash(actionsCommitment(payload.rawActions), commitments.destActionsHash)) {
    issues.push("actions-hash");
  }
  // What is displayed is the decoded list; it must be exactly what `execute` would hash.
  const reEncoded = encodeAbiParameters(RawActionListAbi, [payload.actions as RawAction[]]);
  if (!sameHash(actionsCommitment(reEncoded), commitments.destActionsHash)) {
    issues.push("actions-encoding");
  }

  let metadataMatches = false;
  try {
    const metadataHash = await metadataCommitment(payload.rawMetadata, getMetadataUri);
    metadataMatches = sameHash(metadataHash, commitments.publicMetadataUriHash);
  } catch {
    metadataMatches = false;
  }
  if (!metadataMatches) issues.push("metadata-hash");

  if (!safeAddressEqual(commitments.destinationPlugin, expectedDestinationPlugin)) {
    issues.push("destination-plugin");
  }

  return issues.length === 0 ? { ok: true } : { ok: false, issues };
}

function sameHash(a: Hex, b: Hex): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

function safeAddressEqual(a: Address, b: Address): boolean {
  try {
    return isAddressEqual(a, b);
  } catch {
    return false;
  }
}
