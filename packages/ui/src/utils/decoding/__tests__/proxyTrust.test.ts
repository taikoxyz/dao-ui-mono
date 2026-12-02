import { describe, it, expect } from "vitest";
import { parseAbiItem, encodeFunctionData, type AbiFunction, type Hex, type PublicClient } from "viem";
import { decodeAction } from "../decodeAction";
import { getImplementation } from "@/utils/proxies";
import type { AbiResolution, DecodeCtx } from "../types";
import { TAIKO_L2_BRIDGE_ADDRESS, TAIKO_L2_CHAIN_ID } from "@/constants";

const transferAbi = parseAbiItem("function transfer(address to, uint256 amount)") as AbiFunction;
const UNKNOWN_TARGET = "0x000000000000000000000000000000000000dEaD" as const;
const VERIFIED_IMPL = "0x349ae3578f48f758d79451eeab61cdd5fedd0098" as const;
const data = encodeFunctionData({ abi: [transferAbi], functionName: "transfer", args: [UNKNOWN_TARGET, 1n] });

function ctxWith(resolution: AbiResolution, chainId = 1): DecodeCtx {
  return {
    loadAbi: async () => resolution,
    loadToken: async () => null,
    chainId,
    depth: 0,
    maxDepth: 4,
    seen: new Set(),
  };
}

const proxyWithVerifiedImpl = (proxyUnverified: boolean): AbiResolution => ({
  abi: [transferAbi],
  trust: "verified",
  isProxy: true,
  implementation: VERIFIED_IMPL,
  name: "FiatTokenV2_2",
  proxyName: proxyUnverified ? undefined : "FiatTokenProxy",
  proxyUnverified,
});

describe("proxy trust", () => {
  it("does not mark an unverified proxy as verified because its implementation is verified", async () => {
    const node = await decodeAction({ to: UNKNOWN_TARGET, value: 0n, data }, ctxWith(proxyWithVerifiedImpl(true)));
    expect(node.trust).toBe("bytecode");
    expect(node.proxyUnverified).toBe(true);
    // Still decoded with the implementation ABI, so the call stays readable.
    expect(node.functionName).toBe("transfer");
  });

  it("keeps verified trust when the proxy itself is verified", async () => {
    const node = await decodeAction({ to: UNKNOWN_TARGET, value: 0n, data }, ctxWith(proxyWithVerifiedImpl(false)));
    expect(node.trust).toBe("verified");
  });

  it("keeps verified trust for an address-pinned protocol contract on its own chain", async () => {
    const node = await decodeAction(
      { to: TAIKO_L2_BRIDGE_ADDRESS, value: 0n, data },
      ctxWith(proxyWithVerifiedImpl(true), TAIKO_L2_CHAIN_ID)
    );
    expect(node.trust).toBe("verified");
    // Not labelled "Unverified proxy" next to a verified badge.
    expect(node.proxyUnverified).toBe(false);
  });

  it("does not pin a protocol address on a different chain", async () => {
    const node = await decodeAction(
      { to: TAIKO_L2_BRIDGE_ADDRESS, value: 0n, data },
      ctxWith(proxyWithVerifiedImpl(true), 1)
    );
    expect(node.trust).toBe("bytecode");
  });
});

describe("getImplementation", () => {
  const IMPL_WORD = ("0x000000000000000000000000" + VERIFIED_IMPL.slice(2)) as Hex;
  const ZERO_WORD = ("0x" + "0".repeat(64)) as Hex;

  function clientReturning(words: Hex[]): PublicClient {
    let i = 0;
    return { getStorageAt: async () => words[i++] } as unknown as PublicClient;
  }

  it("falls through an empty EIP-1967 slot to the legacy slot", async () => {
    const impl = await getImplementation(clientReturning([ZERO_WORD, IMPL_WORD]), UNKNOWN_TARGET);
    expect(impl.toLowerCase()).toBe(VERIFIED_IMPL);
  });

  it("rejects a slot value that is not a left-padded address", async () => {
    const dirty = ("0x01" + "0".repeat(22) + VERIFIED_IMPL.slice(2)) as Hex;
    await expect(getImplementation(clientReturning([dirty, ZERO_WORD]), UNKNOWN_TARGET)).rejects.toThrow();
  });
});
