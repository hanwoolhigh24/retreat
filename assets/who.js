// 누가 고치는지. 비밀번호를 함께 쓰므로 이름은 기기마다 한 번 고르고, 저장할 때 함께 보낸다.
import { esc } from "./common.js";

const NAME = "camp-me", AGAIN = "camp-me-again", SKIP = "camp-me-skip";
export const ROLE = { admin: "관리자", leader: "리더" };
const get = (box, k) => { try { return box.getItem(k) || ""; } catch { return ""; } };
let again = !!get(sessionStorage, AGAIN); // '이름 바꾸기'를 누르고 다시 연 화면
sessionStorage.removeItem(AGAIN);

export const myName = () => (again ? "" : get(localStorage, NAME));
export const skipped = () => !again && !!get(sessionStorage, SKIP);

const listOf = (v) => String(v || "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
/** 담당 칸에 내 이름이 있는지 */
export const isMine = (who, text) => !!who?.name && listOf(text).includes(who.name);
/** 그 목록을 모두 고칠 수 있는지 */
export const leads = (who, area) => who?.role === "admin" || (who?.role === "leader" && who.areas.includes(area));
/** 프로그램의 세부 내용을 고칠 수 있는지 */
export const ownsProgram = (who, p) => who?.role === "admin" || (who?.role === "leader" && isMine(who, p?.owner));

/** 이름을 고르는 창. 고르면 이름, 보기만 하면 빈 글자를 돌려준다. */
export function askName(who) {
  const box = document.createElement("dialog");
  box.className = "ask";
  box.setAttribute("aria-labelledby", "who-title");
  box.innerHTML = `<h2 id="who-title" tabindex="-1" autofocus>누구신가요?</h2><p class="muted">고친 사람을 남기려고 여쭤봐요. 이 기기에서는 한 번만 고르면 돼요.</p>
    <div class="tags">${who.names.map((n) => `<button type="button" class="tag person" data-name="${esc(n)}">${esc(n)}</button>`).join("")}</div>
    <div class="ask-end one"><button type="button" class="btn" data-name="">고르지 않고 보기만 하기</button></div>`;
  document.body.append(box);
  return new Promise((done) => {
    const end = (name) => {
      again = false;
      try { if (name) localStorage.setItem(NAME, name); else sessionStorage.setItem(SKIP, "1"); } catch { /* 저장 공간이 없으면 다음에 다시 묻는다 */ }
      box.close(); box.remove(); done(name);
    };
    box.addEventListener("click", (e) => { const b = e.target.closest("[data-name]"); if (b) end(b.dataset.name); });
    box.addEventListener("cancel", (e) => { e.preventDefault(); end(""); });
    box.showModal();
  });
}

/** 위쪽 메뉴 아래에 지금 이름과 등급을 보여 준다. */
export function showWho(who) {
  let bar = document.querySelector(".who-bar");
  if (!bar) {
    bar = document.createElement("div");
    bar.className = "who-bar";
    document.querySelector(".topbar")?.after(bar);
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if ("again" in b.dataset) { location.reload(); return; }
      sessionStorage.setItem(AGAIN, "1"); sessionStorage.removeItem(SKIP); location.reload();
    });
  }
  bar.innerHTML = `<span>${who.name && who.name !== ROLE[who.role] ? `<b>${esc(who.name)}</b> · ` : ""}${ROLE[who.role]}${who.name ? "" : " · 보기만 하는 중"}</span><button type="button" class="link">${who.name ? "이름 바꾸기" : "이름 고르기"}</button>`;
}

/** 보관한 내용을 보여 주는 동안의 안내. again이면 새로 보는 단추를 붙인다. */
export function showCheck(text, again) {
  const bar = document.querySelector(".who-bar");
  if (!bar) return;
  bar.querySelector(".who-check")?.remove();
  if (text) bar.insertAdjacentHTML("afterbegin", `<span class="who-check" role="status">${text}${again ? ` <button type="button" class="link" data-again>새로 보기</button>` : ""}</span>`);
}
