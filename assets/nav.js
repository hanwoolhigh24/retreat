// 선생님용 화면이 모두 함께 쓰는 위쪽 메뉴. 메뉴를 바꾸려면 여기만 고친다.
// 화면이 그려지기 전에 나오도록 <header class="topbar site"> 안에서 바로 실행한다.
(() => {
  const GROUPS = [
    ["", [["teacher", "한눈에"]]],
    ["일정", [["plan", "타임스케줄"], ["programs", "프로그램"], ["worship", "예배·콘티"]]],
    ["사람", [["roles", "담당 지정"], ["groups", "조편성"], ["rooms", "방 배정"], ["attend", "참석"], ["contacts", "연락처"]]],
    ["준비", [["lists", "준비 목록"], ["print", "출력물"]]],
    ["관리자", [["students", "신청 관리"], ["admin", "페이지 수정"], ["history", "수정 기록"]]],
  ];
  const ADMIN = ["students", "admin", "history"], ROLE = { admin: "관리자", leader: "리더" };
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const login = () => { try { const x = JSON.parse(read("camp-login")); return x?.until > Date.now() ? x : null; } catch { return null; } };
  const safe = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const header = document.currentScript.parentElement, html = document.documentElement, mine = login(), name = read("camp-me") || "";
  const here = location.pathname.split("/").filter((x) => x && x !== "index.html").pop();
  const link = ([path, label]) => `<a href="../${path}/" ${path === here ? 'aria-current="page"' : ""}>${label}</a>`;
  const showAdmin = mine?.role === "admin" || ADMIN.includes(here), admin = GROUPS.at(-1);
  // 로그인이 남아 있으면 비밀번호 칸을 보여 주지 않고 바로 연다. 관리자 화면은 관리자로 로그인했을 때만
  if (mine && (mine.role === "admin" || !ADMIN.includes(here))) html.classList.add("in");
  header.insertAdjacentHTML("afterbegin", `<div class="topbar-inner"><a class="brand" href="../teacher/">고등부 27' 겨울수련회</a>
    <nav class="nav" aria-label="전체 메뉴">${GROUPS.slice(0, -1).flatMap((g) => g[1]).map(link).join("")}<span data-admin ${showAdmin ? "" : "hidden"}>${admin[1].map(link).join("")}</span></nav>
    <button class="menu-open" type="button" data-menu aria-haspopup="dialog"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M1 3h14M1 8h14M1 13h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>전체</button>
    <button class="me" id="me" type="button" data-menu aria-haspopup="dialog" ${mine ? "" : "hidden"}>${mine ? safe(name && name !== ROLE[mine.role] ? `${name} · ${ROLE[mine.role]}` : ROLE[mine.role]) : ""}</button></div>
    <dialog class="menu-sheet" id="menu-sheet" aria-label="전체 메뉴"><div class="menu-head"><b>전체 메뉴</b><button type="button" class="btn" data-menu-close>닫기</button></div>
      ${GROUPS.map(([title, list]) => `<div class="menu-group" ${title === "관리자" ? `data-admin ${showAdmin ? "" : "hidden"}` : ""}>${title ? `<h2>${title}</h2>` : ""}<div>${list.map(link).join("")}</div></div>`).join("")}
      <div class="menu-me"><a href="../">학생 안내 페이지</a><button type="button" data-rename ${mine ? "" : "hidden"}>이름 바꾸기</button><a href="#" id="logout" ${mine ? "" : "hidden"}>로그아웃</a></div></dialog>`);
  const nav = header.querySelector(".nav"), on = nav.querySelector("[aria-current]"), sheet = header.querySelector("dialog");
  if (on) nav.scrollLeft = on.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + on.offsetWidth / 2;
  header.addEventListener("click", (e) => {
    if (e.target.closest("[data-menu]")) sheet.showModal();
    else if (e.target === sheet || e.target.closest("[data-menu-close]")) sheet.close();
    else if (e.target.closest("[data-rename]")) { sessionStorage.setItem("camp-me-again", "1"); sessionStorage.removeItem("camp-me-skip"); location.reload(); }
  });
  // 연결이 안 되어 열지 못했을 때의 단추는 비밀번호를 묻지 않고 다시 연다
  addEventListener("click", (e) => { if (html.classList.contains("in") && e.target.closest("#lock button")) { e.preventDefault(); location.reload(); } }, true);
  if (here !== "attend") addEventListener("DOMContentLoaded", () => document.querySelector("#lock button")?.insertAdjacentHTML("afterend", `<p class="muted lock-note">한 번 들어오면 이 기기에서는 3개월 동안 다시 묻지 않아요.</p>`));
})();
