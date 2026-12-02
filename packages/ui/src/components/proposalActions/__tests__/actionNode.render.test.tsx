import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DecodedNode } from "@/utils/decoding/types";

vi.mock("../trustBadge", () => ({
  TrustBadge: ({ trust }: { trust: string }) => <span data-testid="trust" data-trust={trust} />,
}));

const { ActionNodeBody } = await import("../actionNode");

function node(over: Partial<DecodedNode>): DecodedNode {
  return {
    to: "0x00000000000000000000000000000000000000aa",
    value: 0n,
    data: "0x",
    selector: null,
    functionName: null,
    signature: null,
    params: [],
    chainId: 1,
    trust: "verified",
    isProxy: false,
    implementation: null,
    summary: null,
    children: [],
    ...over,
  } as DecodedNode;
}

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

function render(n: DecodedNode) {
  act(() => root.render(<ActionNodeBody node={n} />));
}

describe("ActionNodeBody", () => {
  it("does not show a verified badge on a nested row whose batch was truncated", () => {
    const truncatedWrapper = node({ trust: "verified", truncated: "depth", summary: "Executes 3 sub-action(s)" });
    render(node({ children: [truncatedWrapper] }));

    const badges = [...container.querySelectorAll('[data-testid="trust"]')].map((b) => b.getAttribute("data-trust"));
    expect(badges).toEqual(["unknown"]);
    // The warning is visible without opening the row's Inputs disclosure.
    const notice = [...container.querySelectorAll("p")].find((p) => p.textContent?.includes("Not every call"));
    expect(notice).toBeDefined();
    expect(notice!.closest("details")).toBeNull();
  });

  it("shows the truncation notice for a truncated leaf action", () => {
    render(node({ truncated: "budget" }));
    expect(container.textContent).toContain("Not every call in this batch is shown");
  });
});
