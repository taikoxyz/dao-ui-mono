import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import EnhancedProposalCard from "@/plugins/optimistic-proposals/components/proposal/proposal-card-enhanced";
import ProposalCard from "@/plugins/optimistic-proposals/components/proposal";
import { applyRatioCeiled } from "@/plugins/optimistic-proposals/utils/veto-progress";

const TOKEN = 10n ** 18n;
// The bridge holds a fifth of the snapshot supply, and L2 voting power is unavailable for the proposal.
const SNAPSHOT_SUPPLY = 1_000_000_000n * TOKEN;
const EFFECTIVE_VOTING_POWER = 800_000_000n * TOKEN;

const mocks = vi.hoisted(() => ({
  proposal: null as unknown,
  effectiveVotingPower: undefined as bigint | undefined,
  thresholdReached: undefined as boolean | undefined,
  statusError: false,
}));

vi.mock("@/constants", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/constants")>()),
  PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS: "0x00000000000000000000000000000000000000e1",
  PUB_MULTISIG_PLUGIN_ADDRESS: "0x00000000000000000000000000000000000000e2",
}));
vi.mock("wagmi", () => ({ useAccount: () => ({ address: undefined }) }));
vi.mock("@/plugins/optimistic-proposals/hooks/useProposalVeto", () => ({
  useProposalVeto: () => ({
    proposal: mocks.proposal,
    proposalFetchStatus: { proposalLoading: false, metadataLoading: false, metadataError: false, metadataReady: true },
    vetoes: [],
  }),
}));
vi.mock("@/plugins/optimistic-proposals/hooks/useProposalVariantStatus", () => ({
  useProposalStatus: () => ({
    status: mocks.statusError ? undefined : "active",
    statusError: mocks.statusError,
    isEmergency: false,
    isL2GracePeriod: false,
    isTimelockPeriod: false,
    governanceSettingsLoaded: true,
  }),
}));
vi.mock("@/plugins/optimistic-proposals/hooks/useVetoState", () => ({
  useVetoState: () => ({
    effectiveVotingPower: mocks.effectiveVotingPower,
    thresholdReached: mocks.thresholdReached,
    isError: false,
  }),
}));
// Total supply must no longer reach the cards: fail loudly if anything still reads it.
vi.mock("@/plugins/optimistic-proposals/hooks/usePastSupply", () => ({
  usePastSupply: () => {
    throw new Error(`usePastSupply (${SNAPSHOT_SUPPLY}) must not be read by the proposal cards`);
  },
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
  Tag: ({ label }: { label: string }) => <span>{label}</span>,
  Icon: () => null,
  IconType: {},
  ProposalDataListItem: {
    Structure: ({ result }: { result: { voteAmount: string; votePercentage: number } }) => (
      <article>
        <span data-testid="vote-amount">{result.voteAmount}</span>
        <span data-testid="vote-percentage">{result.votePercentage}</span>
      </article>
    ),
  },
  ProposalStatus: { ACTIVE: "active", ACCEPTED: "accepted", EXECUTED: "executed", FAILED: "failed", VETOED: "vetoed" },
}));

function proposalWithVetoes(vetoTally: bigint, minVetoRatio?: number) {
  return {
    title: "Upgrade the bridge",
    summary: "Bumps the bridge to v2",
    vetoTally,
    creator: "0x00000000000000000000000000000000000000aa",
    parameters: { snapshotTimestamp: BigInt(1), minVetoRatio, vetoEndDate: BigInt(4_000_000_000) },
  };
}

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  mocks.thresholdReached = undefined;
  mocks.statusError = false;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

function progressBarWidth() {
  return container.querySelector<HTMLDivElement>('[style*="width"]')?.style.width;
}

describe("EnhancedProposalCard veto progress", () => {
  test("measures vetoes against effective voting power, not total supply", () => {
    // 40M of 800M effective = 5%, half of the 10% threshold. Against total supply it would read 4%.
    mocks.proposal = proposalWithVetoes(40_000_000n * TOKEN, 100_000);
    mocks.effectiveVotingPower = EFFECTIVE_VOTING_POWER;

    act(() => root.render(<EnhancedProposalCard proposalIndex={0} />));

    expect(container.textContent).toContain("5.0% / 10%");
    expect(progressBarWidth()).toBe("50%");
  });

  test("shows placeholders while voting power loads", () => {
    mocks.proposal = proposalWithVetoes(0n, 100_000);
    mocks.effectiveVotingPower = undefined;

    act(() => root.render(<EnhancedProposalCard proposalIndex={0} />));

    expect(container.textContent).toContain("- / 10%");
    expect(progressBarWidth()).toBe("0%");
  });

  test("does not invent a 10% threshold when the ratio is unknown", () => {
    mocks.proposal = proposalWithVetoes(0n);
    mocks.effectiveVotingPower = EFFECTIVE_VOTING_POWER;

    act(() => root.render(<EnhancedProposalCard proposalIndex={0} />));

    expect(container.textContent).toContain("- / -");
  });
});

describe("ProposalCard veto progress", () => {
  test("shows vetoes against effective voting power, with progress towards the threshold", () => {
    mocks.proposal = proposalWithVetoes(40_000_000n * TOKEN, 100_000);
    mocks.effectiveVotingPower = EFFECTIVE_VOTING_POWER;

    act(() => root.render(<ProposalCard proposalIndex={0} />));

    expect(container.querySelector('[data-testid="vote-amount"]')?.textContent).toBe("40,000,000 / 800,000,000 TAIKO");
    expect(container.querySelector('[data-testid="vote-percentage"]')?.textContent).toBe("50");
  });

  test("tags the enhanced card 'Status unavailable' when the verdict cannot be read", () => {
    mocks.proposal = proposalWithVetoes(0n, 100_000);
    mocks.statusError = true;

    act(() => root.render(<EnhancedProposalCard proposalIndex={0} />));

    expect(container.textContent).toContain("Status unavailable");
  });

  test("shows the list card's veto share rounded down, never as the threshold", () => {
    mocks.proposal = proposalWithVetoes(applyRatioCeiled(EFFECTIVE_VOTING_POWER, 100_000) - 1n, 100_000);
    mocks.effectiveVotingPower = EFFECTIVE_VOTING_POWER;

    act(() => root.render(<EnhancedProposalCard proposalIndex={0} />));

    expect(container.textContent).toContain("9.9% / 10%");
  });

  test("turns the enhanced card's bar critical on the contract's verdict", () => {
    mocks.proposal = proposalWithVetoes(0n, 100_000);
    mocks.effectiveVotingPower = EFFECTIVE_VOTING_POWER;
    mocks.thresholdReached = true;

    act(() => root.render(<EnhancedProposalCard proposalIndex={0} />));

    expect(container.querySelector('[style*="width"]')?.className).toContain("bg-critical-500");
  });

  test("fills the bar once vetoes reach the threshold", () => {
    mocks.proposal = proposalWithVetoes(80_000_000n * TOKEN, 100_000);
    mocks.effectiveVotingPower = EFFECTIVE_VOTING_POWER;

    act(() => root.render(<ProposalCard proposalIndex={0} />));

    expect(container.querySelector('[data-testid="vote-percentage"]')?.textContent).toBe("100");
  });
});
