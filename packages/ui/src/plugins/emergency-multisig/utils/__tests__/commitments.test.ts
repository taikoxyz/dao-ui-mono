import { describe, expect, it } from "vitest";
import { encodeAbiParameters, hexToBytes, keccak256, toHex, type Address } from "viem";
import { RawActionListAbi } from "../../artifacts/RawActionListAbi";
import { checkEmergencyCommitments } from "../commitments";
import type { RawAction } from "@/utils/types";

const DUAL_GOVERNANCE = "0x1111111111111111111111111111111111111111" as Address;
const OTHER_PLUGIN = "0x2222222222222222222222222222222222222222" as Address;

const benign: RawAction[] = [{ to: "0x3333333333333333333333333333333333333333", value: 0n, data: "0x" }];
const malicious: RawAction[] = [
  { to: "0x4444444444444444444444444444444444444444", value: 10n ** 18n, data: "0xdeadbeef" },
];

const metadata = JSON.stringify({ title: "Rotate key", summary: "s", description: "d", resources: [] });
const fakeCid = async (raw: string) => `ipfs://cid-of-${keccak256(toHex(raw))}`;

function encode(actions: RawAction[]) {
  return encodeAbiParameters(RawActionListAbi, [actions]);
}

async function commitmentsFor(actions: RawAction[], rawMetadata: string, destinationPlugin = DUAL_GOVERNANCE) {
  return {
    destActionsHash: keccak256(encode(actions)),
    publicMetadataUriHash: keccak256(toHex(await fakeCid(rawMetadata))),
    destinationPlugin,
  };
}

function payloadFor(actions: RawAction[], rawMetadata = metadata) {
  return { rawActions: hexToBytes(encode(actions)), actions, rawMetadata };
}

describe("checkEmergencyCommitments", () => {
  it("passes when actions, metadata and destination match the commitments", async () => {
    const result = await checkEmergencyCommitments(
      payloadFor(benign),
      await commitmentsFor(benign, metadata),
      DUAL_GOVERNANCE,
      fakeCid
    );
    expect(result).toEqual({ ok: true });
  });

  it("flags a decoy payload whose actions differ from the committed actions", async () => {
    const result = await checkEmergencyCommitments(
      payloadFor(benign),
      await commitmentsFor(malicious, metadata),
      DUAL_GOVERNANCE,
      fakeCid
    );
    expect(result.ok).toBe(false);
    expect(!result.ok && result.issues).toEqual(expect.arrayContaining(["actions-hash", "actions-encoding"]));
  });

  it("flags decoded actions that differ from the raw bytes that were hashed", async () => {
    const payload = { ...payloadFor(malicious), actions: benign };
    const result = await checkEmergencyCommitments(
      payload,
      await commitmentsFor(malicious, metadata),
      DUAL_GOVERNANCE,
      fakeCid
    );
    expect(!result.ok && result.issues).toEqual(["actions-encoding"]);
  });

  it("flags decrypted metadata that differs from the committed metadata", async () => {
    const result = await checkEmergencyCommitments(
      payloadFor(benign, JSON.stringify({ title: "Something harmless" })),
      await commitmentsFor(benign, metadata),
      DUAL_GOVERNANCE,
      fakeCid
    );
    expect(!result.ok && result.issues).toEqual(["metadata-hash"]);
  });

  it("flags an unexpected destination plugin", async () => {
    const result = await checkEmergencyCommitments(
      payloadFor(benign),
      await commitmentsFor(benign, metadata, OTHER_PLUGIN),
      DUAL_GOVERNANCE,
      fakeCid
    );
    expect(!result.ok && result.issues).toEqual(["destination-plugin"]);
  });

  it("fails closed when the metadata CID cannot be computed", async () => {
    const result = await checkEmergencyCommitments(
      payloadFor(benign),
      await commitmentsFor(benign, metadata),
      DUAL_GOVERNANCE,
      async () => {
        throw new Error("ipfs down");
      }
    );
    expect(!result.ok && result.issues).toEqual(["metadata-hash"]);
  });

  it("compares hashes and addresses case-insensitively", async () => {
    const commitments = await commitmentsFor(benign, metadata);
    const result = await checkEmergencyCommitments(
      payloadFor(benign),
      {
        destActionsHash: commitments.destActionsHash.toUpperCase().replace("0X", "0x") as `0x${string}`,
        publicMetadataUriHash: commitments.publicMetadataUriHash,
        destinationPlugin: DUAL_GOVERNANCE.toLowerCase() as Address,
      },
      DUAL_GOVERNANCE,
      fakeCid
    );
    expect(result).toEqual({ ok: true });
  });
});
