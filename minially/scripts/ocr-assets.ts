import {readFileSync} from 'node:fs';
import path from 'node:path';
import type {Plugin} from 'vite';
// 엔진·언어 자료 버전을 바꾸면 클라이언트 경로와 함께 /ocr/v1 캐시 버전도 올린다.
const ROOT=path.resolve(import.meta.dirname,'..');
export const OCR_WORKER_CSP="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'";
export function ocrAssets():Plugin {
 const files=new Map<string,string>([
  ['ocr/v1/worker.min.js','tesseract.js/dist/worker.min.js'],
  ...['','simd-','relaxedsimd-'].map(kind=>[`ocr/v1/core/tesseract-core-${kind}lstm.wasm.js`,`tesseract.js-core/tesseract-core-${kind}lstm.wasm.js`] as [string,string]),
  ...['kor','eng'].map(lang=>[`ocr/v1/lang/${lang}.traineddata.gz`,`@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`] as [string,string]),
 ]);
 return {name:'minially-local-ocr',configureServer(server){server.middlewares.use((req,res,next)=>{const key=decodeURIComponent((req.url??'').split('?')[0]).replace(/^\//,'');const file=files.get(key);if(!file)return next();res.setHeader('Content-Type',key.endsWith('.js')?'text/javascript; charset=utf-8':'application/octet-stream');res.setHeader('Content-Security-Policy',OCR_WORKER_CSP);res.end(readFileSync(path.join(ROOT,'node_modules',file)));});},generateBundle(){this.emitFile({type:'asset',fileName:'ocr/v1/NOTICE.txt',source:'Tesseract.js 7.0.0 and Tesseract.js-core: Apache-2.0.\nLanguage data: @tesseract.js-data/kor and eng 1.0.0 (MIT package metadata), derived from tesseract-ocr language data.\nSources: https://github.com/naptha/tesseract.js https://github.com/naptha/tessdata\n\n'+readFileSync(path.join(ROOT,'node_modules/tesseract.js/LICENSE.md'),'utf8')+'\n'+readFileSync(path.join(ROOT,'node_modules/tesseract.js-core/LICENSE'),'utf8')});for(const [fileName,file] of files)this.emitFile({type:'asset',fileName,source:readFileSync(path.join(ROOT,'node_modules',file))});}};
}
