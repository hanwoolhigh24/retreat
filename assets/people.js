// 이름을 눌러 고르는 칸. 담당 칸에는 쉼표로 이은 이름이 들어가고, 명단에 없는 이름은 직접 적을 수 있다.
import { esc } from "./common.js";

export const listOf = (v) => String(v || "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
export const toggleName = (v, name) => { const list = listOf(v); return (list.includes(name) ? list.filter((n) => n !== name) : [...list, name]).join(", "); };

/** 담당을 고르는 단추. slots는 그 일을 하는 시간대이고, 모두 불참이면 고를 수 없다. 이미 고른 이름은 뺄 수 있게 둔다. */
export function namePicker(staff, value, slots) {
  const chosen = listOf(value);
  return staff.map((p) => {
    const off = slots.filter((k) => p.answers[k] === "×").length, on = chosen.includes(p.name);
    const note = off === slots.length && off ? "불참" : off ? "일부 불참" : slots.some((k) => !p.answers[k]) ? "미정" : "";
    return `<button type="button" class="tag person" data-owner="${esc(p.name)}" aria-pressed="${on}" ${note === "불참" && !on ? "disabled" : ""}>${esc(p.name)}${note ? ` <small>${note}</small>` : ""}</button>`;
  }).join("");
}
