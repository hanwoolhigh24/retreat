// 출력물 목록. 새 출력물은 이 목록에 한 묶음을 더하면 화면에도 나온다.
import { planView } from "./plan.js";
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

// d: { t: 교사용 자료, camp: 안내 페이지 내용 }. size는 "a4" 또는 "a3"
export const PRINTS = [
  { id: "plan", title: "액션플랜", size: "a3", note: "일차별 전체 표. A4는 선생님을 두 장으로 나눠요. * 표시는 아직 시트에 없는 초안이에요.", landscape: true,
    build({ t, camp }, size) {
      const per = size === "a3" ? 30 : 15;
      const show = (v) => (v.draft ? `${v.text}*` : v.text);
      return planView(t, teacherDays(t, camp)).flatMap((day) => {
        const parts = Math.max(1, Math.ceil(day.names.length / per)), n = Math.ceil(day.names.length / parts);
        return Array.from({ length: parts }, (_, i) => ({ title: `액션플랜 ${day.label}${parts > 1 ? ` (${i + 1}/${parts})` : ""}`, blocks: [{
          small: size === "a3" ? 5 : 6, fill: true,
          widths: [10, 34, 18, 18, ...Array(Math.min(n, day.names.length - i * n)).fill(197 / Math.min(n, day.names.length - i * n))],
          head: ["시간", "프로그램", "담당자", "장소", ...day.names.slice(i * n, (i + 1) * n)],
          body: day.rows.map((r) => [r.time, bold([r.title, r.detail].filter(Boolean).join("\n")), show(r.owner), show(r.place),
            ...r.cells.slice(i * n, (i + 1) * n).map((c) => (c.text === "불참" ? { content: "불참", styles: { textColor: 150, fillColor: 240 } } : show(c)))]) }] }));
      });
    } },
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
      return [{ blocks: [...by(list, "group")].map(([g, all]) => ({ heading: `${g} (학생 ${all.filter((p) => !/쌤$/.test(p.role)).length}명)`, keep: true, widths: [22, 0, 14, 14, 24, 24, 16, 26],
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
