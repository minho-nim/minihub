import { catalog, clockStarterIndex, emberStarterIndex, heartCushion, hedgehogStarterIndex, lanternStarterIndex, leafBlanket, otterStarterIndex, rechargeStarterIndex, replyEffects, replyPoses, sparrowStarterIndex, starters } from './catalog';

export type Part = keyof typeof catalog;
export const parts = Object.keys(catalog) as Part[];
export const shades = ['#F8DF9D', '#FFF1DB', '#F5AFAD', '#CBE8D6', '#C7DDF1', '#E2AC83', '#FFE0A8', '#DDCCEE', '#BF865F', '#F69F76'];
export const tuneAnchors = {
  ears: [50, 23], marks: [50, 37], nose: [50, 49], body: [50, 73],
  brows: [50, 35], eyes: [50, 43], mouth: [50, 54], cheeks: [50, 52], prop: [50, 76],
} as const;
export type TunablePart = keyof typeof tuneAnchors;
export const tuneFields = { x: [-5, 5], y: [-5, 5], scale: [75, 130] } as const;
export type PartTuning = Record<keyof typeof tuneFields, number>;
export const defaultTuning: PartTuning = { x: 0, y: 0, scale: 100 };
export const isDefaultTuning = ({ x, y, scale }: PartTuning) => x === 0 && y === 0 && scale === 100;
export const partSides = ['left', 'right'] as const;
export type PartSide = typeof partSides[number];
export const pairSpacingRange = [-5, 5] as const;
export type DrawingPartTuning = PartTuning & {
  spacing?: number;
  sides?: Partial<Record<PartSide, PartTuning>>; // Earlier work files can contain offsets for each side.
};
export type DrawingTuning = Partial<Record<TunablePart, DrawingPartTuning>>;
// Only split stock shapes with two independent halves and no detail along the center line.
const pairedOptions: Partial<Record<Part, readonly number[]>> = {
  ears: [0, 1, 2, 4, 6, 7, 10, 11, 12, 13, 14, 17, 20, 21],
  eyes: [0, 1, 2, 3, 4, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16],
  brows: [0, 1, 2, 4],
  cheeks: [0, 1],
};
export const supportsPairSpacing = (part: Part, option: number) => pairedOptions[part]?.includes(option) ?? false;
export type Lettering = 'hand' | 'accent';
export const isTunable = (part: Part): part is TunablePart => Object.hasOwn(tuneAnchors, part);
export const contours = {
  forehead: ['기본', '봉긋한 이마', '납작한 이마'],
  cheeks: ['기본', '통통한 볼', '좁은 볼'],
  chin: ['기본', '둥근 턱', '짧고 납작한 턱', '뾰족한 턱'],
} as const;
export type Contour = keyof typeof contours;
export const inkParts = ['face', 'ears', 'marks', 'nose', 'body', 'brows', 'eyes', 'mouth', 'cheeks', 'pose', 'effect', 'prop'] as const;
export type InkPart = typeof inkParts[number];
export const isInkPart = (value: unknown): value is InkPart => inkParts.some(part => part === value);
export type InkPoint = [number, number];
export type InkStroke = { points: InkPoint[]; color: string; width: number; fill?: string };
export const placementFields = { x: [-50, 50], y: [-50, 50], scale: [40, 250], angle: [-180, 180] } as const;
export type InkPlacement = Record<keyof typeof placementFields, number>;
export const defaultPlacement: InkPlacement = { x: 0, y: 0, scale: 100, angle: 0 };
export type SavedInkPart = { id: string; part: InkPart; name: string; strokes: InkStroke[]; tuning?: PartTuning; placement?: InkPlacement };
export const inkPartNameLimit = 32;
export const inkLimits = { strokes: 80, points: 320, min: -40, max: 140, minWidth: .7, maxWidth: 6 };
export const framings = { full: '기본 전신', close: '얼굴 크게', wide: '여백 넓게', lean: '비스듬히' } as const;
export type Framing = keyof typeof framings;
export const edgeStyles = { standard: '기본 테두리', fine: '얇은 테두리', none: '테두리 없음' } as const;
export type EdgeStyle = keyof typeof edgeStyles;
export const propGrips = { left: '화면 왼손', right: '화면 오른손' } as const;
export type PropGrip = keyof typeof propGrips;
export type Drawing = {
  parts: Record<Part, number>;
  outline: Record<Contour, number>;
  color: number;
  words: string;
  tuning?: DrawingTuning;
  lettering?: Lettering;
  ink?: Partial<Record<InkPart, InkStroke[]>>;
  inkPlacement?: Partial<Record<InkPart, InkPlacement>>;
  framing?: Framing;
  mirrored?: boolean;
  propGrip?: PropGrip;
  edgeStyle?: EdgeStyle;
};
type SituationParts = Partial<Pick<Drawing['parts'], 'pose' | 'eyes' | 'brows' | 'mouth' | 'cheeks' | 'effect' | 'prop'>>;
type SituationTemplate = { label: string; message: string; words: string; parts: SituationParts };
export const situations = {
  wait: { label: '잠깐만', message: '지금 전화해도 돼요?', words: '잠깐만요', parts: { pose: replyPoses.pause, eyes: 4, brows: 0, mouth: 1, cheeks: 2 } },
  agree: { label: '알겠어요', message: '회의는 세 시에 시작해요.', words: '알겠어요', parts: { pose: replyPoses.nod, eyes: 2, mouth: 0 } },
  check: { label: '확인했어요', message: '방금 파일을 보냈어요.', words: '확인했어요', parts: { pose: replyPoses.point, eyes: 5, mouth: 3, prop: 9 } },
  ask: { label: '다시 알려줘요', message: '일정이 바뀌었어요.', words: '몇 시예요?', parts: { pose: replyPoses.shrug, eyes: 8, brows: 4, mouth: 1 } },
  hello: { label: '인사', message: '안녕, 오늘 어때요?', words: '안녕하세요', parts: { pose: 0, eyes: 1, mouth: 0 } },
  goodbye: { label: '내일 봐요', message: '내일 또 만나요!', words: '내일 봐요', parts: { pose: replyPoses.farewell, eyes: 3, mouth: 0 } },
  goodnight: { label: '잘 자요', message: '이제 자러 갈게요.', words: '잘 자요', parts: { pose: replyPoses.sleep, eyes: 2, mouth: 7, effect: 8 } },
  back: { label: '다녀왔어요', message: '장 보고 돌아왔어요?', words: '다녀왔어요', parts: { pose: 7, eyes: 0, mouth: 2, effect: 1 } },
  soon: { label: '지금 가요', message: '다들 먼저 도착했어요.', words: '지금 가요!', parts: { pose: replyPoses.dash, eyes: 5, mouth: 1, effect: 5 } },
  arrived: { label: '도착했어요', message: '어디에서 기다려요?', words: '여기예요!', parts: { pose: replyPoses.point, eyes: 1, mouth: 2, prop: 1 } },
  invite: { label: '같이 가요', message: '저 혼자 가려니 망설여져요.', words: '같이 가요', parts: { pose: replyPoses.invite, eyes: 1, mouth: 0 } },
  late: { label: '조금 늦어요', message: '우리 만나는 시간 다 됐어요.', words: '조금 늦어요', parts: { pose: replyPoses.dash, eyes: 4, brows: 4, mouth: 8, effect: 5 } },
  comfort: { label: '토닥토닥', message: '생각한 만큼 잘 안 됐어요.', words: '토닥토닥', parts: { pose: replyPoses.comfort, eyes: 0, brows: 3, mouth: 0 } },
  hug: { label: '안아 줄게요', message: '오늘은 좀 외로워요.', words: '이리 와요', parts: { pose: replyPoses.hug, eyes: 2, mouth: 0, effect: 7 } },
  cheer: { label: '응원해요', message: '지금 면접 보러 들어가요!', words: '응원해요!', parts: { pose: replyPoses.cheer, eyes: 1, mouth: 2, effect: 1 } },
  rest: { label: '잠깐 쉬어요', message: '아침부터 손도 못 멈췄어요.', words: '잠깐 쉬어요', parts: { pose: 4, eyes: 2, mouth: 7, prop: 8 } },
  thanks: { label: '고마워', message: '부탁한 거 보내 뒀어요.', words: '고마워요', parts: { pose: replyPoses.offer, eyes: 2, mouth: 0, prop: 6, effect: 7 } },
  celebrate: { label: '축하', message: '드디어 해냈어요!', words: '축하해요!', parts: { pose: 1, eyes: 1, brows: 1, mouth: 2, effect: 4, prop: 5 } },
  sorry: { label: '미안해요', message: '어제 연락 기다리고 있었어요.', words: '미안해요', parts: { pose: replyPoses.bow, eyes: 2, brows: 4, mouth: 8, effect: 5 } },
  gift: { label: '마음 받아요', message: '덕분에 오늘 정말 힘이 났어요.', words: '제 마음이에요', parts: { pose: replyPoses.offer, eyes: 7, mouth: 0, cheeks: 2, prop: 2 } },
  surprise: { label: '진짜요?', message: '저 당첨됐어요!', words: '진짜요?', parts: { pose: 5, eyes: 4, mouth: 1, effect: 2 } },
  laugh: { label: '너무 웃겨요', message: '이 사진 속 표정 좀 봐요.', words: '너무 웃겨요', parts: { pose: replyPoses.roll, eyes: 1, mouth: 2 } },
  shy: { label: '쑥스러워요', message: '오늘 정말 멋졌어요.', words: '쑥스러워요', parts: { pose: replyPoses.hide, eyes: 8, mouth: 9, cheeks: 2 } },
  tired: { label: '기운이 쏙…', message: '오늘 일정 세 개 다 끝냈어요?', words: '기운이 쏙…', parts: { pose: replyPoses.slump, eyes: 9, brows: 4, mouth: 4 } },
  relief: { label: '안도', message: '걱정하던 일이 잘 해결됐대요.', words: '휴, 다행이다', parts: { pose: replyPoses.unwind, eyes: 2, mouth: 7 } },
  fluster: { label: '당황', message: '준비됐죠? 지금 바로 발표해 주세요.', words: '저, 지금이요?', parts: { pose: replyPoses.paperPanic, eyes: 11, mouth: 1, effect: 9 } },
} as const satisfies Record<string, SituationTemplate>;
export type Situation = keyof typeof situations;
export const comparisonSituations = [
  { situation: 'thanks', label: '감사' },
  { situation: 'fluster', label: '당황' },
  { situation: 'comfort', label: '위로' },
  { situation: 'relief', label: '안도' },
] as const satisfies readonly { situation: Situation; label: string }[];
export const situationGroups = [
  { label: '바로 답장', items: ['wait', 'agree', 'check', 'ask'] },
  { label: '인사·안부', items: ['hello', 'goodbye', 'goodnight', 'back'] },
  { label: '약속·이동', items: ['soon', 'arrived', 'invite', 'late'] },
  { label: '위로·응원', items: ['comfort', 'hug', 'cheer', 'rest'] },
  { label: '감사·축하', items: ['thanks', 'celebrate', 'sorry', 'gift'] },
  { label: '감정 표현', items: ['surprise', 'laugh', 'shy', 'tired'] },
] as const satisfies readonly { label: string; items: readonly Situation[] }[];
export type Scene = { id: string; drawing: Drawing; situation?: Situation; chatPrompt?: string; reviewed?: boolean };
export type Project = { id: string; name: string; active: string; scenes: Scene[]; handDrawn?: boolean; savedInk?: SavedInkPart[] };

