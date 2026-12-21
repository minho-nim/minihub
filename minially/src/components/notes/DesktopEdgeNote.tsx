import {useEffect,useState,type ReactNode} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,Lock,LockOpen,X,FileText} from 'lucide-react';
import type {DesktopState} from '../../desktop';
import {getAllNotes} from '../../db/indexedDB';
export function DesktopEdgeNote({children}:{children:ReactNode}){
 const api=window.miniallyDesktop!,[state,setState]=useState<DesktopState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;const off=api.onState(setState);void api.getState().then(s=>{if(active)setState(s);}).catch(()=>setError('메모 창 정보를 불러오지 못했습니다.'));return()=>{active=false;off();};},[]);
 useEffect(()=>{let lastInput=0;const remember=()=>{lastInput=Date.now();};document.addEventListener('input',remember,true);const off=api.onPrepareClose(async reason=>reason!=='auto-hide'||Date.now()-lastInput>1500);return()=>{off();document.removeEventListener('input',remember,true);};},[]);
 const edge=state?.edge,expanded=edge?.expanded!==false,[title,setTitle]=useState('');
 // 2026-12-21 여러 개를 붙이면 접힌 탭이 모두 '메모'라 구별이 안 돼, 메모 제목 앞 글자를 탭에 보여 준다.
 useEffect(()=>{if(expanded||!edge?.noteId)return;let active=true;const load=()=>void getAllNotes().then(list=>{if(active)setTitle(list.find(n=>n.id===edge.noteId)?.title.trim()??'');}).catch(()=>{});load();const off=api.onRefresh(load);return()=>{active=false;off();};},[expanded,edge?.noteId]);
 const tabLabel=title?(title.slice(0,4)):'메모';
 async function action(run:()=>Promise<unknown>){if(busy)return;setBusy(true);setError('');try{await run();}catch(e){setError(e instanceof Error?e.message:'동작을 완료하지 못했습니다.');}finally{setBusy(false);}}
 const button='min-w-9 min-h-9 px-2 rounded-lg hover:bg-app-soft inline-flex items-center justify-center text-app-accent-ink disabled:opacity-50';
 return <div className="edge-note-shell" data-expanded={expanded} data-side={edge?.side??'right'}>
  {!expanded&&<button type="button" className="edge-note-tab" aria-label="가장자리 메모 펼치기" title={title?`${title} 펼치기`:'메모 펼치기'} onClick={()=>void action(()=>api.edgeExpand())}><FileText size={16} aria-hidden/><span>{tabLabel}</span></button>}
  <div className="edge-note-expanded" hidden={!expanded}>
   <header className="edge-note-header"><span className="font-semibold text-xs flex-1 min-w-0 truncate">가장자리 메모{edge?.count&&edge.count>1?` · ${edge.count}개`:''}</span><button disabled={busy||!edge} className={button} aria-label={edge?.side==='left'?'오른쪽 가장자리에 붙이기':'왼쪽 가장자리에 붙이기'} title="반대쪽에 붙이기" onClick={()=>void action(()=>api.edgeUpdate({side:edge?.side==='left'?'right':'left'}))}>{edge?.side==='left'?<ArrowRight size={16}/>:<ArrowLeft size={16}/>}</button><button disabled={busy||!edge} className={button+(edge?.pinned?' bg-app-soft':'')} aria-label="펼친 상태 고정" aria-pressed={!!edge?.pinned} title="켜면 마우스를 옮겨도 숨기지 않아요" onClick={()=>void action(()=>api.edgeUpdate({pinned:!edge?.pinned}))}>{/* 2026-12-21 소유자 '여러번 같은 표시?': 핀은 메모 고정에만, 펼친 상태 고정은 자물쇠 */}{edge?.pinned?<Lock size={16} className="text-app-accent-ink"/>:<LockOpen size={16}/>}</button><button disabled={busy||!edge} className={button} aria-label="전체 창에서 메모 열기" title="미니어리에서 열기" onClick={()=>void action(()=>api.openNote(edge!.noteId))}><ArrowUpRight size={16}/></button><button disabled={busy} className={button} aria-label="가장자리 붙이기 해제" title="붙이기 해제 · 메모는 유지돼요" onClick={()=>void action(()=>api.edgeDetach())}><X size={16}/></button></header>
   <p className="px-3 py-1 text-[11px] text-app-muted">{edge?.pinned?'펼친 상태로 고정했어요.':'마우스를 옮기면 자동으로 숨겨져요.'}</p>
   {error&&<p role="alert" className="px-3 py-2 text-xs text-red-600">{error}</p>}
   <div className="edge-note-content">{children}</div>
  </div>
 </div>;
}
