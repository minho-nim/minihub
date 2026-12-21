import {useEffect,useState} from 'react';
import {syncEngine} from '../../sync/syncEngine';
export function NoteSyncStatus(){
 const [state,setState]=useState(syncEngine.getStatus());
 useEffect(()=>syncEngine.subscribe(setState),[]);
 const message=state.kind==='off'?'이 기기에 저장해요 · 계정으로 연결하면 기기 간에 맞춰요.':state.kind==='idle'?(state.lastSyncedAt?'기기 간 기록을 맞췄어요.':'기기 간 맞춤을 기다리고 있어요.'):state.kind==='syncing'?'기기 간 기록을 맞추는 중…':state.kind==='offline'?'이 기기에 저장해요 · 온라인이 되면 다른 기기와 맞춰요.':'이 기기 저장과 별개로, 다른 기기와 맞추지 못했어요.';
 // 2026-12-21 '중복 줄이기': 메모마다 같은 안내가 되풀이돼, 맞추는 중·오프라인·실패일 때만 보인다
 if(state.kind==='off'||state.kind==='idle')return null;
 return <div role="status" aria-label="메모 동기화 상태" className="px-3 py-1 text-[11px] text-app-muted flex flex-wrap items-center gap-1"><span>{message}</span>{state.kind==='error'&&<button type="button" className="min-h-8 px-2 rounded text-app-accent-ink hover:bg-app-soft" onClick={()=>void syncEngine.syncNow().catch(()=>{})}>다시 맞추기</button>}</div>;
}
