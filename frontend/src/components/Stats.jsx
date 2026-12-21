import { useState } from "react";
import { errText, fromWei, read, toWei } from "../genlayer.js";

export default function Stats({ stats, cfg }) {
  const [reward, setReward] = useState("1");
  const [score, setScore] = useState("85");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");

  async function runPreview() {
    setError(""); setPreview(null);
    try {
      const wei = toWei(reward || "0");
      setPreview(await read("preview_payout", [wei, parseInt(score, 10) || 0]));
    } catch (e) { setError(errText(e)); }
  }

  if (!stats) return <section><h2>Stats</h2><p className="empty">Loading…</p></section>;
  const rows = [
    ["Bounties created", stats.bounties], ["Claims", stats.claims],
    ["PRs submitted", stats.submitted], ["Judged", stats.judged],
    ["Appeals", stats.appeals], ["Settled", stats.settled],
    ["Cancelled", stats.cancelled], ["Expired unclaimed", stats.expired],
    ["Reopened after claim expiry/abandon", stats.reopened],
    ["Total escrowed", fromWei(stats.total_escrowed) + " GEN"],
    ["Paid to developers", fromWei(stats.total_paid_to_developers) + " GEN"],
    ["Refunded to sponsors", fromWei(stats.total_refunded_to_sponsors) + " GEN"],
    ["Bonds forfeited", fromWei(stats.total_bonds_forfeited) + " GEN"],
  ];
  return (
    <section>
      <h2>Platform stats</h2>
      <dl className="stats">
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <h2>Payout bands</h2>
      <p className="hint">Score = weights graded PASS plus half the weights graded UNCLEAR.
        The contract — never the LLM — maps the score to money.</p>
      <dl className="kv">
        <div><dt>Score 90-100</dt><dd>100% of reward, claim bond returned</dd></div>
        <div><dt>Score 70-89.5</dt><dd>70% of reward, remainder refunded, bond returned</dd></div>
        <div><dt>Score 40-69.5</dt><dd>40% of reward, remainder refunded, bond returned</dd></div>
        <div><dt>Score below 40</dt><dd>0%, full refund, claim bond forfeited to sponsor</dd></div>
      </dl>
      <h2>Preview a payout</h2>
      <div className="grid2">
        <label>Reward (GEN)<input value={reward} onChange={(e) => setReward(e.target.value)} inputMode="decimal" /></label>
        <label>Score (0-100)<input value={score} onChange={(e) => setScore(e.target.value)} inputMode="numeric" /></label>
      </div>
      <button onClick={runPreview}>Preview (reads preview_payout)</button>
      {error && <p className="err">{error}</p>}
      {preview && (
        <dl className="kv">
          <div><dt>Band</dt><dd>{preview.band} — {preview.payout_pct}%</dd></div>
          <div><dt>Developer receives</dt><dd>{fromWei(preview.developer_amount)} GEN
            {preview.claim_bond_returned ? " + claim bond back" : " (claim bond forfeited)"}</dd></div>
          <div><dt>Sponsor refund</dt><dd>{fromWei(preview.sponsor_refund)} GEN</dd></div>
          <div><dt>Claim bond (5%)</dt><dd>{fromWei(preview.claim_bond)} GEN</dd></div>
          <div><dt>Appeal bond (10%)</dt><dd>{fromWei(preview.appeal_bond)} GEN</dd></div>
        </dl>
      )}
      {cfg && <p className="hint">Contract config: up to {cfg.max_checks} checks, claim bond {Number(cfg.claim_bond_bps) / 100}%,
        appeal bond {Number(cfg.appeal_bond_bps) / 100}%, appeal window {Number(cfg.appeal_window_seconds) / 86400} days.</p>}
    </section>
  );
}
