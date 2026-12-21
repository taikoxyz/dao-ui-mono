import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useVetoState, type VetoState } from "@/plugins/optimistic-proposals/hooks/useVetoState";
import type { OptimisticProposal } from "@/plugins/optimistic-proposals/utils/types";

const TOKEN = 10n ** 18n;
const WITH_L2 = 1_000_000_000n * TOKEN;
const WITHOUT_L2 = 800_000_000n * TOKEN;

type ReadResult = { data?: readonly [bigint, bigint, boolean]; isSuccess: boolean; isError: boolean };
const mocks = vi.hoisted(() => ({
  read: { isSuccess: false, isError: false } as ReadResult,
  lastParams: undefined as undefined | { scopeKey?: string; contracts: { functionName: string; args: unknown[] }[] },
  gracePeriod: 3_600 as number | undefined,
}));

vi.mock("wagmi", () => ({
  useReadContracts: (params: typeof mocks.lastParams) => {
    mocks.lastParams = params;
    return mocks.read;
  },
}));
vi.mock("@/plugins/optimistic-proposals/hooks/useGovernanceSettings", () => ({
  useGovernanceSettings: () => ({ governanceSettings: { l2AggregationGracePeriod: mocks.gracePeriod }, error: null }),
}));

function proposal(overrides: Partial<OptimisticProposal["parameters"]> = {}): OptimisticProposal {
  return {
    id: 123n,
    index: 0,
    active: true,
    executed: false,
    vetoTally: 5n,
    parameters: {
      vetoEndDate: BigInt(Math.floor(Date.now() / 1000) - 10 * 86_400),
      snapshotTimestamp: 1_700_000_000n,
      minVetoRatio: 100_000,
      unavailableL2: true,
      ...overrides,
    },
  } as OptimisticProposal;
}

let container: HTMLDivElement;
let root: Root;
let result: VetoState;
function Probe({ value }: { value: OptimisticProposal | null }) {
  result = useVetoState(value);
  return null;
}
function run(value: OptimisticProposal | null) {
  act(() => root.render(<Probe value={value} />));
  return result;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  mocks.read = { isSuccess: false, isError: false };
  mocks.gracePeriod = 3_600;
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe("useVetoState", () => {
  test("reads both effective voting powers and the verdict from the plugin, keyed on the tally", () => {
    run(proposal());

    expect(mocks.lastParams?.contracts.map((c) => [c.functionName, c.args])).toEqual([
      ["effectiveVotingPower", [1_700_000_000n, true]],
      ["effectiveVotingPower", [1_700_000_000n, false]],
      ["isMinVetoRatioReached", [123n]],
    ]);
    expect(mocks.lastParams?.scopeKey).toBe("veto-state-5-no-l2");
  });

  test("re-reads the verdict when the L2 aggregation window closes, even with no new vetoes", () => {
    const now = Math.floor(Date.now() / 1000);
    run(proposal({ unavailableL2: false, vetoEndDate: BigInt(now - 3_600 + 60) }));
    expect(mocks.lastParams?.scopeKey).toBe("veto-state-5-open");

    run(proposal({ unavailableL2: false, vetoEndDate: BigInt(now - 3_600 - 60) }));
    expect(mocks.lastParams?.scopeKey).toBe("veto-state-5-closed");
  });

  test("reports nothing until the reads succeed", () => {
    expect(run(proposal())).toEqual({ isError: false });
  });

  test("reports a failed read as an error instead of loading forever", () => {
    mocks.read = { isSuccess: false, isError: true };

    expect(run(proposal())).toEqual({ isError: true });
  });

  test("uses the bridge-excluded power when L2 is unavailable, with the contract's verdict", () => {
    mocks.read = { data: [WITH_L2, WITHOUT_L2, true], isSuccess: true, isError: false };

    expect(run(proposal())).toEqual({ effectiveVotingPower: WITHOUT_L2, thresholdReached: true, isError: false });
  });

  test("uses the full power while L2 vetoes can still be aggregated", () => {
    mocks.read = { data: [WITH_L2, WITHOUT_L2, false], isSuccess: true, isError: false };
    const open = proposal({ unavailableL2: false, vetoEndDate: BigInt(Math.floor(Date.now() / 1000)) });

    expect(run(open).effectiveVotingPower).toBe(WITH_L2);
  });

  test("keeps the verdict but no figure while the grace period is unknown", () => {
    mocks.read = { data: [WITH_L2, WITHOUT_L2, false], isSuccess: true, isError: false };
    mocks.gracePeriod = undefined;

    expect(run(proposal({ unavailableL2: false }))).toEqual({
      effectiveVotingPower: undefined,
      thresholdReached: false,
      isError: false,
    });
  });
});
