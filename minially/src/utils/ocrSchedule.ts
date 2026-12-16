import {readLocalOcr} from './photoOcr';
import {OCR_LIMITS} from './ocrPolicy';
import {askServer,shrinkForReading,PhotoReadError,type PhotoEvent} from './photoSchedule';
import {syncEngine} from '../sync/syncEngine';
export interface OcrDocument {id:string;image:string;text:string;mode:'ocr'|'vision';reason:string;error:string;dirty:boolean;events:PhotoEvent[]}
export async function analyzeOcrDocument(document:OcrDocument,today:string,vision:boolean,signal:AbortSignal,allowFallback=true):Promise<OcrDocument>{
 if(document.text.length>OCR_LIMITS.text)return {...document,error:`원문은 ${OCR_LIMITS.text.toLocaleString()}자까지 분석할 수 있어요. 내용을 나누거나 줄인 뒤 다시 분석해 주세요.`,events:[]};
 try{
  let result=await askServer({ocr:true,text:document.text,today,...(vision?{image:document.image}:{})},signal);
  let usedVision=vision;
  // 글자는 읽혔지만 일정이 없으면 사진의 배치·누락을 한 번만 확인한다.
  if(allowFallback&&!vision&&!result.events.length){result=await askServer({ocr:true,text:document.text,image:document.image,today},signal);usedVision=true;}
  return {...document,text:usedVision&&result.transcript?result.transcript:document.text,mode:usedVision?'vision':'ocr',error:'',dirty:false,events:result.events.map(event=>({...event,documentId:document.id}))};
 }catch(error){if(signal.aborted)throw error;return {...document,error:error instanceof Error?error.message:'분석하지 못했어요. 원문을 확인하고 다시 시도해 주세요.',events:[]};}
}
export async function readOcrDocument(blob:Blob,today:string,signal:AbortSignal,onProgress:(label:string)=>void):Promise<OcrDocument>{
 if(!syncEngine.code)throw new PhotoReadError('동기화 코드로 로그인하면 쓸 수 있어요.','no_login');
 const image=await shrinkForReading(blob,3200);if(signal.aborted)throw new DOMException('취소됨','AbortError');
 const document:OcrDocument={id:crypto.randomUUID(),image,text:'',mode:'ocr',reason:'',error:'',dirty:false,events:[]};
 let vision=false;
 try{const page=await readLocalOcr(image,signal,onProgress);document.text=page.text;document.reason=page.reason;vision=page.needsVision;}
 catch(error){if(signal.aborted)throw error;vision=true;document.reason='기기에서 읽지 못한 글씨를 사진으로 보완해요.';}
 onProgress(vision?'사진과 읽은 글을 AI가 함께 확인하고 있어요':'읽은 글에서 AI가 일정을 분석하고 있어요');
 return analyzeOcrDocument(document,today,vision,signal);
}
