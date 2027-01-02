// 일자별 타임스케줄: 시간 줄은 프로그램 일정에서, 선생님 칸은 웹에서 정한 것에서 온다. 빈칸은 참석과 담당을 보고 초안을 보여 준다.
import { isBlank, jobsFor, serviceOf } from "./progress.js";

const MEAL = /아침|점심|저녁 \+|식사/;
const WITH_GROUP = /조별|OT|오리엔테이션|코스게임|방탈출|놀이|공방/i;
const clock = (t) => String(t || "").trim().slice(0, 5);
export const slotOf = (n, time) => (n === 2 ? "d3am" : `d${n + 1}${time < "12:00" ? "am" : time < "18:00" ? "pm" : "ev"}`);
const uniq = (list) => [...new Set(list.filter(Boolean))];
export const split = (v) => String(v || "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
const short = (s, n = 24) => { const t = s.split("\n")[0].replace(/^수련회 /, "").replace(/\s*[(:/].*$/, "").trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };
const roomName = (r) => (/^\d+$/.test(r) ? `${r}호` : r);
const plain = (s) => split(s).map((n) => n.replace(/\s*(선생님|전도사님|집사|쌤|T)$/, ""));

/** 그 시간에 그 선생님이 할 일의 초안. 자료로 알 수 없으면 빈칸이다. */
function duty(t, item, n, person) {
  if (isBlank(item.title)) return "";
  const name = person.name, service = serviceOf(item.title, n);
  const group = t.groups?.list.find((g) => g.name === name && /쌤$/.test(g.role))?.group;
  const parts = (s) => uniq(t.tabs.worship.filter((w) => w.service === s && split(w.owner).includes(name)).map((w) => w.role));
  if (service) return parts(service).join(", ") || "함께 예배";
  if (/^교사\s*(모임|기도)/.test(item.title)) return item.title.replace(/\s*\(.*$/, "");
  if (/찬양팀 연습/.test(item.title)) return parts(["첫째날 저녁집회", "둘째날 저녁집회"][n]).some((r) => !["기도", "말씀"].includes(r)) ? "찬양팀 연습" : "";
  if (/취침/.test(item.title)) { const r = (t.rooms || []).find((x) => x.names.includes(name)); return r ? `${roomName(r.room)} 학생과 취침` : ""; }
  if (plain(item.owner).includes(name)) return "진행";
  const jobs = jobsFor(item.title, t.tabs.roles), own = jobs.filter((r) => [...split(r.owner), ...split(r.helpers)].includes(name));
  if (own.length && /방탈출/.test(item.title)) return "진행";
  return uniq([...own.map((r) => short(r.detail)), group && (MEAL.test(item.title) || WITH_GROUP.test(item.title)) ? `${group}와 함께` : ""]).join(", ")
    || (MEAL.test(item.title) ? "식사" : /이동/.test(item.title) ? "함께 이동" : "");
}

function place(t, title, n) {
  const by = (use) => (t.rooms || []).filter((r) => r.purpose === use).map((r) => roomName(r.room)).join(", ");
  if (/접수/.test(title)) return "교회";
  if (serviceOf(title, n) || /OT|오리엔테이션/i.test(title)) return by("집회");
  if (/조별/.test(title)) return by("조모임");
  return MEAL.test(title) || /야식|간식/.test(title) ? by("식사·간식") : "";
}

function ownerOf(t, item, n) {
  if (isBlank(item.title)) return "";
  const service = serviceOf(item.title, n);
  return service ? t.tabs.worship.find((w) => w.service === service && w.role === "말씀")?.owner || "" : uniq(jobsFor(item.title, t.tabs.roles).map((r) => r.owner)).join(", ");
}

export const editKey = (d, time, name) => `${d}|${time}|${name}`;

/**
 * 화면과 출력에 쓰는 세 날의 표. 정한 것을 먼저 쓰고, 빈칸은 초안으로 보여 준다(draft).
 * edits: 화면에서 고쳤지만 아직 저장하지 않은 칸 Map(editKey → { before, text })
 */
export function planView(t, schedule, edits = new Map()) {
  const staff = new Map(t.people.staff.map((p) => [p.name, p]));
  return schedule.map((day, d) => {
    const plan = t.plan?.[d], names = plan?.people || t.people.staff.map((p) => p.name);
    // 프로그램 탭이 없던 때의 일정이면 프로그램마다 한 줄로 보여 준다
    const source = plan?.rows.length ? plan.rows : day.items.map((i, k) => ({ time: clock(i.time), end: clock(day.items[k + 1]?.time) || "", id: i.id || i.time, extra: [], title: i.title, owner: i.owner || "", place: i.place || "", detail: "", cells: [] }));
    const rows = source.map((r) => {
      const item = day.items.find((i) => i.id === r.id) || { ...r }, extra = (r.extra || []).map((id) => day.items.find((i) => i.id === id)).filter(Boolean);
      const pick = (v, w) => ({ text: v || w || "", draft: !v && !!w });
      return { ...r, item, owner: pick(r.owner, ownerOf(t, item, d)), place: pick(r.place, isBlank(r.title) ? "" : place(t, r.title, d)),
        cells: names.map((name, i) => {
          const edit = edits.get(editKey(d, r.time, name)), p = staff.get(name), mark = p?.answers[slotOf(d, r.time)];
          const saved = r.cells[i] || "", text = edit ? edit.text : saved;
          if (!text && mark === "×") return { name, saved, text: "불참", off: true };
          const guess = text || edit || !p ? "" : uniq([...extra, item].map((x) => duty(t, x, d, p)))[0];
          return { name, saved, ...pick(text, guess), changed: !!edit, unknown: !mark, clash: !!text && mark === "×" };
        }) };
    });
    // 그날 내내 오지 않고 적힌 일도 없는 선생님은 뺀다
    const keep = names.map((_, i) => i).filter((i) => rows.some((r) => !r.cells[i].off));
    return { d, label: day.label, made: !!plan?.made, names: keep.map((i) => names[i]), away: names.filter((_, i) => !keep.includes(i)), groups: plan?.groups || {}, rows: rows.map((r) => ({ ...r, cells: keep.map((i) => r.cells[i]) })) };
  });
}

/** 칸의 종류. 시트에 칠하는 Code.gs planColor_와 같은 기준이다. */
export function cellKind(text) {
  if (text === "불참") return "off";
  if (/찬양|방송|싱어|건반|베이스|드럼|일렉|음향|자막|반주/.test(text)) return "team";
  return /진행|접수|세팅|정리|요절|배부|안내|준비|단속|광고|지도|인솔|운전|대표|말씀|^기도$|셀브|총괄|책임|안전|배식/.test(text) ? "task" : "";
}
export const rowKind = (r) => (/집회|예배/.test(r.title) ? "worship" : r.state === "선생님만" ? "staff" : "");

/**
 * 시트처럼 칸을 합친다. 같은 프로그램은 세로로, 이어지는 같은 일은 세로와 가로로 묶는다.
 * 결과: 줄마다 [{ col, rows, cols, ...칸 }]. 합쳐져 가려진 칸은 나오지 않는다. main은 왼쪽 칸이 몇 줄을 차지하는지(0이면 위와 합쳐짐)
 */
export function mergeDay(day) {
  const same = (a, b) => a.text === b.text && a.draft === b.draft && a.changed === b.changed && a.clash === b.clash;
  const main = day.rows.map((r, i) => { if (i && day.rows[i - 1].id === r.id) return 0; let n = 1; while (day.rows[i + n]?.id === r.id) n++; return n; });
  const runs = day.names.map((_, c) => {
    const list = [];
    day.rows.forEach((r, i) => {
      const v = r.cells[c], last = list.at(-1);
      if (v.text && last && same(last.cell, v) && last.at + last.rows === i && (v.off || !main[i])) last.rows++;
      else list.push({ at: i, rows: 1, cell: v });
    });
    return list;
  });
  const gone = new Set(), lines = day.rows.map(() => []);
  runs.forEach((list, c) => list.forEach((run) => {
    if (gone.has(run)) return;
    let cols = 1;
    for (; run.cell.text && runs[c + cols]; cols++) { const o = runs[c + cols].find((x) => x.at === run.at && x.rows === run.rows && same(x.cell, run.cell)); if (!o) break; gone.add(o); }
    lines[run.at].push({ ...run.cell, col: c, rows: run.rows, cols, names: day.names.slice(c, c + cols) });
  }));
  return { main, lines: lines.map((l) => l.sort((a, b) => a.col - b.col)) };
}

/** 이름 줄 아래의 조 표시: [{ text, cols }] */
export function groupCells(day) {
  return day.names.reduce((list, n) => { const g = day.groups[n] || "", last = list.at(-1); if (g && last?.text === g) last.cols++; else list.push({ text: g, cols: 1 }); return list; }, []);
}

/** 빈칸에 넣을 초안: { edits, programs } */
export function draftEdits(view) {
  const edits = view.flatMap((day) => day.rows.flatMap((r) => r.cells.filter((c) => c.draft).map((c) => ({ d: day.d, time: r.time, name: c.name, text: c.text }))));
  const programs = view.flatMap((day) => day.rows.filter((r, i) => day.rows[i - 1]?.id !== r.id && (r.owner.draft || r.place.draft)).map((r) => ({ id: r.id, owner: r.owner.draft ? r.owner.text : "", place: r.place.draft ? r.place.text : "" })));
  return { edits, programs };
}

/** 한 선생님의 하루: 이어지는 같은 일은 한 줄로 묶는다 */
export function personDay(day, name) {
  const at = day.names.indexOf(name);
  if (at < 0) return [];
  return day.rows.reduce((list, r) => {
    const c = r.cells[at], last = list.at(-1);
    if (last && last.id === r.id && last.cell.text === c.text && last.cell.draft === c.draft) last.end = r.end;
    else list.push({ id: r.id, time: r.time, end: r.end, title: r.title, place: r.place, cell: c });
    return list;
  }, []);
}

/** 정한 것만 세고(초안은 빼고), 정할 것을 알려 준다. */
export function checkPlan(t, schedule, view = planView(t, schedule)) {
  const issues = [];
  const add = (kind, n, text, id) => issues.push({ kind, day: schedule[n]?.label.split(" ")[0] || "", text, id });
  const days = view.map((day, n) => {
    const items = schedule[n].items;
    items.forEach((i, k) => { if (isBlank(i.title)) add("일정", n, `${i.time}~${items[k + 1]?.time || "끝"} 프로그램을 정해야 해요`, i.id); else if (i.state === "제안") add("일정", n, `${i.time} ${i.title}은(는) 아직 미확정이에요. 정하면 '확정'으로 바꿔 주세요`, i.id); });
    if (n < schedule.length - 1 && !items.some((i) => /취침/.test(i.title))) add("일정", n, "마지막 일정 뒤에 세면과 취침 시간이 없어요");
    if (!items.some((i) => /교사\s*(모임|기도)/.test(i.title)) && n < schedule.length - 1) add("일정", n, "교사모임 시간이 없어요. 필요 없으면 그대로 두세요");
    const out = { label: day.label, made: true, done: 0, all: 0 };
    day.rows.forEach((r, i) => {
      if (day.rows[i - 1]?.id !== r.id && !isBlank(r.title) && !/^(기상|휴식$|세면)|취침/.test(r.title)) {
        if (!r.owner.text || r.owner.draft) add("담당자", n, `${r.time} ${r.title}`, r.id);
        if ((!r.place.text || r.place.draft) && !/이동/.test(r.title)) add("장소", n, `${r.time} ${r.title}`, r.id);
      }
      for (const c of r.cells) {
        if (c.off) continue;
        if (c.clash) { add("참석과 어긋남", n, `${r.time} ${r.title}: ${c.name} 선생님은 불참인데 "${c.text.split("\n")[0]}"이 적혀 있어요`); continue; }
        out.all++; if (c.text && !c.draft) out.done++; // 오는 시간의 칸만 센다
      }
    });
    return out;
  });
  const waiting = t.people.staff.filter((p) => !Object.values(p.answers).some(Boolean)).map((p) => p.name);
  if (waiting.length) issues.push({ kind: "참석", day: "", text: `아직 답하지 않은 선생님 ${waiting.length}명: ${waiting.join(", ")}` });
  return { days, issues, percent: (d) => (d.all ? Math.floor((d.done / d.all) * 100) : 0) };
}
