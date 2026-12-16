export const OCR_LIMITS={text:12000,events:30,photos:3};
export const ocrKey=(event:{date:string;start:string|null;title:string})=>`${event.date}|${event.start??''}|${event.title.trim().replace(/\s+/g,' ')}`;
export function combineOcrEvents<T extends {date:string;start:string|null;title:string}>(pages:T[][]){const seen=new Set<string>();return pages.flat().filter(event=>{const key=ocrKey(event);if(seen.has(key))return false;seen.add(key);return true;});}
