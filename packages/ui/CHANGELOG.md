# Changelog

## [0.6.2](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.6.1...dao-ui-v0.6.2) (2026-12-26)


### Bug Fixes

* **dao-ui:** keep DAO calls on the DAO's chain ([#239](https://github.com/taikoxyz/dao-ui-mono/issues/239)) ([d9ac782](https://github.com/taikoxyz/dao-ui-mono/commit/d9ac7826abe95f57be69c125bcb758972b7a93c0))
* **dao-ui:** stop scanning the whole event history to show proposals ([#238](https://github.com/taikoxyz/dao-ui-mono/issues/238)) ([6d389a8](https://github.com/taikoxyz/dao-ui-mono/commit/6d389a837aac1087eab7ff26f8eee3e981b32286))


### Workflow

* **repo:** upgrade Node.js to 26.15.1 ([#240](https://github.com/taikoxyz/dao-ui-mono/issues/240)) ([0bc447b](https://github.com/taikoxyz/dao-ui-mono/commit/0bc447b2f98e345012f6a0911081f9685cb06129))

## [0.6.1](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.6.0...dao-ui-v0.6.1) (2026-12-21)


### Bug Fixes

* **dao-ui:** fail closed on malformed or missing proposal metadata ([#232](https://github.com/taikoxyz/dao-ui-mono/issues/232)) ([478ddea](https://github.com/taikoxyz/dao-ui-mono/commit/478ddead6498379f362c2d8cae1b2c9cab31fc2b))
* **dao-ui:** measure the community veto against effective voting power ([#233](https://github.com/taikoxyz/dao-ui-mono/issues/233)) ([d1f440c](https://github.com/taikoxyz/dao-ui-mono/commit/d1f440ce9d2c09814afc3ba070fee5471c7b5422))

## [0.6.0](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.5.2...dao-ui-v0.6.0) (2026-12-21)


### Features

* **dao-ui:** add decimal precision to delegate voting power display ([#223](https://github.com/taikoxyz/dao-ui-mono/issues/223)) ([e56c639](https://github.com/taikoxyz/dao-ui-mono/commit/e56c63930f1df0bd6d69f54b7b16414754b02391))
* **dao-ui:** show total voting power on the community veto card ([#227](https://github.com/taikoxyz/dao-ui-mono/issues/227)) ([ee6a96e](https://github.com/taikoxyz/dao-ui-mono/commit/ee6a96e23452f331a0d354d0fb4282096f003ff3))


### Bug Fixes

* **dao-ui:** resolve proposal execution address and fallback label correctly ([#222](https://github.com/taikoxyz/dao-ui-mono/issues/222)) ([beeac26](https://github.com/taikoxyz/dao-ui-mono/commit/beeac26f741f109344a9add29544ce2a9a3b6f80))
* **dao-ui:** stop ProposalCard loading forever on undecryptable emergency proposals ([#226](https://github.com/taikoxyz/dao-ui-mono/issues/226)) ([1d2e7f7](https://github.com/taikoxyz/dao-ui-mono/commit/1d2e7f7e06a3206c0d099be426b9926a935fb6b5))
* **dao-ui:** stop the approval alert loop while a transaction confirms ([#216](https://github.com/taikoxyz/dao-ui-mono/issues/216)) ([cb9ebd9](https://github.com/taikoxyz/dao-ui-mono/commit/cb9ebd90c14c7c62f7673b6b61f1a4d585137082))
* **ui:** verify emergency proposals against onchain commitments ([#225](https://github.com/taikoxyz/dao-ui-mono/issues/225)) ([537a22b](https://github.com/taikoxyz/dao-ui-mono/commit/537a22b985f93dc578299ee729f3ce15ccfaecec))

## [0.5.2](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.5.1...dao-ui-v0.5.2) (2026-09-20)


### Bug Fixes

* **dao-ui:** label the inherited council seat as L2BEAT on pre-restructure proposals ([#214](https://github.com/taikoxyz/dao-ui-mono/issues/214)) ([e09f014](https://github.com/taikoxyz/dao-ui-mono/commit/e09f014517620d82315aac187ffe41e6870c7544))

## [0.5.1](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.5.0...dao-ui-v0.5.1) (2026-09-20)


### Bug Fixes

* **dao-ui:** show Sebastian Kugler without the ex-L2BEAT seat label ([#212](https://github.com/taikoxyz/dao-ui-mono/issues/212)) ([21e6c97](https://github.com/taikoxyz/dao-ui-mono/commit/21e6c97470625055f7348eb068a77832c9f16d9e))

## [0.5.0](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.4.1...dao-ui-v0.5.0) (2026-09-18)


### Features

* **dao-ui:** use Taiko pink for the Executed proposal tag ([#199](https://github.com/taikoxyz/dao-ui-mono/issues/199)) ([f3fa540](https://github.com/taikoxyz/dao-ui-mono/commit/f3fa5400105805005bccbd932495b5f967f9ca76))


### Bug Fixes

* **dao-ui:** compare subgraph approvers case-insensitively ([#205](https://github.com/taikoxyz/dao-ui-mono/issues/205)) ([d9bd450](https://github.com/taikoxyz/dao-ui-mono/commit/d9bd4500595a155573505bcb58d94b8fd244c6a8))
* **dao-ui:** keep council members visible without registered keys ([#211](https://github.com/taikoxyz/dao-ui-mono/issues/211)) ([183e620](https://github.com/taikoxyz/dao-ui-mono/commit/183e6203e5f5004805e15f47c74ece34001b92c3))
* **dao-ui:** match subgraph proposals by id instead of list position ([#202](https://github.com/taikoxyz/dao-ui-mono/issues/202)) ([982d97c](https://github.com/taikoxyz/dao-ui-mono/commit/982d97ce2232afb2c97b2040fb01e1f5e62c970e))
* **dao-ui:** refresh encryption account state after a failed transaction ([#203](https://github.com/taikoxyz/dao-ui-mono/issues/203)) ([dc92f9e](https://github.com/taikoxyz/dao-ui-mono/commit/dc92f9e61e11bdfd9e62abb7bccba79ec8a59fbe))
* **dao-ui:** restore the mobile navigation menu for connected wallets ([#200](https://github.com/taikoxyz/dao-ui-mono/issues/200)) ([540e5e7](https://github.com/taikoxyz/dao-ui-mono/commit/540e5e7d25b190a51b42102cd2411ac155f402e8))
* **dao-ui:** show the veto warning for wallets that never self-delegated ([#201](https://github.com/taikoxyz/dao-ui-mono/issues/201)) ([1d1db1f](https://github.com/taikoxyz/dao-ui-mono/commit/1d1db1ff6b42a8c7ed435edf2dd8972894ff72c7))
* **dao-ui:** stop re-scanning the boundary block of each getLogs window ([#198](https://github.com/taikoxyz/dao-ui-mono/issues/198)) ([bb4fcc7](https://github.com/taikoxyz/dao-ui-mono/commit/bb4fcc7ca791bd2db419ca85394ac41e98821776))
* **dao-ui:** surface L1 receipt read failures in the L2 execution card ([#204](https://github.com/taikoxyz/dao-ui-mono/issues/204)) ([9f89641](https://github.com/taikoxyz/dao-ui-mono/commit/9f89641497649d0cb8a1d932398a524127cd4031))

## [0.4.1](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.4.0...dao-ui-v0.4.1) (2026-09-04)


### Bug Fixes

* **dao-ui:** update Standard Proposal cycle copy for 10-day veto ([#195](https://github.com/taikoxyz/dao-ui-mono/issues/195)) ([5b59b49](https://github.com/taikoxyz/dao-ui-mono/commit/5b59b49816c1f6b69925ea8f36c8962db55c0a96))

## [0.4.0](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.3.2...dao-ui-v0.4.0) (2026-07-14)


### Features

* **dao-ui:** cache IPFS proposal metadata in a Vercel Blob store ([#190](https://github.com/taikoxyz/dao-ui-mono/issues/190)) ([9fe08ba](https://github.com/taikoxyz/dao-ui-mono/commit/9fe08ba1f33c72fab24b09baeb8fc92d32c71d42))
* **dao-ui:** recursive proposal-action calldata decoder with trust tiers ([#189](https://github.com/taikoxyz/dao-ui-mono/issues/189)) ([6128774](https://github.com/taikoxyz/dao-ui-mono/commit/612877454788cc9fc9fd97c7e70c560545d958e7))


### Bug Fixes

* **dao-ui:** assorted UI fixes, proposal phase clarity and signer visibility ([#192](https://github.com/taikoxyz/dao-ui-mono/issues/192)) ([0e88e88](https://github.com/taikoxyz/dao-ui-mono/commit/0e88e88d2a662bd1f603f6bd2c113959fed0809c))
* **dao-ui:** distinguish eligibility loading/error from denial in emergency approval ([#191](https://github.com/taikoxyz/dao-ui-mono/issues/191)) ([2c5b2cb](https://github.com/taikoxyz/dao-ui-mono/commit/2c5b2cba204d7080766bc3c8528760d2c3b35e95))

## [0.3.2](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.3.1...dao-ui-v0.3.2) (2026-05-18)


### Bug Fixes

* **dao-ui:** guard proposal execution when wallet is disconnected ([d13084b](https://github.com/taikoxyz/dao-ui-mono/commit/d13084b2e64060129d33609e3ca1ac9855ef629d))
* **dao-ui:** guard proposal execution when wallet is disconnected ([6bb8eb4](https://github.com/taikoxyz/dao-ui-mono/commit/6bb8eb4a0809d92e624a6bf1133440ed5a2544aa))
* **dao-ui:** proxy pinata uploads ([4c95ec2](https://github.com/taikoxyz/dao-ui-mono/commit/4c95ec2c2955790e396b593825fdefba67832e66))
* **dao-ui:** proxy pinata uploads ([af41280](https://github.com/taikoxyz/dao-ui-mono/commit/af41280d6dce8744dbdc21d86a23a900391df520))

## [0.3.1](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.3.0...dao-ui-v0.3.1) (2026-05-08)


### Chores

* **deps:** bump next to ^15.5.18 for security advisories ([94944bf](https://github.com/taikoxyz/dao-ui-mono/commit/94944bf8dfd3f2ef5dff32cb5e6d8297fecac49b))
* **deps:** bump next to ^15.5.18 for security advisories ([94f6925](https://github.com/taikoxyz/dao-ui-mono/commit/94f692587b06305559fbbc4afa2e15396985e943))
* **main:** release dao-ui 0.3.0 ([01b4733](https://github.com/taikoxyz/dao-ui-mono/commit/01b47330864ebed93b7b1217a488e22eae31b9df))
* **main:** release dao-ui 0.3.0 ([a56995b](https://github.com/taikoxyz/dao-ui-mono/commit/a56995b8c4775f7ebc48132561deb2cfdac703ee))

## [0.3.0](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.2.3...dao-ui-v0.3.0) (2026-05-08)


### Features

* **dao-ui:** added gattaca as a SC member ([086e00c](https://github.com/taikoxyz/dao-ui-mono/commit/086e00c9e1411577d41090ff732155776492da53))
* **dao-ui:** l2 leg execution for cross-chain proposals ([#181](https://github.com/taikoxyz/dao-ui-mono/issues/181)) ([93c8d7f](https://github.com/taikoxyz/dao-ui-mono/commit/93c8d7ff27e7806d730ef8ba711b21c43a1990da))


### Bug Fixes

* **dao-ui:** handle disconnected wallet state in proposal execution ([8ddfe2a](https://github.com/taikoxyz/dao-ui-mono/commit/8ddfe2af94f001d542fc4a8fbda54666b6eb64db))
* **dao-ui:** handle disconnected wallets during proposal execution ([62496e5](https://github.com/taikoxyz/dao-ui-mono/commit/62496e5baa0e6720a27f9bd8e147ccfb0c16af33))


### Chores

* **deps:** bump next to ^15.5.18 for security advisories ([94944bf](https://github.com/taikoxyz/dao-ui-mono/commit/94944bf8dfd3f2ef5dff32cb5e6d8297fecac49b))
* **deps:** bump next to ^15.5.18 for security advisories ([94f6925](https://github.com/taikoxyz/dao-ui-mono/commit/94f692587b06305559fbbc4afa2e15396985e943))
* **main:** release dao-ui 0.2.3 ([bc07bac](https://github.com/taikoxyz/dao-ui-mono/commit/bc07bac5e72931d57e5a81fd2ace823a6c103f02))
* **main:** release dao-ui 0.2.3 ([9c5c54d](https://github.com/taikoxyz/dao-ui-mono/commit/9c5c54d687eac1704defd72aabb2d39c1fb9dd6e))


### Code Refactoring

* **dao-ui:** simplify wallet-disconnect handling in execute hooks ([eb92c36](https://github.com/taikoxyz/dao-ui-mono/commit/eb92c36d5ef9ffce26439e4ba0493ba41fcacb40))

## [0.2.3](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.2.2...dao-ui-v0.2.3) (2026-01-19)


### Bug Fixes

* correct proposal creation date and approvals display in Security Council ([5e72019](https://github.com/taikoxyz/dao-ui-mono/commit/5e72019098f66a0f9945a3be706804cac67f4c72))
* **dao-ui:** correct proposal creation date and approvals display in Security Council ([9db8ee9](https://github.com/taikoxyz/dao-ui-mono/commit/9db8ee923ca198bf9dc6c1d1c42543af6b63de0a))

## [0.2.2](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.2.1...dao-ui-v0.2.2) (2025-11-07)


### Bug Fixes

* **dao-ui:** update Daniel Wang's SC profile name to Taiko Labs ([7877386](https://github.com/taikoxyz/dao-ui-mono/commit/78773862b0654b70ceceecf6b318358456a715e9))

## [0.2.1](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.2.0...dao-ui-v0.2.1) (2025-11-05)


### Bug Fixes

* **dao-ui:** release fixes ([74540d7](https://github.com/taikoxyz/dao-ui-mono/commit/74540d735a9cf8629c9c9411f6652dfaab3700b0))
* **dao-ui:** remove duplicate wagmi config causing React initialization error ([16a3ade](https://github.com/taikoxyz/dao-ui-mono/commit/16a3adeb3b0a1c37ebe2e1e5c4ae0c7ff1a9b6b3))
* remove duplicate wagmi config causing React initialization error ([042280a](https://github.com/taikoxyz/dao-ui-mono/commit/042280aca1ff2966f94a99d0b372f4cf776adba7))

## [0.2.0](https://github.com/taikoxyz/dao-ui-mono/compare/dao-ui-v0.1.0...dao-ui-v0.2.0) (2025-08-12)


### Features

* **dao-ui:** add docs button to footer ([#145](https://github.com/taikoxyz/dao-ui-mono/issues/145)) ([d927f37](https://github.com/taikoxyz/dao-ui-mono/commit/d927f371f68e0fa6787b7256a8634c7a316cd792))
* **dao-ui:** improved display for voting power, and its breakdown, on delegated profiles ([51c5e0b](https://github.com/taikoxyz/dao-ui-mono/commit/51c5e0bc52d88df6e412ac883a911d573adfec22))
* **dao-ui:** synced calculations and visual rework for vote&veto panel ([5c92dc3](https://github.com/taikoxyz/dao-ui-mono/commit/5c92dc31fec408231bb7a7110710a37ddc5c180f))


### Bug Fixes

* **dao-ui:** correct veto period ([#142](https://github.com/taikoxyz/dao-ui-mono/issues/142)) ([e409e3b](https://github.com/taikoxyz/dao-ui-mono/commit/e409e3bcc0fe5aad4c5e06c37fde64d184329181))
* **dao-ui:** fixed vetoed proposal showing as accepted ([f4868cf](https://github.com/taikoxyz/dao-ui-mono/commit/f4868cfc03d804fd28ffe8c627392148358f008e))
* **dao-ui:** show vetoed proposals as such, even if they still have time left ([fab2559](https://github.com/taikoxyz/dao-ui-mono/commit/fab255969bca0189c1e3f639347b8201bb2fcd68))
* floor voting power display by truncating decimals ([fef36e5](https://github.com/taikoxyz/dao-ui-mono/commit/fef36e51fd7ee1ebbe99cdc84750744591f4b9c4))


### Chores

* **repo:** release-please ([1fc5e94](https://github.com/taikoxyz/dao-ui-mono/commit/1fc5e94b4cc11624b5209060bde4d2d9ea78a88f))
