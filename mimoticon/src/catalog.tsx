// 화면 시안의 미모티콘 부품. 좌표는 같은 얼굴 기준을 공유한다.
export const catalog = {
  face: { label: "얼굴", viewBox: "18 10 64 61", options: [
    { label: "둥근형", art: <><circle cx="50" cy="41" r="26"/></> },
    { label: "둥근 네모", art: <><rect x="23" y="15" width="54" height="52" rx="12"/></> },
    { label: "세모형", art: <><path d="M25 21Q49 10 75 21Q82 25 71 42L57 65Q50 74 43 65L29 42Q18 25 25 21Z"/></> },
    { label: "배 모양", art: <><path d="M50 14Q67 14 69 32Q86 66 53 68Q20 69 26 47Q32 14 50 14Z"/></> },
    { label: "구름형", art: <><path d="M27 31Q26 18 40 21Q48 8 59 20Q74 15 74 31Q87 36 77 49Q82 64 65 63Q51 76 41 65Q22 69 23 53Q11 43 27 31Z"/></> },
    { label: "납작한 타원", art: <><ellipse cx="50" cy="41" rx="29" ry="22"/></> },
    { label: "볼빵빵형", art: <><path d="M25 35Q25 14 50 14Q75 14 75 35Q88 48 76 60Q69 68 50 68Q31 68 24 60Q12 48 25 35Z"/></> },
    { label: "솜뭉치형", art: <><path d="M22 38Q15 28 28 23Q24 11 41 16Q50 7 60 17Q77 10 77 27Q89 30 79 44Q86 56 73 60Q70 70 57 65Q47 74 39 65Q24 69 25 57Q11 50 22 38Z"/></> },
    { label: "물방울형", art: <><path d="M54 13Q65 16 74 35Q85 54 70 64Q64 68 49 68Q30 68 24 58Q18 48 28 33Q43 11 54 13Z"/></> },
  ] },
  ears: { label: "귀", viewBox: "19 3 62 37", options: [
    { label: "동글 귀", art: <><circle cx="28" cy="20" r="9"/><circle cx="72" cy="20" r="9"/></> },
    { label: "뾰족 귀", art: <><path d="M21 29L23 8L42 21M58 21L77 8L79 29Z"/></> },
    { label: "접힌 귀", art: <><path d="M34 24Q14 4 18 32Q20 42 30 35M66 24Q86 4 82 32Q80 42 70 35"/></> },
    { label: "귀 없이", art: null },
    { label: "짝짝이 귀", art: <><path d="M21 29Q11 17 19 10Q26 5 34 19L37 26ZM67 21Q76 8 85 16Q90 25 76 31Z"/></> },
    { label: "작은 새싹", art: <><path d="M50 19Q47 10 53 6M52 13Q44 13 41 6Q50 5 52 13Zm1-2Q56 3 64 4Q62 11 53 11Z"/></> },
  ] },
  marks: { label: "무늬", viewBox: "28 19 44 42", options: [
    { label: "무늬 없이", art: null },
    { label: "이마 줄", art: <><path d="M43 23l2 5m5-7v6m7-4-2 5"/></> },
    { label: "점 세 개", art: <><path d="M32 51h.1m4-2h.1m3 3h.1m22 0h.1m3-3h.1m4 2h.1"/></> },
    { label: "미니 별", art: <><path d="M50 20l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/></> },
    { label: "한쪽 볼 점", art: <><path d="M35 49h.1m-4 2h.1" strokeWidth="2.8"/></> },
  ] },
  brows: { label: "눈썹", viewBox: "30 27 40 15", options: [
    { label: "짧은 선", art: <><path d="M34 35h8m16 0h8"/></> },
    { label: "둥근 선", art: <><path d="M34 36q4-6 9-1m14 0q5-5 9 1"/></> },
    { label: "모인 눈썹", art: <><path d="m34 32 9 4m14 0 9-4"/></> },
    { label: "눈썹 없이", art: null },
    { label: "피곤한 눈썹", art: <><path d="M34 37l8-4m16 0 8 4"/></> },
  ] },
  eyes: { label: "눈", viewBox: "30 37 40 17", options: [
    { label: "점눈", art: <><path d="M39 43h.1m22 0h.1" strokeWidth="4"/></> },
    { label: "웃는 눈", art: <><path d="M34 45q5-9 10 0m12 0q5-9 10 0"/></> },
    { label: "감은 눈", art: <><path d="M34 42q5 7 10 0m12 0q5 7 10 0"/></> },
    { label: "윙크", art: <><path d="M34 45q5-9 10 0m17-2h.1"/></> },
    { label: "길쭉 눈", art: <><ellipse cx="39" cy="43" rx="2.3" ry="4"/><ellipse cx="61" cy="43" rx="2.3" ry="4"/></> },
    { label: "졸린 눈", art: <><path d="M34 44h10m12 0h10m-17 9h.1"/></> },
  ] },
  nose: { label: "코", viewBox: "39 41 22 17", options: [
    { label: "작은 점", art: <><circle cx="50" cy="49" r="1.5"/></> },
    { label: "세모 코", art: <><path d="M47 50l3-5 3 5Z"/></> },
    { label: "코 없이", art: null },
  ] },
  mouth: { label: "입", viewBox: "37 48 26 17", options: [
    { label: "미소", art: <><path d="M44 53q6 7 12 0"/></> },
    { label: "동그란 입", art: <><circle cx="50" cy="55" r="4"/></> },
    { label: "활짝", art: <><path d="M43 53h14q-7 12-14 0Z"/></> },
    { label: "일자 입", art: <><path d="M45 55h10"/></> },
    { label: "삐죽 입", art: <><path d="M44 55q4-5 7 0q3-5 6-2"/></> },
  ] },
  cheeks: { label: "볼터치", viewBox: "24 45 52 16", options: [
    { label: "둥근 볼", art: <><circle cx="33" cy="52" r="3"/><circle cx="67" cy="52" r="3"/></> },
    { label: "빗금 볼", art: <><path d="m30 54 3-4m1 4 3-4m26 4 3-4m1 4 3-4"/></> },
    { label: "볼터치 없이", art: null },
  ] },
  body: { label: "몸통", viewBox: "28 60 44 33", options: [
    { label: "둥근 몸", art: <><ellipse cx="50" cy="74" rx="13" ry="14"/></> },
    { label: "네모 몸", art: <><rect x="36" y="63" width="28" height="24" rx="5"/></> },
    { label: "물방울 몸", art: <><path d="M50 61q-21 21-9 26q9 5 18 0q12-5-9-26Z"/></> },
  ] },
  pose: { label: "동작", viewBox: "19 60 62 33", options: [
    { label: "손 흔들기", art: <><path d="M38 73 28 63m34 10 11-14M45 86l-5 5m15-5 5 5"/></> },
    { label: "두 팔 들기", art: <><path d="M38 74 24 64m38 10 14-10M45 86v6m10-6v6"/></> },
    { label: "손 모으기", art: <><path d="M39 75q4 9 11 3q7 6 11-3M45 86l-2 5m12-5 2 5"/></> },
    { label: "한 발 들기", art: <><path d="M39 75 30 79m31-4 9 4m-25 7-8-4m18 4 5 6"/></> },
    { label: "컵 들기", art: <><path d="M38 74 30 64m32 10 7 5M45 86l-5 5m15-5 5 5"/></> },
    { label: "깜짝 놀라기", art: <><path d="M38 73 29 61m33 12 9-12M45 86l-8 3m18-3 8 3"/></> },
  ] },
  effect: { label: "효과", viewBox: "73 17 25 30", options: [
    { label: "효과 없이", art: null },
    { label: "반짝임", art: <><path d="M85 22v12m-6-6h12m0 7v6m-3-3h6"/></> },
    { label: "놀람선", art: <><path d="m81 30 5-9m1 13 8-5m-7 11h8"/></> },
    { label: "졸음선", art: <><path d="M81 25h6l-6 7h6m1-14h5l-5 5h5"/></> },
    { label: "축하 조각", art: <><path d="m81 17 4 4m6-5-1 5m-5 6 4 2m3 8 3-3m-17 6 3 2"/></> },
    { label: "땀방울", art: <><path d="M86 25q-8 9 0 11q8-2 0-11Z"/></> },
  ] },
  prop: { label: "소품", viewBox: "5 62 21 30", options: [
    { label: "소품 없이", art: null },
    { label: "작은 깃발", art: <><path d="M9 87V66l14 4-14 5"/></> },
    { label: "작은 꽃", art: <><path d="M14 87V73m0 9 5-4"/><circle cx="14" cy="70" r="4"/></> },
    { label: "찻잔", art: <><path d="M8 75h11v6q0 5-5 5t-6-5Zm11 2q7-2 4 3l-4 2"/></> },
    { label: "출근 커피", art: <><path d="M21 56h12l-2 14h-8Zm-1 0h14m-11-4h8m-7 10h6" fill="#FFF9F4"/></> },
    { label: "축하 폭죽", art: <><path d="m8 81 6-17 10 10Zm7-20 4-5m1 8 6-3m-2 7 6-1"/></> },
    { label: "하트 편지", art: <><path d="M5 70h18v14H5Zm0 1 9 7 9-7m-9-5q-8-6-4-8q2-1 4 2q2-3 4-2q4 2-4 8Z" fill="#FFF9F4"/></> },
    { label: "작은 손팻말", art: <><path d="M14 88V75"/><rect x="5" y="63" width="18" height="13" rx="2" fill="#FFF9F4"/><path d="M10 69h8"/></> },
  ] },
  back: { label: "배경", viewBox: "0 0 100 100", options: [
    { label: "투명", art: null },
    { label: "종이색", art: <><rect width="100" height="100" rx="9" fill="#FFF9F4" stroke="none"/></> },
    { label: "옅은 초록", art: <><rect width="100" height="100" rx="9" fill="#F8EDC6" stroke="none"/></> },
    { label: "점무늬", art: <><rect width="100" height="100" rx="9" fill="#FFF9F4" stroke="none"/><path d="M15 18h.1m15-6h.1m55 13h.1m-6 45h.1m-64 3h.1m12 14h.1m60-2h.1"/></> },
  ] },
} as const;
export const starters = [
  {
    "label": "볼빵빵 모찌",
    "parts": {
      "face": 6,
      "ears": 3,
      "marks": 4,
      "brows": 3,
      "eyes": 0,
      "nose": 2,
      "cheeks": 0
    },
    "color": 2
  },
  {
    "label": "접힌 귀 솜뭉치",
    "parts": {
      "face": 7,
      "ears": 4,
      "marks": 1,
      "brows": 1,
      "eyes": 1,
      "nose": 2,
      "body": 1
    },
    "color": 1
  },
  {
    "label": "새싹 물방울",
    "parts": {
      "face": 8,
      "ears": 5,
      "marks": 0,
      "brows": 3,
      "eyes": 4,
      "nose": 2,
      "body": 2
    },
    "color": 0
  }
];
export const scenes = [
  {
    "label": "출근했어요",
    "parts": {
      "brows": 4,
      "eyes": 5,
      "mouth": 1,
      "cheeks": 0,
      "pose": 4,
      "effect": 3,
      "prop": 4,
      "back": 1
    }
  },
  {
    "label": "축하해요!",
    "parts": {
      "brows": 1,
      "eyes": 1,
      "mouth": 2,
      "cheeks": 1,
      "pose": 1,
      "effect": 4,
      "prop": 5,
      "back": 2
    }
  },
  {
    "label": "고마워요",
    "parts": {
      "brows": 2,
      "eyes": 2,
      "mouth": 0,
      "cheeks": 0,
      "pose": 2,
      "effect": 1,
      "prop": 6,
      "back": 3
    }
  },
  {
    "label": "잠깐만요",
    "parts": {
      "brows": 0,
      "eyes": 4,
      "mouth": 1,
      "cheeks": 2,
      "pose": 5,
      "effect": 5,
      "prop": 7,
      "back": 1
    }
  },
  {
    "label": "좋은 밤",
    "parts": {
      "brows": 4,
      "eyes": 5,
      "mouth": 3,
      "cheeks": 1,
      "pose": 3,
      "effect": 3,
      "prop": 0,
      "back": 2
    }
  },
  {
    "label": "정말요?",
    "parts": {
      "brows": 2,
      "eyes": 4,
      "mouth": 1,
      "cheeks": 0,
      "pose": 5,
      "effect": 2,
      "prop": 0,
      "back": 3
    }
  }
];
