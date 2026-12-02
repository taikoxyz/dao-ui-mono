import { size, slice, type Hex } from "viem";
import type { DecodedNode, RawCall, Unwrapper } from "../types";
import { decodeActionTuples } from "./actionArray";
import { isKnownDelegateController } from "../knownContracts";

/**
 * Decode a DelegateController onMessageInvocation payload into its actions, or
 * null if it isn't one we can trust+validate. `_data` = 8-byte executionId then
 * abi.encode((address,uint256,bytes)[]).
 *
 * Identity is ADDRESS+CHAIN bound via isKnownDelegateController (the checked-in L2
 * DelegateController on chain 167000), NOT the spoofable verified name — mirroring
 * the executor/bridge gates.
 */
function extractActions(node: DecodedNode): { calls: RawCall[]; truncated: boolean } | null {
  if (node.functionName !== "onMessageInvocation") return null;
  if (node.params[0]?.type !== "bytes") return null;
  if (node.trust !== "verified") return null;
  if (!isKnownDelegateController(node)) return null;
  const data = node.params[0].value as Hex;
  if (!data || size(data) < 8) return null;
  return decodeActionTuples(slice(data, 8));
}

// match() and apply() both decode; cache per node to avoid doing it twice.
const cache = new WeakMap<DecodedNode, { calls: RawCall[]; truncated: boolean } | null>();
function actionsFor(node: DecodedNode): { calls: RawCall[]; truncated: boolean } | null {
  if (cache.has(node)) return cache.get(node) ?? null;
  const result = extractActions(node);
  cache.set(node, result);
  return result;
}

export const delegateControllerCall: Unwrapper = {
  id: "delegate-controller-call",
  match: (node) => actionsFor(node) !== null,
  apply: async (node) => {
    const result = actionsFor(node);
    // Source array was longer than MAX_ACTION_ELEMENTS: surface it instead of silently dropping calls.
    if (result?.truncated) node.truncated = "budget";
    const children: RawCall[] = (result?.calls ?? []).map((c) => ({ ...c, chainId: node.chainId }));
    return { summary: `Executes ${children.length} action(s)`, children };
  },
};
