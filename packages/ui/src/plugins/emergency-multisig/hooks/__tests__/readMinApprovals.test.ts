import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Config } from "@wagmi/core";

const readMultisigSettings = vi.fn();
vi.mock("../useMultisigSettings", () => ({ readMultisigSettings }));

const { readMinApprovals } = await import("../useEncryptedData");
const config = {} as Config;

describe("readMinApprovals", () => {
  beforeEach(() => {
    readMultisigSettings.mockReset();
  });

  it("returns the onchain threshold", async () => {
    readMultisigSettings.mockResolvedValue([true, 5, "0x0", 0n]);
    await expect(readMinApprovals(config)).resolves.toBe(5);
  });

  it("fails closed when the settings cannot be read", async () => {
    readMultisigSettings.mockRejectedValue(new Error("rpc down"));
    await expect(readMinApprovals(config)).rejects.toThrow("Could not read the multisig approval threshold");
  });

  it("fails closed on a missing or zero threshold instead of assuming 1", async () => {
    readMultisigSettings.mockResolvedValue([true, undefined, "0x0", 0n]);
    await expect(readMinApprovals(config)).rejects.toThrow("not available");
    readMultisigSettings.mockResolvedValue([true, 0, "0x0", 0n]);
    await expect(readMinApprovals(config)).rejects.toThrow("not available");
  });
});
