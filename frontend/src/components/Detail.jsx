import { useState } from "react";
import { appealBond, claimBond, fromWei, short, write } from "../genlayer.js";
import { BAND, GRADE, LABEL, roleOf, scoreOf, when } from "../format.js";
import Rail from "./Rail.jsx";

function Snapshots({ snapshots }) {
  if (!snapshots?.length) return null;
  return (
    <div className="subbox">
      <h3>Pinned snapshots</h3>
      <p className="hint">Fetched by validators at submission and hash-pinned on-chain.
        Judging grades this exact record, not whatever the pages say later.</p>
      {snapshots.map((s, i) => (
        <div className="snap" key={i}>
          <p>[{s.source}] <a href={s.url} target="_blank" rel="noreferrer">{s.url}</a></p>
          <p className="meta">{s.ok ? "fetched and hash-pinned" : "could not be fetched (proves nothing)"}</p>
          {s.hash && <p className="hash">sha256 {s.hash}</p>}
          {s.excerpt && <p className="excerpt">{s.excerpt}</p>}
        </div>
      ))}
    </div>
  );
}

export default function Detail({ b, me, cfg, run, busy }) {
  const [prUrl, setPrUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [grounds, setGrounds] = useState("");
  const id = Number(b.id);
  const role = roleOf(b, me);
  const now = Date.now() / 1000;
  const reward = BigInt(b.reward || 0);
  const cBond = claimBond(reward);
  const aBond = appealBond(reward);
  const pct = Number(b.payout_pct);
  const score = scoreOf(b);
  const prRe = new RegExp(
    "^https://github\\.com/" + b.repo_owner + "/" + b.repo_name + "/pull/[1-9]\\d*/?$", "i");
  const prOk = prRe.test(prUrl.trim()) && summary.trim().length >= 20;
  const bothAccepted = b.sponsor_accepted && b.developer_accepted;
  const myAccepted = role ? b[role + "_accepted"] : false;
  const canAppeal = b.status === "judged" && !b.appealed && role && !myAccepted
    && !bothAccepted && now <= Number(b.appeal_deadline)
    && !((role === "developer" && pct === 100) || (role === "sponsor" && pct === 0))
    && grounds.trim().length >= 10;
  const canSettle = b.status === "final_judged"
    || (b.status === "judged" && (bothAccepted || now > Number(b.appeal_deadline)));
  const act = (label, fn, value = 0n) => run(label, (c) => write(c, fn, [id], value));

  return (
    <section className="detail">
      <button className="ghost close" onClick={() => { window.location.hash = "bounties"; }}>Close</button>
      <h2>#{id} {b.title}</h2>
      <p className="meta">
        <span className={"tag " + b.status}>{LABEL[b.status] || b.status}</span>{" "}
        sponsor {short(b.sponsor)}{b.developer ? <> · developer {short(b.developer)}</> : ""}
        {role && <> · you are the {role}</>}
      </p>
      <Rail status={b.status} />
      <p className="req">{b.description}</p>
      <p className="meta">Issue: <a href={b.issue_url} target="_blank" rel="noreferrer">{b.issue_url}</a>
        {b.pr_url && <> · PR: <a href={b.pr_url} target="_blank" rel="noreferrer">{b.pr_url}</a></>}</p>
      <dl className="kv">
        <div><dt>Reward escrowed</dt><dd>{fromWei(reward)} GEN</dd></div>
        <div><dt>Claim bond (5%)</dt><dd>{fromWei(cBond)} GEN</dd></div>
        <div><dt>Created</dt><dd>{when(b.created_at)}</dd></div>
        {b.status === "open" && <div><dt>Claim deadline</dt><dd>{when(b.claim_deadline)}</dd></div>}
        {b.status === "claimed" && <div><dt>Work deadline</dt><dd>{when(b.work_deadline)}</dd></div>}
        {b.status === "submitted" && <div><dt>Review deadline</dt><dd>{when(b.review_deadline)}</dd></div>}
        {b.status === "judged" && <div><dt>Appeal deadline</dt><dd>{when(b.appeal_deadline)}</dd></div>}
        {Number(b.reopen_count) > 0 && <div><dt>Reopened</dt><dd>{b.reopen_count} time(s) after claim expiry/abandon</dd></div>}
      </dl>

      <h3>Acceptance checks</h3>
      <ol className="checks">
        {(b.checks || []).map((c, i) => (
          <li key={i}>
            <span>{c.check}</span>
            <span className="tag">weight {c.weight}</span>
            {b.grades?.[i] && <span className={"tag grade-" + b.grades[i]}>{GRADE[b.grades[i]] || b.grades[i]}</span>}
            {b.citations?.[i]?.quote && (
              <span className="cite">“{b.citations[i].quote}” — pinned {b.citations[i].source} snapshot</span>
            )}
          </li>
        ))}
      </ol>

      {score !== null && b.status !== "open" && (
        <div className="subbox">
          <h3>{b.judgement_kind === "sponsor_accepted" ? "Accepted by sponsor" : "Judgement"}</h3>
          <p>Score <strong>{score}</strong> / 100 → {BAND[b.band] || b.band}</p>
          {b.reason && <p className="req">{b.reason}</p>}
          {b.appealed && <p className="meta">Appealed by {short(b.appellant)}: {b.appeal_grounds}
            {" "}({b.status === "appealed" ? "recheck pending"
              : b.appeal_succeeded ? "appeal succeeded, bond refunded" : "appeal failed, bond forfeited"})</p>}
          {b.status === "settled" && (
            <p className="meta">Developer received {fromWei(b.developer_amount)} GEN of reward;
              sponsor refunded {fromWei(b.sponsor_refund)} GEN (bonds settled per outcome).</p>
          )}
        </div>
      )}

      {b.pr_summary && (
        <div className="subbox"><h3>Developer summary</h3><p className="req">{b.pr_summary}</p></div>
      )}
      <Snapshots snapshots={b.snapshots} />

      <div className="actions">
        {b.status === "open" && role !== "sponsor" && now <= Number(b.claim_deadline) && !cfg?.paused && (
          <button disabled={!!busy} onClick={() => act("Claim bounty", "claim_bounty", cBond)}>
            Claim with {fromWei(cBond)} GEN bond</button>
        )}
        {b.status === "open" && role === "sponsor" && (
          <button className="danger" disabled={!!busy} onClick={() => act("Cancel bounty", "cancel_bounty")}>
            Cancel and refund {fromWei(reward)} GEN</button>
        )}
        {b.status === "open" && now > Number(b.claim_deadline) && (
          <button disabled={!!busy} onClick={() => act("Expire bounty", "expire_bounty")}>
            Expire (refund sponsor)</button>
        )}
        {b.status === "claimed" && role === "developer" && (
          <>
            <label>Pull request URL (must be in {b.repo_owner}/{b.repo_name})
              <input value={prUrl} onChange={(e) => setPrUrl(e.target.value)}
                placeholder={`https://github.com/${b.repo_owner}/${b.repo_name}/pull/12`} /></label>
            <label>Summary of the work (min 20 chars)
              <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} maxLength={2000} /></label>
            <p className="hint">Submitting pins hash-checked snapshots of the issue, PR, and diff.
              The pinned record is final — push your finished work first.</p>
            <button disabled={!!busy || !prOk}
              onClick={() => run("Submit PR", (c) => write(c, "submit_pr", [id, prUrl.trim(), summary.trim()]))}>
              Submit PR for judgement</button>
            <button className="danger" disabled={!!busy} onClick={() => act("Abandon claim", "abandon_claim")}>
              Abandon claim (bond forfeited)</button>
          </>
        )}
        {b.status === "claimed" && now > Number(b.work_deadline) && (
          <button disabled={!!busy} onClick={() => act("Expire claim", "expire_claim")}>
            Expire claim (bond to sponsor, reopen)</button>
        )}
        {b.status === "submitted" && role === "sponsor" && (
          <>
            <button disabled={!!busy} onClick={() => act("Accept PR", "sponsor_accept")}>
              Accept PR — pay full {fromWei(reward)} GEN + bond back</button>
            <button className="ghost" disabled={!!busy} onClick={() => act("Judge now", "judge")}>
              Trigger judging now (waive review window)</button>
          </>
        )}
        {b.status === "submitted" && role !== "sponsor" && now > Number(b.review_deadline) && (
          <button disabled={!!busy} onClick={() => act("Judge", "judge")}>Judge against checks</button>
        )}
        {b.status === "submitted" && role !== "sponsor" && now <= Number(b.review_deadline) && (
          <p className="hint">Sponsor review window open until {when(b.review_deadline)}.
            After that anyone can trigger judging.</p>
        )}
        {b.status === "judged" && role && !myAccepted && (
          <button className="ghost" disabled={!!busy} onClick={() => act("Accept judgement", "accept_judgement")}>
            Accept judgement (waive appeal)</button>
        )}
        {b.status === "judged" && role && !b.appealed && (
          <>
            <label>Appeal grounds (min 10 chars; recheck is citation-verified on the pinned record)
              <textarea value={grounds} onChange={(e) => setGrounds(e.target.value)} rows={2} maxLength={1000} /></label>
            <button disabled={!!busy || !canAppeal}
              onClick={() => run("Appeal", (c) => write(c, "appeal", [id, grounds.trim()], aBond))}>
              Appeal with {fromWei(aBond)} GEN bond</button>
          </>
        )}
        {b.status === "appealed" && (
          <button disabled={!!busy} onClick={() => act("Judge appeal", "judge_appeal")}>
            Run citation-verified recheck</button>
        )}
        {canSettle && (
          <button disabled={!!busy} onClick={() => act("Settle", "settle")}>Settle payout</button>
        )}
        {b.status === "judged" && !canSettle && (
          <p className="hint">Settlement unlocks when both parties accept or the appeal window
            closes ({when(b.appeal_deadline)}).</p>
        )}
      </div>
    </section>
  );
}
