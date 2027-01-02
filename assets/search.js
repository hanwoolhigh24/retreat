// '한눈에' 위쪽의 검색. 이름을 찾으면 맡은 일을 날짜별로, 프로그램을 찾으면 그 프로그램의 모든 내용을 표로 보여 준다.
// 이미 받은 선생님 페이지 자료만 쓴다. 새 자료가 생기면 personHtml, programHtml에 줄을 더한다.
import { esc } from "./common.js";
import { jobsFor, serviceOf } from "./progress.js";
import { DATES, dayLabel, flowOf, stateLabel } from "./programs.js";
import { split } from "./plan.js";
import { needSlots, names as slotNames, LABELS } from "./slots.js";

const norm = (s) => String(s || "").toLowerCase().replace(/[\s·+/()'"]/g, "");
const FIRST = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const initials = (s) => [...norm(s)].map((c) => { const n = c.charCodeAt(0) - 44032; return n >= 0 && n < 11172 ? FIRST[Math.floor(n / 588)] : c; }).join("");
const bare = (n) => n.replace(/\s*(선생님|전도사님|목사님|강도사님|집사|쌤)$/, "").trim();
const has = (text, name) => split(text).some((n) => n === name || bare(n) === name);
const room = (r) => (/^\d+$/.test(r) ? `${r}호` : r);
const day = (d) => { const x = new Date(`${d}T00:00:00`); return isNaN(x) ? d : `${x.getMonth() + 1}/${x.getDate()}(${"일월화수목금토"[x.getDay()]})`; };
const pre = (s) => `<span class="pre">${esc(s)}</span>`;
const empty = `<span class="muted">아직 없음</span>`;
const isCourse = (title) => /코스게임|방탈출/.test(title);

/* ---------- 찾을 수 있는 이름과 프로그램 ---------- */
function indexOf(t) {
  const people = new Map(), add = (name, kind, sub = "") => { const n = bare(name); if (n.length > 1 && !/^(없음|전체|미정)$/.test(n) && !people.has(n)) people.set(n, { type: "person", key: n, title: n, kind, sub: [kind, sub].filter(Boolean).join(" · ") }); };
  for (const p of t.people?.staff || []) add(p.name, "선생님");
  for (const g of t.groups?.list || []) if (!/쌤$/.test(g.role)) add(g.name, "학생", [g.grade && `고${g.grade}`, g.group].filter(Boolean).join(" · "));
  for (const p of t.groups?.waiting || []) add(p.name, "학생", p.grade && `고${p.grade}`);
  for (const w of t.tabs.worship) split(w.owner).forEach((n) => add(n, "예배 담당"));
  const programs = (t.programs || []).filter((p) => p.state !== "뺌").map((p) => ({ type: "program", key: p.id, title: p.title, sub: `${day(p.date)} ${p.start}~${p.end}${p.state === "제안" ? " · 미확정" : ""}`, more: p.sub }));
  return [...people.values(), ...programs];
}
function suggest(list, q) {
  const s = norm(q), only = /^[ㄱ-ㅎ]+$/.test(s);
  if (!s) return [];
  const rank = (x) => { const a = only ? initials(x.title) : norm(x.title), at = a.indexOf(s); return at === 0 ? 0 : at > 0 ? 1 : norm(x.more).includes(s) && !only ? 2 : 9; };
  return list.map((x, i) => [rank(x), i, x]).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 8).map((x) => x[2]);
}

/* ---------- 이름: 날짜별로 맡은 일 ---------- */
function personHtml(t, name) {
  const programs = (t.programs || []).filter((p) => p.state !== "뺌"), staff = t.people?.staff.find((p) => p.name === name);
  const member = t.groups?.list.find((g) => g.name === name), kid = member && !/쌤$/.test(member.role) ? member : t.groups?.waiting?.find((p) => p.name === name);
  const days = DATES.map(() => new Map()), before = [], always = [], later = [];
  const put = (d, id, start, end, title, what, href) => {
    const k = `${id}|${start}`, x = days[d].get(k) || [...days[d].values()].find((v) => v.id === id) || { id, start, end, title, what: [], href };
    if (!x.what.includes(what)) x.what.push(what);
    if (start < x.start) x.start = start;
    if (end > x.end) x.end = end;
    days[d].set(k, x);
  };
  const whole = (p, what) => put(DATES.indexOf(p.date), p.id, p.start, p.end, p.title, what, `../programs/#${encodeURIComponent(p.id)}`);
  for (const p of programs) {
    if (has(p.owner, name)) whole(p, "프로그램 담당");
    const service = serviceOf(p.title, DATES.indexOf(p.date));
    if (service) for (const w of t.tabs.worship) if (w.service === service && has(w.owner, name)) whole(p, `예배 ${w.role}`);
  }
  // 타임스케줄에 적힌 역할. 이어지는 칸은 하나로 묶는다
  (t.plan || []).forEach((plan, d) => { const i = plan ? plan.people.indexOf(name) : -1; if (i >= 0) for (const r of plan.rows) if (r.cells[i]) put(d, r.id, r.time, r.end, r.title, r.cells[i].split("\n").join(", "), "../plan/"); });
  for (const r of t.tabs.roles) {
    const lead = has(r.owner, name);
    if (r.status === "해당없음" || !(lead || has(r.helpers, name))) continue;
    const slots = needSlots(r.need), job = { ...r, lead };
    if (!slots) later.push(job);
    else if (!slots.length) before.push(job);
    else if (slots.length === Object.keys(LABELS).length) always.push(job);
    else for (const k of slots) {
      const d = +k[1] - 1, part = k.slice(2), when = (p) => (p.start < "12:00" ? "am" : p.start < "18:00" ? "pm" : "ev");
      const hit = programs.filter((p) => DATES.indexOf(p.date) === d && when(p) === part && jobsFor(p.title, [r]).length), what = `${lead ? "리더" : "팀원"}: ${r.detail.split("\n")[0]}`;
      if (hit.length) hit.forEach((p) => whole(p, what));
      else put(d, `role${r.row}${k}`, { am: "00:00", pm: "12:00", ev: "18:00" }[part], "", r.detail.split("\n")[0], lead ? "리더" : "팀원", `../roles/#row-${r.row}`);
    }
  }
  for (const n of t.tabs.night) { const d = DATES.findIndex((x) => n.date.startsWith(x)); if (d >= 0 && has(n.owner, name)) put(d, `night${n.time}`, "99", n.time, "불침번", `${n.time} (그날 밤을 지나 새벽)`, "../lists/#night"); }
  for (const r of t.tabs.rides || []) {
    if (has(r.goDriver, name)) put(0, `go${r.row}`, r.goTime || "00:00", "", "갈 때 운전·인도", `${r.name} ${r.go}`, "../lists/#rides");
    if (has(r.backDriver, name)) put(2, `back${r.row}`, r.backTime || "98", "", "올 때 운전·인도", `${r.name} ${r.back}`, "../lists/#rides");
  }
  const table = (head, rows) => `<div class="table-wrap"><table class="find-table"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
  const jobs = (title, list) => (list.length ? `<h3>${title} <span class="muted">${list.length}</span></h3>${table(["마감", "할 일", "상태"], [...list].sort((a, b) => ((a.due || "9") < (b.due || "9") ? -1 : 1)).map((r) => `<tr><td class="nowrap">${r.due ? esc(day(r.due)) : "–"}</td><td><a href="../roles/#row-${r.row}">${esc(r.detail.split("\n")[0])}</a><small>${[r.lead ? "리더" : "팀원", r.team, r.role].filter(Boolean).map(esc).join(" · ")}</small></td><td class="nowrap">${esc(r.status || "–")}</td></tr>`))}` : "");
  const dayHtml = days.map((m, d) => { const list = [...new Set(m.values())].sort((a, b) => (a.start < b.start ? -1 : 1));
    const clock = (x) => (x.start === "99" ? "밤" : x.id.startsWith("role") ? { "00:00": "오전", "12:00": "오후", "18:00": "저녁" }[x.start] : x.start === "98" ? "" : `${x.start}${x.end ? `~${x.end}` : ""}`);
    return list.length ? `<h3>${esc(dayLabel(DATES[d]))} <span class="muted">${list.length}</span></h3>${table(["시간", "맡은 일"], list.map((x) => `<tr><td class="nowrap">${esc(clock(x) || "–")}</td><td><a href="${x.href}">${esc(x.title)}</a><small>${x.what.map(esc).join("<br>")}</small></td></tr>`))}` : ""; }).join("");
  const things = (title, list, href, note) => (list.length ? `<h3>${title} <span class="muted">${list.length}</span></h3>${table(["이름", "내용"], list.map((r) => `<tr><td><a href="${href}">${esc(r.item)}</a>${r.count ? ` <b>${esc(r.count)}</b>` : ""}</td><td>${esc(note(r)) || "–"}</td></tr>`))}` : "");
  const come = (a) => { const on = Object.keys(LABELS).filter((k) => a[k] === "●"); return !Object.values(a).some(Boolean) ? "참석을 아직 답하지 않음" : on.length === Object.keys(LABELS).length ? "모든 시간 참석" : on.length ? `참석: ${slotNames(on)}` : "참석하지 않음"; };
  const answers = staff?.answers || kid?.answers, bed = (t.rooms || []).find((r) => r.names.includes(name));
  const facts = [answers && come(answers), member && `${member.group} ${member.role}`, bed && `숙소 ${room(bed.room)}`].filter(Boolean);
  const body = `${jobs("수련회 전에 할 일", before)}${dayHtml}${jobs("수련회 내내 할 일", always)}${jobs("시간을 정하지 않은 일", later)}
    ${things("준비할 물품", t.tabs.supplies.filter((r) => has(r.owner, name)), "../lists/#supplies", (r) => [r.status, r.program, r.box, r.place].filter(Boolean).join(" · "))}
    ${things("챙길 음향 장비", t.tabs.sound.filter((r) => has(r.owner, name)), "../lists/#sound", (r) => [r.source, [r.now, r.place].filter(Boolean).join(" → "), r.move].filter(Boolean).join(" · "))}`;
  return `<h2>${esc(name)} <span class="muted">${staff ? "선생님" : kid ? `학생${kid.grade ? ` 고${esc(kid.grade)}` : ""}` : "예배 담당"}</span></h2>
    ${facts.length ? `<p class="muted">${facts.map(esc).join(" · ")}</p>` : ""}${kid ? `<p><a class="btn" href="../contacts/">학생 연락처 보기</a></p>` : ""}
    ${body.trim() || `<p class="muted">아직 맡은 일이 없어요.</p>`}`;
}

/* ---------- 프로그램: 모든 내용을 한 표로 ---------- */
function programHtml(t, id) {
  const p = t.programs.find((x) => x.id === id);
  if (!p) return "";
  const d = DATES.indexOf(p.date), service = serviceOf(p.title, d), key = norm(p.title), course = isCourse(p.title);
  const near = (s) => { const x = norm(s); return x.length > 1 && (key.includes(x) || x.includes(key) || (course && isCourse(s)) || (!!service && /집회|예배/.test(s) && norm(service).includes(x))); };
  const plan = t.plan?.[d], who = new Map();
  if (plan) plan.rows.filter((r) => r.id === id || r.extra?.includes(id)).forEach((r) => r.cells.forEach((c, i) => { if (c) who.set(plan.people[i], [...new Set([...(who.get(plan.people[i]) || []), c.split("\n").join(", ")])]); }));
  const jobs = jobsFor(p.title, t.tabs.roles), supplies = t.tabs.supplies.filter((r) => r.program && near(r.program));
  const worship = service ? t.tabs.worship.filter((w) => w.service === service) : [], songs = service ? (t.songs || []).filter((s) => s.place === service && s.type !== "후보") : [];
  const flow = flowOf(p).rows, list = (rows) => `<ul class="find-list">${rows.map((r) => `<li>${r}</li>`).join("")}</ul>`;
  const people = (r) => [r.owner && `리더 ${r.owner}`, r.helpers && `팀원 ${r.helpers}`].filter(Boolean).join(", ") || "담당 없음";
  // 늘 보여 주는 줄은 비어 있어도 '아직 없음'으로 남겨, 무엇이 빠졌는지 보이게 한다
  const rows = [
    ["진행 일시", `${esc(dayLabel(p.date))} ${esc(p.start)}~${esc(p.end)}`, 1], ["상태", esc(stateLabel(p.state)), 1], ["장소", p.place && pre(p.place), 1],
    ["담당자", p.owner ? esc(p.owner) : [...new Set(jobs.flatMap((r) => split(r.owner)))].map(esc).join(", "), 1],
    ["진행하는 분", who.size ? list([...who].map(([n, c]) => `<b>${esc(n)}</b> ${esc(c.join(", "))}`)) : "", 1],
    ["이어진 할 일", jobs.length && list(jobs.map((r) => `<a href="../roles/#row-${r.row}">${esc(r.detail.split("\n")[0])}</a><small>${esc(people(r))}${r.status ? ` · ${esc(r.status)}` : ""}${r.due ? ` · ${esc(day(r.due))}까지` : ""}</small>`)), 0],
    ["예배 담당", worship.length && list(worship.map((w) => `<b>${esc(w.role)}</b> ${esc(w.owner)}`)), !!service],
    ["찬양", songs.length && list(songs.map((s) => `${esc(s.title)}<small>${[s.type, s.key, s.note].filter(Boolean).map(esc).join(" · ")}</small>`)), !!service],
    ["준비물", p.supplies && pre(p.supplies), 1],
    ["준비물품 목록", supplies.length && list(supplies.map((r) => `<b>${esc(r.item)}</b> ${esc(r.count)}<small>담당 ${esc(r.owner || "없음")} · ${esc(r.status || "준비 전")} · 담는 상자 ${esc(r.box || "안 정함")} · 보관·놓을 곳 ${esc(r.place || "안 정함")}</small>`)), 1],
    ["필요한 선생님", p.staff && pre(p.staff), 0], ["말씀", p.verse && pre(p.verse), 0], ["남길 한마디", p.message && pre(p.message), 0], ["컨셉", p.concept && pre(p.concept), 0],
    ["진행 흐름", flow.length && list(flow.map((r) => `${r.time ? `<b>${esc(r.time)}</b> ` : ""}${esc(r.text)}`)), 1],
    ["미리 준비할 일", p.ready && pre(p.ready), 0], ["안전과 배려", p.care && pre(p.care), 0], ["상황이 바뀔 때", p.change && pre(p.change), 0], ["나눔 질문", p.questions && pre(p.questions), 0], ["메모", p.memo && pre(p.memo), 0],
  ].filter((r) => r[1] || r[2]);
  const long = [["진행 방법", p.how], ...(course && t.escape?.length ? [["방탈출 한 장 요약", t.escape.map((x) => `[${x.item}]\n${x.text}`).join("\n\n")]] : [])].filter((x) => x[1]);
  return `<h2>${esc(p.title)}${p.sub ? ` <span class="muted">${esc(p.sub)}</span>` : ""}</h2>
    <div class="table-wrap"><table class="find-table facts-table"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v || empty}</td></tr>`).join("")}</tbody></table></div>
    ${long.map(([k, v]) => `<details><summary>${k}</summary><p class="pre">${esc(v)}</p></details>`).join("")}
    <p class="find-links"><a class="btn" href="../programs/#${encodeURIComponent(p.id)}">세부계획 보고 고치기</a> <a class="btn" href="../plan/">타임스케줄</a></p>`;
}

