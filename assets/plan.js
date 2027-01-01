// 액션플랜: 일정, 참석, 예배 담당, 조편성, 역할분담을 모아 초안을 만들고 시트에서 빠진 것을 찾는다.
import { isBlank, jobsFor, serviceOf } from "./progress.js";

const MEAL = /아침|점심|저녁 \+|식사/;
const WITH_GROUP = /조별|OT|오리엔테이션|코스게임|방탈출/i;
const IDLE = /^(불참|휴식)$/;
const clock = (t) => String(t || "").trim().slice(0, 5);
const slotOf = (n, time) => (n === 2 ? "d3am" : `d${n + 1}${time < "12:00" ? "am" : time < "18:00" ? "pm" : "ev"}`);
const uniq = (list) => [...new Set(list.filter(Boolean))];
const split = (v) => String(v || "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
const short = (s, n = 24) => { const t = s.split("\n")[0].replace(/^수련회 /, "").replace(/\s*[(:/].*$/, "").trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };
const roomName = (r) => (/^\d+$/.test(r) ? `${r}호` : r);

/** 일정 한 칸에서 그 선생님이 할 일. 자료로 알 수 없으면 빈칸이다. */
function duty(t, item, n, person) {
  if (person.answers[slotOf(n, item.time)] === "×") return "불참";
  if (isBlank(item.title)) return "";
  const name = person.name, service = serviceOf(item.title, n);
  const group = t.groups?.list.find((g) => g.name === name && /쌤$/.test(g.role))?.group;
  if (service) return uniq(t.tabs.worship.filter((w) => w.service === service && split(w.owner).includes(name)).map((w) => w.role)).join(", ");
  if (/취침/.test(item.title)) { const r = (t.rooms || []).find((x) => x.names.includes(name)); return r ? `${roomName(r.room)} 학생과 취침` : ""; }
  const jobs = jobsFor(item.title, t.tabs.roles).filter((r) => [...split(r.owner), ...split(r.helpers)].includes(name)).map((r) => short(r.detail));
  return uniq([...jobs, group && (MEAL.test(item.title) || WITH_GROUP.test(item.title)) ? `${group}와 함께` : ""]).join(", ");
}

function place(t, title, n) {
  const by = (use) => (t.rooms || []).filter((r) => r.purpose === use).map((r) => roomName(r.room)).join(", ");
  if (/접수/.test(title)) return "교회";
  if (serviceOf(title, n) || /OT|오리엔테이션/i.test(title)) return by("집회");
  if (/조별/.test(title)) return by("조모임");
  return MEAL.test(title) || /야식|간식/.test(title) ? by("식사·간식") : "";
}

/** 날짜별 초안: [[{ time, title, owner, place, cells: { 이름: 할 일 } }]] */
export function draftPlan(t, schedule) {
  return schedule.map((day, n) => day.items.map((item) => {
    const service = serviceOf(item.title, n);
    const owner = isBlank(item.title) ? "" : item.owner ? item.owner : service ? t.tabs.worship.find((w) => w.service === service && w.role === "말씀")?.owner || ""
      : uniq(jobsFor(item.title, t.tabs.roles).map((r) => r.owner)).join(", ");
    const cells = {};
    for (const p of t.people.staff) { const v = duty(t, item, n, p); if (v) cells[p.name] = v; }
    return { time: clock(item.time), title: item.title, owner, place: isBlank(item.title) ? "" : item.place || place(t, item.title, n), cells };
  }));
}

/** 화면과 출력에 쓰는 표. 시트에 적힌 것을 먼저 쓰고, 빈칸은 초안으로 보여 준다(draft). */
export function planView(t, schedule) {
  const drafts = draftPlan(t, schedule);
  return schedule.map((day, n) => {
    const sheet = t.plan?.[n];
    const names = uniq([...(sheet?.people || []), ...t.people.staff.map((p) => p.name)]);
    const mix = (row, d = {}) => {
      const pick = (v, w) => ({ text: v || w || "", draft: !v && !!w });
      return { time: row.time, title: row.title, detail: row.detail || "", owner: pick(row.owner, d.owner), place: pick(row.place, d.place),
        cells: names.map((name) => { const i = sheet ? sheet.people.indexOf(name) : -1; return { name, ...pick(i < 0 ? "" : row.cells[i], d.cells?.[name]) }; }) };
    };
    const rows = sheet ? sheet.rows.map((r) => mix(r, drafts[n].find((d) => d.time === clock(r.time))))
      : drafts[n].map((d) => mix({ time: d.time, title: d.title, cells: [] }, d));
    const missing = sheet ? drafts[n].filter((d) => !sheet.rows.some((r) => clock(r.time) === d.time)).map((d) => mix({ time: d.time, title: d.title, cells: names.map(() => "") }, d)) : [];
    return { label: day.label, made: !!sheet, names, rows: [...rows, ...missing].sort((a, b) => (/^\d\d:/.test(a.time) && /^\d\d:/.test(b.time) ? a.time.localeCompare(b.time) : 0)) };
  });
}

/** 시트에 실제로 적힌 것만 세고, 정할 것을 알려 준다. */
export function checkPlan(t, schedule) {
  const issues = [];
  const add = (kind, n, text) => issues.push({ kind, day: schedule[n]?.label.split(" ")[0] || "", text });
  const answers = new Map(t.people.staff.map((p) => [p.name, p.answers]));
  const days = schedule.map((day, n) => {
    day.items.forEach((i, k) => { if (isBlank(i.title)) add("일정", n, `${i.time}~${day.items[k + 1]?.time || "끝"} 프로그램을 정해야 해요`); else if (i.state === "제안") add("일정", n, `${i.time} ${i.title}은(는) 아직 제안이에요. 정하면 '확정'으로 바꿔 주세요`); });
    if (n < schedule.length - 1 && !day.items.some((i) => /취침/.test(i.title))) add("일정", n, "마지막 일정 뒤에 세면과 취침 시간이 없어요");
    const sheet = t.plan?.[n];
    const out = { label: day.label, made: !!sheet, done: 0, all: 0 };
    if (!sheet) { add("시트", n, `${n + 1}일차 액션플랜 탭이 아직 없어요`); return out; }
    for (const i of day.items) {
      const r = sheet.rows.find((x) => clock(x.time) === clock(i.time));
      if (!r) add("시트", n, `${i.time} ${i.title} 줄이 없어요`);
      else if (r.title.replace(/\s/g, "") !== i.title.replace(/\s/g, "") && !isBlank(i.title) && isBlank(r.title)) add("시트", n, `${i.time}에 정한 프로그램(${i.title})을 시트에도 적어 주세요`);
    }
    if (!sheet.rows.some((r) => /교사\s*(모임|기도)/.test(r.title))) add("일정", n, "교사모임 시간이 없어요. 필요 없으면 그대로 두세요");
    for (const r of sheet.rows) {
      const time = clock(r.time), name = `${time} ${r.title.split("\n")[0]}`;
      if (!r.title) continue;
      if (!isBlank(r.title) && !/^기상|취침/.test(r.title)) {
        if (!r.owner) add("담당자", n, name);
        if (!r.place && !/이동/.test(r.title)) add("장소", n, name);
      }
      if (!/^\d\d:\d\d$/.test(time)) { add("시트", n, `"${r.time}"은 08:00처럼 적어 주세요`); continue; }
      const slot = slotOf(n, time);
      sheet.people.forEach((p, i) => {
        const mark = answers.get(p)?.[slot], v = r.cells[i];
        if (mark !== "×" && v !== "불참") { out.all++; if (v) out.done++; } // 오는 시간의 칸만 센다
        if (v && !IDLE.test(v) && mark === "×") add("참석과 어긋남", n, `${name}: ${p} 선생님은 불참인데 "${v.split("\n")[0]}"이 적혀 있어요`);
        if (v === "불참" && mark === "●") add("참석과 어긋남", n, `${name}: ${p} 선생님은 참석인데 "불참"으로 적혀 있어요`);
      });
    }
    return out;
  });
  const waiting = t.people.staff.filter((p) => !Object.values(p.answers).some(Boolean)).map((p) => p.name);
  if (waiting.length) issues.push({ kind: "참석", day: "", text: `아직 답하지 않은 선생님 ${waiting.length}명: ${waiting.join(", ")}` });
  return { days, issues, percent: (d) => (d.all ? Math.floor((d.done / d.all) * 100) : 0) };
}
