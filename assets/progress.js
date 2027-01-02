// 준비 타임라인의 상태와 프로그램별 준비를 지금 있는 자료로 계산한다. 화면과 떨어져 있어 따로 시험할 수 있다.
import { answered } from "./questions.js";

/** 타임라인 한 줄이 무엇을 보고 상태를 정할지. 페이지 수정 화면의 고르기에도 쓴다. */
export const AUTO = [
  ["", "직접 표시"], ["pastor1", "교역자 1차 질문"], ["pastor2", "교역자 2차 질문"], ["staff", "선생님 참석 답"],
  ["signup", "안내 페이지와 학생 신청"], ["program", "일정의 논의중 칸"], ["banner", "현수막 문구 답"],
  ["songs", "찬양 콘티"], ["worship", "예배 담당과 콘티"], ["rooms", "방 배정"],
];

const SERVICES = { open: "첫째날 개회예배", d1ev: "첫째날 저녁집회", d2ev: "둘째날 저녁집회", close: "셋째날 폐회예배" };
const KEYS = Object.keys(SERVICES);
const ROLES = [["기도", "기도"], ["말씀", "설교"], ["찬양리더", "찬양 인도"]];
export const isBlank = (title) => /준비\s*중|논의\s*중|미정/.test(title);
const level = (n, all) => (all && n >= all ? "done" : n ? "doing" : "todo");

const owner = (d, key, role) => d.worship.some((w) => w.service === SERVICES[key] && w.role === role);
const hasSongs = (d, key) => d.songs.some((s) => s.place === SERVICES[key] && s.type !== "후보");

const CHECK = {
  pastor(d, step) {
    const list = d.quiz.groups.filter((g) => g.title.startsWith(step)).flatMap((g) => g.questions).filter((q) => q.id !== "etc");
    const left = list.filter((q) => !answered(d.pastor[q.id]));
    return [level(list.length - left.length, list.length), `질문 ${list.length}개 중 ${list.length - left.length}개 답함${left.length && left.length < list.length ? ` · 남은 것: ${left.map((q) => q.short).join(", ")}` : ""}`];
  },
  pastor1: (d) => CHECK.pastor(d, "1차"),
  pastor2: (d) => CHECK.pastor(d, "2차"),
  staff: (d) => { const s = d.counts?.staff; return s ? [level(s.answered, s.total), `선생님 ${s.total}명 중 ${s.answered}명 답함`] : ["todo", ""]; },
  // 보냈는지는 알 수 없으므로 '완료'는 사람이 직접 표시한다
  signup: (d) => ["doing", [answered(d.pastor.letter) && "교역자 인사말 받음", d.open ? `신청 받는 중, 학생 ${d.counts?.total || 0}명` : "안내 페이지와 신청서는 준비됨, 신청은 아직 닫혀 있음"].filter(Boolean).join(" · ")],
  program(d) {
    const left = d.schedule.flatMap((day) => day.items.filter((i) => isBlank(i.title)).map((i) => `${day.label.split(" ")[0]} ${i.time}`));
    return [left.length ? "todo" : "doing", left.length ? `비어 있는 시간 ${left.length}칸: ${left.join(", ")}` : "일정의 빈칸은 모두 정함"];
  },
  banner: (d) => (answered(d.pastor.banner) ? ["doing", "현수막 문구 답을 받음"] : ["todo", "교역자의 현수막 문구 답을 기다리는 중"]),
  songs(d) {
    const theme = d.songs.some((s) => s.place === "주제 찬양"), n = KEYS.filter((k) => hasSongs(d, k)).length;
    return [theme || n ? level(n || 1, 4) : "todo", `주제 찬양 ${theme ? "정함" : "미정"} · 콘티 예배 4번 중 ${n}번`];
  },
  worship(d) {
    const n = [...ROLES.map(([r, label]) => [label, KEYS.filter((k) => owner(d, k, r)).length]), ["콘티", KEYS.filter((k) => hasSongs(d, k)).length]];
    return [level(n.reduce((a, x) => a + x[1], 0), n.length * 4), n.map(([l, x]) => `${l} ${x}/4`).join(" · ")];
  },
  rooms(d) {
    const n = d.rooms.reduce((a, r) => a + r.names.length, 0), g = d.groups?.list.length || 0;
    return [n || g ? "doing" : "todo", n || g ? `조편성 ${g}명 · 방 배정 ${n}명` : "방 배정 전. 조편성은 학생과 선생님이 확정된 뒤"];
  },
};

