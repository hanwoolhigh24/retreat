// 모든 페이지가 함께 쓰는 도구
import { myName, skipped, askName, showWho, showCheck } from "./who.js";
import { keptView, keepView, dropViews } from "./quick.js";
import { savedPass, keepLogin, dropLogin } from "./login.js";

// 비밀번호를 적는 동안 서버와 미리 연결해 둔다
for (const href of ["https://script.google.com", "https://script.googleusercontent.com"]) document.head?.append(Object.assign(document.createElement("link"), { rel: "preconnect", href, crossOrigin: "anonymous" }));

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
 * camp.ready는 새 내용을 확인하면 끝나는 약속이고, 받지 못하면 camp.failed가 true다.
 */
export async function loadCamp(base = ".", { onUpdate, wait } = {}) {
  const res = await fetch(`${base}/data/camp.json`);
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
  const camp = merge(file, old);
  camp.ready = fresh.then(() => {}, () => { camp.failed = true; });
  fresh.then((live) => { if (JSON.stringify(live) !== JSON.stringify(old)) onUpdate?.({ ...merge(file, live), live: true }); }, () => {});
  return camp;
}

let saves = 0; // 이 화면에서 저장한 횟수. 저장 전에 떠난 답으로 화면을 되돌리지 않게 한다
// 기기에 둘 때는 출입증으로 잠근다. 비밀번호로 막 들어온 화면도 다음부터는 출입증으로 열기 때문이다
const secret = (body) => savedPass() || body.password;
let opened = null; // 지금 연 화면 { endpoint, body }
const SAVES = /Save$|^(save|open|staffAdd|alertDone)$/;

async function ask(endpoint, body) {
  let result;
  try {
    // 헤더를 넣지 않아야 사전 요청이 생기지 않는다
    const res = await fetch(endpoint, { method: "POST", body: JSON.stringify(body.password ? { ...body, by: myName() } : body) });
    result = await res.json();
  } catch {
    document.documentElement.classList.add("retry"); // 로그인해 둔 화면을 열지 못했으면 다시 여는 단추를 보여 준다
    throw new Error("연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
  if (!result.ok) {
    if (/다시 로그인/.test(result.error)) dropLogin(); else document.documentElement.classList.add("retry");
    throw new Error(result.error);
  }
  if (result.login) { if (!savedPass(result.login.role)) keepLogin(result.login); delete result.login; } // 쓰던 출입증이 있으면 그대로 쓴다
  return result;
}

/** Apps Script에 요청을 보내고 결과를 받는다. */
export async function callServer(endpoint, body) {
  const result = await ask(endpoint, body);
  if (SAVES.test(body.action)) saved();
  if (!result.who) return result;
  // 이름을 고르면 고칠 수 있는 범위가 달라지므로 한 번 더 받는다
  if (!result.who.name && !skipped() && await askName(result.who)) return callServer(endpoint, body);
  showWho(result.who);
  return result;
}

const lastSave = () => { try { return +localStorage.getItem("camp-saved") || 0; } catch { return 0; } };

// 저장한 뒤에는 보관한 화면이 모두 옛것이 된다. 지우고, 지금 화면과 첫 화면을 미리 받아 둔다.
function saved() {
  const turn = ++saves;
  dropViews();
  try { localStorage.setItem("camp-saved", Date.now()); } catch { /* 저장 공간을 쓸 수 없는 기기 */ }
  if (!opened) return;
  setTimeout(() => {
    if (turn !== saves) return;
    for (const action of new Set([opened.body.action, "teacher"])) {
      ask(opened.endpoint, { ...opened.body, action, quick: "soon" }).then((r) => turn === saves && keepView(action, secret(opened.body), r.who?.name, r), () => {});
    }
  }, 1500);
}

// 적던 것이나 열어 둔 창이 있으면 화면을 바꾸지 않는다
function busy() {
  const leaving = new Event("beforeunload", { cancelable: true });
  dispatchEvent(leaving);
  return leaving.defaultPrevented || !!document.querySelector("dialog[open], main[inert], .picker, main form:not(.lock) .input:focus") || !!document.activeElement?.matches("main input, main textarea, main select");
}

/**
 * 화면을 연다. 보관한 내용이 있으면 바로 돌려주고, 뒤에서 새 내용을 받아 달라졌으면 onFresh로 알려 준다.
 */
export async function openView(endpoint, body, onFresh) {
  opened = { endpoint, body };
  const box = await keptView(body.action, secret(body), myName());
  if (box) {
    const kept = box.view, age = Date.now() - box.at;
    showWho(kept.who);
    if (age > 60000) check(kept, age > 600000); // 방금 확인한 화면은 메뉴를 오갈 때마다 다시 묻지 않는다
    ahead();
    return kept;
  }
  // 방금 저장한 기기에서는 저장 전의 답을 받지 않는다
  const first = await callServer(endpoint, { ...body, quick: true, mine: Date.now() - lastSave() < 600000 });
  if (first.cached) check(first, true); else keepView(body.action, secret(body), first.who?.name, first);
  ahead();
  return first;

  async function check(shown, old) {
    const turn = saves, plain = (v) => JSON.stringify({ ...v, readAt: "", cached: undefined });
    if (old) showCheck("새 내용 확인 중…");
    try {
      const fresh = await ask(endpoint, { ...body, quick: "soon" });
      if (turn !== saves) return showCheck("");
      if (shown.who.name && !fresh.who.name) { dropViews(); location.reload(); return; } // 명단에서 이름이 바뀌었다
      await keepView(body.action, secret(body), fresh.who.name, fresh);
      showWho(fresh.who);
      if (plain(shown) === plain(fresh)) return showCheck("");
      if (busy()) return showCheck("새 내용이 있어요", true);
      showCheck("");
      still(() => onFresh(fresh));
    } catch (e) {
      if (/비밀번호가 맞지 않아요|다시 로그인/.test(e.message)) { dropLogin(); location.reload(); return; }
      showCheck("새 내용을 확인하지 못했어요. 지난 내용이에요", true);
    }
  }
}

// 아직 연 적 없는 화면을 미리 받아 두어 메뉴를 처음 누를 때도 바로 열리게 한다
const MENU = ["teacher", "roles", "lists", "groups", "rooms", "worship"];
function ahead() {
  const { endpoint, body } = opened, turn = saves;
  setTimeout(async () => {
    for (const action of MENU) {
      if (turn !== saves || document.hidden) return;
      if (action === body.action || await keptView(action, secret(body), myName())) continue;
      try { const r = await ask(endpoint, { action, password: secret(body), quick: true }); if (turn !== saves) return; await keepView(action, secret(body), r.who?.name, r, r.cached); } catch { return; }
    }
  }, 300);
}

// 다시 그려도 보던 자리와 펼친 곳을 그대로 둔다
function still(draw) {
  const y = scrollY, name = (d) => d.id || d.querySelector("summary")?.textContent.replace(/[\d\s]+/g, "");
  const open = new Set([...document.querySelectorAll("main details[open]")].map(name));
  draw();
  for (const d of document.querySelectorAll("main details")) if (open.has(name(d))) d.open = true;
  scrollTo({ top: y, behavior: "instant" });
}

// 긴 페이지에서 지금 보고 있는 곳을 메뉴에 표시한다
const nav = document.querySelector(".subnav") || document.querySelector(".nav");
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
if (nav?.querySelector('a[href^="#"]')) addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(markNav); } }, { passive: true });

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
