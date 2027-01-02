// 교사용 자료를 읽는 화면의 비밀번호 창. #lock, #pw, #error, #logout이 있는 페이지에서 쓴다.
import { openView } from "./common.js";

export function lockPage(endpoint, open) {
  const $ = (id) => document.getElementById(id);
  async function unlock(password) {
    const btn = document.querySelector("#lock button");
    btn.disabled = true; btn.textContent = "불러오는 중…"; $("error").textContent = "";
    try {
      // 뒤에서 새로 받은 내용이 다르면 open을 한 번 더 부른다. 그때 세 번째 값이 true다
      const r = await openView(endpoint, { action: "teacher", password }, (now) => open({ ...now, ...now.content, endpoint }, password, true));
      sessionStorage.setItem(r.canEdit ? "admin-pw" : "teacher-pw", password);
      $("logout").hidden = false;
      open({ ...r, ...r.content, endpoint }, password);
    } catch (e) {
      if (!$("error")) throw e; // 자료는 받았는데 화면을 그리다 난 오류
      $("error").textContent = e.message; btn.disabled = false; btn.textContent = "열기";
    }
  }
  $("lock").addEventListener("submit", (e) => { e.preventDefault(); unlock($("pw").value); });
  $("logout").addEventListener("click", (e) => { e.preventDefault(); sessionStorage.removeItem("admin-pw"); sessionStorage.removeItem("teacher-pw"); location.reload(); });
  const saved = sessionStorage.getItem("admin-pw") || sessionStorage.getItem("teacher-pw");
  if (saved) unlock(saved);
}
