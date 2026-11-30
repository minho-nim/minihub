import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';

// 사진 개인정보 확인 워커(소유자 결정 2026-11-30, 시안 1A): 공개 모델 UltraFace RFB-320(MIT)으로 얼굴 위치를 찾는다.
// 모델·실행기는 이 사이트(/models, /assets)에서만 받고, 사진은 이 기기 밖으로 나가지 않는다.
ort.env.wasm.wasmPaths = { wasm: wasmUrl };
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

const W = 320, H = 240;
let session: Promise<ort.InferenceSession> | null = null;
const reply = (msg: unknown) => (self as unknown as { postMessage(m: unknown): void }).postMessage(msg);

async function open() {
  const r = await fetch('/models/ultraface-320.onnx');
  if (!r.ok) throw new Error('모델을 받지 못했어요.');
  return ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: ['wasm'] });
}

export interface Box { x1: number; y1: number; x2: number; y2: number; score: number }
const iou = (a: Box, b: Box) => {
  const w = Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)), h = Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
  const inter = w * h; return inter / ((a.x2 - a.x1) * (a.y2 - a.y1) + (b.x2 - b.x1) * (b.y2 - b.y1) - inter || 1);
};

self.onmessage = async (e: MessageEvent<{ id: number; rgba: Uint8ClampedArray; threshold?: number }>) => {
  const { id, rgba, threshold = 0.7 } = e.data;
  try {
    if (!(rgba instanceof Uint8ClampedArray) || rgba.length !== W * H * 4) throw new Error('입력 모양이 달라요.');
    session ??= open();
    const s = await session;
    const x = new Float32Array(3 * W * H);
    for (let p = 0; p < W * H; p++) for (let c = 0; c < 3; c++) x[c * W * H + p] = (rgba[p * 4 + c] - 127) / 128;
    const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, H, W]) });
    const scores = out[s.outputNames[0]].data as Float32Array, boxes = out[s.outputNames[1]].data as Float32Array;
    const found: Box[] = [];
    for (let i = 0; i < scores.length / 2; i++) {
      const sc = scores[i * 2 + 1];
      if (sc > threshold) found.push({ x1: boxes[i * 4], y1: boxes[i * 4 + 1], x2: boxes[i * 4 + 2], y2: boxes[i * 4 + 3], score: sc });
    }
    found.sort((a, b) => b.score - a.score);
    const keep: Box[] = [];
    for (const b of found) if (keep.every(k => iou(k, b) < 0.3)) keep.push(b);
    reply({ id, boxes: keep.slice(0, 20).map(b => ({ x1: Math.max(0, b.x1), y1: Math.max(0, b.y1), x2: Math.min(1, b.x2), y2: Math.min(1, b.y2), score: b.score })) });
  } catch (err) {
    reply({ id, error: err instanceof Error ? err.message : '얼굴을 찾지 못했어요.' });
  }
};
