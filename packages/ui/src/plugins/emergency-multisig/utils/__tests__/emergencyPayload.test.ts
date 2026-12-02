import { beforeAll, describe, expect, it } from "vitest";
import libsodium from "libsodium-wrappers";
import { toHex, type Hex } from "viem";
import { generateKeyPair } from "@/utils/encryption/asymmetric";
import { getContentCid } from "@/utils/ipfs";
import type { ProposalMetadata, RawAction } from "@/utils/types";
import { buildEncryptedProposal, decryptEmergencyPayload, ProposalPreparationError } from "../emergencyPayload";
import { checkEmergencyCommitments } from "../commitments";

const DUAL_GOVERNANCE = "0x1111111111111111111111111111111111111111" as const;

const metadata: ProposalMetadata = {
  title: "Pause bridge — émergence 🚨",
  summary: "Unicode and mixed content",
  description: "x".repeat(300_000),
  resources: [{ name: "Report", url: "https://example.org" }],
};
const actions: RawAction[] = [
  { to: "0xabcdef0000000000000000000000000000000001", value: 10n ** 18n, data: "0xdeadBEEF" },
  { to: "0x0000000000000000000000000000000000000002", value: 0n, data: "0x" },
];

beforeAll(async () => {
  await libsodium.ready;
});

// Creation and the signer-side check must agree, or every new proposal shows as a mismatch.
describe("emergency proposal round trip", () => {
  it.each([
    ["with actions", actions],
    ["with no actions", [] as RawAction[]],
  ])("a created proposal decrypts and verifies against its own commitments (%s)", async (_label, list) => {
    const signer = generateKeyPair();
    const built = await buildEncryptedProposal({
      metadata,
      actions: list,
      recipientKeys: [toHex(signer.publicKey)],
      minApprovals: 1,
      getMetadataUri: getContentCid,
    });

    const decrypted = decryptEmergencyPayload(built.payload, signer);
    expect(decrypted.privateMetadata).toEqual(metadata);

    const result = await checkEmergencyCommitments(
      {
        rawActions: decrypted.privateRawActions,
        actions: decrypted.privateActions,
        rawMetadata: decrypted.privateRawMetadata,
      },
      {
        destActionsHash: built.hashed.actions,
        publicMetadataUriHash: built.hashed.metadataUri,
        destinationPlugin: DUAL_GOVERNANCE,
      },
      DUAL_GOVERNANCE,
      getContentCid
    );
    expect(result).toEqual({ ok: true });
  });

  it("refuses to create a proposal fewer signers can decrypt than approvals require", async () => {
    const keys: Hex[] = [toHex(generateKeyPair().publicKey)];
    await expect(
      buildEncryptedProposal({ metadata, actions, recipientKeys: keys, minApprovals: 2, getMetadataUri: getContentCid })
    ).rejects.toBeInstanceOf(ProposalPreparationError);
  });
});
