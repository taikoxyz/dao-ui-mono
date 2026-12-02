import { EncryptedProposalMetadata } from "../utils/types";
import type { ProposalMetadata, RawAction } from "@/utils/types";
import { useDerivedWallet } from "../../../hooks/useDerivedWallet";
import { decryptEmergencyPayload } from "../utils/emergencyPayload";

export function useDecryptedData(encryptedMetadata?: EncryptedProposalMetadata) {
  const { privateKey, publicKey } = useDerivedWallet();
  let privateMetadata: ProposalMetadata | null = null;
  let privateActions: readonly RawAction[] | null = null;
  let error: Error | null = null;
  let privateRawActions: Uint8Array | null = null;
  let privateRawMetadata: string | null = null;

  // Attempt to decrypt
  if (privateKey && publicKey && encryptedMetadata) {
    try {
      const result = decryptEmergencyPayload(encryptedMetadata, { privateKey, publicKey });
      privateRawActions = result.privateRawActions;
      privateRawMetadata = result.privateRawMetadata;
      privateMetadata = result.privateMetadata;
      privateActions = result.privateActions;
    } catch (err) {
      error = err as Error;
    }
  }

  return {
    privateActions,
    privateMetadata,
    raw: {
      privateRawActions,
      privateRawMetadata,
    },
    error,
  };
}
