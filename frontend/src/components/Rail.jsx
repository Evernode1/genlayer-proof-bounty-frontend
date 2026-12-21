import { LABEL, STAGES } from "../format.js";

// Progress rail: open -> claimed -> submitted -> judged -> settled.
// appealed/final_judged sit on the judged step; cancelled/expired are terminal notes.
const STEP = { open: 0, claimed: 1, submitted: 2, judged: 3, appealed: 3, final_judged: 3, settled: 4 };

export default function Rail({ status }) {
  if (status === "cancelled") return <div className="rail cancelled">Cancelled, reward refunded to sponsor</div>;
  if (status === "expired") return <div className="rail cancelled">Expired unclaimed, reward refunded to sponsor</div>;
  const at = STEP[status] ?? 0;
  return (
    <ol className="rail" aria-label="Bounty progress">
      {STAGES.map((s, i) => (
        <li key={s} className={i < at || status === "settled" ? "done" : i === at ? "now" : ""}>
          {i === 3 && (status === "appealed" || status === "final_judged") ? LABEL[status] : LABEL[s]}
        </li>
      ))}
    </ol>
  );
}
