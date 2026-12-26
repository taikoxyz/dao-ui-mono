import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  decodeFunctionData,
  encodeEventTopics,
  encodeFunctionResult,
  getAddress,
  numberToHex,
  pad,
  type Address,
  type Hex,
} from "viem";
import { mainnet } from "viem/chains";
import { WagmiProvider, createConfig, custom } from "wagmi";
import { connect } from "wagmi/actions";
import { mock } from "wagmi/connectors";
import { MultisigPluginAbi } from "@/plugins/multisig/artifacts/MultisigPlugin";
import { useProposalApprovals as useStandardApprovals } from "@/plugins/multisig/hooks/useProposalApprovals";
import { useProposalApprovals as useEmergencyApprovals } from "@/plugins/emergency-multisig/hooks/useProposalApprovals";
import { OptimisticTokenVotingPluginAbi } from "@/plugins/optimistic-proposals/artifacts/OptimisticTokenVotingPlugin.sol";
import { useProposalVeto } from "@/plugins/optimistic-proposals/hooks/useProposalVeto";

const HEAD = 5_000_000n;
const SNAPSHOT_BLOCK = 1_000_000n;
const PROPOSAL_ID = (1_700_000_000n << 128n) | (1_800_000_000n << 64n) | 7n;
const VETOER = getAddress("0x00000000000000000000000000000000000000aa");
const OTHER = getAddress("0x00000000000000000000000000000000000000bb");

vi.mock("@/constants", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/constants")>()),
  PUB_CHAIN: (await import("viem/chains")).mainnet,
  PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS: "0x00000000000000000000000000000000000000d1",
  PUB_MULTISIG_PLUGIN_ADDRESS: "0x00000000000000000000000000000000000000d2",
  PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS: "0x00000000000000000000000000000000000000d3",
}));
vi.mock("@/context/Alerts", () => {
  const alerts = { addAlert: () => undefined };
  return { useAlerts: () => alerts };
});
vi.mock("@/hooks/useMetadata", () => ({ useMetadata: () => ({ data: undefined, isLoading: true, error: null }) }));

type LogFilter = { address: Address; fromBlock: Hex; toBlock: Hex; topics: (Hex | Hex[] | null)[] };

let approvals: { proposalId?: bigint; approver: Address; block: bigint }[];
let logRequests: LogFilter[];
let container: HTMLDivElement;
let root: Root;
let queryClient: QueryClient;

function readPlugin(data: Hex): Hex {
  const { functionName, args } = decodeFunctionData({ abi: OptimisticTokenVotingPluginAbi, data });
  const result = (value: unknown) =>
    encodeFunctionResult({ abi: OptimisticTokenVotingPluginAbi, functionName, result: value } as never);

  if (functionName === "proposalIds") return result(PROPOSAL_ID);
  if (functionName === "canVeto") return result(false);
  if (functionName === "hasVetoed") return result(args[0] === PROPOSAL_ID && args[1] === VETOER);
  if (functionName === "getProposal") {
    const parameters = { vetoEndDate: 0n, snapshotTimestamp: 0n, minVetoRatio: 100_000, unavailableL2: true };
    return result([true, false, parameters, 5n, "0x", [], 0n]);
  }
  throw new Error(`Unexpected read: ${functionName}`);
}

async function request({ method, params }: { method: string; params?: any }) {
  if (method === "eth_blockNumber") return numberToHex(HEAD);
  if (method === "eth_call") return readPlugin(params[0].data);
  if (method !== "eth_getLogs") throw new Error(`Unexpected request: ${method}`);

  const filter: LogFilter = params[0];
  logRequests.push(filter);
  return approvals
    .filter(({ block }) => block >= BigInt(filter.fromBlock) && block <= BigInt(filter.toBlock))
    .map(({ proposalId = 1n, approver, block }, index) => ({
      address: filter.address,
      topics: [
        ...encodeEventTopics({ abi: MultisigPluginAbi, eventName: "Approved" }),
        numberToHex(proposalId, { size: 32 }),
        pad(approver),
      ],
      data: "0x",
      blockNumber: numberToHex(block),
      logIndex: numberToHex(index),
    }))
    .filter(({ topics }) =>
      filter.topics.every((wanted, i) => wanted === null || [wanted].flat().includes(topics[i] as Hex))
    );
}

