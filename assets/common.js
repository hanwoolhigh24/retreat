// 모든 페이지가 함께 쓰는 도구
import { myName, skipped, askName, showWho } from "./who.js";

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const pending = (v, fallback = "미정") =>
  v && !/미정|예정/.test(v) ? esc(v) : `<span class="pending">${esc(v || fallback)}</span>`;

const CACHE = "camp-live";
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE)) || {}; } catch { return {}; } };

// 파일에 적힌 기본 내용 위에, 관리자가 페이지에서 고친 내용을 덮는다.
function merge(base, live) {
  const camp = { ...base, live: false };
  for (const [key, value] of Object.entries(live.content || {})) {
    const isObject = value && typeof value === "object" && !Array.isArray(value);
    camp[key] = isObject ? { ...base[key], ...value } : value;
  }
  camp.leaders = live.leaders || {};
  if (typeof live.open === "boolean") camp.register = { ...base.register, open: live.open };
  return camp;
}

/**
 * 수련회 정보를 불러온다.
 * onUpdate를 주면 지난 내용을 먼저 돌려주고, 새 내용이 오면 onUpdate로 알려 준다.
 * wait를 주면 최신 내용을 받은 뒤에 돌려준다. 받지 못하면 camp.live가 false다.
 */
export async function loadCamp(base = ".", { onUpdate, wait } = {}) {
  const res = await fetch(`${base}/data/camp.json`, { cache: "no-cache" });
  if (!res.ok) throw new Error("수련회 정보를 불러오지 못했어요.");
  const file = await res.json();
  if (file.meta?.accent) document.documentElement.style.setProperty("--accent", file.meta.accent);
  if (!file.register.endpoint) return merge(file, {});

  const old = readCache();
  const fresh = fetch(file.register.endpoint).then((r) => r.json()).then((live) => {
    if (!live.ok) throw new Error();
    try { localStorage.setItem(CACHE, JSON.stringify(live)); } catch { /* 저장 공간이 없으면 다음에 다시 받는다 */ }
    return live;
  });
  if (wait) return fresh.then((live) => ({ ...merge(file, live), live: true }), () => merge(file, old));
  fresh.then((live) => { if (JSON.stringify(live) !== JSON.stringify(old)) onUpdate?.({ ...merge(file, live), live: true }); }, () => {});
  return merge(file, old);
}

/** Apps Script에 요청을 보내고 결과를 받는다. 헤더를 넣지 않아야 사전 요청이 생기지 않는다. */
export async function callServer(endpoint, body) {
  let result;
  try {
    const res = await fetch(endpoint, { method: "POST", body: JSON.stringify(body.password ? { ...body, by: myName() } : body) });
    result = await res.json();
  } catch {
    throw new Error("연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
  if (!result.ok) throw new Error(result.error);
  if (!result.who) return result;
  // 이름을 고르면 고칠 수 있는 범위가 달라지므로 한 번 더 받는다
  if (!result.who.name && !skipped() && await askName(result.who)) return callServer(endpoint, body);
  showWho(result.who);
  return result;
}

// 긴 페이지에서 지금 보고 있는 곳을 메뉴에 표시한다
const nav = document.querySelector(".nav");
let ticking = false;
function markNav() {
  ticking = false;
  let now = null;
  for (const a of nav.querySelectorAll('a[href^="#"]')) {
    const el = a.hash.length > 1 && document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (el && el.getClientRects().length && el.getBoundingClientRect().top < 120) now = a;
  }
  const old = nav.querySelector("[aria-current]");
  if (old === now) return;
  old?.removeAttribute("aria-current");
  if (!now) return;
  now.setAttribute("aria-current", "true");
  nav.scrollLeft = now.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + now.offsetWidth / 2;
}
if (nav) addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(markNav); } }, { passive: true });

export function telLink(phone) {
  return `tel:${String(phone).replace(/[^0-9+]/g, "")}`;
}

export async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const old = button.textContent;
    button.textContent = "복사됨";
    setTimeout(() => (button.textContent = old), 1500);
  } catch {
    prompt("아래 내용을 복사하세요", text);
  }
}

export function daysUntil(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr + "T00:00:00");
  return Math.round((d - today) / 86400000);
}
