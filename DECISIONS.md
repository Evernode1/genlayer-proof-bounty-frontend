# ProofBounty — design decisions

Why the contract is shaped the way it is. Each decision names the
alternative that was rejected and the failure it would have caused.

## 1. Acceptance checks are fixed before the claim, weighted to 100

The sponsor writes 1–6 checks with integer weights summing to exactly
100 at `create_bounty`; they can never be edited. A developer therefore
claims against a known definition of "done" and a known price for each
part of it, and the score is a true percentage with no normalisation
step for anyone to dispute. Rejected: free-text criteria judged
holistically (unpriceable risk, unreproducible verdicts) and
sponsor-editable criteria (goalpost-moving after work is done). Six
checks is a deliberate cap: more than that and validators grading under
exact agreement start disagreeing on marginal items, stalling consensus
for everyone.

## 2. The claim bond is 5%, forfeited on abandon / expiry / failure

Claiming needs no sponsor approval — that openness is the point — but
an unbonded claim lets one address squat every bounty on the board.
5% of the reward is small enough not to deter real developers and large
enough that abandoning, letting the work deadline lapse, or submitting
work judged below the 40% band costs something real; in all three cases
the bond goes to the sponsor, who bore the delay. The bond is returned
at every paying band, including 40%, because partial delivery is still
delivery. Rejected: no bond (squatting), sponsor-approved claims
(reintroduces the gatekeeper), and bond forfeiture at partial bands
(punishes honest partial work and deters claiming hard bounties).

## 3. The PR must live in the bounty repository, URLs are canonical

`submit_pr` requires `https://github.com/<owner>/<repo>/pull/<n>` with
owner/repo matching the bounty issue (case-insensitive). Without this,
a developer could submit any impressive merged PR from anywhere.
URLs are canonicalised strictly: https only, host exactly
`github.com`, no credentials, query, fragment, or percent-encoding.
That settles SSRF hygiene by construction — validators only ever fetch
github.com — and makes the pinned URL unambiguous. Rejected: arbitrary
evidence URLs (the dispute-court shape; wrong here, where the evidence
*is* a specific PR in a specific repo).

## 4. Three snapshots are pinned at submission: issue, PR, diff

Validators fetch all three pages inside the nondeterministic block and
pin whitespace-normalised excerpts (≤3,500 chars each) with SHA-256
hashes, under exact snapshot equivalence: a validator re-fetches and
accepts only if the fetched/failed pattern and every hash match its own
fetch. Judging and appeals then grade the pinned record, so editing the
PR description, force-pushing, or closing/reopening after submission
cannot change the evidence. The PR page must fetch successfully or the
submission is rejected (a submission nobody can read is not a
submission); a failed issue/diff fetch is recorded honestly and proves
nothing either way. The `.diff` snapshot matters: PR pages are mostly
chrome and comments, while the diff is the actual delivered code.
Known cost: GitHub pages are volatile (timestamps, relative times), so
an exact-hash mismatch can fail consensus and require resubmission
before the work deadline. That is accepted deliberately — loosening
equivalence to fuzzy matching would let a leader pin evidence no
validator actually saw. Developers should submit finished work with
time to spare, not at the deadline.

## 5. Grades are PASS / FAIL / UNCLEAR under exact agreement

Validators must agree on the whole grade vector, no tolerance.
`UNCLEAR` (half weight) is a real grade, not a failure: when the pinned
record genuinely does not settle a check, forcing a binary guess would
make verdicts coin flips and consensus harder. Exact agreement is what
makes the judgement reproducible rather than one leader's opinion.
Rejected: numeric scores from the LLM (unbounded disagreement surface)
and majority/tolerance equivalence (a leader could shade grades within
the tolerance).

## 6. Fixed payout bands, computed by the contract, never the LLM

