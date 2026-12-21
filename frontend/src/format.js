export const STAGES = ["open", "claimed", "submitted", "judged", "settled"];
export const LABEL = {
  open: "Open", claimed: "Claimed", submitted: "PR submitted",
  judged: "Judged", appealed: "Appealed", final_judged: "Final judgement",
  settled: "Settled", cancelled: "Cancelled", expired: "Expired",
};
export const FILTERS = ["", "open", "claimed", "submitted", "judged",
  "appealed", "final_judged", "settled", "cancelled", "expired"];
export const BAND = {
  full_reward: "Full reward (100%)",
  major_partial: "Major partial (70%)",
  minor_partial: "Minor partial (40%)",
  failed: "Failed (0%, claim bond forfeited)",
};
export const GRADE = {
  PASS: "PASS — full weight",
  FAIL: "FAIL — no weight",
  UNCLEAR: "UNCLEAR — half weight",
};
export const when = (s) => (Number(s) ? new Date(Number(s) * 1000).toLocaleString() : "-");
export const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
export const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(a || "");
export const roleOf = (b, me) => (same(me, b?.sponsor) ? "sponsor" : same(me, b?.developer) ? "developer" : "");
export const scoreOf = (b) => (Number(b?.score_x2) >= 0 ? Number(b.score_x2) / 2 : null);
