// 시간대별 참석표. 참석 접수 화면과 교사용 페이지가 함께 쓴다.
import { esc } from "./common.js";

const DAYS = [["교회<br>출발", [["bus", "버스"]]],
  ["2/11<br>목", [["d1am", "오전"], ["d1pm", "오후"], ["d1ev", "저녁"], ["n1", "숙박"]]],
  ["2/12<br>금", [["d2am", "오전"], ["d2pm", "오후"], ["d2ev", "저녁"], ["n2", "숙박"]]],
  ["2/13<br>토", [["d3am", "오전"]]]];
const MARK = { "●": ["yes", "참석"], "×": ["no", "불참"], "": ["", "미정"] };
const mark = (p, k) => (MARK[p.answers[k]] ? p.answers[k] : "");

// 한 칸이라도 적은 분의 빈칸은 불참이다. 숙박만 비면 그날 저녁을 따른다 (Code.gs의 fillAnswers_와 같다)
const filled = (p) => {
  if (!Object.values(p.answers).some(Boolean)) return p;
  const a = { ...p.answers };
  for (const k of Object.keys(a)) if (!a[k] && k[0] !== "n") a[k] = "×";
  for (const [n, ev] of [["n1", "d1ev"], ["n2", "d2ev"]]) if (n in a && !a[n]) a[n] = a[ev];
  return { ...p, answers: a };
};

/** people: [{ name, sub, answers }]. nights가 false면 숙박 칸을 뺀다. */
export function attendTable(list, { nights = true } = {}) {
  const people = list.map(filled);
  const days = DAYS.map(([d, c]) => [d, c.filter(([k]) => nights || k[0] !== "n")]);
  const cols = days.flatMap(([, c]) => c.map(([k, label], i) => ({ k, label, cls: `${i ? "" : "day"} ${k[0] === "n" ? "night" : ""}`.trim() })));
  return `<div class="att-status"><table>
    <thead><tr><th rowspan="2" scope="col">이름</th>${days.map(([d, c]) => `<th class="day" scope="colgroup" colspan="${c.length}">${d}</th>`).join("")}</tr>
      <tr>${cols.map((c) => `<th scope="col" class="${c.cls}">${c.label}</th>`).join("")}</tr></thead>
    <tbody>${people.map((p) => `<tr><th scope="row">${esc(p.name)}${p.sub ? `<div class="muted">${esc(p.sub)}</div>` : ""}</th>${cols.map(({ k, cls }) => { const v = mark(p, k); return `<td class="${cls} ${MARK[v][0]}"><span aria-hidden="true">${v || "–"}</span><span class="sr">${MARK[v][1]}</span></td>`; }).join("")}</tr>`).join("")}</tbody>
    <tfoot><tr><th scope="row">참석</th>${cols.map(({ k, cls }) => `<td class="${cls}">${people.filter((p) => p.answers[k] === "●").length}</td>`).join("")}</tr></tfoot>
  </table></div>`;
}
