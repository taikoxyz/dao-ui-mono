import { describe, expect, test } from "vitest";
import { getProposalCardView, isProposalPageLoading } from "@/utils/proposalLoading";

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

describe("isProposalPageLoading", () => {
  test("is loading while there is no proposal yet", () => {
    expect(isProposalPageLoading(null, idle)).toBe(true);
  });

  test("is loading while the metadata fetch is in flight", () => {
    expect(isProposalPageLoading(withoutMetadata, { ...idle, metadataLoading: true })).toBe(true);
  });

  test("stops loading once the metadata fetch has failed, even without a title", () => {
    expect(isProposalPageLoading(withoutMetadata, idle)).toBe(false);
  });

  test("stops loading once metadata has arrived", () => {
    expect(isProposalPageLoading(withMetadata, idle)).toBe(false);
  });
});
