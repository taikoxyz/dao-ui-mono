import Link from "next/link";
import { useProposalVeto } from "@/plugins/optimistic-proposals/hooks/useProposalVeto";
import { Card, ProposalStatus, ProposalDataListItem } from "@aragon/ods";
import { PleaseWaitSpinner } from "@/components/please-wait";
import { useProposalStatus } from "../../hooks/useProposalVariantStatus";
import { useAccount } from "wagmi";
import { isAddressEqual, zeroAddress } from "viem";
import { useVetoState } from "../../hooks/useVetoState";
import { getVetoProgress } from "../../utils/veto-progress";
import { useToken } from "../../hooks/useToken";
import { PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS, PUB_MULTISIG_PLUGIN_ADDRESS } from "@/constants";
import formatLargeNumber from "@/utils/formatLArgeNumber";
import { IGqlProposalMixin } from "@/utils/gql/types";

const DEFAULT_PROPOSAL_METADATA_TITLE = "(No proposal title)";
const DEFAULT_PROPOSAL_METADATA_SUMMARY = "(The metadata of the proposal is not available)";

type ProposalInputs = {
  proposalIndex: number;
  linkPrefix?: string;
  gqlProposal?: IGqlProposalMixin | undefined;
};

export default function ProposalCard(props: ProposalInputs) {
  const { address } = useAccount();
  const { proposal, proposalFetchStatus, vetoes } = useProposalVeto(props.proposalIndex);

  const { effectiveVotingPower, thresholdReached: contractReached } = useVetoState(proposal);

  const { symbol: tokenSymbol } = useToken();

  const { status: proposalStatus } = useProposalStatus(proposal);
  const showLoading = getShowProposalLoading(proposal, proposalFetchStatus);
  const hasVetoed = vetoes?.some((veto) => veto.voter === address);
  const prefix = props.linkPrefix ? props.linkPrefix + "/" : "";

  const isEmergency = isAddressEqual(props.gqlProposal?.creator ?? zeroAddress, PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS);
  const isStandard = isAddressEqual(props.gqlProposal?.creator ?? zeroAddress, PUB_MULTISIG_PLUGIN_ADDRESS);

  if (!proposal && showLoading) {
    return (
      <section className="w-full">
        <Card className="p-6">
          <PleaseWaitSpinner fullMessage="Loading proposal..." />
        </Card>
      </section>
    );
  } else if (!proposal?.title && !proposal?.summary) {
    // We have the proposal but no metadata yet
    return (
      <Link href={`${prefix}#/proposals/${props.proposalIndex}`} className="w-full">
        <Card className="p-6">
          <PleaseWaitSpinner fullMessage="Loading metadata..." />
        </Card>
      </Link>
    );
  } else if (proposalFetchStatus.metadataReady && !proposal?.title) {
    return (
      <Link href={`${prefix}#/proposals/${props.proposalIndex}`} className="w-full">
        <Card className="p-6">
          <div className="xl:4/5 overflow-hidden text-ellipsis text-nowrap pr-4 md:w-7/12 lg:w-3/4">
            <h4 className="mb-1 line-clamp-1 text-lg text-neutral-300">
              {Number(props.proposalIndex)} - {DEFAULT_PROPOSAL_METADATA_TITLE}
            </h4>
            <p className="line-clamp-3 text-base text-neutral-300">{DEFAULT_PROPOSAL_METADATA_SUMMARY}</p>
          </div>
        </Card>
      </Link>
    );
  }

  // The bar shows progress towards the veto threshold, measured against effective voting power.
  const { progressPercentage } = getVetoProgress(
    proposal.vetoTally ?? 0n,
    effectiveVotingPower,
    proposal.parameters.minVetoRatio,
    contractReached
  );

  return (
    <div className="relative">
      <ProposalDataListItem.Structure
        className="!p-6"
        title={proposal.title}
        summary={proposal.summary}
        href={`${prefix}#/proposals/${props.proposalIndex}`}
        voted={hasVetoed}
        date={
          [ProposalStatus.ACTIVE, ProposalStatus.ACCEPTED].includes(proposalStatus!) && proposal.parameters.vetoEndDate
            ? Number(proposal.parameters.vetoEndDate) * 1000
            : undefined
        }
        result={{
          option: "Veto",
          voteAmount: [
            formatLargeNumber(proposal.vetoTally)[1],
            "/",
            effectiveVotingPower === undefined ? "-" : formatLargeNumber(effectiveVotingPower)[1],
            tokenSymbol,
          ].join(" "),
          votePercentage: progressPercentage ?? 0,
        }}
        publisher={{ address: proposal.creator }}
        status={proposalStatus!}
        type={"majorityVoting"}
      />
      <div className="absolute left-[125px] top-6 text-sm">
        {isEmergency && "Emergency Proposal"}
        {isStandard && "Standard Proposal"}
      </div>
    </div>
  );
}

function getShowProposalLoading(
  proposal: ReturnType<typeof useProposalVeto>["proposal"],
  status: ReturnType<typeof useProposalVeto>["proposalFetchStatus"]
) {
  if (!proposal || status.proposalLoading) return true;
  else if (status.metadataLoading && !status.metadataError) return true;
  else if (!proposal?.title && !status.metadataError) return true;

  return false;
}
