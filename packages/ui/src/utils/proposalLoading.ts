/**
 * Loading decisions shared by the multisig and optimistic proposal cards and pages.
 *
 * A proposal's title and summary come from IPFS metadata, which can fail to load or load empty.
 * "No title yet" must therefore never on its own mean "still loading": only an in-flight fetch does,
 * and every other path settles on a final view.
 */

export interface ProposalMetadataFields {
  title?: string;
  summary?: string;
}

export interface ProposalFetchFlags {
  proposalLoading: boolean;
  metadataLoading: boolean;
}

/**
 * - loading-proposal:     the onchain proposal is not available yet
 * - loading-metadata:     the IPFS metadata fetch is in flight and nothing is displayable yet
 * - metadata-unavailable: the fetch settled (failed, or returned no title); show the placeholder
 * - ready:                the proposal has a title to display
 */
export type ProposalCardView = "loading-proposal" | "loading-metadata" | "metadata-unavailable" | "ready";

export function getProposalCardView(
  proposal: ProposalMetadataFields | null | undefined,
  status: ProposalFetchFlags
): ProposalCardView {
  if (!proposal) return "loading-proposal";
  if (proposal.title) return "ready";
  if (status.metadataLoading && !proposal.summary) return "loading-metadata";
  return "metadata-unavailable";
}

export function isProposalPageLoading(
  proposal: ProposalMetadataFields | null | undefined,
  status: ProposalFetchFlags
): boolean {
  if (!proposal) return true;
  return status.metadataLoading && !proposal.title;
}
