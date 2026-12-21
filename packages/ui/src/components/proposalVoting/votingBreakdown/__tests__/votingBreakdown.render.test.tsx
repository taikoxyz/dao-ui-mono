import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../majorityVotingResult", () => ({ BreakdownMajorityVotingResult: () => null }));

const { VotingBreakdown } = await import("../votingBreakdown");

const TOKEN = 10n ** 18n;
const result = { votingScores: [] };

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

function render(props: { effectiveVotingPower?: bigint; vetoPercentage?: number }) {
  act(() => root.render(<VotingBreakdown variant="majorityVoting" result={result} {...props} />));
  return container.textContent ?? "";
}

describe("VotingBreakdown veto figures", () => {
  it("shows the veto share of effective voting power", () => {
    const text = render({ effectiveVotingPower: 800_000_000n * TOKEN, vetoPercentage: 5 });

    expect(text).toContain("5 %");
    expect(text).toContain("800,000,000 TAIKO");
  });

  it("shows placeholders while voting power loads, not 0 %", () => {
    const text = render({});

    expect(text).toContain("- %");
    expect(text).toContain("N/A");
    expect(text).not.toContain("0 %");
  });
});
