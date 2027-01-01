// 교역자 질문의 답을 다루는 도구
import { esc } from "./common.js";

export const answered = (v) => (typeof v === "string" ? !!v.trim() : !!v && Object.values(v).some(answered));

const linked = (v) => esc(v).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);

/** 묶음별로 답을 읽기 좋게 보여준다. 답이 없는 질문은 묶음 끝에 이름만 모은다. */
export function answersHtml(quiz, answers) {
  const line = (label, v) => (!answered(v) ? "" : v.includes("\n") || v.length > 60
    ? `<div class="answer-part"><b>${esc(label)}</b><div class="pre">${linked(v)}</div></div>`
    : `<div><span class="muted">${esc(label)}</span> ${linked(v)}</div>`);
  const body = (q, v) => {
    if (typeof v === "string") return `<div class="pre">${linked(v)}</div>`;
    if (q.type === "choice") return `<div>${esc(v.choice || "")}</div><div class="pre">${linked(v.more || "")}</div>`;
    if (q.type === "table") return q.rows.filter((r) => answered(v[r.key])).map((r) => `<div class="answer-part"><b>${esc(r.label)}</b>${q.cols.map((c) => line(c.short || c.label, v[r.key][c.key])).join("")}</div>`).join("");
    return q.fields.map((f) => line(f.short || f.label, v[f.key])).join("");
  };
  return quiz.groups.map((g, i) => {
    const done = g.questions.filter((q) => answered(answers[q.id]));
    const wait = g.questions.filter((q) => !answered(answers[q.id]));
    return `<details class="card group" ${i ? "" : "open"}><summary><span>${esc(g.title.replace(/^\d+차:\s*/, ""))}<span class="muted q-sub">${g.questions.length}개 중 ${done.length}개 답함${done.length ? `: ${done.map((q) => esc(q.short)).join(", ")}` : ""}</span></span></summary>
      <div class="answers">${done.map((q) => `<div class="verse-item"><div class="ttl">${esc(q.short)}</div>${body(q, answers[q.id])}</div>`).join("")}
      ${wait.length ? `<p class="muted">아직 답이 없어요: ${wait.map((q) => esc(q.short)).join(" · ")}</p>` : ""}</div></details>`;
  }).join("");
}
