// 한 번 연 화면을 이 기기에 암호화해 두었다가, 다음에 열 때 바로 보여 준다.
// 비밀번호로만 풀 수 있고, 비밀번호가 바뀌었거나 14일이 지나면 지운다.
const HEAD = "camp-view:", SALT = "camp-view-salt", KEEP = 14 * 86400000;
const b64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const able = () => !!globalThis.crypto?.subtle;

let made = {}; // 비밀번호 → 열쇠
function keyOf(password) {
  return (made[password] ||= (async () => {
    let salt = localStorage.getItem(SALT);
    if (!salt) localStorage.setItem(SALT, salt = b64(crypto.getRandomValues(new Uint8Array(16))));
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: bytes(salt), iterations: 200000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  })());
}

/** 보관한 화면. 없거나, 비밀번호나 이름이 다르면 null */
export async function keptView(action, password, name) {
  try {
    const box = JSON.parse(localStorage.getItem(HEAD + action));
    if (!able() || !name || !box || box.name !== name) return null;
    if (Date.now() - box.at > KEEP) { localStorage.removeItem(HEAD + action); return null; }
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(box.iv) }, await keyOf(password), bytes(box.data));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch { return null; }
}

export async function keepView(action, password, name, view) {
  try {
    if (!able() || !name) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyOf(password), new TextEncoder().encode(JSON.stringify(view))));
    localStorage.setItem(HEAD + action, JSON.stringify({ name, at: Date.now(), iv: b64(iv), data: b64(data) }));
  } catch { /* 저장 공간이 없으면 다음에도 서버에서 받는다 */ }
}

export function dropViews() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(HEAD)) localStorage.removeItem(k); } catch { /* 저장 공간을 쓸 수 없는 기기 */ }
}
