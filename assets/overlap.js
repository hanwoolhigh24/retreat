// 같은 시간에 두 가지 일을 맡는지 보고, 넣기 전에 물어본다.
import { esc } from "./common.js";
import { names, missing } from "./slots.js";

/** 주요역할이 PM인 일은 전체를 살피는 자리라 다른 일과 시간이 겹쳐도 된다. Code.gs의 OVERLAP_FREE와 같다 */
export const overlapFree = (role) => /\bPM\b/i.test(role || "");

/** duties: [{ who, what, slots, key }]. key가 같으면 한 가지 일로 보고 겹침에서 뺀다. */
export const clashes = (duties, who, slots, key) => duties
  .filter((d) => d.who === who && !(key && d.key === key))
  .map((d) => ({ ...d, slots: d.slots.filter((k) => (slots || []).includes(k)) }))
  .filter((d) => d.slots.length);

/** 그 시간에 모두 오고 다른 일이 없는 사람. 맡은 일이 적은 사람부터 */
export const freePeople = (people, duties, slots, skip = []) => people
  .filter((p) => !skip.includes(p.name) && !missing(p, slots, true).off.length && !missing(p, slots, true).unknown.length && !clashes(duties, p.name, slots).length)
  .map((p) => ({ name: p.name, n: duties.filter((d) => d.who === p.name).length })).sort((a, b) => a.n - b.n).map((p) => p.name);

/** 답: "keep"(그래도 넣기), { name }(다른 사람으로), null(넣지 않기) */
export function askOverlap(who, hits, free = []) {
  const box = document.createElement("dialog");
  box.className = "ask";
  box.setAttribute("aria-labelledby", "ask-title");
  const times = [...new Set(hits.flatMap((h) => h.slots))];
  box.innerHTML = `<h2 id="ask-title">${esc(who)}님은 같은 시간에 맡은 일이 있어요</h2>
    <p class="muted">겹치는 시간: ${esc(names(times))}</p>
    <ul>${hits.slice(0, 5).map((h) => `<li>${esc(h.what)}</li>`).join("")}</ul>${hits.length > 5 ? `<p class="muted">그 밖에 ${hits.length - 5}개</p>` : ""}
    ${free.length ? `<p class="muted">그 시간에 다른 일이 없는 선생님을 누르면 바로 바뀌어요.</p><div class="tags">${free.slice(0, 9).map((n) => `<button type="button" class="tag person" data-answer="${esc(n)}">${esc(n)}</button>`).join("")}</div>` : ""}
    <div class="ask-end"><button type="button" class="btn" data-no>넣지 않기</button><button type="button" class="btn primary" data-keep>그래도 넣기</button></div>`;
  document.body.append(box);
  return new Promise((done) => {
    const end = (answer) => { box.close(); box.remove(); done(answer); };
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) end("keep" in b.dataset ? "keep" : b.dataset.answer ? { name: b.dataset.answer } : null);
    });
    box.addEventListener("cancel", (e) => { e.preventDefault(); end(null); });
    box.showModal();
  });
}
