import type {Worker,Block} from 'tesseract.js';
export interface OcrPage {text:string;confidence:number;needsVision:boolean;reason:string;lines:{text:string;confidence:number;x:number;y:number;width:number;height:number}[]}
/** 원문과 좌표는 이 기기 안에서만 다룬다. 표 구조가 애매하면 사진 보완을 선택한다. */
export function inspectOcr(text:string,confidence:number,blocks:Block[]|null):OcrPage {
 const rawLines=(blocks??[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines));
 const columns=rawLines.filter(l=>l.words.some((w,i)=>i>0&&w.bbox.x0-l.words[i-1].bbox.x1>Math.max(50,(l.bbox.y1-l.bbox.y0)*2.5))).length>=2;
 const lines=rawLines.map(l=>({text:l.text.trim(),confidence:l.confidence,x:l.bbox.x0,y:l.bbox.y0,width:l.bbox.x1-l.bbox.x0,height:l.bbox.y1-l.bbox.y0}));
 const crowded=lines.some((line,i)=>lines.some((other,j)=>j>i&&Math.abs(line.y-other.y)<Math.min(line.height,other.height)*.6&&Math.abs(line.x-other.x)>80));
 const table=/시간표|근무표|일정표|timetable|weekly schedule|mon\s+tue\s+wed|시간\s*[|│\t]|월\s+화\s+수\s+목|월요일\s+화요일/i.test(text)||crowded||columns;
 const low=text.replace(/\s/g,'').length<8||!Number.isFinite(confidence)||confidence<70||lines.filter(l=>l.confidence<55).length>Math.max(1,lines.length*.2);
 return{text,confidence,lines,needsVision:table||low,reason:table?'표의 날짜·시간 배치를 사진과 함께 확인해요.':low?'작거나 흐린 글씨를 사진으로 다시 확인해요.':''};
}
export async function readLocalOcr(image:string,signal:AbortSignal,onProgress:(label:string)=>void):Promise<OcrPage>{
 const {createWorker,OEM}=await import('tesseract.js');let worker:Worker|undefined,ended=false;
 let rejectWait:(error:unknown)=>void=()=>{};
 const stopped=new Promise<never>((_,reject)=>{rejectWait=reject;});
 const abort=()=>{void worker?.terminate();rejectWait(new DOMException('취소됨','AbortError'));};
 signal.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(()=>rejectWait(new Error('기기에서 글자를 읽는 데 시간이 오래 걸려 사진으로 보완해요.')),60000);
 try{
  if(signal.aborted)throw new DOMException('취소됨','AbortError');
  const base=new URL(import.meta.env.BASE_URL+'ocr/v1/',location.href).href;
  onProgress('기기에서 글자 인식을 준비하고 있어요');
  const started=createWorker(['kor','eng'],OEM.LSTM_ONLY,{workerPath:base+'worker.min.js',corePath:base+'core',langPath:base+'lang',workerBlobURL:false,logger:m=>{if(!signal.aborted&&m.status==='recognizing text')onProgress(`기기에서 글자를 읽고 있어요 ${Math.round(m.progress*100)}%`);},errorHandler:()=>rejectWait(new Error('기기에서 글자를 읽지 못해 사진으로 보완해요.'))});
  void started.then(w=>{if(ended)void w.terminate();else worker=w;},()=>{});
  worker=await Promise.race([started,stopped]);
  const result=await Promise.race([worker.recognize(image,{}, {text:true,blocks:true}),stopped]);
  if(signal.aborted)throw new DOMException('취소됨','AbortError');
  return inspectOcr(result.data.text,result.data.confidence,result.data.blocks);
 }finally{ended=true;clearTimeout(timer);signal.removeEventListener('abort',abort);await worker?.terminate().catch(()=>{});}
}
