import { api, APP_LINKS } from '../../shared/client/api';

const stopped='minilog.signedOut';
const back='minilog.returnHash';
export function rememberLogout(out:boolean){
  try{ if(out) localStorage.setItem(stopped,'1'); else localStorage.removeItem(stopped); }catch{ /* 저장 제한 */ }
}
export async function beginHub(manual=false){
  const {challenge}=await api<{challenge:string}>('/api/hub-session',{body:{action:'start'}});
  if(!/^[a-f0-9]{64}$/.test(challenge)) throw Error('미니허브 연결 오류');
  try{sessionStorage.setItem(back,location.search+location.hash);}catch{ /* 기본 화면으로 복귀 */ }
  location.replace(APP_LINKS.hub+(manual?'/#minilog-login/':'/#minilog/')+challenge);
}

// 한 번의 최상위 이동으로 허브의 로그인 상태를 확인한다. 미로그인 응답은 다시 허브로 보내지 않는다.
let checked = false;
export async function resumeHub(){
  if(location.origin!==APP_LINKS.minilog || location.pathname!=='/' || window.top!==window.self) return;
  const callback=/^#hub-log\/(none|[a-f0-9]{64})$/.exec(location.hash);
  if(callback){
    checked = true;
    let target='';
    try{target=sessionStorage.getItem(back)||'';sessionStorage.removeItem(back);}catch{ /* 저장 제한 */ }
    history.replaceState(null,'','/'+(/^[?#]/.test(target)?target:''));
    if(callback[1]!=='none'){
      await api('/api/hub-session',{body:{action:'finish',code:callback[1]}});
      rememberLogout(false);
    }
    return;
  }
}

// 앱에서 이미 조회한 세션이 없을 때에만 확인한다.
export async function tryHub() {
  if (checked || location.origin !== APP_LINKS.minilog || location.pathname !== '/' || window.top !== window.self) return false;
  checked = true;
  try {
    if (localStorage.getItem(stopped) || localStorage.getItem('minilog.demo') === '1') return false;
    await beginHub();
    return true;
  } catch { return false; }
}
