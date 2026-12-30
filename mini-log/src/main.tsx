import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// 손글씨 글꼴은 앱에 직접 넣는다(외부 글꼴 서버에 요청하지 않음, SIL OFL)
import '@fontsource/caveat/latin-700.css';
import '@fontsource/nanum-pen-script/400.css';
import '../../shared/ui/base.css';
import './app.css';
import App from './App';
import { resumeHub } from './hubSession';
import { UpdateBanner } from './UpdateBanner';
import { applyTheme, cachedTheme } from '../../shared/client/theme';
import { watchErrors } from '../../shared/client/appReport';
import { NotFound, isKnownPath } from './NotFound';

applyTheme(cachedTheme()); // 지난번 테마로 바로 시작(깜빡임 없이), 로그인 정보를 받으면 다시 맞춘다

watchErrors(`${__APP_COMMIT__} ${__APP_BUILT__}`); // O1: 처리되지 않은 화면 오류를 기록

// O3: 모르는 주소는 '없는 화면' 안내(앱은 index.html에서 이미 검색엔진 등록을 막아 둠)
// 체험(데모) 모드: /demo 로 들어오면 예시 데이터로 켠다(예시 파일은 체험할 때만 받는다)
const DEMO_FLAG = 'minilog.demo';
const wantsDemo = location.pathname.replace(/\/+$/, '') === '/demo' || (() => { try { return localStorage.getItem(DEMO_FLAG) === '1'; } catch { return false; } })();
const render = () => {
  const known = isKnownPath(location.pathname);
  createRoot(document.getElementById('root')!).render(<StrictMode>{known ? <><App /><UpdateBanner /></> : <NotFound app="미니로그" />}</StrictMode>);
};
if (wantsDemo) void import('./demo').then(m => { m.demoWanted(); m.installDemo(); render(); });
else void resumeHub().catch(()=>undefined).then(render);