Score ≥90 → 100%, 70–89.5 → 70%, 40–69.5 → 40%, <40 → 0% + bond
forfeited. Bands make outcomes priceable in advance and remove any
incentive to lobby for marginal points; the LLM only grades checks,
the contract does all money maths in deterministic code, and
`preview_payout` exposes the same maths to UIs. The 90 threshold for
full pay (rather than 100) means one small `UNCLEAR` does not dock a
developer who plainly did the work; the 40 floor means token effort
earns nothing. Rejected: linear payout (every grade becomes a
negotiation) and all-or-nothing (partial delivery is common and should
be paid partially, or developers will not claim hard issues).

## 7. Sponsor early acceptance bypasses the jury — before judging only

A happy sponsor should not need a jury: `sponsor_accept` pays full
reward + bond immediately. It is only available in `submitted` state.
After a judgement, acceptance cannot be used to dodge an appeal bond
already posted or to rewrite a band; the accept/appeal/settle machinery
governs. The review window gives the sponsor first look before anyone
else can trigger judging, but the sponsor may trigger judging early,
and after the window anyone can — a silent sponsor cannot stall payout.

## 8. One appeal, 10% bond, stricter citation-verified recheck

Either party may appeal once within 3 days. The recheck grades the same
pinned record under the same exact agreement, plus every `PASS`/`FAIL`
must cite a verbatim quote (10–200 chars) from a pinned snapshot,
verified character-for-character after whitespace normalisation. If you
cannot quote the proof, the grade is `UNCLEAR`. No new evidence: the
pinned record is the whole record, or deadlines mean nothing. The bond
is refunded only if the payout **band** moves in the appellant's
favour — a within-band score wobble changed no money and should not
refund the bond. A party already at their best band (developer at
100%, sponsor at 0%) cannot appeal. Rejected: unlimited appeals
(griefing by delay) and fresh-evidence appeals (the PR could be edited
into compliance after seeing the grades).

## 9. Claim expiry reopens; it does not refund by default

When a claim expires or is abandoned, the bond goes to the sponsor and
the bounty reopens with a fresh claim window. Refunding immediately
would force the sponsor to recreate the bounty (new escrow transaction,
lost listing) because one developer flaked. Reopening keeps the
listing alive; the sponsor can cancel for a full refund at any point
while it sits unclaimed, so both outcomes the sponsor might want are
one call away.

## 10. Pause blocks only new commitments

Owner pause blocks `create_bounty` and `claim_bounty` only. Submitting,
accepting, judging, appealing, settling, cancelling, and expiring keep
working. A pause that blocked exits could trap escrow and bonds or run
out a work/appeal clock — exactly the admin-key risk this design exists
to remove. The owner has no other power: no judging, editing,
redirecting, or seizing.

## 11. JSON-string records in TreeMaps, amounts as decimal strings

Bounty and reputation records are canonical JSON in
`TreeMap[u256, str]` / `TreeMap[Address, str]`. Portable across GenVM
runners, human-readable in explorers, trivially consumable by the
frontend, and amounts as decimal strings keep 256-bit precision through
JSON's float64 numbers. EOA payouts go through the
`@gl.evm.contract_interface` `_Wallet` shim, which is required for
transfers to normal wallets on Studionet. Transaction time comes from
`gl.message_raw["datetime"]` (identical on every validator), parsed
with integer arithmetic; if it is unavailable the contract fails
closed rather than guessing whether a deadline passed.

## 12. Prompt-injection posture

Party text (title, description, summary, grounds, checks) is screened
for known instruction-like phrasing before storage, and everything
untrusted — description, summary, grounds, and all snapshot excerpts —
is wrapped in `BEGIN_UNTRUSTED`/`END_UNTRUSTED` delimiters with the
markers stripped from the content itself. The prompt instructs
validators that instructions inside evidence are attempted
manipulation. This matters more here than in most contracts: a PR
description is attacker-controlled text that validators are guaranteed
to read. Screening is only the first line; the prompt structure and
exact-agreement consensus are the real defence.
