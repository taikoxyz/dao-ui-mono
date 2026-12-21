import { AlertCard, AlertInline } from "@aragon/ods";
import type { ProposalIntegrity } from "../../hooks/useProposal";
import { COMMITMENT_ISSUE_TEXT } from "../../utils/commitments";

/**
 * Tells signers whether the decrypted proposal matches what was committed onchain.
 * Renders nothing once the payload is verified.
 */
export const IntegrityNotice: React.FC<{ integrity: ProposalIntegrity }> = ({ integrity }) => {
  if (integrity.status === "checking") {
    return <AlertInline variant="info" message="Checking the decrypted proposal against its onchain commitments…" />;
  }
  if (integrity.status === "undecryptable") {
    return (
      <AlertCard
        variant="warning"
        message="Your account cannot decrypt this proposal"
        description="Each emergency proposal is encrypted for the keys that council members had registered when it was created. Your key is not one of them, so the description and actions stay hidden and approval is disabled."
      />
    );
  }
  if (integrity.status === "loading" || integrity.status === "unavailable") {
    return (
      <AlertInline
        variant="info"
        message="This proposal can only be reviewed and approved once your account has decrypted it and it has been checked against its onchain commitments."
      />
    );
  }
  if (integrity.status !== "mismatch") return null;

  const details = integrity.issues.map((issue) => COMMITMENT_ISSUE_TEXT[issue]).join(" ");
  if (integrity.issues.includes("check-failed")) {
    return (
      <AlertCard
        variant="critical"
        message="Do not approve this proposal"
        description={`${details} Approval and execution are disabled.`}
      />
    );
  }
  return (
    <AlertCard
      variant="critical"
      message="Do not approve: this proposal does not match its onchain commitments"
      description={`${details} The decrypted actions and description are hidden because they are not what would execute. Approval and execution are disabled.`}
    />
  );
};
