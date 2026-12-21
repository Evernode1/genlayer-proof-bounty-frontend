import { useEffect, useState } from "react";
import { errText, fromWei, read, short } from "../genlayer.js";
import { LABEL, isAddr, same } from "../format.js";
import Rail from "./Rail.jsx";

function Reputation({ address }) {
  const [rep, setRep] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!isAddr(address)) return;
    read("get_reputation", [address]).then(setRep).catch((e) => setError(errText(e)));
  }, [address]);
  if (error) return <p className="err">{error}</p>;
  if (!rep) return <p className="hint">Loading reputation…</p>;
  const d = rep.as_developer, s = rep.as_sponsor;
  return (
    <div className="grid2">
      <div className="subbox">
        <h3>As developer</h3>
        <dl className="kv">
          <div><dt>Claims / submitted / settled</dt><dd>{d.claims} / {d.submitted} / {d.settled}</dd></div>
          <div><dt>Full / partial / failed</dt><dd>{d.full_reward} / {d.partial} / {d.failed}</dd></div>
          <div><dt>Abandoned / expired claims</dt><dd>{d.abandoned} / {d.claims_expired}</dd></div>
          <div><dt>Appeals won / lost</dt><dd>{d.appeals_won} / {d.appeals_lost}</dd></div>
          <div><dt>Earned</dt><dd>{fromWei(d.earned)} GEN</dd></div>
          <div><dt>Bonds forfeited</dt><dd>{fromWei(d.bonds_forfeited)} GEN</dd></div>
        </dl>
      </div>
      <div className="subbox">
        <h3>As sponsor</h3>
        <dl className="kv">
          <div><dt>Created / settled</dt><dd>{s.created} / {s.settled}</dd></div>
          <div><dt>Accepted early (no jury)</dt><dd>{s.accepted_early}</dd></div>
          <div><dt>Cancelled / expired unclaimed</dt><dd>{s.cancelled} / {s.expired_unclaimed}</dd></div>
          <div><dt>Appeals won / lost</dt><dd>{s.appeals_won} / {s.appeals_lost}</dd></div>
          <div><dt>Escrowed / paid out</dt><dd>{fromWei(s.escrowed)} / {fromWei(s.paid_out)} GEN</dd></div>
          <div><dt>Refunded</dt><dd>{fromWei(s.refunded)} GEN</dd></div>
        </dl>
      </div>
    </div>
  );
}

export default function MyClaims({ list, me }) {
  const [lookup, setLookup] = useState("");
  const [lookupAddr, setLookupAddr] = useState("");
  if (!me) return (
    <section><h2>My claims</h2>
      <p className="empty">Connect your wallet to see bounties you sponsored or claimed, and your reputation.</p>
    </section>
  );
  const mine = list.filter((b) => same(me, b.sponsor) || same(me, b.developer));
  const asDev = mine.filter((b) => same(me, b.developer));
  const asSponsor = mine.filter((b) => same(me, b.sponsor));
  const card = (b) => (
    <article key={b.id} className="card">
      <button className="cardbtn" onClick={() => { window.location.hash = "bounty-" + b.id; }}>
        <strong>#{b.id} {b.title}</strong>
        <span className="repo">{b.repo_owner}/{b.repo_name} · {LABEL[b.status] || b.status}</span>
        <span className="reward">{fromWei(b.reward)} GEN</span>
        <Rail status={b.status} />
      </button>
    </article>
  );
  return (
    <section>
      <h2>My claims</h2>
      <p className="meta">Wallet {short(me)}</p>
      <h3>Claimed by me ({asDev.length})</h3>
      {asDev.length === 0
        ? <p className="empty">No claims yet. Open bounties are on the Bounties tab — claiming posts a 5% bond.</p>
        : <div className="grid">{asDev.map(card)}</div>}
      <h3>Sponsored by me ({asSponsor.length})</h3>
      {asSponsor.length === 0
        ? <p className="empty">You have not sponsored a bounty yet.</p>
        : <div className="grid">{asSponsor.map(card)}</div>}
      <h2>My reputation</h2>
      <Reputation address={me} />
      <h2>Look up any address</h2>
      <label>Address
        <input value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="0x…" /></label>
      <button disabled={!isAddr(lookup.trim())} onClick={() => setLookupAddr(lookup.trim())}>Look up</button>
      {lookupAddr && <Reputation address={lookupAddr} />}
    </section>
  );
}
