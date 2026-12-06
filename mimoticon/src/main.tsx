import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../shared/ui/base.css';
import './app.css';
import App from './App';
import { applyTheme, cachedTheme } from '../../shared/client/theme';
import { NotFound, isKnownPath } from './NotFound';

applyTheme(cachedTheme()); // 지난번 테마로 바로 시작(깜빡임 없이), 로그인 정보를 받으면 다시 맞춘다

const known = isKnownPath(location.pathname);
createRoot(document.getElementById('root')!).render(<StrictMode>{known ? <App /> : <NotFound app="미모티콘" />}</StrictMode>);