const zeroParts = Object.fromEntries(parts.map(part => [part, 0])) as Drawing['parts'];

export function fromStarter(index: number): Drawing {
  const starter = starters[index];
  return { parts: { ...zeroParts, ...starter.parts }, outline: { forehead: 0, cheeks: 0, chin: 0 },
    color: index < 3 ? [0, 1, 3][index] : starter.color, words: '',
    edgeStyle: 'edgeStyle' in starter && starter.edgeStyle === 'fine' ? 'fine' : undefined };
}

export function newProject(starter = 0): Project {
  const scene = { id: crypto.randomUUID(), drawing: fromStarter(starter) };
  return { id: crypto.randomUUID(), name: '내 캐릭터', active: scene.id, scenes: [scene] };
}

export function newBlankProject(): Project {
  const scene = { id: crypto.randomUUID(), drawing: blankDrawing() };
  return { id: crypto.randomUUID(), name: '내 캐릭터', active: scene.id, scenes: [scene], handDrawn: true };
}

export function blankDrawing(): Drawing {
  return { ...fromStarter(0), ink: Object.fromEntries(inkParts.map(part => [part, []])) };
}

export const chatPromptLimit = 64;
export const rechargeTitle = '밤톨은 충전 중';
type ReplyBeat = 'reply' | 'check' | 'run' | 'thanks' | 'laugh' | 'sleep' | 'morning' | 'sorry' | 'rest';
type ConceptCut = { words: string; chatPrompt: string; parts: Partial<Drawing['parts']>; lettering?: Lettering; framing?: Framing; situation?: Situation; beat?: ReplyBeat };
export const rechargeReplies = [
  { words: '보고 있어요', chatPrompt: '내가 보낸 사진 봤어요?', framing: 'close', parts: { pose: replyPoses.peek, brows: 3, eyes: 8, mouth: 9, cheeks: 2, effect: 0, prop: 0 } },
  { words: '곧 갈게요', chatPrompt: '지금 어디쯤이에요?', framing: 'wide', parts: { pose: replyPoses.walk, brows: 3, eyes: 9, mouth: 7, cheeks: 1, effect: 0, prop: 0 } },
  { words: '내가 편들어줄게', chatPrompt: '내 얘기는 아무도 안 들어 줘요.', framing: 'lean', parts: { pose: replyPoses.cheer, brows: 2, eyes: 2, mouth: 8, cheeks: 1, effect: 0, prop: 0 } },
  { words: '먼저 잘게요', chatPrompt: '오늘은 이만 쉴까요?', parts: { pose: replyPoses.sleep, brows: 3, eyes: 2, mouth: 7, cheeks: 2, effect: 8, prop: 0 } },
  { words: '고마워요', chatPrompt: '부탁한 거 챙겨 뒀어요.', parts: { pose: replyPoses.give, brows: 3, eyes: 1, mouth: 0, cheeks: 1, effect: 0, prop: 0 } },
  { words: '해냈어요!', chatPrompt: '마지막 하나까지 끝냈어요?', parts: { pose: replyPoses.flag, brows: 3, eyes: 1, mouth: 2, cheeks: 1, effect: 0, prop: 0 } },
] as const satisfies readonly ConceptCut[];

