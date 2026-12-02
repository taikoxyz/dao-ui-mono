import { AlertProvider } from "./Alerts";
import type { ReactNode } from "react";
import { QueryClient } from "@tanstack/react-query";
import { config } from "@/context/Web3Modal";
import { createWeb3Modal } from "@web3modal/wagmi/react";
import { taiko } from "@/utils/chains";
import { WagmiProvider, deserialize, serialize } from "wagmi";
import { PUB_WALLET_CONNECT_PROJECT_ID } from "@/constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { UseDerivedWalletProvider } from "../hooks/useDerivedWallet";
import { OdsModulesProvider } from "@aragon/ods";
import { customModulesCopy, odsCoreProviderValues } from "@/components/ods-customizations";
import { WalletChainPolicyProvider } from "./WalletChainPolicy";
import { shouldPersistQuery } from "@/utils/queryPersistence";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1_000 * 60 * 60 * 24, // 24 hours
    },
  },
});

const persister = createAsyncStoragePersister({
  serialize,
  storage: AsyncStorage,
  deserialize,
});

// Auto-bumped per build (see next.config.js NEXT_PUBLIC_BUILD_ID) so any
// decoding/shape change invalidates the persisted cache without manual edits.
const PERSIST_CACHE_BUSTER = process.env.NEXT_PUBLIC_BUILD_ID || "dev";

// Create modal
createWeb3Modal({
  wagmiConfig: config as any,
  projectId: PUB_WALLET_CONNECT_PROJECT_ID,
  enableAnalytics: false, // Optional - defaults to your Cloud configuration
  enableOnramp: false, // Disable "Buy crypto" — not relevant for a DAO governance app
  themeMode: "light",
  allWallets: "SHOW",
  chainImages: {
    // Web3Modal has no built-in icon for Taiko; use the official Taiko mark
    [taiko.id]: "/chain-taiko.svg",
  },
  featuredWalletIds: [
    "c57ca95b47569778a828d19178114f4db188b89b763c899ba0be274e97267d96",
    "1ae92b26df02f0abca6304df07debccd18262fdf5fe82daa81593582dac9a369",
    "18388be9ac2d02726dbac9777c96efaac06d744b2f6d580fccdd4127a6d01fd1",
    "4622a2b2d6af1c9844944291e5e7351a6aa24cd7b23099efac1b2fd875da31a0",
  ],
});

export function RootContextProvider({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <OdsModulesProvider
        wagmiConfig={config as any}
        queryClient={queryClient}
        coreProviderValues={odsCoreProviderValues}
        values={{ copy: customModulesCopy }}
      >
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister,
            buster: PERSIST_CACHE_BUSTER,
            dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
          }}
        >
          <AlertProvider>
            <WalletChainPolicyProvider>
              <UseDerivedWalletProvider>{children}</UseDerivedWalletProvider>
            </WalletChainPolicyProvider>
          </AlertProvider>
        </PersistQueryClientProvider>
      </OdsModulesProvider>
    </WagmiProvider>
  );
}
