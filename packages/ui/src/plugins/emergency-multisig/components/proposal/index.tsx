import Link from "next/link";
import { useProposalApprove } from "@/plugins/emergency-multisig/hooks/useProposalApprove";
import { Card } from "@aragon/ods";
import { ProposalDataListItem } from "@aragon/ods";
import { PleaseWaitSpinner } from "@/components/please-wait";
import { useProposalStatus } from "../../hooks/useProposalVariantStatus";
import { useAccount } from "wagmi";
import { listCardText } from "@/plugins/emergency-multisig/utils/integrityDisplay";

type ProposalInputs = {
  proposalId: bigint;
};

export default function ProposalCard(props: ProposalInputs) {
  const { address } = useAccount();
  const { proposal, approvals, integrity } = useProposalApprove(props.proposalId.toString());
  const proposalStatus = useProposalStatus(proposal!);
  const hasApproved = approvals?.some((veto) => veto.approver === address);

  if (!proposal) {
    return (
      <section className="w-full">
        <Card className="p-6">
          <PleaseWaitSpinner fullMessage="Loading proposal..." />
        </Card>
      </section>
    );
  } else if (integrity.status === "loading") {
    return (
      <Link href={`/plugins/emergency-council/#/proposals/${props.proposalId}`} className="w-full">
        <Card className="p-6">
          <PleaseWaitSpinner fullMessage="Loading metadata..." />
        </Card>
      </Link>
    );
  }

  const shown = listCardText(proposal, integrity);
  return (
    <ProposalDataListItem.Structure
      className="!p-6"
      title={shown.title}
      summary={shown.summary}
      href={`/plugins/emergency-council/#/proposals/${props.proposalId}`}
      voted={hasApproved}
      date={
        ["active", "accepted"].includes(proposalStatus!) && proposal.parameters.expirationDate
          ? Number(proposal.parameters.expirationDate) * 1000
          : undefined
      }
      result={{
        approvalAmount: proposal.approvals,
        approvalThreshold: proposal.parameters.minApprovals,
      }}
      publisher={{ address: proposal.creator }}
      status={proposalStatus!}
      type={"approvalThreshold"}
    />
  );
}
