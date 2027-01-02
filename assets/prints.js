// 출력물 목록. 새 출력물은 이 목록에 한 묶음을 더하면 화면에도 나온다.
import { planView, mergeDay, groupCells, cellKind, rowKind } from "./plan.js";
import { teacherDays, planPage, hasPlan } from "./programs.js";

const join = (...v) => v.filter(Boolean).join(" · ");
const roomName = (r) => (/^\d+$/.test(r) ? `${r}호` : r);
const mark = (v) => v || "–";
const bold = (content) => ({ content, styles: { fontStyle: "bold" } });
const DAYS = [["11일", ["d1am", "d1pm", "d1ev"]], ["12일", ["d2am", "d2pm", "d2ev"]], ["13일", ["d3am"]]];
const SLOTS = [["bus", "버스"], ["d1am", "11일 오전"], ["d1pm", "오후"], ["d1ev", "저녁"], ["d2am", "12일 오전"], ["d2pm", "오후"], ["d2ev", "저녁"], ["d3am", "13일 오전"]];
const by = (rows, key) => rows.reduce((m, r) => m.set(r[key], [...(m.get(r[key]) || []), r]), new Map());
const timeRows = (camp) => Array.from({ length: Math.max(...camp.schedule.map((d) => d.items.length)) }, (_, i) => camp.schedule.flatMap((d) => [d.items[i]?.time || "", d.items[i]?.title || ""]));
const timeHead = (camp) => camp.schedule.flatMap((d) => ["시간", d.label]);

const PAINT = { off: { fillColor: [74, 79, 87], textColor: 255 }, team: { fillColor: [219, 232, 246] }, task: { fillColor: [244, 214, 214] }, "": {} };
/** 하루치 표를 시트와 같은 모양으로. A3는 한 장, A4는 선생님을 반으로 나눠 두 장이다. */
function planPages(whole, size) {
  const parts = size === "a3" || whole.names.length <= 14 ? 1 : 2, per = Math.ceil(whole.names.length / parts);
  return Array.from({ length: parts }, (_, i) => {
    const from = i * per, day = { ...whole, names: whole.names.slice(from, from + per), rows: whole.rows.map((r) => ({ ...r, cells: r.cells.slice(from, from + per) })) };
    const { main, lines } = mergeDay(day), n = day.names.length;
    const left = (r, k) => (main[k] ? [[r.title, r.item.sub, r.state === "제안" && "(미확정)"].filter(Boolean).join("\n"), r.owner, r.place] : null);
    const styled = (v, rows, styles = {}) => ({ content: typeof v === "string" ? v : v.text, rowSpan: rows, styles: { ...styles, ...(v.draft ? { textColor: 140 } : {}) } });
    return { title: `${day.label} 타임스케줄${parts > 1 ? ` (${i + 1}/${parts})` : ""}`, blocks: [{
      small: size === "a3" ? 5.6 : 5.4, fill: 18, onePage: true, widths: [15, 30, 15, 38, 20, ...Array(n).fill(159 / n)],
      head: ["시간", "프로그램", "담당자", "세부 항목", "장소"].map((content) => ({ content, styles: { fillColor: [164, 194, 244], textColor: 27 } }))
        .concat(day.names.map((content) => ({ content, styles: { fillColor: day.groups[content] ? [217, 234, 211] : [244, 204, 204], textColor: 27 } }))),
      head2: [{ content: day.label, colSpan: 5 }, ...groupCells(day).map((g) => ({ content: g.text, colSpan: g.cols }))].map((c) => ({ ...c, styles: { fillColor: [255, 233, 77], textColor: 27 } })),
      body: day.rows.map((r, k) => { const m = left(r, k), kind = rowKind(r); return [
        { content: `${r.time}~${r.end}`, styles: { fontStyle: "bold" } },
        ...(m ? [styled(m[0], main[k], { fontStyle: "bold", ...(kind === "worship" ? { fillColor: [255, 242, 204] } : kind === "staff" ? { textColor: [192, 0, 0] } : {}) }), styled(m[1], main[k])] : []),
        r.detail || "", ...(m ? [styled(m[2], main[k])] : []),
        ...lines[k].map((c) => ({ content: c.text, rowSpan: c.rows, colSpan: c.cols, styles: { ...PAINT[cellKind(c.text)], ...(c.draft ? { textColor: 140 } : {}) } }))]; }) }] };
  });
}

