import type { ProposalIntegrity } from "../hooks/useProposal";
import { COMMITMENT_ISSUE_TEXT } from "./commitments";

export const UNVERIFIED_TITLE = "Unverified emergency proposal";

/**
 * Title and summary a list card may show. Decrypted metadata is only displayed once it
 * matches the onchain commitments; otherwise a decoy title could pass for the real one.
 */
export function listCardText(
  proposal: { title: string; summary: string },
  integrity: ProposalIntegrity
): { title: string; summary: string } {
  switch (integrity.status) {
    case "verified":
      return { title: proposal.title || "(No proposal title)", summary: proposal.summary };
    case "mismatch":
      return {
        title: UNVERIFIED_TITLE,
        summary: integrity.issues.includes("check-failed")
          ? `Do not approve. ${COMMITMENT_ISSUE_TEXT["check-failed"]}`
          : "Does not match its onchain commitments. Do not approve. Open it for details.",
      };
    case "undecryptable":
      return {
        title: "Emergency proposal",
        summary:
          "Your key cannot decrypt this proposal. Only members whose key was registered when it was created can read it.",
      };
    case "checking":
      return {
        title: "Emergency proposal",
        summary: "Checking the decrypted proposal against its onchain commitments…",
      };
    default:
      return { title: "Emergency proposal", summary: "Not yet decrypted and checked." };
  }
}
