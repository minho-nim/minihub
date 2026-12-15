import { FilesetResolver, InteractiveSegmenter } from '@mediapipe/tasks-vision';

const url = 'https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite';
const digest = 'e24338a717c1b7ad8d159666677ef400babb7f33b8ad60c4d96db4ecf694cd25';
let pending: Promise<InteractiveSegmenter> | undefined;
async function load() {
  const model = await fetch(url, {cache:'force-cache'});
  if (!model.ok) throw new Error('모델 다운로드 실패');
  const bytes = new Uint8Array(await model.arrayBuffer());
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if (Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==digest) throw new Error('모델 확인 실패');
  return InteractiveSegmenter.createFromOptions(await FilesetResolver.forVisionTasks('/wasm'), {
    baseOptions:{modelAssetBuffer:bytes, delegate:'CPU'},
    outputCategoryMask:true, outputConfidenceMasks:false
  });
}

// Only the model is downloaded. Pixels and the selected point stay on-device.
export async function segment(src:HTMLCanvasElement,x:number,y:number){
  const model = await (pending ??= load().catch(e=>{pending=undefined; throw e;}));
  const result = model.segment(src,{keypoint:{x,y}});
  try {
    const mask = result.categoryMask!;
    const data = mask.getAsUint8Array();
    const out = document.createElement('canvas');
    out.width=mask.width; out.height=mask.height;
    const ctx = out.getContext('2d')!;
    const img = ctx.createImageData(out.width,out.height);
    let area=0;
    const selected=data[Math.min(mask.height-1,Math.floor(y*mask.height))*mask.width+Math.min(mask.width-1,Math.floor(x*mask.width))];
    for(let i=0;i<data.length;i++){
      if(data[i]===selected) {img.data[i*4+3]=255; area++;}
    }
    if(area < 16 || area > data.length*.985) throw new Error('선택 영역 확인 필요');
    ctx.putImageData(img,0,0);
    return out;
  } finally {result.close();}
}