const rechargeCuts: ConceptCut[] = [
  rechargeReplies[0],
  { words: '충전 중…', chatPrompt: '퇴근하고 만날래요?', parts: { eyes: 2, mouth: 3, effect: 6 }, lettering: 'accent', situation: 'wait' },
  rechargeReplies[1],
  rechargeReplies[2],
  { words: '진짜요?', chatPrompt: '저 이번에 깜짝 선물 받았어요.', parts: { pose: 5, eyes: 4, mouth: 1, effect: 2 }, lettering: 'accent' },
  { words: '수고했어요', chatPrompt: '오늘 할 일은 다 마쳤어요.', parts: { pose: 4, eyes: 1, mouth: 0, prop: 8 } },
  ...rechargeReplies.slice(3),
  // 인사와 약속
  { words: '안녕하세요', chatPrompt: '안녕하세요, 처음 뵙겠어요!', parts: { pose: 0, eyes: 1, mouth: 2 }, situation: 'hello' },
  { words: '다녀왔어요', chatPrompt: '장 보고 돌아왔어요?', parts: { pose: 7, eyes: 0, mouth: 2, effect: 1 } },
  { words: '도착했어요', chatPrompt: '저는 먼저 와 있어요.', parts: { pose: replyPoses.walk, eyes: 0, mouth: 0, prop: 1 } },
  { words: '알겠어요', chatPrompt: '회의가 세 시로 바뀌었어요.', parts: { pose: replyPoses.bow, eyes: 2, mouth: 3 } },
  { words: '확인했어요', chatPrompt: '보낸 파일 열리는지 봐 주세요.', parts: { pose: 7, eyes: 5, mouth: 3, prop: 9 } },
  { words: '잠깐만요', chatPrompt: '지금 통화해도 돼요?', parts: { pose: replyPoses.pause, brows: 4, eyes: 4, mouth: 1 }, lettering: 'accent' },
  { words: '내일 봐요', chatPrompt: '내일 같은 시간에 봐요!', parts: { pose: replyPoses.farewell, eyes: 3, mouth: 0 } },
  // 쉬는 시간과 챙겨 주는 말
  { words: '맛있게 먹어요', chatPrompt: '저 이제 밥 먹으러 가요.', parts: { pose: 4, eyes: 1, mouth: 5, prop: 3 } },
  { words: '커피 한잔?', chatPrompt: '점심 먹고 잠깐 시간 돼요.', parts: { pose: 4, eyes: 5, mouth: 7, prop: 4 } },
  { words: '잠깐 쉬어요', chatPrompt: '아침부터 한 번도 못 쉬었어요.', parts: { pose: replyPoses.sleep, eyes: 9, mouth: 3 } },
  { words: '무리하지 마요', chatPrompt: '몸이 좀 안 좋지만 더 해 볼게요.', parts: { pose: replyPoses.give, brows: 4, eyes: 0, mouth: 0 } },
  { words: '토닥토닥', chatPrompt: '열심히 했는데 생각대로 안 됐어요.', parts: { pose: replyPoses.comfort, brows: 3, eyes: 0, mouth: 0, cheeks: 2 } },
  { words: '잘 잤어요', chatPrompt: '어제 푹 잤어요?', parts: { pose: replyPoses.stretch, eyes: 2, mouth: 1 } },
  { words: '괜찮아요', chatPrompt: '조금 늦을 것 같아요. 미안해요.', parts: { pose: replyPoses.shrug, eyes: 2, mouth: 0 } },
  { words: '미안해요', chatPrompt: '어제 연락 기다리고 있었어요.', parts: { pose: replyPoses.bow, brows: 4, eyes: 2, mouth: 8, effect: 5 } },
  // 마음과 반응
  { words: '응원해요', chatPrompt: '이번엔 용기 내서 도전해 보려고요.', parts: { pose: replyPoses.cheer, eyes: 1, mouth: 2, effect: 7 } },
  { words: '축하해요!', chatPrompt: '저 합격했어요!', parts: { pose: 1, eyes: 6, mouth: 2, effect: 4, prop: 5 }, lettering: 'accent' },
  { words: '보고 싶어요', chatPrompt: '우리 못 본 지 벌써 한 달이에요.', parts: { pose: replyPoses.peek, eyes: 8, mouth: 9, effect: 7, prop: 6 } },
  { words: '좋아요', chatPrompt: '이번 주말에 같이 산책할래요?', parts: { pose: 6, eyes: 7, mouth: 6, effect: 7 } },
  { words: '기운이 쏙…', chatPrompt: '오늘 일정 세 개 다 끝냈어요?', parts: { pose: replyPoses.slump, brows: 4, eyes: 9, mouth: 4 }, lettering: 'accent' },
  { words: '너무 웃겨요', chatPrompt: '이 사진 속 표정 좀 봐요.', parts: { pose: replyPoses.roll, eyes: 1, mouth: 2 }, lettering: 'accent' },
  { words: '헉!', chatPrompt: '예약 시간을 한 시간 착각했어요.', parts: { pose: 5, eyes: 0, mouth: 1, effect: 5 } },
  { words: '파이팅!', chatPrompt: '지금 발표하러 들어가요!', parts: { pose: replyPoses.flag, eyes: 6, mouth: 0, effect: 1 }, lettering: 'accent' },
];
export const rechargeCutCount = rechargeCuts.length;

