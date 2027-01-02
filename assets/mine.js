// '한눈에' 맨 위의 내 할 일과, 관리자가 챙길 것
import { esc, daysUntil } from "./common.js";
import { isMine } from "./who.js";
import { checkPlan } from "./plan.js";
import { teacherDays } from "./programs.js";

const isDate = (d) => /^\d{4}-\d\d-\d\d$/.test(d || "");
const day = (d) => { const x = new Date(`${d}T00:00:00`); return `${x.getMonth() + 1}/${x.getDate()}(${"일월화수목금토"[x.getDay()]})`; };
const row = ({ href, title, note, tag, late }) => `<a class="todo" href="${href}"><span><b>${esc(title)}</b>${note ? `<small>${esc(note)}</small>` : ""}</span>${tag ? `<span class="badge ${late ? "late" : ""}">${esc(tag)}</span>` : ""}</a>`;
const more = (list, n) => (list.length <= n ? list.map(row).join("") : `${list.slice(0, n).map(row).join("")}<details class="todo-more"><summary>${list.length - n}개 더 보기</summary>${list.slice(n).map(row).join("")}</details>`);

/** 로그인한 사람이 맡은 것. 끝난 일은 뺀다. 마감이 가까운 것부터 */
export function myWork(t) {
  const { who, tabs } = t, me = (x) => isMine(who, x), out = [];
  const person = t.people?.staff.find((p) => p.name === who.name), blank = person ? Object.values(person.answers).filter((v) => !v).length : 0;
  if (blank) out.push({ href: "../attend/", title: "참석 여부 적기", note: "아직 답하지 않았어요", tag: "먼저", sort: "0" });
  for (const r of tabs.roles) {
    if (!(me(r.owner) || me(r.helpers)) || ["완료", "해당없음"].includes(r.status)) continue;
    const late = isDate(r.due) && daysUntil(r.due) < 0;
    out.push({ href: `../roles/#row-${r.row}`, title: r.detail.split("\n")[0], note: [me(r.owner) ? "리더" : "팀원", r.role, r.status].filter(Boolean).join(" · "), tag: isDate(r.due) ? `${day(r.due)}${late ? " 지남" : "까지"}` : "", late, sort: isDate(r.due) ? r.due : "8" });
  }
  for (const p of t.programs || []) if (p.state !== "뺌" && me(p.owner)) out.push({ href: `../programs/#${encodeURIComponent(p.id)}`, title: p.title, note: "프로그램 담당", tag: `${day(p.date)} ${p.start}`, sort: p.date });
  // 담당으로 적힌 것 가운데 아직 준비하지 않은 것만. 누르면 내 것만 보인다
  const brief = (list) => list.slice(0, 3).map((r) => r.item).join(", ") + (list.length > 3 ? ` 외 ${list.length - 3}개` : "");
  const supplies = tabs.supplies.filter((r) => me(r.owner) && !/완료/.test(r.status));
  if (supplies.length) out.push({ href: "../lists/#supplies/mine", title: `내가 준비할 물품 ${supplies.length}개`, note: brief(supplies), sort: "90" });
  const sound = tabs.sound.filter((r) => me(r.owner) && !/완료|해당/.test(r.source));
  if (sound.length) out.push({ href: "../lists/#sound/mine", title: `내가 챙길 음향 장비 ${sound.length}개`, note: brief(sound), sort: "91" });
  for (const r of tabs.night) if (me(r.owner) && !/^20(1\d|2[0-6])\b/.test(r.date)) out.push({ href: "../lists/#night", title: "불침번", note: `${r.date} ${r.time}`, sort: "92" });
  const worship = tabs.worship.filter((r) => me(r.owner));
  if (worship.length) out.push({ href: "../worship/", title: "예배 담당", note: worship.map((r) => `${r.service} ${r.role}`).join(", "), sort: "93" });
  return out.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0));
}

export function mineHtml(t, camp) {
  if (!t.who?.name || !t.tabs.roles) return "";
  const named = t.people?.staff.some((p) => p.name === t.who.name), mine = named ? myWork(t) : [];
  const list = t.canEdit ? adminWork(t, camp) : [];
  return `${named ? `<section id="mine"><h2>${esc(t.who.name)}님의 할 일 <span class="muted">${mine.length || ""}</span></h2><div class="card todos">${mine.length ? more(mine, 5) : `<p class="muted">아직 맡은 일이 없어요. 담당이 정해지면 여기에 나와요.</p>`}</div></section>` : ""}
    ${list.length ? `<section id="admin-work"><h2>관리자가 챙길 것</h2><div class="card todos">${list.map(row).join("")}</div></section>` : ""}`;
}

function adminWork(t, camp) {
  const live = t.tabs.roles.filter((r) => !["완료", "해당없음"].includes(r.status)), none = live.filter((r) => !r.owner).length, late = live.filter((r) => isDate(r.due) && daysUntil(r.due) < 0).length;
  const wait = t.counts?.staff.waiting?.length || 0, programs = (t.programs || []).filter((p) => p.state !== "뺌"), idea = programs.filter((p) => p.state === "제안").length, owner = t.people ? checkPlan(t, teacherDays(t, camp)).issues.filter((i) => i.kind === "담당자").length : 0;
  return [
    late && { href: "../roles/", title: `마감이 지난 일 ${late}개`, note: "담당 지정", tag: "지남", late: true },
    none && { href: "../roles/#empty", title: `리더를 정하지 않은 일 ${none}개`, note: "담당 지정" },
    owner && { href: "../plan/", title: `담당자가 없는 프로그램 ${owner}개`, note: "타임스케줄" },
    idea && { href: "../programs/", title: `확정하지 않은 프로그램 ${idea}개`, note: "프로그램" },
    wait && { href: "../attend/", title: `참석을 답하지 않은 선생님 ${wait}명`, note: "참석" },
  ].filter(Boolean);
}
