import { type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  concat,
  encodeAbiParameters,
  encodeEventTopics,
  numberToHex,
  pad,
  zeroHash,
  type Address,
  type Hex,
} from "viem";
import { mainnet } from "viem/chains";
import { WagmiProvider, createConfig, createConnector, custom } from "wagmi";
import { connect, getAccount, switchChain } from "wagmi/actions";
import { mock } from "wagmi/connectors";
import { TaikoBridgeL1EventsAbi } from "@/artifacts/TaikoBridgeL1Events";
import { AddressText } from "@/components/text/address";
import { AlertProvider, useAlerts } from "@/context/Alerts";
import { useBlockTimestamp } from "@/hooks/useBlockTimestamp";
import { useIsContract } from "@/hooks/useIsContract";
import { useL2LegExecution } from "@/hooks/useL2LegExecution";
import { useTokenTotalSupply } from "@/hooks/useTokenVotes";
import { useAnnounceDelegation } from "@/plugins/delegates/hooks/useAnnounceDelegation";
import { useDelegateAnnounce } from "@/plugins/delegates/hooks/useDelegateAnnounce";
import { useDelegates } from "@/plugins/delegates/hooks/useDelegates";
import { useDelegateVotingPower } from "@/plugins/delegates/hooks/useDelegateVotingPower";
import * as emergency from "@/plugins/emergency-multisig/hooks/useCanCreateProposal";
import { useProposal as useEmergencyProposal } from "@/plugins/emergency-multisig/hooks/useProposal";
import { useProposalApprovals as useEmergencyApprovals } from "@/plugins/emergency-multisig/hooks/useProposalApprovals";
import { useUserCanApprove as useCanApproveEmergency } from "@/plugins/emergency-multisig/hooks/useUserCanApprove";
import * as standard from "@/plugins/multisig/hooks/useCanCreateProposal";
import { useMultisigSettings } from "@/plugins/multisig/hooks/useMultisigSettings";
import { useProposal as useStandardProposal } from "@/plugins/multisig/hooks/useProposal";
import { useProposalApprovals as useStandardApprovals } from "@/plugins/multisig/hooks/useProposalApprovals";
import { useProposalApprove } from "@/plugins/multisig/hooks/useProposalApprove";
import { useProposalExecute as useStandardExecute } from "@/plugins/multisig/hooks/useProposalExecute";
import { useUserCanApprove as useCanApproveStandard } from "@/plugins/multisig/hooks/useUserCanApprove";
import { useGovernanceSettings } from "@/plugins/optimistic-proposals/hooks/useGovernanceSettings";
import { usePastSupply } from "@/plugins/optimistic-proposals/hooks/usePastSupply";
import { useProposalExecute as useCommunityExecute } from "@/plugins/optimistic-proposals/hooks/useProposalExecute";
import { useProposalVeto } from "@/plugins/optimistic-proposals/hooks/useProposalVeto";
import { useToken } from "@/plugins/optimistic-proposals/hooks/useToken";
import { useTokenPastVotes } from "@/plugins/optimistic-proposals/hooks/useTokenPastVotes";
import { useUserCanVeto } from "@/plugins/optimistic-proposals/hooks/useUserCanVeto";
import { useEncryptionRegistry } from "@/plugins/security-council/hooks/useEncryptionRegistry";
import { useApproverWalletList, useSignerListLength } from "@/plugins/security-council/hooks/useSignerList";
import { taiko } from "@/utils/chains";

const ACCOUNT: Address = "0x00000000000000000000000000000000000000AA";
const OTHER: Address = "0x00000000000000000000000000000000000000bb";
const BRIDGE: Address = "0x00000000000000000000000000000000000000b1";
const SENT_TX = pad("0x51", { size: 32 });
const L1_EXECUTION_TX = pad("0x52", { size: 32 });

