# ProofBounty — AI-verified GitHub bounty escrow on GenLayer

Open-source bounties fail on trust in both directions. A developer who
fixes an issue first and asks for payment afterwards is trusting the
sponsor to pay, to judge fairly, and to still be around. A sponsor who
pays upfront is trusting the developer to deliver work that actually
meets the acceptance criteria. The usual fix — a bounty platform that
holds the funds, reads the pull request, and decides — reintroduces the
trusted middleman, with its fees, bias, availability, and jurisdiction.
A plain smart contract cannot read a GitHub issue or a diff at all, and
an unstructured "ask an LLM if this PR is good" contract is neither
auditable nor reproducible: neither side can price the risk before
committing money or work.

**ProofBounty** locks every degree of freedom before money or work is at
risk. The sponsor escrows the full reward against a GitHub issue and
1–6 **weighted acceptance checks** (weights summing to exactly 100) that
can never be edited afterwards. A developer claims with a **5% bond**,
submits a pull request from the same repository, and GenLayer
validators fetch the issue page, the PR page, and the PR diff live and
**pin hash-checked snapshots** on-chain — the judgement grades the exact
record that was submitted, not whatever the PR says after edits or a
quiet close-and-reopen. Validators grade every check
`PASS` / `FAIL` / `UNCLEAR` under an **exact-agreement** equivalence
rule, and the contract — never the LLM — maps the score to a fixed
payout band. A sponsor who is simply happy can accept early and pay in
full with no jury at all. Either party gets one bonded appeal with a
**stricter, citation-verified recheck**. Silence, abandonment, and
no-shows resolve deterministically instead of deadlocking, settlements
update on-chain reputation for both roles, and the owner pause can
never trap funds or run out anyone's clock. No admin key can judge,
edit, redirect, or seize funds.

| | |
| --- | --- |
| Network | GenLayer Studionet (testnet) |
| Contract address | `0x15e2afB3f5E2e74CdD39797570CfA2f3F170cad8` (GenLayer Studionet) — see `DEPLOYMENTS.md` |
| Contract source | `contract/proof_bounty.py` (identical copy at the repository root: `proof_bounty.py`) |
| Constructor arguments | None |
| Helper page | `proof_bounty_helper.html` (static function list + Studio/explorer links) |
| Design rationale | `DECISIONS.md` |
| Frontend | `frontend/` in this repository (Vite + React, same-origin `/api/rpc` proxy) |
| Contract repository | `Evernode1/genlayer-proof-bounty` (canonical contract + tests) |

## Lifecycle

1. **Create** — the sponsor calls `create_bounty(title, issue_url,
   description, checks_json, claim_window_seconds, review_window_seconds)`
   escrowing the reward (`msg.value`). The issue URL must be a canonical
   `https://github.com/<owner>/<repo>` or `.../issues/<number>` URL.
   Checks, reward, and windows lock forever; there is no edit method.
   The claim window is both how long the bounty stays claimable and,
   once claimed, how long the developer has to submit. The review
   window runs from PR submission.
2. **Claim** — one developer calls `claim_bounty(bounty_id)` posting
   exactly 5% of the reward as a claim bond. The sponsor cannot claim
   their own bounty. Pre-claim exits: `cancel_bounty` (sponsor) and
   `expire_bounty` (anyone, after the claim deadline) refund the reward
   in full.
3. **Submit** — the developer calls `submit_pr(bounty_id, pr_url,
   summary)`. The PR must belong to the bounty repository. Validators
   fetch the issue, PR, and `.diff` pages and pin SHA-256-checked
   excerpts; the PR page itself must fetch successfully. One submission
   per claim: the pinned record is final.
4. **Accept or judge** — during the review window the sponsor gets
   first look and may `sponsor_accept(bounty_id)` to pay the full
   reward plus bond back immediately, no jury. Otherwise anyone may
   call `judge(bounty_id)` once the review window passes (the sponsor
   may trigger it early). Validators grade each check
   `PASS` / `FAIL` / `UNCLEAR` from the pinned snapshots.
5. **Payout bands** — score = weights passed + half the weights
   unclear. Score ≥ 90 pays **100%** of the reward, 70–89.5 pays
   **70%**, 40–69.5 pays **40%**, below 40 pays **0%** and forfeits the
   claim bond to the sponsor. The unpaid remainder always refunds to
   the sponsor; at any paying band the claim bond returns to the
   developer.
6. **Accept, appeal, settle** — both parties may `accept_judgement` to
   waive appeal and unlock `settle` immediately. Either party may
   instead `appeal(bounty_id, grounds)` once within 3 days, posting 10%
   of the reward; `judge_appeal` re-grades the same pinned record with
   verbatim citations required for every `PASS`/`FAIL`. The appeal bond
   is refunded only if the payout band moves in the appellant's favour.
   `settle(bounty_id)` is permissionless and updates reputation.

### When someone goes silent

- **Nobody claims** before the claim deadline → `expire_bounty` refunds
  the sponsor (anyone may call it).
- **Developer claims but submits nothing** before the work deadline →
  `expire_claim` sends the claim bond to the sponsor and reopens the
  bounty with a fresh claim window (the sponsor may then cancel for a
  full refund instead). `abandon_claim` lets the developer trigger the
  same outcome voluntarily.
- **Sponsor goes silent after submission** → the review window expires,
  anyone calls `judge`, and settlement never needs the sponsor.

### Pause

The owner's only power. Pause blocks **creating and claiming** bounties
(new commitments) and nothing else: submitting, accepting, judging,
appealing, settling, cancelling, and expiring all keep working, so
pausing can never trap escrowed rewards, claim bonds, or run out a
work/appeal clock.

## Views

- `get_bounty(bounty_id)` — full JSON-shaped record (checks, snapshots
  with hashes, grades, citations, amounts as decimal strings).
- `get_platform_stats()` — counters and cumulative escrow/payout/refund
  totals.
- `get_config()` — every constant a frontend needs (limits, bond bps,
  bands, lifecycle).
- `preview_payout(reward, score)` — deterministic band/amount/bond
  preview so UIs never reimplement the maths.
- `get_reputation(address)` — sponsor and developer track records.

Method arguments are schema-friendly (`str` / `int` ids and amounts);
amounts inside records are decimal strings so 256-bit precision
survives JSON.

## Run the tests

Offline, stdlib only, with a stubbed `genlayer` module (leader/validator
pairs run in-process and must agree exactly; renders and LLM replies are
queued fixtures; the transaction clock is controllable):

```bash
python3 -m unittest discover -s tests -v
```

## Deploy

Deploy `contract/proof_bounty.py` with no constructor arguments (GenLayer
Studio or `genlayer-js`), then record the address in `DEPLOYMENTS.md`
and set it in the frontend (`VITE_CONTRACT_ADDRESS`, or replace
`DEFAULT_ADDRESS` in `frontend/src/genlayer.js`).

This software is unaudited and targets Studionet testnet funds. Use
small amounts.

## Frontend

The web app lives in `frontend/` (hash routing: Home, Bounties, Create,
My claims, Stats, Admin). It talks to Studionet through a same-origin
`/api/rpc` proxy with direct-endpoint fallback, and supports a built-in
browser wallet (AES-GCM-encrypted burner) plus EIP-6963 injected
wallets. See `frontend/README.md` to run or deploy it. The contract
copy in `contract/` and the tests in `tests/` mirror the contract
repository so this repo is self-contained.
