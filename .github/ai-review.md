This repository is the frontend of Taiko's governance system, which is built on Aragon OSx. There is no backend server. `packages/ui` is the DAO UI (Next.js, wagmi/viem, a Graph subgraph, IPFS for metadata), `packages/aragon-ods-fork` a forked React component library, and `packages/drill-report` a SvelteKit app. The governance modules are in `packages/ui/src/plugins/*`.

Proposals of the Security Council are encrypted in two layers: a symmetric key encrypts the metadata and the actions, and the public key of each member encrypts that symmetric key.

Look hardest at:

- Anything that could mislead voters, lose funds, break the execution of a proposal or leak a secret: a wrong chain id or contract address, wrongly decoded calldata, a broken encryption or signing path, XSS.
- wagmi/viem: the chain and address a call goes to, bigint against number, token decimals, comparing addresses in different case, refreshing queries after a write, and reverts or failed receipts that the UI doesn't show.
- React: hook dependencies, stale closures, state updates after unmount, render loops, missing loading and error states.
- Data from the subgraph and from IPFS, which attackers can influence: it has to be validated before it is shown or turned into a transaction.
