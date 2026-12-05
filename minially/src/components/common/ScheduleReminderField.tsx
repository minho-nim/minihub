import {useState} from 'react';
import {Bell} from 'lucide-react';
import {notificationSupported} from '../../hooks/useScheduleReminders';

// 일정마다 '몇 분 전 알림'(소유자 결정 2026-11-30, 시안 1A): 드롭다운 대신 한 줄 버튼으로 바로 고른다. 공통 알림 설정은 설정 창에서.
const OPTIONS:[string,string,string][]=[['default','기본','공통 알림 설정 사용'],['off','끄기','이 일정은 알림 끄기'],['0','시작','시작할 때'],['5','5분','5분 전'],['10','10분','10분 전'],['30','30분','30분 전'],['60','1시간','1시간 전']];

/** compact(N3A, 2026-12-04 소유자): 칩 7개 대신 고르기 칸 하나(반복 옆 한 줄) */
export function ScheduleReminderField({value,onChange,allDay,compact=false,defaultMinutes}:{value:number|null|undefined;onChange:(value:number|null|undefined)=>void;allDay:boolean;compact?:boolean;defaultMinutes?:number|null}){
 const [message,setMessage]=useState('');
 const current=value===undefined?'default':value===null?'off':String(value);
 async function change(raw:string){const next=raw==='default'?undefined:raw==='off'?null:Number(raw);onChange(next);setMessage('');if(typeof next!=='number')return;if(!notificationSupported()){setMessage('이 브라우저에서는 알림을 지원하지 않아요.');return;}try{const permission=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;if(permission!=='granted')setMessage('이 기기에서는 알림이 차단돼 있어요. 사이트 설정에서 알림을 허용해 주세요.');}catch{setMessage('알림 권한을 확인하지 못했어요. 기기 설정을 확인해 주세요.');}}
 if(compact)return <div className="space-y-1 min-w-0">
  <label htmlFor="schedule-reminder" className="flex items-center gap-1 text-xs font-semibold"><Bell className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true"/>알림</label>
  <select id="schedule-reminder" aria-label="일정별 알림" value={current} onChange={e=>void change(e.target.value)} className="w-full min-h-10 px-3 text-sm border border-app-line rounded-xl bg-app-canvas">
   {OPTIONS.map(([key,,full])=><option key={key} value={key} disabled={allDay&&key!=='default'&&key!=='off'}>{key==='default'?`기본(${defaultMinutes===undefined?'공통 설정':defaultMinutes===null?'꺼짐':defaultMinutes===0?'시작할 때':defaultMinutes>=60&&defaultMinutes%60===0?`${defaultMinutes/60}시간 전`:`${defaultMinutes}분 전`})`:key==='off'?'끄기':full}</option>)}
  </select>
  {allDay&&<p className="text-xs text-app-muted">시간을 정한 일정만 알림을 받아요.</p>}
  {message&&<p role="status" className="text-xs text-app-muted">{message}</p>}
 </div>;
 return <div className="space-y-1">
  <div className="flex items-center gap-2 min-w-0">
   <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-app-ink"><Bell className="w-3.5 h-3.5" aria-hidden="true"/>알림</span>
   <div role="radiogroup" aria-label="일정별 알림" className="flex min-w-0 overflow-x-auto rounded-lg border border-app-line bg-white [scrollbar-width:none]">
    {OPTIONS.map(([key,short,full],i)=>{const on=current===key;return <button key={key} type="button" role="radio" aria-checked={on} aria-label={full} title={full} disabled={allDay&&key!=='default'&&key!=='off'} onClick={()=>void change(key)}
     className={`shrink-0 px-2 min-h-7 text-xs whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-default ${i?'border-l border-app-line':''} ${on?'bg-app-accent-ink text-white font-bold':'text-app-muted hover:text-app-ink'}`}>{short}</button>;})}
   </div>
  </div>
  <p className="text-xs text-app-muted">{allDay?'시간을 정한 일정만 알림을 받을 수 있어요.':current==='default'?'설정의 공통 알림을 따라요 · 앱이 실행 중일 때 이 기기에서 알려요.':'앱이 실행 중일 때 이 기기에서 알려요.'}</p>
  {message&&<p role="status" className="text-xs text-app-muted">{message}</p>}
 </div>;
}
