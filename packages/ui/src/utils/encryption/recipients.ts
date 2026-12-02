import { type Address, type Hex, isAddressEqual } from "viem";
import { BYTES32_ZERO } from "@/utils/evm";
import { hexToUint8Array } from "@/utils/hex";
import { encrypt as asymmetricEncrypt } from "./asymmetric";

export type EncryptionAccount = { owner: Address; appointedAgent: Address; publicKey: Hex };

/**
 * Public keys of the current signers that can actually receive an encrypted proposal.
 * A seat whose agent was appointed but never registered a key has publicKey == 0 and is
 * skipped instead of breaking proposal creation for everyone.
 */
export function recipientPublicKeys(recipients: readonly Address[], accounts: readonly EncryptionAccount[]): Hex[] {
  const keys: Hex[] = [];
  for (const recipient of recipients) {
    const account = accounts.find(
      (a) => isAddressEqual(a.owner, recipient) || isAddressEqual(a.appointedAgent, recipient)
    );
    if (!account || !hasUsablePublicKey(account.publicKey)) continue;
    keys.push(account.publicKey);
  }
  return keys;
}

export function hasUsablePublicKey(publicKey: Hex | undefined | null): publicKey is Hex {
  return !!publicKey && publicKey.toLowerCase() !== BYTES32_ZERO;
}

/**
 * Encrypt `symKey` for each recipient independently. A key libsodium rejects (e.g. a
 * low-order point) is skipped and reported, so one bad seat cannot block every signer.
 */
export function encryptForRecipients(
  symKey: Uint8Array,
  publicKeys: readonly Hex[]
): { encrypted: Uint8Array[]; skipped: Hex[] } {
  const encrypted: Uint8Array[] = [];
  const skipped: Hex[] = [];
  for (const publicKey of publicKeys) {
    try {
      encrypted.push(asymmetricEncrypt(symKey, hexToUint8Array(publicKey)));
    } catch {
      skipped.push(publicKey);
    }
  }
  return { encrypted, skipped };
}
