import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import MultisigProposalCard from "@/plugins/multisig/components/proposal";
import OptimisticProposalCard from "@/plugins/optimistic-proposals/components/proposal";

type FetchStatus = {
  proposalLoading: boolean;
  metadataLoading: boolean;
  metadataError: boolean;
  metadataReady: boolean;
};

const mocks = vi.hoisted(() => ({
  proposal: null as unknown,
  status: {} as FetchStatus,
}));

vi.mock("@/constants", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/constants")>()),
  PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS: "0x00000000000000000000000000000000000000e1",
  PUB_MULTISIG_PLUGIN_ADDRESS: "0x00000000000000000000000000000000000000e2",
}));
// The optimistic card also reads veto state from the plugin; these stay loading, which this test ignores.
vi.mock("wagmi", () => ({
  useAccount: () => ({ address: undefined }),
  useConfig: () => ({}),
  useReadContracts: () => ({ data: undefined, isSuccess: false, isError: false }),
}));
vi.mock("@/plugins/optimistic-proposals/hooks/useGovernanceSettings", () => ({
  useGovernanceSettings: () => ({ governanceSettings: {}, error: null }),
}));
vi.mock("@/plugins/multisig/hooks/useProposalApprove", () => ({
  useProposalApprove: () => ({ proposal: mocks.proposal, proposalFetchStatus: mocks.status, approvals: [] }),
}));
vi.mock("@/plugins/multisig/hooks/useProposalVariantStatus", () => ({ useProposalStatus: () => "active" }));
vi.mock("@/plugins/optimistic-proposals/hooks/useProposalVeto", () => ({
  useProposalVeto: () => ({ proposal: mocks.proposal, proposalFetchStatus: mocks.status, vetoes: [] }),
}));
vi.mock("@/plugins/optimistic-proposals/hooks/useProposalVariantStatus", () => ({
  useProposalStatus: () => ({ status: "active" }),
}));
vi.mock("@/plugins/optimistic-proposals/hooks/usePastSupply", () => ({ usePastSupply: () => BigInt(0) }));
vi.mock("@/plugins/optimistic-proposals/hooks/useTokenPastVotes", () => ({
  useTokenPastVotes: () => ({ votes: BigInt(0), status: { isLoading: false, isError: false } }),
}));
vi.mock("@/plugins/optimistic-proposals/hooks/useToken", () => ({ useToken: () => ({ symbol: "TAIKO" }) }));
vi.mock("next/link", () => ({
  default: ({ href, children }: React.PropsWithChildren<{ href: string }>) => <a href={href}>{children}</a>,
}));
vi.mock("@/components/please-wait", () => ({
  PleaseWaitSpinner: ({ fullMessage }: { fullMessage: string }) => <div role="status">{fullMessage}</div>,
}));
vi.mock("@aragon/ods", () => ({
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  ProposalDataListItem: {
    Structure: ({ title, summary }: { title: string; summary: string }) => (
      <article>
        <h4>{title}</h4>
        <p>{summary}</p>
      </article>
    ),
  },
  ProposalStatus: { ACTIVE: "active", ACCEPTED: "accepted", EXECUTED: "executed", FAILED: "failed" },
}));

const baseProposal = {
  approvals: 0,
  vetoTally: BigInt(0),
  creator: "0x00000000000000000000000000000000000000aa",
  parameters: { minApprovals: 3, expirationDate: BigInt(0), vetoEndDate: BigInt(0), minVetoRatio: 100000 },
};
const failedMetadata = { proposalLoading: false, metadataLoading: false, metadataError: true, metadataReady: false };
const loadingMetadata = { proposalLoading: false, metadataLoading: true, metadataError: false, metadataReady: false };
const loadedMetadata = { proposalLoading: false, metadataLoading: false, metadataError: false, metadataReady: true };

const cards = [
  ["multisig", () => <MultisigProposalCard proposalId={BigInt(0)} />],
  ["optimistic", () => <OptimisticProposalCard proposalIndex={0} />],
] as const;

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe.each(cards)("%s ProposalCard", (_name, renderCard) => {
  test("stops spinning and shows the unavailable placeholder once the IPFS fetch fails", () => {
    mocks.proposal = { ...baseProposal, title: "", summary: "" };
    mocks.status = failedMetadata;

    act(() => root.render(renderCard()));

    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(container.textContent).toContain("(No proposal title)");
    expect(container.textContent).toContain("(The metadata of the proposal is not available)");
  });

  test("shows the metadata spinner while the IPFS fetch is in flight", () => {
    mocks.proposal = { ...baseProposal, title: "", summary: "" };
    mocks.status = loadingMetadata;

    act(() => root.render(renderCard()));

    expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading metadata...");
  });

  test("shows the proposal title once metadata has loaded", () => {
    mocks.proposal = { ...baseProposal, title: "Upgrade the bridge", summary: "Bumps the bridge to v2" };
    mocks.status = loadedMetadata;

    act(() => root.render(renderCard()));

    expect(container.querySelector("h4")?.textContent).toBe("Upgrade the bridge");
  });
});
