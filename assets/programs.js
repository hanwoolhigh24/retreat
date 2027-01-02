// 시트의 '프로그램' 탭을 선생님 화면과 PDF에서 쓰는 모양으로 바꾼다.
import { LABELS, needSlots, needText } from "./slots.js";
import { jobsFor } from "./progress.js";

export const DATES = ["2027-02-11", "2027-02-12", "2027-02-13"];
export const STATES = ["확정", "제안", "선생님만", "뺌"];
/** 시트에는 '제안'으로 저장하고, 화면에는 '미확정'으로 보여 준다 */
export const stateLabel = (s) => (s === "제안" ? "미확정" : s || "");
export const STATE_NOTE = { 확정: "안내 페이지에 이름이 나와요", 제안: "안내 페이지에는 이름 대신 '논의중 (미확정)'으로 나와요", 선생님만: "안내 페이지에는 나오지 않아요", 뺌: "어디에도 나오지 않아요. 언제든 되살릴 수 있어요" };
export const minutes = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const clockOf = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
export const dayLabel = (date) => `${+date.slice(8)}일(${"일월화수목금토"[new Date(`${date}T00:00:00`).getDay()]}) ${["첫째", "둘째", "셋째"][DATES.indexOf(date)]} 날`;

/** 선생님 화면과 액션플랜에 쓰는 일정. 프로그램 탭이 없으면 안내 페이지의 일정을 쓴다. */
export function teacherDays(t, camp) {
  const list = (t.programs || []).filter((p) => p.state !== "뺌");
  return !list.length ? camp.schedule : DATES.map((date) => ({ date, label: dayLabel(date), items: list.filter((p) => p.date === date).map((p) => ({ ...p, time: p.start })) }));
}

/** 진행 흐름: "10분 | 할 일"을 시작 시각부터 이어 계산한다. total은 분의 합계 */
export function flowOf(p) {
  let at = minutes(p.start), total = 0;
  const rows = p.flow.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(\d+)\s*분\s*[|:·]?\s*(.*)$/);
    if (!m) return { time: "", min: "", text: l };
    const from = at; at += +m[1]; total += +m[1];
    return { time: `${clockOf(from)}~${clockOf(at)}`, min: `${+m[1]}분`, text: m[2] };
  });
  return { rows, total };
}

/** 같은 날 시간이 겹치는 프로그램. 선생님만 보는 순서는 다른 순서 사이에 끼우는 것이라 빼고 본다. */
export const overlaps = (p, list) => (["선생님만", "뺌"].includes(p.state) || !p.start || !p.end ? [] : list.filter((x) => x.id !== p.id && x.date === p.date && !["선생님만", "뺌"].includes(x.state) && x.start < p.end && p.start < (x.end || x.start)));

/** 프로그램 시간과 역할분담의 필요 시간대가 어긋난 일: [{ job, need: 맞춘 값 }] */
export function wrongSlots(p, roles) {
  if (p.state === "뺌") return [];
  const d = DATES.indexOf(p.date) + 1, slot = d === 3 ? "d3am" : `d${d}${p.start < "12:00" ? "am" : p.start < "18:00" ? "pm" : "ev"}`;
  return jobsFor(p.title, roles).map((job) => ({ job, slots: needSlots(job.need) })).filter((x) => x.slots?.length && !x.slots.includes(slot))
    .map(({ job, slots }) => ({ job, slot: LABELS[slot], need: needText(slots.length === 1 ? [slot] : [...slots, slot]) }));
}

const PARTS = [["how", "진행 방법"], ["supplies", "준비물"], ["questions", "나눔 질문"], ["care", "안전과 배려"], ["change", "상황이 바뀔 때"], ["ready", "미리 준비할 일"], ["memo", "메모"]];
const FACTS = [["place", "장소"], ["owner", "담당"], ["staff", "필요한 선생님"], ["verse", "이어지는 말씀"], ["message", "남길 한마디"], ["concept", "컨셉"]];
export const facts = (p) => [["시간", `${dayLabel(p.date)} ${p.start}~${p.end}`], ...FACTS.map(([k, l]) => [l, p[k]])].filter((x) => x[1]);
export const parts = (p) => PARTS.map(([k, l]) => [l, p[k]]).filter((x) => x[1]);
export const hasPlan = (p) => !!(p.flow || p.how || p.concept);

/** 세부계획 한 편을 PDF 묶음으로 만든다 */
export function planPage(p) {
  const bold = (content) => ({ content, styles: { fontStyle: "bold" } }), flow = flowOf(p).rows;
  return { title: p.sub ? `${p.title} "${p.sub}"` : p.title, blocks: [
    { widths: [28], body: [["상태", stateLabel(p.state)], ...facts(p)].map(([k, v]) => [bold(k), v]) },
    ...(flow.length ? [{ heading: "진행 흐름", head: ["시각", "길이", "할 일"], widths: [28, 16], body: flow.map((r) => [r.time, r.min, r.text]) }] : []),
    // 글은 줄마다 한 칸으로 나눠, 길어도 다음 장으로 자연스럽게 이어지게 한다
    ...parts(p).map(([l, v]) => ({ heading: l, plain: true, body: v.split("\n").filter((x) => x.trim()).map((x) => [/^\[.*\]$/.test(x) ? bold(x.slice(1, -1)) : x]) })),
  ] };
}
