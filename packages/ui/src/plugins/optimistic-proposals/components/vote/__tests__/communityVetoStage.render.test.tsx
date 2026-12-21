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

function render(totalSupply: bigint) {
  act(() =>
    root.render(<CommunityVetoStage vetoCount={0n} totalSupply={totalSupply} threshold={0.1} status="active" />)
  );
}

function stat(label: string) {
  const heading = [...container.querySelectorAll("p")].find((p) => p.textContent === label);
  return heading?.nextElementSibling?.textContent;
}

describe("CommunityVetoStage", () => {
  it("shows the snapshot's total voting power that the veto threshold is measured against", () => {
    render(SNAPSHOT_SUPPLY);

    expect(stat("Total Voting Power")).toBe("583.63M");
    expect(stat("Required to Veto")).toBe("58.36M");
    expect(container.textContent).toContain("0.00% of total voting power");
    expect(container.textContent).not.toContain("token supply");
  });

  it("shows a placeholder instead of zero until the snapshot supply loads", () => {
    render(0n);

    expect(stat("Total Voting Power")).toBe("-");
    expect(stat("Required to Veto")).toBe("-");
  });
});
