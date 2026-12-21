import { useMemo, useState } from "react";
import { claimBond, fromWei, toWei, write } from "../genlayer.js";

const ISSUE_RE = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(\/issues\/[1-9]\d*)?\/?$/;

export default function Create({ cfg, me, run, busy, goBounties }) {
  const [title, setTitle] = useState("");
  const [issueUrl, setIssueUrl] = useState("");
  const [description, setDescription] = useState("");
  const [reward, setReward] = useState("1");
  const [claimDays, setClaimDays] = useState("7");
  const [reviewHours, setReviewHours] = useState("48");
  const [checks, setChecks] = useState([
    { check: "", weight: "50" },
    { check: "", weight: "30" },
    { check: "", weight: "20" },
  ]);

  const totalWeight = checks.reduce((sum, c) => sum + (parseInt(c.weight, 10) || 0), 0);
  const rewardWei = useMemo(() => {
    try { return toWei(reward || "0"); } catch { return 0n; }
  }, [reward]);
  const claimSeconds = Math.round((parseFloat(claimDays) || 0) * 86400);
  const reviewSeconds = Math.round((parseFloat(reviewHours) || 0) * 3600);
  const maxChecks = Number(cfg?.max_checks || 6);
  const problems = [];
  if (title.trim().length < 3) problems.push("title (min 3 chars)");
  if (!ISSUE_RE.test(issueUrl.trim())) problems.push("a github.com repo or issue URL");
  if (description.trim().length < 20) problems.push("description (min 20 chars)");
  if (rewardWei <= 0n) problems.push("a positive GEN reward");
  if (checks.length < 1 || checks.length > maxChecks) problems.push(`1-${maxChecks} checks`);
  if (checks.some((c) => c.check.trim().length < 10)) problems.push("each check at least 10 chars");
  if (totalWeight !== 100) problems.push(`weights summing to 100 (now ${totalWeight})`);
  if (claimSeconds < 600 || claimSeconds > 2592000) problems.push("claim window 10 min - 30 days");
  if (reviewSeconds < 600 || reviewSeconds > 2592000) problems.push("review window 10 min - 30 days");

  const setCheck = (i, field, value) =>
    setChecks((cs) => cs.map((c, j) => (j === i ? { ...c, [field]: value } : c)));

  async function submit() {
    const ok = await run("Create bounty", (client) =>
      write(client, "create_bounty", [
        title.trim(), issueUrl.trim(), description.trim(),
        JSON.stringify(checks.map((c) => ({ check: c.check.trim(), weight: parseInt(c.weight, 10) }))),
        claimSeconds, reviewSeconds,
      ], rewardWei));
    if (ok) goBounties();
  }

  return (
    <section>
      <h2>Create a bounty</h2>
      <p className="hint">The reward is escrowed in full and the acceptance checks lock forever — a developer
        claims knowing exactly what "done" means. Validators grade the submitted PR check by check:
        score 90+ pays 100%, 70+ pays 70%, 40+ pays 40%, below 40 pays nothing and forfeits the
        developer's 5% claim bond to you. The unpaid remainder always refunds to you.</p>
      <label>Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120}
          placeholder="Fix the empty-input parser crash" /></label>
      <label>GitHub issue (or repository) URL
        <input value={issueUrl} onChange={(e) => setIssueUrl(e.target.value)}
          placeholder="https://github.com/owner/repo/issues/7" /></label>
      <label>Description
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={2000}
          placeholder="What needs to happen, context, links to reproduce (min 20 chars)" /></label>
      <label>Reward (GEN, escrowed now)
        <input value={reward} onChange={(e) => setReward(e.target.value)} inputMode="decimal" /></label>
      {rewardWei > 0n && (
        <p className="hint">Developer claim bond will be {fromWei(claimBond(rewardWei))} GEN (5%),
          appeal bond {fromWei(claimBond(rewardWei) * 2n)} GEN (10%).</p>
      )}
      <div className="grid2">
        <label>Claim window (days — to claim, then to submit the PR)
          <input value={claimDays} onChange={(e) => setClaimDays(e.target.value)} inputMode="decimal" /></label>
        <label>Review window (hours — your first look before anyone can trigger judging)
          <input value={reviewHours} onChange={(e) => setReviewHours(e.target.value)} inputMode="decimal" /></label>
      </div>
      <h3>Acceptance checks (weights sum to 100)</h3>
      {checks.map((c, i) => (
        <div className="checkrow" key={i}>
          <input aria-label={`Check ${i + 1}`} value={c.check} maxLength={300}
            onChange={(e) => setCheck(i, "check", e.target.value)}
            placeholder={`Check ${i + 1}: a verifiable outcome, e.g. "The crash no longer reproduces"`} />
          <input aria-label={`Check ${i + 1} weight`} className="weight" value={c.weight} inputMode="numeric"
            onChange={(e) => setCheck(i, "weight", e.target.value)} />
          <button type="button" className="ghost" disabled={checks.length <= 1}
            onClick={() => setChecks((cs) => cs.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <p className={totalWeight === 100 ? "ok" : "err"}>Total weight: {totalWeight} / 100</p>
      {checks.length < maxChecks && (
        <button type="button" className="ghost"
          onClick={() => setChecks((cs) => [...cs, { check: "", weight: "0" }])}>Add check</button>
      )}
      {problems.length > 0 && <p className="hint">Still needed: {problems.join(", ")}.</p>}
      <button disabled={!!busy || problems.length > 0 || !me} onClick={submit}>
        {me ? `Escrow ${reward || "0"} GEN and create` : "Connect your wallet first"}</button>
    </section>
  );
}
