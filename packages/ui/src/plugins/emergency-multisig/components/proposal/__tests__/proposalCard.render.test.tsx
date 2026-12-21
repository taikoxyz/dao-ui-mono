import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import libsodium from "libsodium-wrappers";
import { encodeAbiParameters, keccak256, toHex, type Hex } from "viem";
import ProposalCard from "../index";
import { RawActionListAbi } from "@/plugins/emergency-multisig/artifacts/RawActionListAbi";
import { encryptProposal, encryptSymmetricKey } from "@/utils/encryption";
import { generateKeyPair } from "@/utils/encryption/asymmetric";
import { hexToUint8Array } from "@/utils/hex";
import { getContentCid } from "@/utils/ipfs";

const mocks = vi.hoisted(() => ({
  destinationPlugin: "0x00000000000000000000000000000000000000d6",
  proposal: undefined as unknown,
  fetchPayload: (() => Promise.resolve(undefined)) as () => Promise<unknown>,
  viewerKeys: {} as { privateKey?: Uint8Array; publicKey?: Uint8Array },
  refetch: () => Promise.resolve(),
}));

vi.mock("@/constants", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/constants")>()),
  PUB_DUAL_GOVERNANCE_PLUGIN_ADDRESS: mocks.destinationPlugin,
}));
vi.mock("wagmi", () => ({
  useAccount: () => ({ address: "0x00000000000000000000000000000000000000aa" }),
  useBlockNumber: () => ({ data: undefined }),
  useReadContract: () => ({ data: mocks.proposal, error: null, fetchStatus: "idle", refetch: mocks.refetch }),
  useWriteContract: () => ({ writeContract: () => undefined, data: undefined, error: null, status: "idle" }),
  useWaitForTransactionReceipt: () => ({ isLoading: false, isSuccess: false }),
}));
// The real CID computation rejects jsdom's Uint8Array, so creation and verification share a stand-in.
vi.mock("@/utils/ipfs", () => ({
  fetchIpfsAsJson: () => mocks.fetchPayload(),
  getContentCid: (content: string) => Promise.resolve(`ipfs://${content}`),
}));
vi.mock("@/hooks/useDerivedWallet", () => ({ useDerivedWallet: () => mocks.viewerKeys }));
vi.mock("@/plugins/emergency-multisig/hooks/useProposalApprovals", () => ({
  useProposalApprovals: () => ({ data: [], refetch: mocks.refetch }),
}));
vi.mock("@/plugins/emergency-multisig/hooks/useUserCanApprove", () => ({
  useUserCanApprove: () => ({ canApprove: false, isFetching: false, error: null, refetch: mocks.refetch }),
}));
vi.mock("@/context/Alerts", () => ({ useAlerts: () => ({ addAlert: () => undefined }) }));
vi.mock("next/router", () => ({ useRouter: () => ({ push: () => undefined }) }));
vi.mock("next/link", () => ({
  default: ({ href, children }: React.PropsWithChildren<{ href: string }>) => <a href={href}>{children}</a>,
}));
vi.mock("@/components/please-wait", () => ({
  PleaseWaitSpinner: ({ fullMessage }: { fullMessage: string }) => <div role="status">{fullMessage}</div>,
}));
vi.mock("@aragon/ods", () => ({
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  ProposalDataListItem: {
    Structure: ({ title, summary }: { title: string; summary: string }) => (
      <article>
        <h4>{title}</h4>
        <p>{summary}</p>
      </article>
    ),
  },
  ProposalStatus: { ACTIVE: "active", ACCEPTED: "accepted", EXECUTED: "executed", FAILED: "failed" },
}));

const TITLE = "Pause the bridge";
const SUMMARY = "Halts withdrawals until the incident is resolved";

