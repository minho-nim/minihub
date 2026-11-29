import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';

// 자동 오려내기 워커: 공개 모델 u2netp(U-2-Net, Apache-2.0)로 '제품일 가능성' 지도(320×320)를 만든다.
// 모델·실행기는 이 사이트(/models, /assets)에서만 받고, 사진은 이 기기 밖으로 나가지 않는다.
// WebAssembly 실행 때문에 CSP script-src에 'wasm-unsafe-eval'이 있다(소유자 승인 2026-11-29, 자바스크립트 eval은 계속 막힘).
ort.env.wasm.wasmPaths = { wasm: wasmUrl };
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

const S = 320;
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
let session: Promise<ort.InferenceSession> | null = null;
const reply = (msg: unknown, transfer: Transferable[] = []) => (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage(msg, transfer);

async function open() {
  const r = await fetch('/models/u2netp.onnx');
  if (!r.ok) throw new Error('모델을 받지 못했어요.');
  return ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: ['wasm'] });
}

self.onmessage = async (e: MessageEvent<{ id: number; rgba: Uint8ClampedArray }>) => {
  const { id, rgba } = e.data;
  try {
    if (!(rgba instanceof Uint8ClampedArray) || rgba.length !== S * S * 4) throw new Error('입력 모양이 달라요.');
    session ??= open();
    const s = await session;
    // rembg와 같은 전처리: 가장 밝은 값으로 나눈 뒤 ImageNet 평균·표준편차
    let max = 1e-6;
    for (let i = 0; i < rgba.length; i += 4) max = Math.max(max, rgba[i], rgba[i + 1], rgba[i + 2]);
    const x = new Float32Array(3 * S * S);
    for (let p = 0; p < S * S; p++) for (let c = 0; c < 3; c++) x[c * S * S + p] = (rgba[p * 4 + c] / max - MEAN[c]) / STD[c];
    const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, S, S]) });
    const d = out[s.outputNames[0]].data as Float32Array;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < d.length; i++) { if (d[i] < lo) lo = d[i]; if (d[i] > hi) hi = d[i]; }
    const span = hi - lo || 1;
    const mask = new Uint8ClampedArray(S * S);
    for (let i = 0; i < S * S; i++) mask[i] = ((d[i] - lo) / span) * 255;
    reply({ id, mask }, [mask.buffer]);
  } catch (err) {
    session = null;
    reply({ id, error: err instanceof Error ? err.message.slice(0, 200) : 'cutout' });
  }
};
