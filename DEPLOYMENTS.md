# Deployments — contract to address pairing

One contract is submitted: **ProofBounty** (`proof_bounty.py`, no constructor
arguments). There is no second contract.

| Contract source | Deployed address (GenLayer Studionet) | Status |
| --- | --- | --- |
| `contract/proof_bounty.py` | `0x15e2afB3f5E2e74CdD39797570CfA2f3F170cad8` | **Current / submitted deployment** (2026-12-21) |
| `proof_bounty.py` (repository root) | `0x15e2afB3f5E2e74CdD39797570CfA2f3F170cad8` | Byte-identical duplicate copy of `contract/proof_bounty.py` (same SHA-256 `215801606ed99faae2ca3c849d18603c03a9a3a05ab59d6b643cb0de919e79ea`); not a separate contract, no separate deployment |

Notes for reviewers:

- Deployed from this exact source on GenLayer Studionet on 2026-12-21
  and feature-tested live with small testnet amounts.
- The helper HTML page is a static helper, not a contract; it lists the
  same current address. `tests/` files are tests, with no deployments.
- Earlier development deployments, if any, are superseded; the only
  address to review is `0x15e2afB3f5E2e74CdD39797570CfA2f3F170cad8` on Studionet.
- Frontend (separate repo `Evernode1/genlayer-proof-bounty-frontend`) reads/writes this same
  address (`VITE_CONTRACT_ADDRESS`, with the same address as the
  built-in default) via a same-origin `/api/rpc` proxy.