vi.mock("@/constants", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/constants")>()),
  PUB_CHAIN: (await import("viem/chains")).mainnet,
  PUB_TOKEN_ADDRESS: "0x00000000000000000000000000000000000000d0",
  PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS: "0x00000000000000000000000000000000000000d1",
  PUB_MULTISIG_PLUGIN_ADDRESS: "0x00000000000000000000000000000000000000d2",
  PUB_EMERGENCY_MULTISIG_PLUGIN_ADDRESS: "0x00000000000000000000000000000000000000d3",
  PUB_SIGNER_LIST_CONTRACT_ADDRESS: "0x00000000000000000000000000000000000000d4",
  PUB_ENCRYPTION_REGISTRY_CONTRACT_ADDRESS: "0x00000000000000000000000000000000000000d5",
  PUB_DELEGATION_WALL_CONTRACT_ADDRESS: "0x00000000000000000000000000000000000000d6",
  PUB_TAIKO_BRIDGE_ADDRESS: "0x00000000000000000000000000000000000000b1",
}));
vi.mock("next/router", () => {
  const router = { push: () => undefined, reload: () => undefined };
  return { useRouter: () => router };
});
vi.mock("@/hooks/useMetadata", () => {
  const pending = () => ({ data: undefined, isLoading: true, error: null });
  return { useMetadata: pending, useIpfsJsonData: pending };
});
vi.mock("@/hooks/useDerivedWallet", () => ({ useDerivedWallet: () => ({ publicKey: new Uint8Array(32).fill(1) }) }));
vi.mock("@/utils/ipfs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/utils/ipfs")>()),
  uploadToPinata: async () => "ipfs://profile",
}));
vi.mock("@/plugins/security-council/hooks/useSignerList", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/plugins/security-council/hooks/useSignerList")>()),
  useSignerList: () => ({ data: [ACCOUNT], isLoading: false }),
}));
vi.mock("@/plugins/security-council/hooks/useAccountEncryptionStatus", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/plugins/security-council/hooks/useAccountEncryptionStatus")>();
  return {
    ...original,
    useAccountEncryptionStatus: () => ({ status: original.AccountEncryptionStatus.READY_ALL, owner: ACCOUNT }),
  };
});

type RpcRequest = { method: string; params?: any };

let config: ReturnType<typeof createTestConfig>;
let requests: { [chainId: number]: RpcRequest[] };
let sentOn: (number | undefined)[];
let mined: boolean;
let sendFails: boolean;
let container: HTMLDivElement;
let root: Root;
let queryClient: QueryClient;

const methods = (chainId: number) => requests[chainId].map(({ method }) => method);
const links = () => [...container.querySelectorAll("a")].map(({ href }) => href);
const receiptLookups = (chainId: number) =>
  requests[chainId].filter(({ method, params }) => method === "eth_getTransactionReceipt" && params[0] === SENT_TX);

function receipt(hash: Hex) {
  const message = {
    id: 1n,
    fee: 0n,
    gasLimit: 1_000_000,
    from: OTHER,
    srcChainId: 1n,
    srcOwner: OTHER,
    destChainId: 167000n,
    destOwner: OTHER,
    to: OTHER,
    value: 0n,
    data: "0x",
  } as const;
  const messageSent = {
    address: BRIDGE,
    topics: encodeEventTopics({
      abi: TaikoBridgeL1EventsAbi,
      eventName: "MessageSent",
      args: { msgHash: pad("0x99", { size: 32 }) },
    }),
    data: encodeAbiParameters([TaikoBridgeL1EventsAbi[0].inputs[1]], [message]),
  };
  return {
    transactionHash: hash,
    blockHash: zeroHash,
    blockNumber: "0x64",
    status: "0x1",
    logs: hash === L1_EXECUTION_TX ? [messageSent] : [],
  };
}

function transport(chainId: number) {
  return custom({
    async request(rpcRequest: RpcRequest) {
      requests[chainId].push(rpcRequest);
      const { method, params } = rpcRequest;
      if (method === "eth_blockNumber") return numberToHex(100 + methods(chainId).filter((m) => m === method).length);
      if (method === "eth_call") return concat([numberToHex(1, { size: 32 }), zeroHash]);
      if (method === "eth_getLogs") return [];
      if (method === "eth_getCode") return "0x01";
      if (method === "eth_getBlockByNumber")
        return { number: "0x64", timestamp: "0x1", stateRoot: zeroHash, transactions: [] };
      if (method === "eth_getProof")
        return { accountProof: [], storageProof: [{ key: "0x0", value: "0x1", proof: [] }] };
      if (method === "eth_getTransactionReceipt") return params[0] === SENT_TX && !mined ? null : receipt(params[0]);
      if (method === "eth_getTransactionByHash") return { hash: params[0], blockNumber: null };
      throw new Error(`Unexpected request: ${method}`);
    },
  });
}

