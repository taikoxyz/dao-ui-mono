import { describe, expect, test } from "vitest";
import { getProposalCardView, withMetadataPlaceholders } from "@/utils/proposalLoading";

const idle = { proposalLoading: false, metadataLoading: false };
const withMetadata = { title: "Upgrade the bridge", summary: "Bumps the bridge to v2" };
const withoutMetadata = { title: "", summary: "" };

describe("getProposalCardView", () => {
  test("waits for the onchain proposal first", () => {
    expect(getProposalCardView(null, idle)).toBe("loading-proposal");
    expect(getProposalCardView(undefined, { ...idle, proposalLoading: true })).toBe("loading-proposal");
  });

  test("waits for metadata only while the IPFS fetch is in flight", () => {
    expect(getProposalCardView(withoutMetadata, { ...idle, metadataLoading: true })).toBe("loading-metadata");
  });

  test("settles on the unavailable view once the IPFS fetch has failed", () => {
    expect(getProposalCardView(withoutMetadata, idle)).toBe("metadata-unavailable");
  });

  test("settles on the unavailable view when metadata loaded but has no title", () => {
    expect(getProposalCardView({ title: "", summary: "Only a summary" }, idle)).toBe("metadata-unavailable");
  });

  test("renders the proposal once metadata has a title", () => {
    expect(getProposalCardView(withMetadata, idle)).toBe("ready");
    // A background refetch must not swap a loaded card back to a spinner.
    expect(getProposalCardView(withMetadata, { proposalLoading: true, metadataLoading: true })).toBe("ready");
  });
});

describe("withMetadataPlaceholders", () => {
  // The detail page renders as soon as the onchain proposal is known, so its controls never wait on IPFS.
  test("says the title is loading while the metadata fetch is in flight", () => {
    expect(withMetadataPlaceholders(withoutMetadata, { ...idle, metadataLoading: true }).title).toBe(
      "Loading proposal…"
    );
  });

  test("falls back to placeholders once the metadata fetch has failed", () => {
    const shown = withMetadataPlaceholders(withoutMetadata, idle);

    expect(shown.title).toBe("(No proposal title)");
    expect(shown.summary).toBe("(The metadata of the proposal is not available)");
  });

  test("leaves loaded metadata untouched and does not mutate the proposal", () => {
    const proposal = { ...withMetadata };

    expect(withMetadataPlaceholders(proposal, idle)).toEqual(withMetadata);
    expect(withMetadataPlaceholders(withoutMetadata, idle)).not.toBe(withoutMetadata);
    expect(withoutMetadata).toEqual({ title: "", summary: "" });
  });
});
