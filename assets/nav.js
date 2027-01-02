// 선생님용 화면이 모두 함께 쓰는 위쪽 메뉴. 메뉴를 바꾸려면 여기만 고친다.
// 화면이 그려지기 전에 나오도록 <header class="topbar site"> 안에서 바로 실행한다.
(() => {
  const MENU = [["teacher", "한눈에"], ["plan", "타임스케줄"], ["programs", "프로그램"], ["roles", "담당 지정"], ["lists", "준비 목록"], ["groups", "조편성"], ["rooms", "방 배정"], ["worship", "예배·콘티"], ["attend", "참석"], ["print", "출력물"]];
  const ADMIN = [["admin", "페이지 수정"], ["history", "수정 기록"]];
  const header = document.currentScript.parentElement, here = location.pathname.split("/").filter((x) => x && x !== "index.html").pop();
  const login = () => { try { const x = JSON.parse(localStorage.getItem("camp-login")); return x?.until > Date.now() ? x : null; } catch { return null; } };
  const link = ([path, label]) => `<a href="../${path}/" ${path === here ? 'aria-current="page"' : ""}>${label}</a>`;
  const html = document.documentElement, mine = login();
  // 로그인이 남아 있으면 비밀번호 칸을 보여 주지 않고 바로 연다. 관리자 화면은 관리자로 로그인했을 때만
  if (mine && (mine.role === "admin" || !ADMIN.some(([p]) => p === here))) html.classList.add("in");
  header.insertAdjacentHTML("afterbegin", `<div class="topbar-inner"><a class="brand" href="../">고등부 수련회</a>
    <nav class="nav" aria-label="전체 메뉴">${MENU.map(link).join("")}<span id="admin-menu" ${mine?.role === "admin" || ADMIN.some(([p]) => p === here) ? "" : "hidden"}>${ADMIN.map(link).join("")}</span></nav>
    <a class="logout" href="#" id="logout" ${mine ? "" : "hidden"}>로그아웃</a></div>`);
  const nav = header.querySelector(".nav"), on = nav.querySelector("[aria-current]");
  if (on) nav.scrollLeft = on.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + on.offsetWidth / 2;
  // 연결이 안 되어 열지 못했을 때의 단추는 비밀번호를 묻지 않고 다시 연다
  addEventListener("click", (e) => { if (html.classList.contains("in") && e.target.closest("#lock button")) { e.preventDefault(); location.reload(); } }, true);
})();