// wagmi's mock wallet sends transactions over HTTP; this one records them instead.
const wallet = createConnector((connectorConfig) => {
  const connector = mock({ accounts: [ACCOUNT] })(connectorConfig);
  return {
    ...connector,
    async getProvider(parameters) {
      const provider = await connector.getProvider(parameters);
      const request = async (rpcRequest: RpcRequest) => {
        if (rpcRequest.method !== "eth_sendTransaction") return provider.request(rpcRequest as never);
        if (sendFails) throw new Error("insufficient funds");
        sentOn.push(getAccount(config).chainId);
        return SENT_TX;
      };
      return { ...provider, request };
    },
  };
});

function createTestConfig() {
  return createConfig({
    chains: [mainnet, taiko],
    connectors: [wallet],
    transports: { [mainnet.id]: transport(mainnet.id), [taiko.id]: transport(taiko.id) },
    batch: { multicall: false },
    pollingInterval: 20,
    storage: null,
  });
}

function AlertList() {
  return useAlerts().alerts.map(({ id, message, description, explorerLink }) => (
    <a key={id} href={explorerLink}>
      {message}. {description}
    </a>
  ));
}

async function render(chainId: typeof mainnet.id | typeof taiko.id, ui: ReactNode) {
  await connect(config, { connector: config.connectors[0], chainId });
  root.render(
    <WagmiProvider config={config} reconnectOnMount={false}>
      <QueryClientProvider client={queryClient}>
        <AlertProvider>
          {ui}
          <AlertList />
        </AlertProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

beforeEach(() => {
  requests = { [mainnet.id]: [], [taiko.id]: [] };
  sentOn = [];
  mined = false;
  sendFails = false;
  vi.spyOn(window, "scroll").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  config = createTestConfig();
  queryClient = new QueryClient();
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  root.unmount();
  queryClient.clear();
  vi.restoreAllMocks();
});

const reads: [string, () => unknown, string][] = [
  ["a block's timestamp", () => useBlockTimestamp(100), "eth_getBlockByNumber"],
  ["whether an address is a contract", () => useIsContract(OTHER), "eth_getCode"],
  ["standard approvals", () => useStandardApprovals("1", 1n, 1), "eth_getLogs"],
  ["emergency approvals", () => useEmergencyApprovals("1", 1n, 1), "eth_getLogs"],
  ["a standard proposal", () => useStandardProposal("1"), "eth_blockNumber"],
  ["an emergency proposal", () => useEmergencyProposal("1"), "eth_blockNumber"],
  ["whether the user can approve", () => useCanApproveStandard("1"), "eth_blockNumber"],
  ["whether the user can approve an emergency", () => useCanApproveEmergency("1"), "eth_blockNumber"],
  ["whether the user can veto", () => useUserCanVeto(1n), "eth_blockNumber"],
  ["whether the user can create a proposal", standard.useCanCreateProposal, "eth_call"],
  ["whether the user can create an emergency proposal", emergency.useCanCreateProposal, "eth_call"],
  ["multisig settings", useMultisigSettings, "eth_call"],
  ["governance settings", useGovernanceSettings, "eth_call"],
  ["the current council size", () => useSignerListLength(), "eth_call"],
  ["the council size at a block", () => useSignerListLength(5n), "eth_call"],
  ["the approver wallets", useApproverWalletList, "eth_call"],
  ["the delegates", useDelegates, "eth_call"],
  ["a delegate's announcement", () => useDelegateAnnounce(OTHER), "eth_call"],
  ["the token", useToken, "eth_call"],
  ["the token supply", useTokenTotalSupply, "eth_call"],
  ["the past token supply", () => usePastSupply(1n), "eth_call"],
  ["past votes", () => useTokenPastVotes(OTHER, 1n), "eth_call"],
];

const writes: [string, () => () => unknown][] = [
  ["veto", () => useProposalVeto(7).vetoProposal],
  ["execute a community proposal", () => useCommunityExecute(7).executeProposal],
  ["approve", () => useProposalApprove("1").approveProposal],
  ["execute a standard proposal", () => useStandardExecute("1").executeProposal],
  ["delegate", () => useDelegateVotingPower(OTHER).delegateVotingPower],
  [
    "announce a delegate",
    () => {
      const { announceDelegation } = useAnnounceDelegation();
      return () => announceDelegation({ identifier: "Name", bio: "", message: "" } as never);
    },
  ],
  [
    "register a public key",
    () => {
      const { registerPublicKey } = useEncryptionRegistry();
      return () => registerPublicKey("own");
    },
  ],
  [
    "register an owner's public key",
    () => {
      const { registerPublicKey } = useEncryptionRegistry();
      return () => registerPublicKey("appointed");
    },
  ],
  [
    "appoint an agent",
    () => {
      const { appointAgent } = useEncryptionRegistry();
      return () => appointAgent(OTHER);
    },
  ],
];

const waitUntil = (assertion: () => void) => vi.waitFor(assertion, { timeout: 4_000 });

describe("with the wallet on Taiko", () => {
  test.each(reads)("reads %s from the DAO's chain", async (_name, useRead, method) => {
    function Probe() {
      useRead();
      return null;
    }
    await render(taiko.id, <Probe />);

    await waitUntil(() => expect(methods(mainnet.id)).toContain(method));
    expect(methods(taiko.id)).toEqual([]);
  });

  test("links addresses to the DAO chain's explorer", async () => {
    await render(taiko.id, <AddressText>{OTHER}</AddressText>);

    await waitUntil(() => expect(links()).toEqual([`https://etherscan.io/address/${OTHER}`]));
  });
});

describe.each(writes)("%s", (_name, useWrite) => {
  function Probe() {
    const write = useWrite();
    return <button onClick={write} />;
  }
  // The execute hooks ignore clicks until the contract has answered canExecute, so click until something happens.
  const clickUntil = (assertion: () => void) =>
    waitUntil(() => {
      try {
        assertion();
      } catch (error) {
        container.querySelector("button")?.click();
        throw error;
      }
    });

  test("is refused while the wallet is on Taiko", async () => {
    await render(taiko.id, <Probe />);

    await clickUntil(() => expect(container.textContent).toContain("Could not"));
    const [{ state }] = queryClient.getMutationCache().getAll();
    expect(String(state.error)).toContain("does not match the target chain");
    expect(sentOn).toEqual([]);
  });

  test("is followed on the DAO's chain after the wallet moves to Taiko", async () => {
    await render(mainnet.id, <Probe />);
    await clickUntil(() => expect(sentOn).toContain(mainnet.id));

    await switchChain(config, { chainId: taiko.id });
    mined = true;

    const explorerLink = `https://etherscan.io/tx/${SENT_TX}`;
    await waitUntil(() => expect(links()).toEqual([explorerLink, explorerLink]));
    expect(receiptLookups(taiko.id)).toEqual([]);
  });
});

describe("a failed veto", () => {
  function Probe() {
    return <button onClick={useProposalVeto(7).vetoProposal} />;
  }
  const veto = () => waitUntil(() => container.querySelector("button")!.click());

  test("asks for the DAO's chain when the wallet is on Taiko", async () => {
    await render(taiko.id, <Probe />);
    await veto();

    await waitUntil(() =>
      expect(container.textContent).toBe("Could not register the veto. Switch your wallet to Ethereum and try again")
    );
  });

  test("does not ask for another chain when the wallet is already on the DAO's chain", async () => {
    sendFails = true;
    await render(mainnet.id, <Probe />);
    await veto();

    await waitUntil(() => expect(container.textContent).toBe("Could not register the veto. "));
  });
});

test("the L2 execution is followed on Taiko after the wallet moves back", async () => {
  let leg: ReturnType<typeof useL2LegExecution> | undefined;
  function Probe() {
    leg = useL2LegExecution(L1_EXECUTION_TX, 100n, true);
    return null;
  }
  await render(taiko.id, <Probe />);
  await waitUntil(() => expect(leg?.message).toBeTruthy());
  await leg?.executeL2();
  await waitUntil(() => expect(sentOn).toEqual([taiko.id]));

  await switchChain(config, { chainId: mainnet.id });
  mined = true;

  await waitUntil(() => expect(container.textContent).toContain("L2 transaction confirmed"));
  expect(receiptLookups(mainnet.id)).toEqual([]);
});
