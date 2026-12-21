# ProofBounty frontend

Vite + React app for the ProofBounty contract (`../contract/proof_bounty.py`):
AI-verified GitHub bounty escrow on GenLayer Studionet.

Pages (hash routing): **Home** (how it works), **Bounties** (filterable
list + detail with role/status-aware actions: claim, submit PR, sponsor
accept, judge, accept judgement, appeal, judge appeal, settle, cancel,
expire, abandon), **Create bounty** (weighted acceptance-check builder
with live weight total), **My claims** (claimed/sponsored bounties +
reputation for you or any address), **Stats** (platform counters,
payout bands, live `preview_payout` calculator), **Admin** (owner
pause/unpause, visible only to the contract owner).

## Wallet

Two ways to sign, no extension required:

- **Built-in wallet** — a burner key generated in the browser, stored
  AES-GCM-encrypted in `localStorage` under a password you set
  (`pb.wallet.v1`). Fund it with Studionet GEN to create/claim/appeal.
- **Injected wallet** — any EIP-6963-discovered browser wallet; the app
  switches it to GenLayer Studionet (chain 61999), adding the chain if
  needed.

## RPC

Reads and writes go through a same-origin `/api/rpc` proxy
(`api/rpc.js`, forwards to `https://studio.genlayer.com/api`) because
some browsers/networks cannot reach the Studionet endpoint directly;
the client falls back to the direct endpoint automatically.
`vercel.json` rewrites everything except `/api/*` to `index.html` for
hash-routing SPA hosting.

## Configure the contract address

The contract is deployed on GenLayer Studionet at
`0x15e2afB3f5E2e74CdD39797570CfA2f3F170cad8`, which is the built-in
`DEFAULT_ADDRESS` in `src/genlayer.js`. Setting `VITE_CONTRACT_ADDRESS`
in the hosting environment overrides it.
`VITE_GENLAYER_NETWORK` can select `studionet` (default), `localnet`,
or `testnetAsimov`.

## Run / build

```bash
npm install
npm run dev     # local development
npm run build   # production build into dist/
```

Money is handled as BigInt wei end to end (`toWei`/`fromWei` in
`src/genlayer.js`); claim (5%) and appeal (10%) bonds are computed
exactly as the contract computes them. This software is unaudited:
use small amounts.
