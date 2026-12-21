import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@aragon/ods", () => {
  const Passthrough = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    Card: Passthrough,
    Tag: ({ label }: { label: string }) => <span>{label}</span>,
    Button: ({ children }: { children?: ReactNode }) => <button>{children}</button>,
    Icon: () => null,
    IconType: {},
    Tabs: { List: Passthrough, Trigger: () => null, Content: Passthrough },
  };
});
vi.mock("@radix-ui/react-tabs", () => ({
  Tabs: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/proposalVoting/votesDataList/votesDataList", () => ({ VotesDataList: () => null }));

const { CommunityVetoStage } = await import("../community-veto-stage");
const { applyRatioCeiled } = await import("@/plugins/optimistic-proposals/utils/veto-progress");

// Snapshot supply of mainnet community proposal #45.
const SNAPSHOT_SUPPLY = 583_630_265_294100561604083862n;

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

interface RenderOptions {
  effectiveVotingPower?: bigint;
  minVetoRatio?: number;
  vetoCount?: bigint;
  thresholdReached?: boolean;
  votingPowerError?: boolean;
  status?: "active" | "unavailable" | "loading";
}

function render({ vetoCount = 0n, status = "active", ...props }: RenderOptions) {
  act(() => root.render(<CommunityVetoStage vetoCount={vetoCount} status={status} {...props} />));
}

function stat(label: string) {
  const heading = [...container.querySelectorAll("p")].find((p) => p.textContent === label);
  return heading?.nextElementSibling?.textContent;
}

describe("CommunityVetoStage", () => {
  it("shows the snapshot's total voting power that the veto threshold is measured against", () => {
    render({ effectiveVotingPower: SNAPSHOT_SUPPLY, minVetoRatio: 100_000 });

    expect(stat("Total Voting Power")).toBe("583.63M");
    expect(stat("Required to Veto")).toBe("58.36M");
    expect(container.textContent).toContain("0.00% of total voting power");
    expect(container.textContent).not.toContain("token supply");
  });

  it("measures the threshold against effective voting power when the bridge's votes are excluded", () => {
    const bridged = 83_630_265_294100561604083862n;
    render({ effectiveVotingPower: SNAPSHOT_SUPPLY - bridged, minVetoRatio: 100_000 });

    expect(stat("Total Voting Power")).toBe("500.00M");
    expect(stat("Required to Veto")).toBe("50.00M");
  });

  it("shows placeholders instead of zeros until voting power loads", () => {
    render({ minVetoRatio: 100_000 });

    expect(stat("Total Voting Power")).toBe("-");
    expect(stat("Required to Veto")).toBe("-");
    expect(container.textContent).not.toContain("0.00%");
    expect(container.textContent).toContain("- of total voting power");
    expect(container.textContent).not.toContain("more vetoes needed");
    // The ratio comes from the proposal, so the threshold itself is already known.
    expect(container.textContent).toContain("TAIKO (10%)");
  });

  it("does not claim a 10% threshold before the proposal loads", () => {
    render({});

    expect(container.textContent).not.toContain("10%");
    expect(container.textContent).toContain("TAIKO (-)");
    expect(container.textContent).toContain("Threshold: -");
  });

  it("shows a ratio that is not a whole percent without rounding the required amount", () => {
    render({ effectiveVotingPower: SNAPSHOT_SUPPLY, minVetoRatio: 249 });

    expect(container.textContent).toContain("TAIKO (0.0249%)");
    expect(stat("Required to Veto")).toBe("145.32K");
  });

  it("flags the threshold as reached once vetoes meet the contract's rounded-up minimum", () => {
    render({
      effectiveVotingPower: SNAPSHOT_SUPPLY,
      minVetoRatio: 100_000,
      vetoCount: applyRatioCeiled(SNAPSHOT_SUPPLY, 100_000),
    });

    expect(container.textContent).toContain("Will be vetoed");
    expect(container.textContent).toContain("100.0% of threshold reached");
  });

  it("does not flag the rounded-down amount, which the contract does not count as a veto", () => {
    render({
      effectiveVotingPower: SNAPSHOT_SUPPLY,
      minVetoRatio: 100_000,
      vetoCount: (SNAPSHOT_SUPPLY * 100_000n) / 1_000_000n,
    });

    expect(container.textContent).not.toContain("Will be vetoed");
    expect(container.textContent).not.toContain("0.00% more vetoes needed");
    expect(container.textContent).toContain("0.01% more vetoes needed");
    expect(container.textContent).not.toContain("100.0% of threshold");
    expect(container.textContent).toContain("99.9% of threshold reached");
  });

  it("says the veto status could not be loaded instead of 'not started yet'", () => {
    render({ minVetoRatio: 100_000, votingPowerError: true, status: "unavailable" });

    expect(container.textContent).toContain("Veto status could not be loaded");
    expect(container.textContent).toContain("Unavailable");
    expect(container.textContent).not.toContain("has not started yet");
  });

  it("says the veto status is loading instead of 'not started yet'", () => {
    render({ minVetoRatio: 100_000, status: "loading" });

    expect(container.textContent).toContain("Loading veto status");
    expect(container.textContent).not.toContain("has not started yet");
  });

  it("follows the contract's verdict when it is known", () => {
    render({ effectiveVotingPower: SNAPSHOT_SUPPLY, minVetoRatio: 100_000, thresholdReached: true });

    expect(container.textContent).toContain("Will be vetoed");
  });

  it("says voting power could not be loaded instead of loading forever", () => {
    render({ minVetoRatio: 100_000, votingPowerError: true });

    expect(container.textContent).toContain("Voting power could not be loaded");
    expect(container.textContent).not.toContain("Loading voting power");
  });
});
