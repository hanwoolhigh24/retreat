// 이삭의 집 층별 배치도. 진새골에서 받은 배치도(camps/2027-winter/assets/isaac-house-rooms.jpg)를 옮긴 것이다.
// 방 이름은 시트 방배정 탭의 A열과 같아야 한다. 자리는 [시작 줄, 시작 칸, 끝 줄, 끝 칸]이고 한 층은 9칸이다.
import { esc } from "./common.js";

const PLAN = {
  "1층": {
    rows: "48px 48px 48px 72px",
    places: { 107: [1, 1, 3, 2], 106: [1, 2, 3, 3], 105: [1, 3, 3, 4], 104: [1, 4, 3, 5], 창고: [1, 5, 2, 7], 탕비실: [2, 5, 3, 7],
      103: [1, 8, 2, 10], 102: [2, 8, 3, 10], 101: [3, 8, 4, 10], 대세미나실: [3, 1, 5, 6], "소세미나실(1층)": [4, 8, 5, 10] },
    fixed: [["계단", 1, 7, 3, 8], ["", 3, 6, 4, 8], ["현관", 4, 6, 5, 8]],
  },
  "2층": {
    rows: "68px 44px 68px",
    places: { 206: [1, 3, 2, 4], 207: [1, 4, 2, 5], 208: [1, 5, 2, 6], 209: [1, 9, 2, 10], 210: [2, 9, 3, 10], 201: [3, 9, 4, 10],
      205: [3, 1, 4, 2], 204: [3, 2, 4, 3], 203: [3, 3, 4, 4], 202: [3, 4, 4, 5], "소세미나실(2층)": [3, 5, 4, 9] },
    fixed: [["여 샤워실<br>화장실", 1, 1, 2, 3], ["남 샤워실<br>화장실", 1, 6, 2, 8], ["계단", 1, 8, 2, 9], ["복도", 2, 1, 3, 9]],
  },
  "3층": {
    rows: "34px 64px 34px",
    places: { 다락방: [2, 1, 3, 9] },
    fixed: [["이불보관함", 1, 1, 2, 8], ["화장실", 1, 8, 2, 9], ["계단", 1, 9, 3, 10], ["이불보관함", 3, 1, 4, 9], ["", 3, 9, 4, 10]],
  },
};
export const FLOOR_NAMES = Object.keys(PLAN);
const NO_SLEEP = ["탕비실", "창고"];
export const canSleep = (room) => !NO_SLEEP.includes(room);
export const USES = ["학생 숙소", "교사 숙소", "교역자 숙소", "강사 숙소", "집회", "조모임", "기도실", "식사·간식", "본부", "짐·장비 보관", "사용 안 함"];

export const headcount = (r) => `${r.names.length}${r.capacity ? `/${r.capacity}` : ""}명`;
const at = (a) => `style="grid-area:${a.join("/")}"`;

/** 한 층의 배치도. picked는 고른 방 이름이다. */
export function planHtml(floor, rooms, picked) {
  const plan = PLAN[floor];
  if (!plan) return "";
  const place = ([name, area]) => {
    const r = rooms.find((x) => x.room === name);
    const label = name.replace(/\(.*\)/, "");
    if (!r) return `<div class="fp-fixed" ${at(area)}>${esc(label)}</div>`;
    const people = r.names.length || r.capacity ? headcount(r) : "";
    const wide = area[3] - area[1] > 1;
    const spoken = [name, r.gender && `${r.gender}자`, r.purpose, people].filter(Boolean).join(", ");
    return `<button type="button" class="fp-room ${r.gender === "남" ? "m" : r.gender === "여" ? "f" : ""}" ${at(area)} data-place="${esc(name)}" aria-pressed="${name === picked}" aria-label="${esc(spoken)}">
      <b>${esc(label)}</b>${people ? `<span>${people.replace("명", wide ? "명" : "")}</span>` : ""}${wide && r.purpose ? `<span>${esc(r.purpose)}</span>` : !wide && r.purpose ? `<i aria-hidden="true"></i>` : ""}</button>`;
  };
  return `<div class="fp" style="grid-template-rows:${plan.rows}">${Object.entries(plan.places).map(place).join("")}
    ${plan.fixed.map(([label, ...area]) => `<div class="fp-fixed ${label ? "" : "open"}" ${at(area)}>${label}</div>`).join("")}</div>`;
}

export const LEGEND = `<p class="fp-legend"><span class="m">남</span><span class="f">여</span><span>미정·공용</span><span class="dot">용도 있음</span></p>`;
