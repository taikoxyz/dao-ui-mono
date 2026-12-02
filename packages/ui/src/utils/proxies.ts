import { Address, BaseError, ContractFunctionRevertedError, Hex, PublicClient, keccak256, parseAbi, toHex } from "viem";
import { PUB_CHAIN } from "@/constants";

const proxyAbi = parseAbi([
  "function implementation() external view returns (address)",
  "function proxiableUUID() external view returns (bytes32)",
]);
const STORAGE_SLOTS = [
  toEip1967Hash("eip1967.proxy.implementation"),
  toFallbackEip1967Hash("org.zeppelinos.proxy.implementation"),
];

export function isProxyContract(publicClient: PublicClient, contractAddress: Address) {
  return publicClient
    .simulateContract({
      address: contractAddress,
      abi: proxyAbi,
      functionName: "implementation",
      args: [],
      chain: PUB_CHAIN as any,
    })
    .then(() => true)
    .catch((e: any) => {
      if (!(e instanceof BaseError)) return false;
      else if (!(e.cause instanceof ContractFunctionRevertedError)) return false;
      return true;
    });
}

export async function getImplementation(publicClient: PublicClient, proxyAddress: Address): Promise<Address> {
  for (const slot of STORAGE_SLOTS) {
    const res = await publicClient.getStorageAt({
      address: proxyAddress,
      slot: slot as Hex,
    });

    // An unset slot reads as zero: try the next slot instead of stopping here.
    if (!res || /^0x0*$/.test(res)) continue;
    // A slot holding an address is left-padded with 12 zero bytes; anything else is not one.
    if (!/^0x0{24}[0-9a-fA-F]{40}$/.test(res)) continue;
    return ("0x" + res.slice(26)) as Address;
  }
  throw new Error("The contract does not appear to be a proxy");
}

// Helpers

function toEip1967Hash(label: string): string {
  const hash = keccak256(toHex(label));
  const bigNumber = BigInt(hash) - BigInt(1);
  let hexResult = bigNumber.toString(16);
  if (hexResult.length < 64) {
    hexResult = "0".repeat(64 - hexResult.length) + hexResult;
  }
  return "0x" + hexResult;
}

function toFallbackEip1967Hash(label: string): string {
  return keccak256(toHex(label));
}
