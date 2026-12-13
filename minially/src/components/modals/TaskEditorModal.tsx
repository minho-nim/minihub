import React,{useEffect,useRef,useState} from 'react';
import {X,Plus} from 'lucide-react';
import type {Task,CategoryItem} from '../../types';
import {DatePicker} from '../common/DatePicker';
import {useScheduleDialog} from '../../hooks/useScheduleDialog';
import {useDiscardGuard} from '../../hooks/useDiscardGuard';
import {DiscardPrompt} from '../common/DiscardPrompt';
interface Props {isOpen:boolean;initialTask?:Partial<Task>|null;categories?:CategoryItem[];onClose:()=>void;onSave:(task:Task)=>Promise<void>|void}
const field='w-full min-w-0 min-h-10 mt-1 px-3 py-2 rounded-lg border border-app-line bg-app-canvas text-base text-app-ink';
export function TaskEditorModal({isOpen,initialTask,categories=[],onClose,onSave}:Props){
 const root=useRef<HTMLDivElement>(null),first=useRef<HTMLInputElement>(null),saving=useRef(false);
 const [draft,setDraft]=useState<Partial<Task>>({}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const baseline=useRef('');
 useEffect(()=>{if(!isOpen)return;const next={...initialTask,checklist:initialTask?.checklist?.map(item=>({...item}))||[]};setDraft(next);baseline.current=JSON.stringify(next);setError('');requestAnimationFrame(()=>first.current?.focus());},[isOpen,initialTask?.id]);
 const guard=useDiscardGuard(JSON.stringify(draft)!==baseline.current,busy);
 const close=()=>{if(guard.confirming){guard.cancel();return false;}return guard.request(onClose);};
 useScheduleDialog(isOpen,false,root,close,close);
 if(!isOpen)return null;
 const update=(patch:Partial<Task>)=>setDraft(value=>({...value,...patch}));
 async function save(event:React.FormEvent){event.preventDefault();if(saving.current||!draft.title?.trim())return;saving.current=true;setBusy(true);setError('');try{await onSave({...initialTask,...draft,id:initialTask?.id||crypto.randomUUID(),title:draft.title.trim(),status:draft.status||'todo',priority:draft.priority||'medium',dueDate:draft.dueDate||undefined,memo:draft.memo?.trim(),checklist:draft.checklist?.filter(item=>item.text.trim()).map(item=>({...item,text:item.text.trim()}))});onClose();}catch(e){setError(e instanceof Error?e.message:'할 일을 저장하지 못했습니다. 다시 시도해 주세요.');}finally{saving.current=false;setBusy(false);}}
 return <div ref={root} role="dialog" aria-modal="true" aria-label="할 일 수정" className="app-modal fixed inset-x-0 top-0 h-[var(--modal-height,100dvh)] z-[60] flex items-center justify-center p-3 bg-[rgba(52,40,35,0.30)]" onClick={e=>{if(e.target===e.currentTarget)close();}}><section className="w-full max-w-lg max-h-[calc(var(--modal-height,100dvh)-24px)] flex flex-col overflow-hidden rounded-2xl border border-app-line bg-white shadow-xl">
  <header className="flex shrink-0 items-center justify-between px-4 py-2 border-b border-app-line"><h2 className="text-sm font-bold">할 일 수정</h2><button type="button" onClick={close} disabled={busy} aria-label="할 일 수정 닫기" className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-app-soft"><X size={18}/></button></header>
  {guard.confirming&&<DiscardPrompt onContinue={guard.cancel} onDiscard={guard.discard}/>}
  <form onSubmit={event=>void save(event)} className="overflow-y-auto overscroll-contain min-h-0 p-4 space-y-3"><fieldset disabled={busy} className="min-w-0 space-y-3">
   <label className="block text-xs">제목<input ref={first} aria-label="할 일 제목" value={draft.title||''} maxLength={500} required onChange={e=>update({title:e.target.value})} className={field}/></label>
   <DatePicker label="할 일 날짜" value={draft.dueDate||''} onChange={dueDate=>update({dueDate})}/>
   <div className="grid grid-cols-2 gap-2"><label className="text-xs">일정 카테고리<select aria-label="할 일 카테고리" className={field} value={draft.categoryId||''} onChange={e=>update({categoryId:e.target.value||undefined})}><option value="">미분류</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className="text-xs">우선순위<select aria-label="할 일 우선순위" className={field} value={draft.priority||'medium'} onChange={e=>update({priority:e.target.value as Task['priority']})}><option value="low">낮음</option><option value="medium">보통</option><option value="high">높음</option></select></label></div>
   <label className="block text-xs">상태<select aria-label="할 일 상태" value={draft.status||'todo'} onChange={e=>update({status:e.target.value as Task['status']})} className={field}><option value="todo">할 일</option><option value="doing">진행 중</option><option value="done">완료</option></select></label>
   <label className="block text-xs">메모<textarea aria-label="할 일 메모" rows={3} className={field} value={draft.memo||''} onChange={e=>update({memo:e.target.value})}/></label>
   <div><div className="flex items-center justify-between text-xs"><span>체크리스트</span><button type="button" disabled={(draft.checklist?.length||0)>=100} className="min-h-9 px-2 rounded-lg text-app-accent-ink inline-flex items-center gap-1 hover:bg-app-soft" onClick={()=>update({checklist:[...draft.checklist||[],{id:crypto.randomUUID(),text:'',done:false}]})}><Plus size={14}/>항목 추가</button></div>{draft.checklist?.map((item,index)=><div key={item.id} className="flex gap-2 items-center mt-2"><input type="checkbox" aria-label={`체크리스트 ${index+1} 완료`} checked={item.done} onChange={e=>update({checklist:draft.checklist?.map(c=>c.id===item.id?{...c,done:e.target.checked}:c)})}/><input aria-label={`체크리스트 ${index+1}`} maxLength={500} className={field+' !mt-0'} value={item.text} onChange={e=>update({checklist:draft.checklist?.map(c=>c.id===item.id?{...c,text:e.target.value}:c)})}/><button type="button" aria-label={`체크리스트 ${index+1} 삭제`} className="w-10 min-h-10 shrink-0 flex items-center justify-center" onClick={()=>update({checklist:draft.checklist?.filter(c=>c.id!==item.id)})}><X size={16}/></button></div>)}</div>
  </fieldset>{error&&<p role="alert" className="text-xs text-red-600">{error}</p>}<div className="flex justify-end gap-2"><button type="button" onClick={close} disabled={busy} className="min-h-10 px-3 rounded-lg hover:bg-app-soft text-sm">취소</button><button type="submit" disabled={busy||!draft.title?.trim()} className="min-h-10 px-4 rounded-lg text-sm font-semibold bg-app-accent-ink text-white disabled:opacity-50">{busy?'저장 중…':'할 일 저장'}</button></div></form>
 </section></div>;
}
