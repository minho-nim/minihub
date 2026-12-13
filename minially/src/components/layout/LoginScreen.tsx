import React from 'react';
import { SyncPanel } from '../common/SyncPanel';
import { startDemo } from '../../sync/demoMode';

// 로그인 화면(아이디·얼굴·지문·코드). 로그인 전에는 앱을 쓸 수 없다. 로그인하면 코드가 이 기기에 저장되어 다음부터 자동 로그인.
export const LoginScreen: React.FC = () => (
  <div className="app-modal min-h-dvh bg-app-canvas flex items-center justify-center p-4">
    <div className="w-full max-w-sm space-y-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="w-14 h-14" />
        <h1 className="text-xl font-bold text-app-ink">미니어리</h1>
        <p className="text-xs text-app-muted">아이디나 받은 코드로 로그인하세요.</p>
      </div>
      <p className="text-xs text-app-muted text-center">처음이라면 아래 체험하기로 사용해 보세요. 아이디와 연결 코드는 기존에 연결한 기기의 설정에서 확인할 수 있어요.</p>
      <div className="bg-white rounded-2xl shadow-xl border border-app-line p-4" role="dialog" aria-label="연결 코드 입력">
        <SyncPanel variant="login" />
      </div>
      {/* 웹에서만: 로그인 전 기기라 지울 내 데이터가 없다. 설치형 앱에서는 보이지 않는다. */}
      {!window.miniallyDesktop && <div className="text-center space-y-1">
        <button type="button" onClick={() => void startDemo()}
          className="w-full min-h-11 py-2.5 text-sm font-bold rounded-xl border border-app-outline bg-white text-app-ink hover:bg-app-soft cursor-pointer">
          코드 없이 체험하기
        </button>
        <p className="text-xs text-app-muted">예시 데이터로 열려요. 체험 기록은 이 기기에만 저장되고 서버에는 올라가지 않아요.</p>
      </div>}
    </div>
  </div>
);

/** 로그인 없이 열어야 하는 개발용 시험에서만 쓰는 우회(운영 빌드에서는 무시). */
export function devSkipLogin() {
  if (!import.meta.env.DEV) return false;
  try { return localStorage.getItem('minially-sync-skip') === '1'; } catch { return false; }
}
