import {resolveNoteDefaults} from '../../utils/noteFormatting';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Check,Plus,List,X,Pin} from 'lucide-react';
import {getAllNotes,getNoteFolders,getAppSettings,initializeDatabase,saveNote} from '../../db/indexedDB';
import type {Note,NoteFolder} from '../../types';
import {syncEngine} from '../../sync/syncEngine';
import {isDemo} from '../../sync/demoMode';
import {LoginScreen} from '../layout/LoginScreen';
import {recommendNoteFolders,noteTitle} from '../../utils/notes';
const blank=():Note=>{const now=Date.now();return{id:crypto.randomUUID(),title:'',body:'',folderId:'',tags:[],pinned:false,createdAt:now,updatedAt:now};};
// 2026-12-21 소유자 '빠른 메모도 메모 목록을 볼 수 있게, 이전 메모 열 수 있게': 서식·표·사진이 없는 메모는 빠른 메모에서 바로 고치고, 있는 메모는 읽기만 하고 미니어리에서 고치게 한다(서식이 사라지지 않게)
const plainRuns=(runs:object[])=>runs.every(run=>Object.entries(run).every(([key,value])=>key==='text'||value===undefined));
export function quickEditable(note:Note):Note|null{
 if(note.richBody&&!plainRuns(note.richBody))return null;
 if(note.richDocument&&!note.richDocument.every(block=>block.type==='paragraph'&&(!block.align||block.align==='left')&&!block.list&&!block.indent&&!block.lineHeight&&plainRuns(block.runs)))return null;
 const copy={...note};delete copy.richBody;delete copy.richDocument;return copy;
}
const shortDate=(time:number)=>{const d=new Date(time),now=new Date();return d.toDateString()===now.toDateString()?`${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`:`${d.getMonth()+1}/${d.getDate()}`;};
export function DesktopQuickNote(){
 const [draft,setDraft]=useState(blank),[folders,setFolders]=useState<NoteFolder[]>([]),[notes,setNotes]=useState<Note[]>([]),[ready,setReady]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[connected,setConnected]=useState(syncEngine.connected||isDemo()),[sync,setSync]=useState(syncEngine.getStatus());
 const [defaults,setDefaults]=useState(()=>resolveNoteDefaults(undefined)),[locked,setLocked]=useState(false),[listOpen,setListOpen]=useState(false),[query,setQuery]=useState('');
 const busyRef=useRef(false);
 // 2026-12-18 소유자 "글씨 하나마다 저장됨이 계속 왔다갔다": 짧은 저장·동기화는 문구를 바꾸지 않고, 오래 걸릴 때만 '저장 중…'·'동기화 중…'을 보인다
 const slowSave=useRef<number|undefined>(undefined),[slowSync,setSlowSync]=useState(false),[saving,setSaving]=useState(false);
 useEffect(()=>{if(sync.kind!=='syncing'){setSlowSync(false);return;}const timer=window.setTimeout(()=>setSlowSync(true),1500);return()=>window.clearTimeout(timer);},[sync.kind]);
 useEffect(()=>()=>window.clearTimeout(slowSave.current),[]);
 const current=useRef(draft),pending=useRef(Promise.resolve()),saved=useRef<number|undefined>(undefined),revision=useRef(0),dirty=useRef(false),input=useRef<HTMLTextAreaElement>(null),sessionCode=useRef(syncEngine.code);
 useEffect(()=>{
  const reload=async()=>{const code=syncEngine.code;if(code!==sessionCode.current){setConnected(false);sessionCode.current=code;++revision.current;await pending.current.catch(()=>{});pending.current=Promise.resolve();const next=blank();current.current=next;setDraft(next);saved.current=undefined;dirty.current=false;setSaving(false);setStatus('');setError('');}const [f,n,settings]=await Promise.all([getNoteFolders(),getAllNotes(),getAppSettings()]);setDefaults(resolveNoteDefaults(settings.noteDefaults));setFolders(f);setNotes(n);setConnected(syncEngine.connected||isDemo());const open=n.find(note=>note.id===current.current.id);if(open&&!dirty.current&&saved.current!==undefined&&open.updatedAt>saved.current&&!open.deletedAt)load(open);};
  const first=new URLSearchParams(window.location.search).get('note');
  void initializeDatabase().then(reload).then(()=>{setReady(true);if(first)void pick(first);}).catch(()=>setError('메모를 불러오지 못했습니다. 다시 열어 주세요.'));
  syncEngine.setRemoteChangeHandler(reload);syncEngine.start();const unsubscribe=syncEngine.subscribe(setSync),refresh=window.miniallyDesktop!.onRefresh(()=>{void reload().catch(()=>setError('분류를 불러오지 못했습니다.'));}),focus=window.miniallyDesktop!.onQuickFocus(id=>{if(typeof id==='string'&&id)void pick(id);else input.current?.focus();});
  const flush=(event:Event)=>{(event as CustomEvent<{waits:Promise<unknown>[]}>) .detail.waits.push(pending.current.then(()=>{if(dirty.current)throw new Error('메모 저장을 확인해 주세요.');}));};
  window.addEventListener('minially:flush',flush);return()=>{unsubscribe();refresh();focus();window.removeEventListener('minially:flush',flush);};
 },[]);
 async function update(patch:Partial<Note>){
  const next={...current.current,...patch,defaultStyle:current.current.defaultStyle??resolveNoteDefaults(defaults),updatedAt:Math.max(Date.now(),current.current.updatedAt+1)};current.current=next;setDraft(next);dirty.current=true;setError('');setSaving(true);setStatus(s=>s==='저장 실패'?'저장 중…':s);const version=++revision.current,owner=sessionCode.current;window.clearTimeout(slowSave.current);slowSave.current=window.setTimeout(()=>{if(revision.current===version&&dirty.current)setStatus('저장 중…');},800);
  const task=pending.current.catch(()=>{}).then(async()=>{if(owner!==sessionCode.current||owner!==syncEngine.code)throw new Error('연결 코드가 변경되었습니다.');await saveNote(next,saved.current);if(owner!==sessionCode.current||owner!==syncEngine.code)return;saved.current=next.updatedAt;setNotes(list=>[next,...list.filter(item=>item.id!==next.id)]);window.miniallyDesktop!.notifySaved();syncEngine.schedule();});pending.current=task;
  try{await task;if(revision.current===version){window.clearTimeout(slowSave.current);dirty.current=false;setSaving(false);setStatus('저장됨');}}catch(e){if(revision.current===version){window.clearTimeout(slowSave.current);setSaving(false);setStatus('저장 실패');setError(e instanceof Error?e.message:'저장하지 못했습니다.');}}
 }
 function load(note:Note){const editable=quickEditable(note);current.current=editable??note;setDraft(editable??note);setLocked(!editable);saved.current=note.updatedAt;setStatus('');setError('');}
 async function pick(id:string){
  if(busyRef.current)return;busyRef.current=true;setBusy(true);setError('');
  try{await pending.current.catch(()=>{});if(dirty.current)throw new Error('저장하지 못한 메모가 있습니다. 다시 저장한 뒤 열어 주세요.');const note=(await getAllNotes()).find(item=>item.id===id&&!item.deletedAt);if(!note)throw new Error('메모를 찾지 못했습니다. 목록에서 다시 골라 주세요.');load(note);setListOpen(false);requestAnimationFrame(()=>input.current?.focus());}
  catch(e){setError(e instanceof Error?e.message:'메모를 열지 못했습니다.');}finally{busyRef.current=false;setBusy(false);}
 }
 async function action(kind:'new'|'open'|'close'){
  if(busy||busyRef.current)return;busyRef.current=true;setBusy(true);setError('');try{await pending.current;if(dirty.current)throw new Error('저장하지 못한 메모가 있습니다. 다시 저장해 주세요.');if(kind==='new'){const next=blank();current.current=next;setDraft(next);setLocked(false);setListOpen(false);saved.current=undefined;setStatus('');requestAnimationFrame(()=>input.current?.focus());}else if(kind==='open'){if(saved.current)await window.miniallyDesktop!.openNote(current.current.id);else await window.miniallyDesktop!.showMain();await window.miniallyDesktop!.hideQuick();}else await window.miniallyDesktop!.hideQuick();}catch(e){setError(e instanceof Error?e.message:'작업을 마치지 못했습니다.');}finally{busyRef.current=false;setBusy(false);}
 }
 if(!connected)return <LoginScreen/>;
 const words=query.trim().toLowerCase(),list=notes.filter(note=>!note.deletedAt&&(!words||(note.title+'\n'+note.body).toLowerCase().includes(words))).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updatedAt-a.updatedAt).slice(0,60);
 const recommendations=recommendNoteFolders(draft.body,folders,notes.filter(note=>note.id!==draft.id)).filter(folder=>folder.id!==draft.folderId);
 return <main className="h-dvh flex flex-col bg-app-canvas text-app-ink p-3 gap-2" onKeyDown={event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();void action('close');}if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){event.preventDefault();void update({});}}}>
  <header className="flex items-center justify-between gap-2 text-xs"><h1 className="font-bold truncate min-w-0">{draft.body.trim()||draft.title.trim()?noteTitle(draft):'빠른 메모'}</h1><div className="flex items-center gap-1 shrink-0"><button type="button" aria-expanded={listOpen} aria-controls="quick-note-list" className={'min-h-8 px-2 rounded-lg flex items-center gap-1 '+(listOpen?'bg-app-soft text-app-accent-ink':'text-app-ink hover:bg-app-soft')} onClick={()=>{setListOpen(open=>!open);setQuery('');void getAllNotes().then(setNotes).catch(()=>{});}} disabled={!ready}>{listOpen?<X size={14} aria-hidden/>:<List size={14} aria-hidden/>}{listOpen?'목록 닫기':'메모 목록'}</button><button className="min-h-8 px-2 flex items-center gap-1 text-app-accent-ink" onClick={()=>void action('open')} disabled={busy}>미니어리 열기<ArrowUpRight size={14}/></button></div></header>
  {listOpen?<section id="quick-note-list" aria-label="메모 목록" className="flex-1 min-h-0 flex flex-col gap-2"><input type="search" aria-label="메모 찾기" placeholder="메모 찾기" value={query} onChange={event=>setQuery(event.target.value)} autoFocus className="min-h-9 px-3 rounded-lg border border-app-line bg-white text-sm outline-none focus:border-app-accent"/>
   {list.length?<ul className="flex-1 min-h-0 overflow-y-auto space-y-1">{list.map(note=><li key={note.id}><button type="button" aria-current={note.id===draft.id?'true':undefined} disabled={busy} onClick={()=>void pick(note.id)} className={'w-full text-left min-h-11 px-3 py-2 rounded-lg border flex items-baseline gap-2 '+(note.id===draft.id?'border-app-accent bg-app-soft':'border-app-line bg-white hover:bg-app-soft')}><span className="flex-1 min-w-0 truncate text-sm">{note.pinned&&<Pin aria-label="고정한 메모" size={12} className="inline mr-1 text-app-accent-ink"/>}{noteTitle(note)}</span><span className="shrink-0 text-[11px] text-app-muted">{shortDate(note.updatedAt)}</span></button></li>)}</ul>:<p className="flex-1 text-xs text-app-muted p-2">{words?'찾는 메모가 없어요.':'아직 메모가 없어요. 새 메모부터 써 보세요.'}</p>}
  </section>:<>
  {locked&&<p className="text-xs text-app-muted bg-app-soft rounded-lg px-3 py-2">서식·표·사진이 있는 메모라 여기서는 읽기만 해요. 고치려면 ‘미니어리 열기’를 눌러 주세요.</p>}
  <textarea style={{fontFamily:(draft.defaultStyle??defaults).fontFamily,fontSize:(draft.defaultStyle??defaults).fontSize+'pt',lineHeight:(draft.defaultStyle??defaults).lineHeight,color:(draft.defaultStyle??defaults).color}} ref={input} autoFocus disabled={!ready||busy} readOnly={locked} aria-label="빠른 메모 본문" placeholder="메모를 입력하세요" value={draft.body} onChange={event=>void update({body:event.target.value})} onCompositionStart={event=>event.currentTarget.dataset.noteComposing='true'} onCompositionEnd={event=>event.currentTarget.dataset.noteComposing='false'} className="flex-1 min-h-24 resize-none bg-white border border-app-line rounded-xl p-3 text-sm leading-6 outline-none focus:border-app-accent"/>
  <div className="flex flex-wrap gap-1 items-center text-xs"><select aria-label="빠른 메모 분류" value={draft.folderId} disabled={busy||!ready||locked} onChange={event=>void update({folderId:event.target.value})} className="max-w-full min-h-8 px-2 rounded-lg border border-app-line bg-white"><option value="">미분류</option>{folders.map(folder=><option key={folder.id} value={folder.id}>{folder.name}</option>)}</select>{!locked&&recommendations.map(folder=><button key={folder.id} className="min-h-8 px-2 rounded-lg text-app-accent-ink bg-app-soft" onClick={()=>void update({folderId:folder.id})}>추천: {folder.name}</button>)}</div>
  </>}
  <div role="status" aria-busy={saving} className="text-xs text-app-muted">{status}{status?' · ':''}{isDemo()?'체험 모드':sync.kind==='offline'?'오프라인 · 기기에 저장':sync.kind==='error'?'기기에 저장 · 동기화 재시도 필요':sync.kind==='syncing'&&slowSync?'동기화 중…':'같은 연결 코드로 동기화'}</div>
  {error&&<div role="alert" className="text-xs text-red-600">{error}<button className="ml-2 underline min-h-8" onClick={()=>void update({})}>다시 저장</button></div>}
  <footer className="flex justify-between gap-2"><button disabled={busy||!ready} className="min-h-9 px-3 rounded-lg border border-app-line flex items-center gap-1 text-xs" onClick={()=>void action('new')}><Plus size={14}/>새 메모</button><button disabled={busy||!ready} className="min-h-9 px-3 rounded-lg bg-app-accent-ink text-white flex items-center gap-1 text-xs" onClick={()=>void action('close')}><Check size={14}/>완료</button></footer>
 </main>;
}
