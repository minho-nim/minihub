const fs=require('node:fs/promises'),path=require('node:path');
const validId=id=>typeof id==='string'&&id.length>0&&id.length<=200;
// 2026-12-21 소유자 "여러개 달 수 있게": 가장자리 메모를 여러 개 붙이고, 접힌 탭은 같은 쪽에 위아래로 쌓는다.
const MAX_EDGES=6,TAB_HEIGHT=112,TAB_GAP=8,TOP=48;
function bounds(area,side,expanded,slot=0){const width=Math.min(expanded?420:32,area.width),height=Math.min(expanded?640:TAB_HEIGHT,area.height);const wanted=TOP+slot*(TAB_HEIGHT+TAB_GAP);return{x:side==='left'?area.x:area.x+area.width-width,y:area.y+Math.min(wanted,Math.max(0,area.height-height)),width,height};}
const contains=(r,p)=>p.x>=r.x&&p.x<r.x+r.width&&p.y>=r.y&&p.y<r.y+r.height;
const validConfig=v=>!!v&&typeof v==='object'&&validId(v.noteId)&&['left','right'].includes(v.side)&&typeof v.pinned==='boolean';
async function createEdgeNote({root,screen,makeWindow,guard,onChange,canQuit=()=>false}){
 // 파일 모양: 없으면 null, 하나면 예전과 같은 객체, 여러 개면 배열(예전 버전과 주고받아도 깨지지 않게).
 const file=path.join(root,'edge-note.json');let configs=[];const entries=new Map();let queue=Promise.resolve(),mutations=Promise.resolve();
 try{const v=JSON.parse(await fs.readFile(file,'utf8'));const list=Array.isArray(v)?v:v?[v]:[];const seen=new Set();for(const item of list)if(validConfig(item)&&!seen.has(item.noteId)&&configs.length<MAX_EDGES){seen.add(item.noteId);configs.push({noteId:item.noteId,side:item.side,pinned:item.pinned,displayId:item.displayId});}}catch{}
 const schedule=fn=>{const task=mutations.catch(()=>{}).then(fn);mutations=task;return task;};
 const entryOf=win=>[...entries.values()].find(e=>e.win===win);
 const configOf=id=>configs.find(c=>c.noteId===id);
 const latest=()=>configs.at(-1)??null;
 function state(win){const config=(win&&entryOf(win)?configOf(entryOf(win).id):null)??latest();if(!config)return null;const entry=entries.get(config.noteId);return{...config,expanded:entry?entry.expanded:true,count:configs.length};}
 const publish=()=>onChange();
 const persist=next=>{const task=queue.catch(()=>{}).then(async()=>{const tmp=file+'.tmp',value=next.length===0?null:next.length===1?next[0]:next;try{await fs.writeFile(tmp,JSON.stringify(value),{mode:0o600});await fs.rename(tmp,file);}catch{await fs.unlink(tmp).catch(()=>{});throw new Error('메모 창 설정을 저장하지 못했습니다. 저장 공간을 확인해 주세요.');}configs=next;publish();});queue=task;return task;};
 const area=config=>screen.getAllDisplays().find(d=>d.id===config?.displayId)?.workArea??screen.getPrimaryDisplay().workArea;
 // 같은 화면·같은 쪽에 붙은 메모끼리 붙인 순서대로 칸 번호를 매긴다.
 const slotOf=config=>configs.filter(c=>c.side===config.side&&c.displayId===config.displayId).indexOf(config);
 function target(entry){const config=configOf(entry.id);return config?bounds(area(config),config.side,entry.expanded,Math.max(0,slotOf(config))):null;}
 function move(entry,animate=true){const win=entry?.win;if(!win||win.isDestroyed())return;clearInterval(entry.animation);entry.animation=null;const goal=target(entry);if(!goal)return;if(!animate){win.setBounds(goal);return;}const start=win.getBounds(),began=Date.now();entry.animation=setInterval(()=>{if(win.isDestroyed()){clearInterval(entry.animation);entry.animation=null;return;}const t=Math.min(1,(Date.now()-began)/180),f=1-(1-t)**3;win.setBounds(Object.fromEntries(Object.keys(goal).map(k=>[k,Math.round(start[k]+(goal[k]-start[k])*f)])));if(t===1){clearInterval(entry.animation);entry.animation=null;}},16);}
 const moveAll=(animate=false)=>{for(const entry of entries.values())move(entry,animate);};
 function expandEntry(entry){if(!entry||entry.expanded||!configOf(entry.id))return;entry.epoch++;entry.expanded=true;entry.away=0;publish();move(entry);}
 async function collapse(entry){const config=configOf(entry.id);if(!config||config.pinned||!entry.expanded||entry.checking)return;entry.checking=true;const version=entry.epoch,current=entry.win;try{if(await guard(current,'auto-hide')&&version===entry.epoch&&entries.get(entry.id)===entry&&!configOf(entry.id)?.pinned&&!contains(current.getBounds(),screen.getCursorScreenPoint())){entry.expanded=false;current.blur?.();publish();move(entry);}}catch{/* 저장·편집 확인 실패 시 펼친 상태를 유지한다. */}finally{entry.checking=false;entry.away=0;}}
 function stop(entry){clearInterval(entry.timer);clearInterval(entry.animation);entry.timer=entry.animation=null;entry.epoch++;}
 function openOne(config){const existing=entries.get(config.noteId);if(existing&&!existing.win.isDestroyed()){expandEntry(existing);existing.win.show();existing.win.focus();return existing;}
  const entry={id:config.noteId,win:null,expanded:true,timer:null,animation:null,away:0,checking:false,epoch:0};entries.set(config.noteId,entry);
  const win=makeWindow(bounds(area(config),config.side,true,Math.max(0,slotOf(config))));entry.win=win;win.setAlwaysOnTop(true);
  win.on('closed',()=>{stop(entry);if(entries.get(entry.id)===entry)entries.delete(entry.id);publish();});
  win.on('close',event=>{if(configOf(entry.id)&&!canQuit()){event.preventDefault();void schedule(()=>detach(entry.id)).catch(()=>{});}});
  win.on('focus',()=>{entry.away=0;});
  entry.timer=setInterval(()=>{const c=configOf(entry.id);if(win.isDestroyed()||!c||entry.animation)return;const inside=contains(win.getBounds(),screen.getCursorScreenPoint());if(inside){entry.away=0;expandEntry(entry);}else if(entry.expanded&&!c.pinned){if(!entry.away)entry.away=Date.now();if(Date.now()-entry.away>700)void collapse(entry);}},100);
  publish();return entry;}
 function open(){for(const config of configs)openOne(config);}
 // 어느 메모를 다룰지: 가장자리 창에서 온 요청이면 그 창의 메모, 아니면 마지막으로 붙인 메모.
 const pick=win=>(win&&entryOf(win)?.id)||latest()?.noteId||null;
 async function attach(noteId,side='right'){if(!validId(noteId)||!['left','right'].includes(side))throw new Error('메모와 붙일 위치를 확인해 주세요.');
  if(configOf(noteId)){const entry=openOne(configOf(noteId));move(entry,false);publish();return;}
  if(configs.length>=MAX_EDGES)throw new Error(`가장자리 메모는 ${MAX_EDGES}개까지 붙일 수 있어요. 하나를 떼고 다시 붙여 주세요.`);
  const display=screen.getDisplayNearestPoint(screen.getCursorScreenPoint());await persist([...configs,{noteId,side,pinned:false,displayId:display.id}]);
  const entry=openOne(configOf(noteId));entry.epoch++;entry.expanded=true;moveAll(false);publish();}
 async function update(patch,win){const id=pick(win),config=id&&configOf(id);if(!config||!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(k=>!['side','pinned'].includes(k))||('side'in patch&&!['left','right'].includes(patch.side))||('pinned'in patch&&typeof patch.pinned!=='boolean'))throw new Error('붙이기 설정을 확인해 주세요.');
  const entry=entries.get(id);if(entry)entry.epoch++;await persist(configs.map(c=>c.noteId===id?{...c,...patch}:c));if(entry&&configOf(id).pinned)entry.expanded=true;moveAll(false);if(entry)move(entry);publish();}
 async function detach(id){const entry=id&&entries.get(id);if(!id||!configOf(id))return;if(entry&&!entry.win.isDestroyed()&&!await guard(entry.win))throw new Error('메모 저장과 열린 편집창을 확인해 주세요.');await persist(configs.filter(c=>c.noteId!==id));if(entry){stop(entry);entries.delete(id);entry.win.destroy();}moveAll(true);publish();}
 function expand(win){const id=pick(win);expandEntry(id&&entries.get(id));}
 const reposition=()=>{for(const entry of entries.values())entry.epoch++;moveAll(false);};screen.on('display-removed',reposition);screen.on('display-metrics-changed',reposition);
 return{state,list:()=>configs.map(c=>({...c,expanded:entries.get(c.noteId)?.expanded??true})),attach:(...args)=>schedule(()=>attach(...args)),update:(patch,win)=>schedule(()=>update(patch,win)),detach:win=>schedule(()=>detach(pick(win))),expand,restore:open,isWindow:value=>!!value&&!!entryOf(value),dispose(){for(const entry of entries.values())stop(entry);screen.removeListener('display-removed',reposition);screen.removeListener('display-metrics-changed',reposition);}};
}
module.exports={createEdgeNote,bounds,contains,validId,MAX_EDGES};
