// 담당마다 필요한 시간과 선생님 참석을 견준다. 이름과 뜻은 Code.gs의 NEED_LABELS, missing_과 같아야 한다.
export const LABELS = { d1am: "11일 오전", d1pm: "11일 오후", d1ev: "11일 저녁", d2am: "12일 오전", d2pm: "12일 오후", d2ev: "12일 저녁", d3am: "13일 오전" };
export const ALL = "전체", BEFORE = "사전 준비";
const KEYS = Object.keys(LABELS);
const plain = (s) => String(s || "").replace(/\s/g, "");

/** 글자 → 시간 목록. 사전 준비는 빈 목록, 아직 정하지 않았으면 null */
export function needSlots(text) {
  const s = plain(text);
  if (s === plain(BEFORE)) return [];
  if (s === ALL) return KEYS;
  const list = KEYS.filter((k) => s.includes(plain(LABELS[k])));
  return list.length ? list : null;
}
export const needText = (slots) => (!slots ? "" : !slots.length ? BEFORE : slots.length === KEYS.length ? ALL : KEYS.filter((k) => slots.includes(k)).map((k) => LABELS[k]).join(", "));
export const names = (slots) => slots.map((k) => LABELS[k]).join(", ");

/** 리더는 필요한 시간 가운데 하나라도 빠지면, 팀원은 모두 빠지면 맡을 수 없다. */
export function missing(person, slots, leader) {
  const of = (mark) => (slots || []).filter((k) => person?.slots[k] === mark);
  const off = of("×");
  return { off, unknown: of(""), blocked: off.length > 0 && (leader || off.length === slots.length) };
}