/* ---------- 검색 칸 ---------- */
let kept = { text: "", pick: null }; // 새 자료로 화면을 다시 그려도 찾던 것을 남긴다

export const searchHtml = () => `<div class="find" role="search">
  <input class="input" id="find-box" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="이름이나 프로그램을 찾아보세요" aria-label="이름이나 프로그램 찾기" role="combobox" aria-expanded="false" aria-controls="find-list" aria-autocomplete="list">
  <ul class="find-menu" id="find-list" role="listbox" aria-label="찾은 이름과 프로그램" hidden></ul><div id="find-out" aria-live="polite"></div></div>`;

export function startSearch(t) {
  const box = document.getElementById("find-box"), menu = document.getElementById("find-list"), out = document.getElementById("find-out"), all = indexOf(t);
  let list = [], on = -1;
  const close = () => { menu.hidden = true; on = -1; box.setAttribute("aria-expanded", "false"); box.removeAttribute("aria-activedescendant"); };
  const mark = () => { [...menu.children].forEach((li, i) => li.setAttribute("aria-selected", i === on)); if (on >= 0) { box.setAttribute("aria-activedescendant", `find-${on}`); menu.children[on].scrollIntoView({ block: "nearest" }); } else box.removeAttribute("aria-activedescendant"); };
  const show = () => {
    const x = kept.pick && all.find((v) => v.type === kept.pick.type && v.key === kept.pick.key);
    out.innerHTML = x ? `<section class="card find-out">${x.type === "person" ? personHtml(t, x.key) : programHtml(t, x.key)}<p style="margin:14px 0 0"><button class="btn" type="button" data-find-clear>검색 닫기</button></p></section>` : "";
  };
  const open = () => {
    list = suggest(all, box.value); on = -1;
    menu.innerHTML = list.length ? list.map((x, i) => `<li role="option" id="find-${i}" data-find="${i}" aria-selected="false"><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></li>`).join("") : `<li class="muted" role="presentation">찾는 이름이나 프로그램이 없어요.</li>`;
    menu.hidden = !box.value.trim(); box.setAttribute("aria-expanded", String(!menu.hidden));
  };
  const pick = (x) => { if (!x) return; kept = { text: x.title, pick: { type: x.type, key: x.key } }; box.value = x.title; close(); show(); box.blur(); };
  const clear = () => { kept = { text: "", pick: null }; box.value = ""; close(); show(); };
  box.value = kept.text; show();
  box.addEventListener("input", () => { if (!box.value.trim()) return clear(); kept.text = box.value; open(); });
  box.addEventListener("focus", () => { if (box.value.trim() && !kept.pick) open(); else box.select(); });
  box.addEventListener("blur", () => setTimeout(close, 150));
  box.addEventListener("keydown", (e) => {
    if (e.isComposing && e.key !== "Escape") return; // 한글을 조합하는 중의 Enter는 글자를 마치는 것이다
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (menu.hidden) open(); if (list.length) { on = (on + (e.key === "ArrowDown" ? 1 : on < 0 ? 0 : -1) + list.length) % list.length; mark(); } }
    else if (e.key === "Enter") { e.preventDefault(); if (menu.hidden) open(); pick(list[Math.max(on, 0)]); }
    else if (e.key === "Escape") { e.preventDefault(); if (menu.hidden) clear(); else close(); }
  });
  menu.addEventListener("pointerdown", (e) => e.preventDefault()); // 누르는 동안 칸이 닫히지 않게 한다
  menu.addEventListener("click", (e) => { const li = e.target.closest("[data-find]"); if (li) pick(list[+li.dataset.find]); });
  out.addEventListener("click", (e) => { if (e.target.closest("[data-find-clear]")) { clear(); box.focus(); } });
}