function createTestConfig() {
  return createConfig({
    chains: [mainnet],
    connectors: [mock({ accounts: [VETOER] }), mock({ accounts: [OTHER] })],
    transports: { [mainnet.id]: custom({ request }) },
    batch: { multicall: false },
    storage: null,
  });
}

function render(config: ReturnType<typeof createTestConfig>, ui: ReactNode) {
  root.render(
    <WagmiProvider config={config} reconnectOnMount={false}>
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </WagmiProvider>
  );
}

beforeEach(() => {
  approvals = [];
  logRequests = [];
  queryClient = new QueryClient();
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  root.unmount();
  queryClient.clear();
});

describe("community proposal", () => {
  function Probe() {
    const { proposal, hasVetoed } = useProposalVeto(7);
    return <output>{proposal ? `tally ${proposal.vetoTally}, vetoed ${hasVetoed}` : "loading"}</output>;
  }

  test.each([
    ["a wallet that vetoed", 0, "tally 5, vetoed true"],
    ["a wallet that did not veto", 1, "tally 5, vetoed false"],
    ["no wallet", undefined, "tally 5, vetoed undefined"],
  ])("tells %s from the contract, without reading event logs", async (_name, connector, expected) => {
    const config = createTestConfig();
    if (connector !== undefined) await connect(config, { connector: config.connectors[connector] });

    render(config, <Probe />);

    await vi.waitFor(() => expect(container.textContent).toBe(expected));
    expect(logRequests).toEqual([]);
  });
});

describe.each([
  ["standard", useStandardApprovals],
  ["emergency", useEmergencyApprovals],
])("%s multisig approvals", (_name, useProposalApprovals) => {
  function Probe({ id = "1", count }: { id?: string; count: number | undefined }) {
    const { data } = useProposalApprovals(id, SNAPSHOT_BLOCK, count);
    return <output>{data && (data.map(({ approver }) => approver).join(",") || "0 approvals")}</output>;
  }

  test("stops reading logs once every approval is found, and picks up a later one", async () => {
    const config = createTestConfig();
    approvals = [{ approver: VETOER, block: SNAPSHOT_BLOCK + 10n }];

    render(config, <Probe count={1} />);
    await vi.waitFor(() => expect(container.textContent).toBe(VETOER));
    expect(logRequests).toHaveLength(1);

    approvals.push({ approver: OTHER, block: SNAPSHOT_BLOCK + 2_500n });
    render(config, <Probe count={2} />);
    await vi.waitFor(() => expect(container.textContent).toBe(`${VETOER},${OTHER}`));
    expect(logRequests).toHaveLength(3);
  });

  test("lists only the approvers of proposal 0", async () => {
    approvals = [
      { proposalId: 1n, approver: VETOER, block: SNAPSHOT_BLOCK + 7n },
      { proposalId: 0n, approver: VETOER, block: SNAPSHOT_BLOCK + 10n },
      { proposalId: 0n, approver: OTHER, block: SNAPSHOT_BLOCK + 2_500n },
    ];

    render(createTestConfig(), <Probe id="0" count={2} />);
    await vi.waitFor(() => expect(container.textContent).toBe(`${VETOER},${OTHER}`));
  });

  test.each([undefined, 0])("reads no logs when the approval count is %s", async (count) => {
    render(createTestConfig(), <Probe count={count} />);
    await vi.waitFor(() => expect(container.textContent).toBe("0 approvals"));

    expect(logRequests).toEqual([]);
  });
});