function conceptDrawing(appearance: Drawing, cut: ConceptCut): Drawing {
  return { ...appearance, parts: { ...appearance.parts, ...cut.parts }, words: cut.words, lettering: cut.lettering, framing: cut.framing };
}

function conceptProject(name: string, appearance: Drawing, cuts: readonly ConceptCut[]): Project {
  const scenes = cuts.map(cut => ({
    id: crypto.randomUUID(), drawing: conceptDrawing(appearance, cut), situation: cut.situation, chatPrompt: cut.chatPrompt,
  }));
  return { id: crypto.randomUUID(), name, active: scenes[0].id, scenes };
}

export function createRechargeDrawing(index: number): Drawing {
  return conceptDrawing(fromStarter(rechargeStarterIndex), rechargeCuts[index]);
}

export function newRechargeProject(): Project {
  return conceptProject(rechargeTitle, fromStarter(rechargeStarterIndex), rechargeCuts);
}

const everydayReplyCuts: readonly ConceptCut[] = [
  { beat: 'reply', words: '답장 왔어요!', chatPrompt: '바쁘면 나중에 답해요.', parts: { pose: replyPoses.letterLeap, prop: 16, eyes: 3, mouth: 11 }, lettering: 'accent' },
  { beat: 'check', words: '확인했어요', chatPrompt: '보낸 파일 확인 부탁해요.', parts: { pose: replyPoses.stampHand, prop: 17, eyes: 12, mouth: 6 } },
  { beat: 'run', words: '지금 가요!', chatPrompt: '다들 먼저 도착했어요.', parts: { pose: replyPoses.dash, eyes: 4, mouth: 1, prop: 11, effect: 5 }, lettering: 'accent', framing: 'wide' },
  { words: '힘내요!', chatPrompt: '오늘따라 일이 자꾸 꼬여요.', parts: { pose: replyPoses.cheer, eyes: 1, mouth: 11, effect: 7, prop: 0 } },
  { words: '알겠어요', chatPrompt: '내일은 한 시간 일찍 만나요.', parts: { pose: replyPoses.nod, eyes: 2, mouth: 0, prop: 0 } },
  { words: '좋아요!', chatPrompt: '토요일에 만나는 거 어때요?', parts: { pose: replyPoses.cheer, eyes: 1, mouth: 2, effect: 1, prop: 0 } },
  { words: '잠깐만요', chatPrompt: '지금 전화해도 돼요?', parts: { pose: replyPoses.pause, eyes: 4, mouth: 1, brows: 4, prop: 0 } },
  { words: '다시 보내 줘요', chatPrompt: '아까 보낸 사진 봤어요?', parts: { pose: replyPoses.shrug, eyes: 8, mouth: 4, prop: 11 } },
  { words: '이제 봤어요', chatPrompt: '혹시 제 메시지 보셨어요?', parts: { pose: replyPoses.bow, eyes: 2, brows: 4, mouth: 8, effect: 5 } },
  { words: '여기예요', chatPrompt: '도착했는데 어디 계세요?', parts: { pose: replyPoses.point, eyes: 1, mouth: 2, prop: 1 } },
  { beat: 'run', words: '조금 늦어요', chatPrompt: '우리 만나기로 한 시간이에요.', parts: { pose: replyPoses.dash, eyes: 9, brows: 4, mouth: 8, effect: 5 } },
  { words: '같이 가요', chatPrompt: '혼자 가려니 조금 떨려요.', parts: { pose: replyPoses.invite, eyes: 0, mouth: 0 } },
  { beat: 'rest', words: '수고했어요', chatPrompt: '이제야 일이 끝났어요.', parts: { pose: 4, eyes: 1, mouth: 0, prop: 8 } },
  { words: '퇴근했어요!', chatPrompt: '오늘 일은 다 끝났어요?', parts: { pose: replyPoses.floatHands, prop: 18, eyes: 2, mouth: 11 } },
  { beat: 'sleep', words: '잘 자요', chatPrompt: '저 먼저 자러 갈게요.', parts: { pose: replyPoses.curlNap, prop: 0, eyes: 2, mouth: 7, effect: 8 } },
  { words: '내일 봐요', chatPrompt: '오늘 정말 재밌었어요.', parts: { pose: replyPoses.farewell, eyes: 3, mouth: 0, prop: 11 } },
  { words: '파이팅!', chatPrompt: '이제 면접 보러 들어가요!', parts: { pose: replyPoses.flag, eyes: 1, mouth: 2, effect: 1, prop: 0 }, lettering: 'accent' },
  { words: '축하해요!', chatPrompt: '저 합격했어요!', parts: { pose: 1, eyes: 6, mouth: 2, prop: 5, effect: 4 }, lettering: 'accent' },
  { words: '덕분이에요', chatPrompt: '잘 끝났다니 다행이에요.', parts: { pose: replyPoses.bow, eyes: 1, mouth: 0, prop: 2 } },
  { beat: 'thanks', words: '고마워요', chatPrompt: '부탁한 거 먼저 챙겨 뒀어요.', parts: { pose: replyPoses.squeezeHug, eyes: 14, mouth: 0, prop: heartCushion }, lettering: 'accent' },
  { words: '토닥토닥', chatPrompt: '잘해 보려다가 실수했어요.', parts: { pose: replyPoses.comfort, eyes: 0, mouth: 6 } },
  { words: '이리 와요', chatPrompt: '오늘따라 혼자 있기 싫어요.', parts: { pose: replyPoses.hug, eyes: 2, mouth: 0, effect: 7 } },
  { words: '괜찮아요', chatPrompt: '약속을 내일로 옮겨도 돼요?', parts: { pose: replyPoses.nod, eyes: 1, mouth: 6 } },
  { beat: 'sorry', words: '미안해요', chatPrompt: '아까 한 말은 조금 서운했어요.', parts: { pose: replyPoses.bow, eyes: 9, brows: 4, mouth: 8 } },
  { words: '진짜요?', chatPrompt: '추첨에 당첨됐대요!', parts: { pose: 5, eyes: 4, mouth: 1, effect: 2 }, lettering: 'accent' },
  { beat: 'laugh', words: 'ㅋㅋㅋㅋ', chatPrompt: '이 사진 속 표정 좀 봐요.', parts: { pose: replyPoses.roll, eyes: 1, mouth: 11, prop: 0 } },
  { words: '쑥스러워요', chatPrompt: '오늘 정말 멋졌어요.', parts: { pose: replyPoses.hide, eyes: 8, mouth: 9, cheeks: 1 } },
  { words: '힘들어요…', chatPrompt: '오늘 일정 세 개 다 끝냈어요?', parts: { pose: replyPoses.slump, eyes: 9, brows: 4, mouth: 4 } },
  { words: '보고 싶어요', chatPrompt: '못 본 지 벌써 한 달이에요.', parts: { pose: replyPoses.letterHold, prop: 16, eyes: 9, mouth: 4, cheeks: 1 } },
  { beat: 'morning', words: '좋은 아침!', chatPrompt: '잘 잤어요? 좋은 아침이에요!', parts: { pose: replyPoses.stretch, eyes: 1, mouth: 11, effect: 1, prop: 0 }, lettering: 'accent' },
  { words: '', chatPrompt: '우리 내일 또 만나요!', parts: { pose: 0, eyes: 3, mouth: 2, effect: 1 }, framing: 'close' },
  { words: '', chatPrompt: '오랜만에 봐서 정말 반가웠어요.', parts: { pose: replyPoses.hug, eyes: 7, mouth: 2, effect: 7, prop: 6 } },
];
export const everydayReplyCount = everydayReplyCuts.length;

