// 한 번 로그인하면 3개월 동안 쓰는 출입증. 비밀번호는 기기에 남기지 않는다.
import { dropViews } from "./quick.js";

const KEY = "camp-login", $ = (id) => document.getElementById(id);

/** 남아 있는 출입증. role이 "admin"이면 관리자로 로그인했을 때만 돌려준다. */
export function savedPass(role) {
  try {
    const x = JSON.parse(localStorage.getItem(KEY));
    return x && x.until > Date.now() && (!role || x.role === role) ? x.pass : "";
  } catch { return ""; }
}

export function keepLogin(x) {
  const before = savedPass();
  try { localStorage.setItem(KEY, JSON.stringify(x)); } catch { return; /* 저장 공간이 없으면 다음에 다시 로그인한다 */ }
  if (before) dropViews(); // 다른 등급으로 다시 로그인했다
  if ($("logout")) $("logout").hidden = false;
  if (x.role === "admin") document.querySelectorAll("[data-admin]").forEach((e) => (e.hidden = false));
}

export function dropLogin() {
  try { localStorage.removeItem(KEY); } catch { /* 저장 공간을 쓸 수 없는 기기 */ }
  dropViews();
  document.documentElement.classList.remove("in");
}

/** 로그아웃 단추. leave가 false를 돌려주면 그만둔다. */
export function onLogout(leave) {
  $("logout")?.addEventListener("click", (e) => {
    e.preventDefault();
    if (leave?.() === false) return;
    dropLogin();
    location.reload();
  });
}