// d: { t: 교사용 자료, camp: 안내 페이지 내용 }. size는 "a4" 또는 "a3"
export const PRINTS = [
  { id: "plan", title: "일자별 타임스케줄", size: "a3", note: "하루가 A3 한 장. 시간대별 프로그램, 담당, 선생님별 역할이에요. A4는 선생님을 두 장으로 나눠요. 흐린 글씨는 아직 정하지 않은 초안이에요", landscape: true,
    build: ({ t, camp, day }, size) => planView(t, teacherDays(t, camp)).filter((x) => x.rows.length && (day === undefined || x.d === day)).flatMap((x) => planPages(x, size)) },
  { id: "overview", title: "수련회 개요", size: "a4", note: "주제, 일시, 장소, 예배별 말씀, 시간표, 연락처를 모은 한두 장",
    build({ t, camp }) {
      const s = (name, role) => t.tabs.worship.find((w) => w.service === name && w.role === role)?.owner || "미정";
      const names = ["첫째날 개회예배", "첫째날 저녁집회", "둘째날 저녁집회", "셋째날 폐회예배"];
      const c = t.counts;
      return [{ blocks: [
        { widths: [30], body: [["주제", join(camp.meta.theme, camp.meta.subtitle)], ["주제 성구", [camp.meta.verse, camp.meta.verseRef].filter(Boolean).join("\n")], ["핵심 메시지", camp.meta.message],
          ["일시", camp.meta.datesLabel], ["장소", [camp.venue.name, join(camp.venue.address, camp.venue.phone)].join("\n")], ["인원", c ? `신청 학생 ${c.total}명 · 선생님 ${c.staff.total}명 중 ${c.staff.answered}명 참석 답함` : ""],
          ["회비", join(camp.fee.amount, `${camp.fee.bank} ${camp.fee.account}`, camp.fee.holder)], ["연락처", camp.contacts.map((x) => `${x.role} ${x.name} ${x.phone}`).join("\n")]].filter((r) => r[1]).map(([k, v]) => [bold(k), v]) },
        { heading: "예배와 말씀", head: ["예배", "제목", "본문", "말씀", "기도", "찬양 인도"], body: camp.verses.map((v, i) => [bold(v.service), v.title, v.ref, s(names[i], "말씀"), s(names[i], "기도"), s(names[i], "찬양리더")]) },
        { heading: "시간표", head: timeHead(camp), widths: [13, 0, 13, 0, 13, 0], body: timeRows(camp) },
      ] }];
    } },
  { id: "schedule", title: "시간표", size: "a3", note: "벽에 붙이는 3일 시간표", landscape: true,
    build: ({ camp }) => [{ blocks: [{ head: timeHead(camp), small: 13, fill: 24, widths: [18, 74, 18, 74, 18, 75], body: timeRows(camp).map((r) => r.map((v, i) => (i % 2 ? v : bold(v)))) }, { text: camp.scheduleNote }] }] },
  { id: "programs", title: "프로그램 세부계획", size: "a4", note: "세부계획이 있는 프로그램을 모두 모은 것. 하나씩은 프로그램 일정 화면에서 받아요",
    build({ t }) { const list = (t.programs || []).filter((p) => p.state !== "뺌" && hasPlan(p)); return list.length ? list.map(planPage) : null; } },
  { id: "groups", title: "조편성", size: "a4", note: "조별 이름, 학년, 성별, 참석, 숙소",
    build({ t }) {
      const list = t.groups?.list || [];
      if (!list.length) return null;
      return [{ blocks: [...by(list, "group")].map(([g, all]) => ({ heading: `${g} (학생 ${all.filter((p) => !/쌤$/.test(p.role)).length}명)${t.groups.places?.[g] ? ` · 조모임 ${t.groups.places[g]}` : ""}`, keep: true, widths: [22, 0, 14, 14, 24, 24, 16, 26],
        head: ["구분", "이름", "학년", "성별", ...DAYS.map((d) => d[0]), "숙소"],
        body: all.map((p) => [p.role, bold(p.name), p.grade && `고${p.grade}`, p.gender, ...DAYS.map(([, keys]) => keys.map((k) => mark(p.answers[k])).join(" ")), p.room ? roomName(p.room) : "미정"]) })).concat({ text: "하루에 오전, 오후, 저녁 순서. ● 참석, × 불참, – 미정" }) }];
    } },
  { id: "rooms", title: "숙소와 장소 배정", size: "a4", note: "방마다 용도와 배정 명단",
    build: ({ t }) => (t.rooms?.length ? [{ blocks: [{ head: ["층", "방", "남/여", "용도", "인원", "명단", "메모"], widths: [12, 30, 13, 24, 14, 0, 30],
      body: t.rooms.map((r) => [r.floor, bold(roomName(r.room)), r.gender, r.purpose, `${r.names.length}${r.capacity ? `/${r.capacity}` : ""}`, r.names.join(", "), r.note]) }] }] : null) },
  { id: "roles", title: "역할분담", size: "a4", note: "팀별 할 일, 리더와 팀원, 시간, 마감일",
    build({ t }) {
      const list = t.tabs.roles.filter((r) => r.status !== "해당없음");
      return list.length ? [{ blocks: [...by(list, "team")].map(([g, rows]) => ({ heading: g, widths: [26, 0, 20, 30, 26, 20], head: ["역할", "할 일", "리더", "팀원", "시간", "마감"],
        body: rows.map((r) => [r.role, r.detail, r.owner || "미정", r.helpers, r.need, r.due?.slice(5).replace("-", "/")]) })) }] : null;
    } },
  { id: "worship", title: "예배 담당과 콘티", size: "a4", note: "예배 네 번의 담당표와 찬양 순서",
    build({ t }) {
      const names = ["첫째날 개회예배", "첫째날 저녁집회", "둘째날 저녁집회", "셋째날 폐회예배"];
      const roles = [...new Set(t.tabs.worship.map((w) => w.role))], songs = (t.songs || []).filter((s) => s.type !== "후보");
      if (!roles.length && !songs.length) return null;
      return [{ blocks: [{ heading: "담당", head: ["순서", ...names], widths: [24], body: roles.map((r) => [bold(r), ...names.map((n) => t.tabs.worship.find((w) => w.service === n && w.role === r)?.owner || "")]) },
        { heading: "찬양", head: ["예배", "구분", "곡", "키", "메모"], widths: [34, 18, 0, 16, 50], body: songs.map((s) => [s.place, s.type, bold(s.title), s.key, s.note]) }].filter((b) => b.body.length) }];
    } },
  { id: "escape", title: "방탈출 한 장 요약", size: "a4", note: "선생님 참고용. 학생에게는 보여 주지 마세요",
    build: ({ t }) => (t.escape?.length ? [{ blocks: [{ small: 11, widths: [36], body: t.escape.map((x) => [bold(x.item), x.text]) }] }] : null) },
  { id: "supplies", title: "준비물품 점검표", size: "a4", note: "분류별 물품과 손으로 표시할 빈칸",
    build: ({ t }) => (t.tabs.supplies.length ? [{ blocks: [...by(t.tabs.supplies, "group")].map(([g, rows]) => ({ heading: g || "기타", widths: [10, 0, 16, 26, 34, 34], head: ["확인", "물품", "개수", "담당", "박스·위치", "비고"],
      body: rows.map((r) => ["", bold(r.item), r.count, r.owner, join(r.box, r.place), r.note]) })) }] : null) },
  { id: "sound", title: "음향 장비 점검표", size: "a4", note: "장비마다 수량, 담당, 이동과 설치 위치",
    build: ({ t }) => (t.tabs.sound.length ? [{ blocks: [{ head: ["확인", "장비", "수량", "준비", "담당", "이동", "비고"], widths: [10, 0, 12, 24, 20, 42, 38],
      body: t.tabs.sound.filter((r) => r.source !== "해당사항 없음").map((r) => ["", bold(r.item), r.count, r.source, r.owner, join([r.now, r.place].filter(Boolean).join(" → "), r.move), r.note]) },
      ...(t.soundCheck?.length ? [{ heading: "사전 점검", head: ["확인", "점검할 것", "메모"], widths: [10, 0, 70], body: t.soundCheck.map((r) => [r.done, r.text, r.memo]) }] : [])] }] : null) },
  { id: "night", title: "불침번", size: "a4", note: "날짜와 시간별 당번",
    build: ({ t }) => (t.tabs.night.length ? [{ blocks: [...by(t.tabs.night, "date")].map(([d, rows]) => ({ heading: d, small: 12, head: ["시간", "담당"], widths: [50, 0], body: rows.map((r) => [bold(r.time), r.owner]) })) }] : null) },
  { id: "rides", title: "이동 명단", size: "a4", note: "갈 때와 올 때 누가 무엇을 타는지. 탑승 확인용 빈칸이 있어요",
    build({ t }) {
      const rows = t.rides || [];
      const side = (k, label) => [...by(rows.filter((r) => r[k]), k)].map(([g, l]) => ({ heading: `${label} · ${g} ${l.length}명`, head: ["탑승", "이름", "출발", "운전·인도", "메모"], widths: [12, 0, 36, 36, 50], body: l.map((r) => ["", bold(r.name), r[`${k}Time`], r[`${k}Driver`], r.memo]) }));
      const pages = [side("go", "갈 때"), side("back", "올 때")].filter((b) => b.length).map((blocks) => ({ blocks }));
      return pages.length ? pages : null;
    } },
  { id: "awards", title: "시상", size: "a4", note: "상, 상품, 인원, 금액, 받는 사람",
    build({ t }) {
      const rows = t.awards || [], n = (v) => +String(v || "").replace(/\D/g, "") || 0;
      return rows.length ? [{ blocks: [{ head: ["전달", "상", "상품", "인원", "한 사람 금액", "합계", "받는 조나 학생", "메모"], widths: [12, 30, 30, 12, 22, 22, 0, 30],
        body: [...rows.map((r) => [r.given, bold(r.item), r.prize, r.count, n(r.price).toLocaleString("ko-KR"), (n(r.count) * n(r.price)).toLocaleString("ko-KR"), r.winner, r.note]),
          ["", bold("합계"), "", "", "", bold(rows.reduce((a, r) => a + n(r.count) * n(r.price), 0).toLocaleString("ko-KR")), "", ""]] }] }] : null;
    } },
  { id: "students", title: "학생 접수 명단", size: "a4", note: "접수대에서 도착을 표시하는 명단",
    build: ({ t }) => (t.people.students.length ? [{ blocks: [{ head: ["도착", "이름", "학년", "성별", ...SLOTS.map((s) => s[1])], widths: [12, 0, 12, 12, ...Array(8).fill(15)],
      body: [...t.people.students].sort((a, b) => a.grade.localeCompare(b.grade) || a.name.localeCompare(b.name, "ko")).map((p) => ["", bold(p.name), p.grade && `고${p.grade}`, p.gender, ...SLOTS.map(([k]) => mark(p.answers[k]))]) }, { text: "● 참석, × 불참, – 미정" }] }] : null) },
  { id: "staff", title: "선생님 참석표", size: "a4", note: "시간대별 참석과 숙박",
    build({ t }) {
      const cols = [...SLOTS.slice(0, 4), ["n1", "숙박"], ...SLOTS.slice(4, 7), ["n2", "숙박"], SLOTS[7]];
      return t.people.staff.length ? [{ blocks: [{ head: ["이름", ...cols.map((c) => c[1])], widths: [26], body: [...t.people.staff.map((p) => [bold(p.name), ...cols.map(([k]) => mark(p.answers[k]))]),
        [bold("참석"), ...cols.map(([k]) => bold(String(t.people.staff.filter((p) => p.answers[k] === "●").length)))]] }, { text: "● 참석, × 불참, – 미정" }] }] : null;
    } },
];