type ReplyParts = Partial<Drawing['parts']>;
const postalReplyParts: Partial<Record<ReplyBeat, ReplyParts>> = {
  run: { pose: replyPoses.satchelRun, prop: 0 },
  laugh: { pose: replyPoses.bellyLaugh, eyes: 1, mouth: 11 },
  rest: { pose: replyPoses.cup, eyes: 14, mouth: 6, prop: 12 },
  sorry: { pose: replyPoses.lowApology, eyes: 2, brows: 4, mouth: 7, effect: 5 },
};
const postalReplyCuts = everydayReplyCuts.map(cut => ({
  ...cut,
  parts: { prop: 0, ...cut.parts, ...(cut.beat && postalReplyParts[cut.beat]) },
  framing: cut.beat === 'run' ? 'full' as const : cut.framing,
}));
const commonReplyParts: Partial<Record<ReplyBeat, ReplyParts>> = {
  reply: { pose: 0, eyes: 3, mouth: 11, prop: 0 },
  check: { pose: replyPoses.nod, eyes: 2, mouth: 0, effect: replyEffects.check, prop: 0 },
  thanks: { pose: replyPoses.offer, eyes: 14, mouth: 0, effect: replyEffects.hearts, prop: 0 },
  sleep: { pose: replyPoses.sleep, prop: 0 },
  morning: { effect: replyEffects.sunrise },
};
const wingedReplies: Partial<Record<ReplyBeat, ReplyParts>> = {
  reply: { pose: replyPoses.cheer, eyes: 14 },
  check: { pose: replyPoses.cup, eyes: 12, mouth: 0 },
  thanks: { pose: replyPoses.shelter, eyes: 2 },
  run: { pose: replyPoses.launch },
  laugh: { pose: replyPoses.clap },
};
const clockReplies: Partial<Record<ReplyBeat, ReplyParts>> = {
  reply: { pose: replyPoses.checkTime, effect: 1, eyes: 12 },
  check: { pose: replyPoses.point, eyes: 13 },
  thanks: { pose: replyPoses.bow, eyes: 14 },
  run: { pose: replyPoses.ringingRun },
  sleep: { pose: replyPoses.unwind },
  morning: { pose: replyPoses.ringingRun },
};
const flameReplies: Partial<Record<ReplyBeat, ReplyParts>> = {
  reply: { pose: replyPoses.flare, effect: 1, eyes: 14 },
  thanks: { pose: replyPoses.clap, eyes: 14, mouth: 11 },
  laugh: { pose: replyPoses.flare, effect: 4 },
  sleep: { pose: replyPoses.unwind },
  morning: { pose: replyPoses.flare },
};
const spinyReplies: Partial<Record<ReplyBeat, ReplyParts>> = {
  check: { pose: replyPoses.focusFold, eyes: 15, mouth: 3 },
  thanks: { pose: replyPoses.fold },
  run: { pose: replyPoses.paperPanic },
  sleep: { pose: replyPoses.bellyBow },
};
const blanketReplies: Partial<Record<ReplyBeat, ReplyParts>> = {
  reply: { pose: replyPoses.peek, eyes: 12 },
  thanks: { pose: replyPoses.give },
  run: { pose: replyPoses.walk },
  morning: { pose: replyPoses.peek },
};
const replyPartsByBody = new Map([
  [leafBlanket, blanketReplies],
  [12, wingedReplies], [starters[sparrowStarterIndex].parts.body, wingedReplies],
  [13, spinyReplies], [starters[hedgehogStarterIndex].parts.body, spinyReplies],
  [14, clockReplies], [starters[clockStarterIndex].parts.body, clockReplies],
  [15, flameReplies], [starters[emberStarterIndex].parts.body, flameReplies],
]);
const postalProps = new Set([11, 16, 17, 18]);

