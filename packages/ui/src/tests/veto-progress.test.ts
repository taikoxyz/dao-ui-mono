import { describe, expect, test } from "vitest";
import {
  applyRatioCeiled,
  formatPercentDown,
  getL2WindowPhase,
  getVetoProgress,
  resolveEffectiveVotingPower,
  resolveUsesL2Vetoes,
  type VetoContext,
} from "@/plugins/optimistic-proposals/utils/veto-progress";

const TOKEN = 10n ** 18n;
const WITH_L2 = 1_000_000_000n * TOKEN;
const WITHOUT_L2 = 800_000_000n * TOKEN;
const reads = { powerWithL2: WITH_L2, powerWithoutL2: WITHOUT_L2 };

const VETO_END = 1_000_000;
const GRACE = 3_600;
const context = (overrides: Partial<VetoContext> = {}): VetoContext => ({
  unavailableL2: false,
  vetoEndDate: BigInt(VETO_END),
  l2AggregationGracePeriod: GRACE,
  nowSeconds: VETO_END + GRACE + 1,
  vetoTally: 0n,
  minVetoRatio: 100_000,
  ...overrides,
});

describe("applyRatioCeiled", () => {
  test("rounds up like the contract's _applyRatioCeiled", () => {
    expect(applyRatioCeiled(1_000_001n, 100_000)).toBe(100_001n);
    expect(applyRatioCeiled(1_000_000n, 100_000)).toBe(100_000n);
    expect(applyRatioCeiled(7n, 1)).toBe(1n);
    expect(applyRatioCeiled(0n, 100_000)).toBe(0n);
  });
});

describe("resolveUsesL2Vetoes", () => {
  test("never counts L2 power when L2 is unavailable for the proposal", () => {
    expect(resolveUsesL2Vetoes(context({ unavailableL2: true, nowSeconds: 0 }), reads)).toBe(false);
  });

  test("counts L2 power while L2 vetoes can still be aggregated", () => {
    expect(resolveUsesL2Vetoes(context({ nowSeconds: VETO_END + GRACE - 1 }), reads)).toBe(true);
  });

  test("is unknown while the aggregation grace period is still loading", () => {
    expect(resolveUsesL2Vetoes(context({ l2AggregationGracePeriod: undefined }), reads)).toBeUndefined();
  });

  test("after the window, follows the contract's verdict where only one measure agrees with it", () => {
    // 90M vetoes: not enough against 1B (100M needed), enough against 800M (80M needed).
    const tally = 90_000_000n * TOKEN;

    // Vetoed onchain: only the bridge-excluded measure explains it, so no L2 vetoes were aggregated.
    expect(resolveUsesL2Vetoes(context({ vetoTally: tally }), { ...reads, minVetoRatioReached: true })).toBe(false);
    // Not vetoed onchain: only the full measure explains it, so L2 vetoes were aggregated.
    expect(resolveUsesL2Vetoes(context({ vetoTally: tally }), { ...reads, minVetoRatioReached: false })).toBe(true);
  });

  test("after the window, defaults to the bridge-excluded measure when both agree with the contract", () => {
    expect(resolveUsesL2Vetoes(context(), { ...reads, minVetoRatioReached: false })).toBe(false);
  });
});

describe("resolveEffectiveVotingPower", () => {
  test("picks the contract's effective voting power for the proposal", () => {
    expect(resolveEffectiveVotingPower(context({ unavailableL2: true }), reads)).toBe(WITHOUT_L2);
    expect(resolveEffectiveVotingPower(context({ nowSeconds: VETO_END }), reads)).toBe(WITH_L2);
  });

  test("is unknown until the reads it needs have loaded", () => {
    expect(resolveEffectiveVotingPower(context({ unavailableL2: true }), {})).toBeUndefined();
    expect(resolveEffectiveVotingPower(context({ l2AggregationGracePeriod: undefined }), reads)).toBeUndefined();
  });
});

