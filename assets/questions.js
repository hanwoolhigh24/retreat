// 교역자 질문의 답을 다루는 도구
import { esc } from "./common.js";

export const answered = (v) => (typeof v === "string" ? !!v.trim() : !!v && Object.values(v).some(answered));

/** 답이 있는 질문만 읽기 좋게 보여준다. */
export function answersHtml(quiz, answers) {
  const line = (label, v) => (answered(v) ? `<div><span class="muted">${esc(label)}</span> <span class="pre">${esc(v)}</span></div>` : "");
  const body = (q, v) => {
    if (typeof v === "string") return `<div class="pre">${esc(v)}</div>`;
    if (q.type === "choice") return `<div>${esc(v.choice || "")}</div><div class="pre">${esc(v.more || "")}</div>`;
    if (q.type === "table") return q.rows.filter((r) => answered(v[r.key])).map((r) => `<div><b>${esc(r.label)}</b>${q.cols.map((c) => line(c.label, v[r.key][c.key])).join("")}</div>`).join("");
    return q.fields.map((f) => line(f.label, v[f.key])).join("");
  };
  return quiz.groups.flatMap((g) => g.questions).filter((q) => answered(answers[q.id]))
    .map((q) => `<div class="verse-item"><div class="ttl">${esc(q.label)}</div>${body(q, answers[q.id])}</div>`).join("");
}