/** Encrypts a proposal the way useEncryptedData does, for the given recipient public keys. */
async function createProposal(
  recipientPublicKeys: Uint8Array[],
  actionsBytes: Hex = encodeAbiParameters(RawActionListAbi, [[]])
) {
  const strMetadata = JSON.stringify({ title: TITLE, summary: SUMMARY, description: "", resources: [] });
  const { encrypted, symmetricKey } = encryptProposal(strMetadata, hexToUint8Array(actionsBytes));
  const payload = {
    encrypted: {
      metadata: encrypted.metadata,
      actions: encrypted.actions,
      symmetricKeys: encryptSymmetricKey(symmetricKey, recipientPublicKeys).map((key) => toHex(key)),
    },
  };
  const onchain = [
    false,
    0,
    { minApprovals: 3, snapshotBlock: BigInt(1), expirationDate: BigInt(4_000_000_000) },
    toHex("ipfs://encrypted-payload"),
    keccak256(toHex(await getContentCid(strMetadata))),
    keccak256(actionsBytes),
    mocks.destinationPlugin,
  ];
  return { payload, onchain };
}

let container: HTMLDivElement;
let root: Root;

beforeAll(async () => {
  await libsodium.ready;
});
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

async function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ProposalCard proposalId={BigInt(0)} />
      </QueryClientProvider>
    );
  });
  // Let the payload fetch and the commitment check settle.
  for (let i = 0; i < 10; i++) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  }
}

describe("emergency ProposalCard", () => {
  test("shows the decrypted title once the payload matches its onchain commitments", async () => {
    const viewer = generateKeyPair();
    const { payload, onchain } = await createProposal([generateKeyPair().publicKey, viewer.publicKey]);
    mocks.proposal = onchain;
    mocks.fetchPayload = () => Promise.resolve(payload);
    mocks.viewerKeys = viewer;

    await renderCard();

    expect(container.querySelector("h4")?.textContent).toBe(TITLE);
  });

  test("tells a member that their key cannot decrypt a proposal encrypted before they registered it", async () => {
    const { payload, onchain } = await createProposal([generateKeyPair().publicKey, generateKeyPair().publicKey]);
    mocks.proposal = onchain;
    mocks.fetchPayload = () => Promise.resolve(payload);
    mocks.viewerKeys = generateKeyPair();

    await renderCard();

    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(container.textContent).toContain("Your key cannot decrypt this proposal");
    expect(container.textContent).not.toContain(TITLE);
  });

  test("flags a payload that opens with the member's key but does not decode as unverified", async () => {
    const viewer = generateKeyPair();
    const { payload, onchain } = await createProposal([viewer.publicKey], "0x01");
    mocks.proposal = onchain;
    mocks.fetchPayload = () => Promise.resolve(payload);
    mocks.viewerKeys = viewer;

    await renderCard();

    expect(container.querySelector("h4")?.textContent).toBe("Unverified emergency proposal");
    expect(container.textContent).toContain("could not be verified against its onchain commitments");
    expect(container.textContent).not.toContain("Your key cannot decrypt");
  });

  test.each([
    ["an odd-length symmetric key", (keys: string[]) => ({ symmetricKeys: [...keys, "0x123"] })],
    ["a non-hex symmetric key", (keys: string[]) => ({ symmetricKeys: ["0xzz", ...keys] })],
    ["a missing symmetric key list", () => ({ symmetricKeys: undefined })],
  ])("flags a payload with %s as unverified instead of crashing", async (_label, tamper) => {
    const viewer = generateKeyPair();
    const { payload, onchain } = await createProposal([viewer.publicKey]);
    mocks.proposal = onchain;
    mocks.fetchPayload = () =>
      Promise.resolve({ encrypted: { ...payload.encrypted, ...tamper(payload.encrypted.symmetricKeys) } });
    mocks.viewerKeys = viewer;

    await renderCard();

    expect(container.querySelector("h4")?.textContent).toBe("Unverified emergency proposal");
    expect(container.textContent).toContain("could not be verified against its onchain commitments");
    expect(container.textContent).not.toContain(TITLE);
  });

  test("shows a loading state while the encrypted payload is being fetched", async () => {
    const viewer = generateKeyPair();
    const { onchain } = await createProposal([viewer.publicKey]);
    mocks.proposal = onchain;
    mocks.fetchPayload = () => new Promise(() => undefined);
    mocks.viewerKeys = viewer;

    await renderCard();

    expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading metadata...");
  });
});
