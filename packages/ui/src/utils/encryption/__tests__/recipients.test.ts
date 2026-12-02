import { beforeAll, describe, expect, it } from "vitest";
import libsodium from "libsodium-wrappers";
import { toHex, type Address, type Hex } from "viem";
import { BYTES32_ZERO } from "@/utils/evm";
import { encryptForRecipients, recipientPublicKeys, type EncryptionAccount } from "../recipients";
import { decryptBytes, generateKeyPair } from "../asymmetric";

const A = "0x00000000000000000000000000000000000000aa" as Address;
const B = "0x00000000000000000000000000000000000000bb" as Address;
const AGENT = "0x00000000000000000000000000000000000000Cc" as Address;
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

beforeAll(async () => {
  await libsodium.ready;
});

describe("recipientPublicKeys", () => {
  it("skips seats without a registered key and matches agents case-insensitively", () => {
    const goodKey = toHex(generateKeyPair().publicKey);
    const accounts: EncryptionAccount[] = [
      { owner: A, appointedAgent: ZERO_ADDRESS, publicKey: goodKey },
      // Agent appointed but never registered a key.
      { owner: B, appointedAgent: AGENT, publicKey: BYTES32_ZERO as Hex },
    ];
    const keys = recipientPublicKeys([A, AGENT.toLowerCase() as Address], accounts);
    expect(keys).toEqual([goodKey]);
  });

  it("rejects keys that are not 32 bytes", () => {
    const accounts: EncryptionAccount[] = [
      { owner: A, appointedAgent: ZERO_ADDRESS, publicKey: "0x1234" as Hex },
      { owner: B, appointedAgent: ZERO_ADDRESS, publicKey: `0x${"ab".repeat(33)}` as Hex },
    ];
    expect(recipientPublicKeys([A, B], accounts)).toEqual([]);
  });

  it("counts a key shared by several recipients once", () => {
    const key = toHex(generateKeyPair().publicKey);
    const accounts: EncryptionAccount[] = [{ owner: A, appointedAgent: AGENT, publicKey: key }];
    expect(recipientPublicKeys([A, AGENT], accounts)).toEqual([key]);
  });
});

describe("encryptForRecipients", () => {
  it("encrypts for valid keys and skips a key libsodium rejects", () => {
    const pair = generateKeyPair();
    const good = toHex(pair.publicKey);
    const lowOrder = BYTES32_ZERO as Hex;
    const symKey = new Uint8Array(32).fill(7);

    const { encrypted, skipped } = encryptForRecipients(symKey, [lowOrder, good]);

    expect(skipped).toEqual([lowOrder]);
    expect(encrypted).toHaveLength(1);
    expect(decryptBytes(encrypted[0], pair)).toEqual(symKey);
  });

  it("skips a non-zero low-order point", () => {
    // Order-8 point on Curve25519: the shared secret would be all zeroes.
    const lowOrder = "0xe0eb7a7c3b41b8ae1656e3faf19fc46ada098deb9c32b1fd866205165f49b800" as Hex;
    const good = toHex(generateKeyPair().publicKey);
    const { encrypted, skipped } = encryptForRecipients(new Uint8Array(32).fill(1), [lowOrder, good]);
    expect(skipped).toEqual([lowOrder]);
    expect(encrypted).toHaveLength(1);
  });
});
