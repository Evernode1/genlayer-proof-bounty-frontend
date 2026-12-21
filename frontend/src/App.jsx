import { useCallback, useEffect, useState } from "react";
import { ADDRESS, ADDRESS_IS_PLACEHOLDER, NETWORK, errText, fromWei, read, short } from "./genlayer.js";
import { FILTERS, LABEL, same } from "./format.js";
import useWallet from "./useWallet.js";
import WalletButton from "./components/Wallet.jsx";
import Rail from "./components/Rail.jsx";
import Detail from "./components/Detail.jsx";
import Create from "./components/Create.jsx";
import Stats from "./components/Stats.jsx";
import MyClaims from "./components/MyClaims.jsx";
import Admin from "./components/Admin.jsx";

const PAGES = ["home", "bounties", "create", "claims", "stats", "admin"];
const parseHash = () => {
  const h = window.location.hash.replace(/^#/, "");
  const m = /^bounty-(\d+)$/.exec(h);
  if (m) return { page: "bounties", id: m[1] };
  return { page: PAGES.includes(h) ? h : "home", id: null };
};

export default function App() {
  const wallet = useWallet();
  const [cfg, setCfg] = useState(null);
  const [stats, setStats] = useState(null);
  const [list, setList] = useState([]);
  const [filter, setFilter] = useState("");
  const [route, setRoute] = useState(parseHash);
  const [one, setOne] = useState(null);
  const [loading, setLoading] = useState(true);
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);             // { ok, text }

  const refresh = useCallback(async () => {
    if (ADDRESS_IS_PLACEHOLDER) { setLoading(false); return; }
    try {
      const [s, c] = await Promise.all([read("get_platform_stats"), read("get_config")]);
      setStats(s); setCfg({ ...c, paused: s.paused });
      const next = Number(s.next_bounty_id) || 1;
      const ids = Array.from({ length: Math.max(0, Math.min(next - 1, 100)) }, (_, i) => next - 1 - i);
      const got = await Promise.allSettled(ids.map((id) => read("get_bounty", [id])));
      setList(got.filter((g) => g.status === "fulfilled").map((g) => g.value));
    } catch (e) { setMsg({ ok: false, text: "Could not read the contract: " + errText(e) }); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const f = () => setRoute(parseHash());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  const selId = route.id;
  const sel = list.find((b) => String(b.id) === selId) || (one && String(one.id) === selId ? one : null);
  useEffect(() => {
    if (selId && !list.find((b) => String(b.id) === selId) && !ADDRESS_IS_PLACEHOLDER) {
      read("get_bounty", [Number(selId)]).then(setOne).catch(() => setOne(null));
    }
  }, [selId, list]);

  const me = wallet.address;
  const isOwner = same(me, stats?.owner);
  const page = route.page === "admin" && !isOwner ? "home" : route.page;
  const shown = filter ? list.filter((b) => b.status === filter) : list;

  async function run(label, fn) {
    if (!wallet.client) {
      setMsg({ ok: false, text: wallet.mode === "burner-locked" ? "Unlock your wallet first." : "Connect your wallet first." });
      return false;
    }
    if (wallet.wrongNetwork) {
      setMsg({ ok: false, text: "Your wallet is on a different network. Switch it to GenLayer Studionet first." });
      return false;
    }
    setBusy(label); setMsg(null);
    const note = (ok, hash) => setLog((l) => [{ label, ok, hash, at: Date.now() }, ...l].slice(0, 8));
    try {
      const hash = await fn(wallet.client);
      note(true, hash); setMsg({ ok: true, text: `${label} confirmed.` });
      await refresh();
      wallet.refreshBalance();
      return true;
    } catch (e) {
      note(false); setMsg({ ok: false, text: `${label} failed: ${errText(e)}` });
      return false;
    } finally { setBusy(""); }
  }
  const go = (p) => { window.location.hash = p; };

  return (
    <main className="wrap">
      <header className="top">
        <div><h1>ProofBounty</h1><p className="sub">GitHub bounties escrowed on GenLayer, verified by validators against fixed acceptance checks.</p></div>
        <WalletButton w={wallet} isOwner={isOwner} />
      </header>

      {ADDRESS_IS_PLACEHOLDER && (
        <p className="banner">Contract not deployed yet: set VITE_CONTRACT_ADDRESS (or replace
          DEFAULT_ADDRESS in src/genlayer.js) after deployment. Browsing the design below still works.</p>
      )}
      {wallet.wrongNetwork && (
        <p className="banner">Your wallet is on a different network.
          <button type="button" className="linkbtn" onClick={() => wallet.switchNetwork()}>
            Switch to GenLayer Studionet</button>
          {wallet.networkError && <> {wallet.networkError}</>}
        </p>
      )}
      {stats?.paused && <p className="banner">The contract is paused for new bounties and claims.
        Submitting, judging, appeal, and settlement still work.</p>}
      {stats && (
        <dl className="stats">
          <div><dt>Bounties</dt><dd>{stats.bounties}</dd></div>
          <div><dt>Settled</dt><dd>{stats.settled}</dd></div>
          <div><dt>Total escrowed</dt><dd>{fromWei(stats.total_escrowed)} GEN</dd></div>
          <div><dt>Paid to developers</dt><dd>{fromWei(stats.total_paid_to_developers)} GEN</dd></div>
        </dl>
      )}

      <nav className="tabs" role="tablist">
        {["home", "bounties", "create", "claims", "stats", ...(isOwner ? ["admin"] : [])].map((t) => (
          <button key={t} role="tab" aria-selected={page === t} onClick={() => go(t)}>
            {{ home: "Home", bounties: "Bounties", create: "Create bounty", claims: "My claims", stats: "Stats", admin: "Admin" }[t]}
          </button>
        ))}
      </nav>
      {msg && <p className={msg.ok ? "ok" : "err"} role="status">{msg.text}</p>}
      {busy && <p className="hint" aria-busy="true">{busy}… waiting for validator acceptance.</p>}

      {page === "home" && (
        <section>
          <div className="hero">
            <h2>Sponsor escrows. Developer delivers. Validators verify the proof.</h2>
            <p>A sponsor locks a GEN reward against a GitHub issue and 1–6 weighted acceptance checks.
              A developer claims with a 5% bond, submits a pull request, and GenLayer validators fetch the
              issue, PR, and diff live, pin hash-checked snapshots, and grade every check PASS / FAIL /
              UNCLEAR under exact agreement. The contract maps the score to a fixed payout band —
              no platform, no sponsor discretion, no trusting a summary.</p>
            <button onClick={() => go("create")}>Create a bounty</button>
            <button className="ghost" onClick={() => go("bounties")}>Browse bounties</button>
          </div>
          <h2>How it works</h2>
          <ol className="steps">
            <li><strong>1. Create and escrow</strong>Sponsor locks reward, issue URL, weighted checks, and windows. Terms never change.</li>
            <li><strong>2. Developer claims</strong>5% bond, one active claim. Abandon or expire and the bond goes to the sponsor.</li>
            <li><strong>3. Submit the PR</strong>Same-repository pull request; issue, PR, and diff are pinned as hash-checked snapshots.</li>
            <li><strong>4. Accept or judge</strong>Sponsor may accept early for full pay; otherwise validators grade each check.</li>
            <li><strong>5. Fixed payout bands</strong>Score 90+ → 100%, 70+ → 70%, 40+ → 40%, below 40 → 0% and bond forfeited.</li>
            <li><strong>6. Appeal or settle</strong>One 10%-bond appeal with citation-verified recheck, then anyone settles.</li>
          </ol>
          {stats && (
            <dl className="stats">
              <div><dt>Claims</dt><dd>{stats.claims}</dd></div>
              <div><dt>PRs submitted</dt><dd>{stats.submitted}</dd></div>
              <div><dt>Judged</dt><dd>{stats.judged}</dd></div>
              <div><dt>Appeals</dt><dd>{stats.appeals}</dd></div>
            </dl>
          )}
        </section>
      )}

      {page === "bounties" && (
        <section>
          <div className="chips">
            {FILTERS.map((f) => (
              <button key={f || "all"} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f ? LABEL[f] : "All"}</button>
            ))}
            <button className="ghost" onClick={refresh}>Refresh</button>
          </div>
          {loading && <p className="empty" aria-busy="true">Loading bounties…</p>}
          {!loading && shown.length === 0 && (
            <p className="empty">{ADDRESS_IS_PLACEHOLDER
              ? "No contract deployed yet — bounties will appear here after deployment."
              : "No bounties here yet. Create the first one from the Create bounty tab."}</p>
          )}
          <div className="grid">
            {shown.map((b) => (
              <article key={b.id} className={"card" + (sel?.id === b.id ? " sel" : "")}>
                <button className="cardbtn" onClick={() => { window.location.hash = "bounty-" + b.id; }}>
                  <strong>#{b.id} {b.title}</strong>
                  <span className="repo">{b.repo_owner}/{b.repo_name} · {LABEL[b.status] || b.status}</span>
                  <span className="reward">{fromWei(b.reward)} GEN reward</span>
                  <Rail status={b.status} />
                </button>
              </article>
            ))}
          </div>
          {selId && !sel && !loading && <p className="empty">Bounty #{selId} could not be loaded.</p>}
          {sel && <Detail key={sel.id} b={sel} me={me} cfg={cfg} run={run} busy={busy} />}
        </section>
      )}
      {page === "create" && <Create cfg={cfg} me={me} run={run} busy={busy} goBounties={() => go("bounties")} />}
      {page === "claims" && <MyClaims list={list} me={me} />}
      {page === "stats" && <Stats stats={stats} cfg={cfg} />}
      {page === "admin" && isOwner && <Admin stats={stats} run={run} busy={busy} />}

      {log.length > 0 && (
        <aside className="log" aria-label="Recent activity">
          <h3>Recent activity</h3>
          <ul>{log.map((x) => <li key={x.at} className={x.ok ? "ok" : "err"}>{x.label}: {x.ok ? "confirmed" : "failed"}{x.hash ? ` · tx ${short(x.hash)}` : ""} · {new Date(x.at).toLocaleTimeString()}</li>)}</ul>
        </aside>
      )}
      <footer className="foot">Contract {ADDRESS_IS_PLACEHOLDER ? "not deployed yet" : short(ADDRESS)} on {NETWORK}.
        Amounts are in GEN. This software is unaudited: use small amounts.</footer>
    </main>
  );
}