export function newEverydayReplyProject(source: Project, drawing: Drawing): Project {
  const ink = { ...drawing.ink };
  const inkPlacement = { ...drawing.inkPlacement };
  const tuning = { ...drawing.tuning };
  for (const part of ['brows', 'eyes', 'mouth', 'cheeks', 'pose', 'effect', 'prop'] as const) {
    if (ink[part]?.length) continue;
    delete ink[part];
    delete inkPlacement[part];
  }
  if (!ink.prop?.length) delete tuning.prop;
  const appearance: Drawing = {
    ...drawing, ink, inkPlacement, tuning, mirrored: undefined, propGrip: undefined,
    parts: { ...drawing.parts, brows: 3, eyes: 0, mouth: 0, cheeks: 2, pose: 0, effect: 0, prop: 0, back: 0 },
  };
  const wide = Boolean(ink.face?.length || ink.ears?.length || ink.body?.length || ink.pose?.length)
    || [drawing.tuning?.body, drawing.tuning?.ears].some(tuning => (tuning?.scale ?? 100) >= 120);
  const postal = drawing.parts.face === starters[otterStarterIndex].parts.face
    && drawing.parts.body === starters[otterStarterIndex].parts.body && !ink.face?.length && !ink.body?.length;
  const bodyReplies = ink.body?.length ? undefined : replyPartsByBody.get(drawing.parts.body);
  const cuts = (postal ? postalReplyCuts : everydayReplyCuts).map(cut => {
    const parts = { ...cut.parts };
    if (!postal) {
      if (postalProps.has(parts.prop ?? 0)) parts.prop = 0;
      if (cut.beat) Object.assign(parts, commonReplyParts[cut.beat], bodyReplies?.[cut.beat]);
    }
    if (ink.pose?.length) {
      parts.pose = drawing.parts.pose;
      if (!ink.prop?.length) parts.prop = 0;
    }
    return { ...cut, parts, framing: wide ? 'wide' as const : cut.framing };
  });
  const suffix = ' · 일상 답장';
  let name = '';
  for (const character of source.name.trim()) {
    if (name.length + character.length + suffix.length > 60) break;
    name += character;
  }
  const project = conceptProject((name || '내 캐릭터') + suffix, appearance, cuts);
  return { ...project, handDrawn: source.handDrawn, savedInk: source.savedInk };
}

const sparrowCuts: readonly ConceptCut[] = [
  { words: '차 한잔해요', chatPrompt: '오늘은 유난히 쌀쌀하네요.', parts: { pose: replyPoses.cup, prop: 12, eyes: 2 }, lettering: 'accent' },
  { words: '잠깐 쉬어요', chatPrompt: '일이 안 끝나서 계속 붙들고 있어요.', parts: { pose: replyPoses.shelter, eyes: 9 } },
  { words: '빈 잔은 제가 채울게요', chatPrompt: '오늘은 괜히 힘이 하나도 없어요.', parts: { pose: replyPoses.pour, prop: 13, eyes: 10 } },
  { words: '오늘도 수고했어요', chatPrompt: '드디어 집에 가요.', parts: { pose: replyPoses.shelter, eyes: 2, effect: 7 } },
];

const hedgehogCuts: readonly ConceptCut[] = [
  { words: '잠깐만, 머리 복잡해', chatPrompt: '이것도 오늘까지 같이 해 줄 수 있어요?', parts: { pose: replyPoses.paperPanic, prop: 14, eyes: 11, mouth: 1, effect: 9 }, lettering: 'accent' },
  { words: '하나씩 같이 해요', chatPrompt: '할 일이 너무 많아서 어디부터 할지 모르겠어요.', parts: { pose: replyPoses.focusFold, prop: 14, eyes: 15, mouth: 3 } },
  { words: '휴, 다행이다', chatPrompt: '급한 일은 다 해결됐대요.', parts: { pose: replyPoses.bellyBow, eyes: 16, mouth: 10 } },
  { words: '걱정은 접어 둬요', chatPrompt: '내일 일이 자꾸 마음에 걸려요.', parts: { pose: replyPoses.launch, prop: 15, eyes: 10, mouth: 0 } },
];

