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

export const PROPOSAL_TITLE_LOADING = "Loading proposal…";
export const PROPOSAL_TITLE_UNAVAILABLE = "(No proposal title)";
export const PROPOSAL_SUMMARY_UNAVAILABLE = "(The metadata of the proposal is not available)";

/**
 * For detail pages, which render as soon as the onchain proposal is known: the votes, status and
 * approve/veto/execute controls must not wait on an IPFS fetch that can take tens of seconds.
 * Returns a copy whose missing title and summary say whether the metadata is loading or unavailable.
 */
export function withMetadataPlaceholders<T extends ProposalMetadataFields>(proposal: T, status: ProposalFetchFlags): T {
  if (proposal.title) return proposal;
  if (status.metadataLoading) return { ...proposal, title: PROPOSAL_TITLE_LOADING };
  return {
    ...proposal,
    title: PROPOSAL_TITLE_UNAVAILABLE,
    summary: proposal.summary || PROPOSAL_SUMMARY_UNAVAILABLE,
  };
}
