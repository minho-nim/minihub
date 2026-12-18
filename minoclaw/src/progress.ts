import {api,ApiError} from '../../shared/client/api';
type Save = {shelves?:number[];points:number;owned:number[];selected:number;collection:[string,number][];skins:number[];lighting:number};
type Snapshot = {user:string;revision:number;state:Save|null};

export async function readProgress() {
  try { return await api<Snapshot>('/api/progress'); }
  catch(e){
    if(e instanceof ApiError&&[401,403].includes(e.status))throw e;
    alert('클라우드 기록을 불러오지 못했어요. 기존 기록을 보호하려면 다시 연결해 주세요.');
    throw e;
  }
}

// Validate both responses before reading pending edits or installing save handlers.
export function progress(user:string, cloud:Snapshot, leave:()=>void) {
  if(cloud.user!==user)throw new Error('계정 변경');
  const key='minoPending:'+user;
  let revision=cloud.revision, writing=false, conflict=false;
  let queued:Save|null=null;
  const status=document.createElement('small');
  status.id='saveState';
  status.setAttribute('role','status');
  function note(message:string){
    status.textContent=message;
    document.getElementById('machines')?.setAttribute('title',message);
  }
  function resolve(){
    conflict=true;
    note('다른 기기에 더 최근 기록이 있어요. 새로고침하면 서버 기록을 불러와요.');
    alert('다른 기기에서 저장했어요. 이 기기의 변경은 별도로 보관했어요. 새로고침해 최신 기록을 불러오세요.');
  }
  async function flush(){
    if(writing||conflict)return;
    writing=true;
    try {
      while(queued){
        const state:Save=queued;
        note('저장 중…');
        const saved=await api<{revision:number}>('/api/progress',{method:'PUT',keepalive:true,body:{forUser:user,revision,state}});
        revision=saved.revision;
        if(state===queued){queued=null;localStorage.removeItem(key);}
        else localStorage.setItem(key,JSON.stringify({revision,state:queued}));
        note('클라우드 저장 완료');
      }
    } catch(e) {
      if(e instanceof ApiError&&[401,403].includes(e.status))return leave();
      if(e instanceof ApiError&&e.status===409)return resolve();
      note('기기에 보관 중 · 연결되면 다시 저장해요');
    } finally {writing=false;}
  }
  function save(state:Save){
    queued=structuredClone(state);
    try{localStorage.setItem(key,JSON.stringify({revision,state:queued}));}catch{}
    void flush();
  }
  window.addEventListener('online',flush);
  window.addEventListener('pagehide',flush);
  setInterval(()=>{if(queued&&!document.hidden)void flush();},15000);
  note('계정별 클라우드 저장');
  const pending=localStorage.getItem(key);
  if(pending){
    const previous=JSON.parse(pending);
    if(previous.revision===revision){
      cloud.state=previous.state;
      save(previous.state);
    }else{
      localStorage.setItem(key+':backup',pending);
      localStorage.removeItem(key);
      note('최신 기록을 불러왔어요. 이전 기기 기록은 별도 보관했어요.');
    }
  }
  return {initial:cloud.state,save,status};
}