const clockCuts: readonly ConceptCut[] = [
  { words: '그 시간 좋아요', chatPrompt: '저녁 일곱 시에 만날까요?', parts: { pose: replyPoses.checkTime, prop: 19, eyes: 10 }, lettering: 'accent' },
  { words: '거의 다 왔어요', chatPrompt: '어디쯤이에요?', parts: { pose: replyPoses.ringingRun, eyes: 11, mouth: 1 }, framing: 'wide' },
  { words: '조금 늦을게요', chatPrompt: '지금 출발했어요?', parts: { pose: replyPoses.nod, prop: 19, eyes: 9, brows: 4, mouth: 8, effect: 5 } },
  { words: '여기서 기다려요', chatPrompt: '도착하면 어디로 갈까요?', parts: { pose: replyPoses.point, prop: 20, eyes: 1, mouth: 2 } },
];

const emberCuts: readonly ConceptCut[] = [
  { words: '작은 일도 짝짝!', chatPrompt: '미뤄 둔 일 하나 드디어 끝냈어요.', parts: { pose: replyPoses.clap, prop: 21, eyes: 7, effect: 1 }, lettering: 'accent' },
  { words: '나 해냈어요!', chatPrompt: '어제 시작한 건 잘됐어요?', parts: { pose: replyPoses.flare, prop: 21, eyes: 6, effect: 4 }, lettering: 'accent' },
  { words: '첫걸음이 최고!', chatPrompt: '아직 서툴지만 오늘 처음 해봤어요.', parts: { pose: replyPoses.cheer, prop: 22, eyes: 1 } },
  { words: '내일 또 한 칸', chatPrompt: '오늘은 여기까지만 하고 쉬어야겠어요.', parts: { pose: replyPoses.unwind, eyes: 2, mouth: 7 } },
];

const lanternCuts: readonly ConceptCut[] = [
  { words: '조심히 와요', chatPrompt: '이제 집으로 출발해요.', parts: { pose: replyPoses.farewell, eyes: 3, mouth: 6 } },
  { words: '여기서 기다려요', chatPrompt: '어디쯤이에요?', parts: { pose: replyPoses.peek, eyes: 4, mouth: 0, prop: 20 } },
  { words: '잘 자요', chatPrompt: '저 먼저 자러 갈게요.', parts: { pose: replyPoses.sleep, eyes: 2, mouth: 7, effect: 8 } },
  { words: '같이 걸어요', chatPrompt: '잠깐 바람 쐴래요?', parts: { pose: replyPoses.invite, eyes: 14, mouth: 11 } },
];

export const conceptTemplates = [
  { id: 'otter', title: '답장 왔수달', character: '우편 수달 모루', summary: '일상 답장, 감사, 축하',
    starter: otterStarterIndex, cuts: postalReplyCuts, subject: '수달', coverIndices: [1, 2, 19] },
  { id: 'sparrow', title: '온기 한 모금', character: '목도리 참새 보리', summary: '위로와 응원',
    starter: sparrowStarterIndex, cuts: sparrowCuts, subject: '참새' },
  { id: 'hedgehog', title: '걱정은 접어 둬요', character: '고슴도치 담이', summary: '당황, 집중, 안도',
    starter: hedgehogStarterIndex, cuts: hedgehogCuts, subject: '고슴도치' },
  { id: 'clock', title: '약속은 똑딱', character: '알람시계 똑이', summary: '약속, 지각, 도착',
    starter: clockStarterIndex, cuts: clockCuts, subject: '알람시계' },
  { id: 'ember', title: '작은 일도 짝짝', character: '작은 불씨 포리', summary: '성취와 축하',
    starter: emberStarterIndex, cuts: emberCuts, subject: '불씨', coverIndices: [0, 1, 3] },
  { id: 'lantern', title: '밤 산책 루미', character: '등불 토끼 루미', summary: '산책, 약속, 잠들기 전 인사',
    starter: lanternStarterIndex, cuts: lanternCuts, subject: '루미' },
].map(template => {
  const appearance = fromStarter(template.starter);
  return { ...template, covers: (template.coverIndices ?? [0, 1, 2]).map(index => conceptDrawing(appearance, template.cuts[index])) };
});

