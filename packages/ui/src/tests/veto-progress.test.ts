import { describe, expect, test } from "vitest";
import { computeEffectiveVotingPower, getVetoProgress } from "@/plugins/optimistic-proposals/utils/veto-progress";

const TOKEN = 10n ** 18n;
const SUPPLY = 1_000_000_000n * TOKEN;
const BRIDGED = 200_000_000n * TOKEN;

describe("computeEffectiveVotingPower", () => {
  test("is the full snapshot supply when L2 voting power counts", () => {
    expect(computeEffectiveVotingPower(SUPPLY, undefined, false)).toBe(SUPPLY);
  });

  test("excludes the bridge's votes when L2 voting power is unavailable", () => {
    expect(computeEffectiveVotingPower(SUPPLY, BRIDGED, true)).toBe(SUPPLY - BRIDGED);
  });

  test("is unknown until every input it depends on has loaded", () => {
    expect(computeEffectiveVotingPower(0n, BRIDGED, true)).toBeUndefined();
    expect(computeEffectiveVotingPower(undefined, BRIDGED, false)).toBeUndefined();
    expect(computeEffectiveVotingPower(SUPPLY, undefined, true)).toBeUndefined();
    expect(computeEffectiveVotingPower(SUPPLY, BRIDGED, undefined)).toBeUndefined();
  });

  test("never goes negative", () => {
    expect(computeEffectiveVotingPower(SUPPLY, SUPPLY + 1n, true)).toBe(0n);
  });
});

describe("getVetoProgress", () => {
  test("measures the threshold against effective voting power, not total supply", () => {
    const power = SUPPLY - BRIDGED;
    const progress = getVetoProgress(0n, power, 100_000);

    expect(progress.requiredToVeto).toBe(80_000_000n * TOKEN);
    expect(progress.thresholdPercentage).toBe(10);
  });

  test.each([249, 251, 489, 493, 498])("keeps every ppm of a %i ppm ratio", (ratio) => {
    expect(getVetoProgress(0n, SUPPLY, ratio).requiredToVeto).toBe((SUPPLY * BigInt(ratio)) / 1_000_000n);
  });

  test("reports the threshold as reached exactly at the contract's minimum veto power", () => {
    const required = (SUPPLY * 100_000n) / 1_000_000n;

    expect(getVetoProgress(required - 1n, SUPPLY, 100_000).thresholdReached).toBe(false);
    expect(getVetoProgress(required, SUPPLY, 100_000).thresholdReached).toBe(true);
  });

  test("reports progress towards the threshold", () => {
    const progress = getVetoProgress(50_000_000n * TOKEN, SUPPLY, 100_000);

    expect(progress.vetoPercentage).toBe(5);
    expect(progress.progressPercentage).toBe(50);
  });

  test("caps progress at 100% once the threshold is passed", () => {
    expect(getVetoProgress(SUPPLY, SUPPLY, 100_000).progressPercentage).toBe(100);
  });

  test("knows nothing until voting power loads", () => {
    const progress = getVetoProgress(0n, undefined, 100_000);

    expect(progress.loaded).toBe(false);
    expect(progress.requiredToVeto).toBeUndefined();
    expect(progress.vetoPercentage).toBeUndefined();
    expect(progress.thresholdReached).toBe(false);
    // The ratio is known from the proposal even before voting power loads.
    expect(progress.thresholdPercentage).toBe(10);
  });

  test("knows no threshold until the proposal loads", () => {
    const progress = getVetoProgress(0n, SUPPLY, undefined);

    expect(progress.loaded).toBe(false);
    expect(progress.thresholdPercentage).toBeUndefined();
    expect(progress.requiredToVeto).toBeUndefined();
  });
});