describe("getVetoProgress", () => {
  test("rounds the required amount up, as the contract does", () => {
    const power = 1_000_001n;

    expect(getVetoProgress(0n, power, 100_000).requiredToVeto).toBe(100_001n);
    // One wei below the ceiled minimum is not a veto onchain.
    expect(getVetoProgress(100_000n, power, 100_000).thresholdReached).toBe(false);
    expect(getVetoProgress(100_001n, power, 100_000).thresholdReached).toBe(true);
  });

  test.each([249, 251, 489, 493, 498])("keeps every ppm of a %i ppm ratio", (ratio) => {
    const power = 583_630_265_294100561604083862n;
    const product = power * BigInt(ratio);
    const expected = product / 1_000_000n + (product % 1_000_000n === 0n ? 0n : 1n);

    expect(getVetoProgress(0n, power, ratio).requiredToVeto).toBe(expected);
  });

  test("takes the contract's verdict over its own when given one", () => {
    expect(getVetoProgress(0n, WITH_L2, 100_000, true).thresholdReached).toBe(true);
    expect(getVetoProgress(WITH_L2, WITH_L2, 100_000, false).thresholdReached).toBe(false);
  });

  test("reports progress towards the threshold, capped at 100", () => {
    const progress = getVetoProgress(50_000_000n * TOKEN, WITH_L2, 100_000);

    expect(progress.vetoPercentage).toBe(5);
    expect(progress.progressPercentage).toBe(50);
    expect(getVetoProgress(WITH_L2, WITH_L2, 100_000).progressPercentage).toBe(100);
  });

  test("never says 0.00% more vetoes are needed while the threshold is not reached", () => {
    const required = applyRatioCeiled(WITH_L2, 100_000);

    expect(getVetoProgress(required - 1n, WITH_L2, 100_000).remainingPercentage).toBe(0.01);
    expect(getVetoProgress(50_000_000n * TOKEN, WITH_L2, 100_000).remainingPercentage).toBe(5);
    expect(getVetoProgress(required, WITH_L2, 100_000).remainingPercentage).toBe(0);
  });

  test("treats zero effective voting power as loaded, not as still loading", () => {
    const progress = getVetoProgress(0n, 0n, 100_000);

    expect(progress.loaded).toBe(true);
    expect(progress.requiredToVeto).toBe(0n);
    expect(progress.vetoPercentage).toBe(0);
  });

  test("knows nothing until voting power loads, but already knows the ratio", () => {
    const progress = getVetoProgress(0n, undefined, 100_000);

    expect(progress.loaded).toBe(false);
    expect(progress.requiredToVeto).toBeUndefined();
    expect(progress.thresholdReached).toBe(false);
    expect(progress.thresholdPercentage).toBe(10);
  });

  test("knows no threshold until the proposal loads", () => {
    const progress = getVetoProgress(0n, WITH_L2, undefined);

    expect(progress.loaded).toBe(false);
    expect(progress.thresholdPercentage).toBeUndefined();
  });
});

describe("getL2WindowPhase", () => {
  test("names the phase the verdict depends on", () => {
    expect(getL2WindowPhase(context({ unavailableL2: true }))).toBe("no-l2");
    expect(getL2WindowPhase(context({ nowSeconds: VETO_END + GRACE - 1 }))).toBe("open");
    expect(getL2WindowPhase(context({ nowSeconds: VETO_END + GRACE }))).toBe("closed");
    expect(getL2WindowPhase(context({ l2AggregationGracePeriod: undefined }))).toBeUndefined();
  });
});

describe("progress never claims the threshold early", () => {
  test("stays below 100 until the threshold is reached", () => {
    const required = applyRatioCeiled(WITH_L2, 100_000);
    const progress = getVetoProgress(required - 1n, WITH_L2, 100_000);

    expect(progress.thresholdReached).toBe(false);
    expect(progress.progressPercentage).toBeLessThan(100);
    expect(formatPercentDown(progress.progressPercentage!, 1)).toBe("99.9");
  });

  test("is 100 when the contract says the threshold is reached", () => {
    expect(getVetoProgress(0n, WITH_L2, 100_000, true).progressPercentage).toBe(100);
  });
});

describe("formatPercentDown", () => {
  test("rounds down to the shown precision", () => {
    expect(formatPercentDown(99.99, 1)).toBe("99.9");
    expect(formatPercentDown(9.99, 1)).toBe("9.9");
    expect(formatPercentDown(10, 1)).toBe("10.0");
    expect(formatPercentDown(5.123, 2)).toBe("5.12");
  });
});