export function newTemplateProject(template: typeof conceptTemplates[number]): Project {
  return conceptProject(template.title, fromStarter(template.starter), template.cuts);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const validIndex = (value: unknown, size: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < size;

function isPartTuning(value: unknown): value is PartTuning {
  return isRecord(value) && Object.entries(tuneFields).every(([field, [min, max]]) => {
    const amount = value[field];
    return typeof amount === 'number' && Number.isInteger(amount) && amount >= min && amount <= max;
  });
}

function isTuning(value: unknown): value is DrawingTuning {
  return isRecord(value) && Object.entries(value).every(([part, change]) => {
    if (!Object.hasOwn(tuneAnchors, part) || !isRecord(change)) return false;
    const { sides, spacing } = change;
    const supportsPair = Object.hasOwn(pairedOptions, part);
    return isPartTuning(change)
      && (spacing === undefined || (supportsPair && typeof spacing === 'number' && Number.isInteger(spacing)
        && spacing >= pairSpacingRange[0] && spacing <= pairSpacingRange[1]))
      && (sides === undefined || (supportsPair && isRecord(sides)
      && Object.entries(sides).every(([side, entry]) => (side === 'left' || side === 'right') && isPartTuning(entry))));
  });
}

function isInkStrokes(value: unknown): value is InkStroke[] {
  const isColor = (color: unknown) => typeof color === 'string' && /^#[a-f\d]{6}$/i.test(color);
  return Array.isArray(value) && value.length <= inkLimits.strokes && value.every(stroke =>
    isRecord(stroke) && isColor(stroke.color)
    && (stroke.fill === undefined || isColor(stroke.fill))
    && typeof stroke.width === 'number' && stroke.width >= inkLimits.minWidth && stroke.width <= inkLimits.maxWidth
    && Array.isArray(stroke.points) && stroke.points.length > 0 && stroke.points.length <= inkLimits.points
    && stroke.points.every(point => Array.isArray(point) && point.length === 2 && point.every(coordinate =>
      typeof coordinate === 'number' && coordinate >= inkLimits.min && coordinate <= inkLimits.max)));
}

function isInk(value: unknown): boolean {
  return isRecord(value) && Object.entries(value).every(([part, strokes]) => isInkPart(part) && isInkStrokes(strokes));
}

function isPlacement(value: unknown): value is InkPlacement {
  return isRecord(value) && Object.entries(placementFields).every(([key, [min, max]]) => {
    const number = value[key];
    return typeof number === 'number' && Number.isInteger(number) && number >= min && number <= max;
  });
}

function isInkLibrary(value: unknown): value is SavedInkPart[] {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  return value.every(item => {
    if (!isRecord(item) || typeof item.id !== 'string' || ids.has(item.id) || !isInkPart(item.part)
      || typeof item.name !== 'string' || !item.name.trim() || item.name.length > inkPartNameLimit
      || !isInkStrokes(item.strokes) || !item.strokes.length
      || (item.placement !== undefined && !isPlacement(item.placement))
      || (item.tuning !== undefined && (!isTunable(item.part) || !isPartTuning(item.tuning)))) return false;
    ids.add(item.id);
    return true;
  });
}

function isDrawing(value: unknown): value is Drawing {
  if (!isRecord(value) || !isRecord(value.parts) || !isRecord(value.outline)) return false;
  const selected = value.parts;
  const outline = value.outline;
  return parts.every(key => validIndex(selected[key], catalog[key].options.length))
    && (Object.keys(contours) as Contour[]).every(key => validIndex(outline[key], contours[key].length))
    && validIndex(value.color, shades.length) && typeof value.words === 'string' && value.words.length <= 24
    && (value.tuning === undefined || isTuning(value.tuning))
    && (value.ink === undefined || isInk(value.ink))
    && (value.inkPlacement === undefined || (isRecord(value.inkPlacement)
      && Object.entries(value.inkPlacement).every(([part, placement]) => isInkPart(part) && isPlacement(placement))))
    && (value.framing === undefined || (typeof value.framing === 'string' && Object.hasOwn(framings, value.framing)))
    && (value.mirrored === undefined || typeof value.mirrored === 'boolean')
    && (value.propGrip === undefined || value.propGrip === 'left' || value.propGrip === 'right')
    && (value.edgeStyle === undefined || (typeof value.edgeStyle === 'string' && Object.hasOwn(edgeStyles, value.edgeStyle)))
    && (value.lettering === undefined || value.lettering === 'hand' || value.lettering === 'accent');
}

function readDrawing(value: unknown): Drawing | undefined {
  if (!isRecord(value) || !isRecord(value.parts)) return;
  const drawing = { ...value, parts: { hood: 0, faceTrim: 0, headCharm: 0, ...value.parts } };
  return isDrawing(drawing) ? drawing : undefined;
}

export function readLooks(raw: string): Drawing[] {
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new Error('저장한 외형을 읽지 못했어요.');
  return value.map(item => {
    const drawing = readDrawing(item);
    if (!drawing) throw new Error('저장한 외형을 읽지 못했어요.');
    return drawing;
  });
}

export function readProjects(raw: string): Project[] {
  const file: unknown = JSON.parse(raw);
  if (!isRecord(file) || file.version !== 1 || !Array.isArray(file.projects)) throw new Error('미모티콘 작업 파일을 골라 주세요.');
  const ids = new Set<string>();
  return file.projects.map((item: unknown) => {
    if (!isRecord(item) || typeof item.id !== 'string' || ids.has(item.id) ||
        typeof item.name !== 'string' || item.name.length > 60 || typeof item.active !== 'string' || !Array.isArray(item.scenes)
        || (item.handDrawn !== undefined && typeof item.handDrawn !== 'boolean')
        || (item.savedInk !== undefined && !isInkLibrary(item.savedInk))) {
      throw new Error('작업 파일의 내용을 읽지 못했어요.');
    }
    ids.add(item.id);
    const sceneIds = new Set<string>();
    const scenes = item.scenes.map((scene: unknown): Scene => {
      const drawing = isRecord(scene) ? readDrawing(scene.drawing) : undefined;
      if (!isRecord(scene) || typeof scene.id !== 'string' || sceneIds.has(scene.id) || !drawing
        || (scene.chatPrompt !== undefined && (typeof scene.chatPrompt !== 'string' || scene.chatPrompt.length > chatPromptLimit))
        || (scene.reviewed !== undefined && typeof scene.reviewed !== 'boolean')) {
        throw new Error('작업 파일에 읽을 수 없는 장면이 있어요.');
      }
      sceneIds.add(scene.id);
      const situation = typeof scene.situation === 'string' && Object.hasOwn(situations, scene.situation)
        ? scene.situation as Situation : undefined;
      return { id: scene.id, drawing, situation, chatPrompt: scene.chatPrompt, reviewed: scene.reviewed };
    });
    if (!sceneIds.has(item.active)) throw new Error('작업 파일에 열린 장면이 없어요.');
    return { id: item.id, name: item.name, active: item.active, scenes, handDrawn: item.handDrawn, savedInk: item.savedInk };
  });
}