/** 타임라인 한 줄의 상태와 요약. 사람이 '완료'로 표시했으면 그것을 따른다. */
export function taskState(x, d) {
  const [auto, note] = CHECK[x.auto] ? CHECK[x.auto](d) : ["todo", ""];
  const rank = ["todo", "doing", "done"];
  const status = rank[Math.max(rank.indexOf(auto), rank.indexOf(x.status))];
  return { status, note: [x.memo, note].filter(Boolean).join(" · ") };
}

// 일정의 이름 → 역할분담에서 이어지는 할 일. 위에서부터 처음 맞는 것을 쓴다.
const LINKS = [
  [/접수/, (r) => r.role === "수련회 당일 접수"],
  [/이동|귀가|출발/, (r) => r.role === "차량이동" && !/보험/.test(r.detail)],
  [/OT|오리엔테이션/i, (r) => /오리엔테이션/.test(r.detail)],
  [/조별\s*모임/, (r) => /조별 (첫 )?모임/.test(r.detail)],
  [/방탈출(?!.*집합)/, (r) => /코스게임|방탈출/.test(r.detail)], // 2027 겨울: 시트의 '코스게임' 두 줄은 11일 방탈출을 뜻한다
  [/야식|간식/, (r) => r.role === "간식"],
  [/아침|점심|저녁 \+|식사/, (r) => r.role === "식사"],
  [/하이파이브|큐티/, (r) => /큐티/.test(r.role)],
  [/취침/, (r) => /취침/.test(r.detail)],
];

/** 일정 이름에 이어진 역할분담의 할 일 */
export function jobsFor(title, roles) {
  const link = LINKS.find(([re]) => re.test(title));
  return link ? roles.filter((r) => r.status !== "해당없음" && link[1](r)) : [];
}

/** 예배나 집회면 그 예배의 이름, 아니면 빈칸. n은 몇째 날인지(0부터) */
export const serviceOf = (title, n) => (!/예배|집회/.test(title) ? "" : SERVICES[/개회/.test(title) ? "open" : /폐회/.test(title) ? "close" : n === 0 ? "d1ev" : "d2ev"]);

/** 날짜별 프로그램과 준비 상태: [{ label, items: [{ time, title, status, note, due }] }] */
export function programs(d) {
  const dueOf = (auto) => d.timeline.find((t) => t.auto === auto)?.due || "";
  return (d.days || d.schedule).map((day, n) => ({ label: day.label, items: day.items.filter((i) => !/^(기상|휴식$|세면\/샤워$)/.test(i.title) && i.state !== "선생님만").map((i) => {
    const row = (status, note, due = "") => ({ id: i.id, time: i.time, title: i.title, status, note, due });
    if (isBlank(i.title)) return row("todo", "무엇을 할지 아직 정하지 않았어요", dueOf("program"));
    if (i.state === "제안") return row("todo", "아직 미확정이에요. 정하면 '확정'으로 바꿔요", dueOf("program"));
    if (/예배|집회/.test(i.title)) {
      const key = /개회/.test(i.title) ? "open" : /폐회/.test(i.title) ? "close" : n === 0 ? "d1ev" : "d2ev";
      const parts = [...ROLES.map(([r, l]) => [l, owner(d, key, r)]), ["콘티", hasSongs(d, key)]];
      const left = parts.filter((p) => !p[1]).map((p) => p[0]), ok = parts.filter((p) => p[1]).map((p) => p[0]);
      return row(level(ok.length, 4), [ok.length && `정함: ${ok.join(", ")}`, left.length && `남음: ${left.join(", ")}`].filter(Boolean).join(" · "), dueOf("worship"));
    }
    const lead = /방탈출/.test(i.title) && d.escape?.find((x) => x.item === "리더");
    if (lead) return row("doing", `리더 ${lead.text.split("\n")[0]} · 내용은 아래 방탈출 한 장 요약`);
    const jobs = jobsFor(i.title, d.roles);
    if (!jobs.length) return i.owner ? row("doing", `담당 ${i.owner}`) : row("todo", "역할분담에 이어진 할 일이 없어요");
    const led = jobs.filter((r) => r.owner);
    const names = [...new Set(led.map((r) => r.owner))].join(", ");
    return row(led.length ? "doing" : "todo", `할 일 ${jobs.length}개 중 리더 정함 ${led.length}개${names ? ` (${names})` : ""}`, jobs.map((r) => r.due).filter((x) => /^\d{4}-\d\d-\d\d$/.test(x)).sort()[0]);
  }) }));
}
