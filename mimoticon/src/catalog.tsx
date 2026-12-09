import type { ReactNode } from 'react';
import { curledOtterBody, laughingOtterBody, runningOtterBody, RefinedSparrowBody, refinedBodies, refinedEars, refinedEyes, refinedFaces, refinedMarks, refinedNoses } from './refinedCharacterArt';

// 몸통 뒤에 놓이는 팔다리. 어깨와 발목을 몸 안쪽까지 그려 부품 사이에 틈이 생기지 않게 한다.
const standingFeet = 'M39 82C38 86 34 88 35 92C36 95 43 95 46 91L48 85Z M61 82C62 86 66 88 65 92C64 95 57 95 54 91L52 85Z';
const closeFeet = 'M43 83C42 87 38 88 39 92C40 95 46 95 48 92L50 86Z M57 83C58 87 62 88 61 92C60 95 54 95 52 92L50 86Z';

function Limbs({ left, right, feet = standingFeet }: { left: string; right?: string; feet?: string }) {
  return <>
    <path d={feet} />
    <path d={left} />
    {right ? <path d={right} /> : <path d={left} transform="translate(100 0) scale(-1 1)" />}
  </>;
}

export function JoinedPaws() {
  return <>
    <path d="M34 74C38 75 42 76 46 74C49 73 51 76 49 79C47 84 39 86 34 82Z"/>
    <path d="M66 74C62 75 58 76 54 74C51 73 49 76 51 79C53 84 61 86 66 82Z"/>
    <path d="M45 78l1 2m9-2-1 2" fill="none" strokeWidth="1.15" opacity=".55"/>
  </>;
}

function SparrowBody({ wings = true }: { wings?: boolean }) {
  return <>
    {wings && <path d="M36 71Q24 66 16 74Q21 82 33 85M65 70Q77 66 84 74Q81 81 68 84"/>}
    <path d="M33 68Q38 59 51 60Q65 61 69 75Q73 88 61 93Q44 98 33 88Q27 81 33 68Z"/>
    <path d="M40 77Q48 71 59 77Q65 84 57 89Q46 93 39 86Q36 82 40 77Z" fill="#FFF1D7" stroke="none"/>
    <path d="M34 66Q49 71 66 65L69 71Q62 75 58 74L66 86L59 89L51 76Q41 76 33 72Z" fill="#CA725D"/>
    <path d="m58 76 5 8m-25-12 10 2" fill="none" stroke="#F2BA9F" strokeWidth="1.25"/>
  </>;
}

// 작업 파일에는 부품 번호를 저장하므로 기존 동작 뒤에 새 동작을 붙인다.
export const replyPoses = {
  peek: 8, walk: 9, cheer: 10, sleep: 11, give: 12, flag: 13,
  bow: 14, invite: 15, stretch: 16, shrug: 17, roll: 18, farewell: 19,
  pause: 20, comfort: 21, slump: 22,
  nod: 23, point: 24, hug: 25, dash: 26, hide: 27, offer: 28,
  mail: 29, stamp: 30, drift: 31,
  cup: 32, pour: 33, fold: 34, launch: 35,
  letterHold: 36, stampHand: 37, floatHands: 38,
  checkTime: 39, clap: 40,
  shySend: 41, shelter: 42, paperPanic: 43, unwind: 44, ringingRun: 45, flare: 46,
  focusFold: 47, bellyBow: 48,
  letterLeap: 49, squeezeHug: 50, curlNap: 51,
  satchelRun: 52, lowApology: 53, bellyLaugh: 54,
} as const;

export const foregroundPaws: Partial<Record<number, ReactNode>> = {
  2: <JoinedPaws />,
  6: <>
    <path d="M34 73C37 71 40 72 43 74L47 77C49 79 46 83 43 82C38 81 34 78 34 73Z"/>
    <path d="M66 69C63 67 60 69 58 71L54 74C51 77 54 80 57 79C61 78 65 75 66 69Z"/>
    <path d="m42 77 2 2m14-4 2-2" fill="none" strokeWidth="1.1"/>
  </>,
  7: <path d="M62 70C58 70 54 72 50 73C46 74 47 79 51 80C57 81 64 77 62 70Z"/>,
  9: <path d="M60 73C63 69 68 66 71 68C75 71 71 76 66 78C62 79 58 77 60 73Z"/>,
  [replyPoses.comfort]: <>
    <path d="M62 80Q66 74 75 75Q85 75 89 84Q82 91 66 88Z" fill="#E0DEAE"/>
    <path d="M58 74C65 70 67 67 74 67C79 67 82 71 79 75C75 79 65 79 61 81Z"/>
    <path d="m80 64 2-4m3 8 5-2" fill="none" strokeWidth="1.4"/>
  </>,
  [replyPoses.hide]: <path d="M29 68C25 64 25 57 29 55C31 53 33 54 35 56C37 54 40 55 41 58C44 65 41 71 36 73Z M71 68C75 64 75 57 71 55C69 53 67 54 65 56C63 54 60 55 59 58C56 65 59 71 64 73Z"/>,
  [replyPoses.offer]: <path d="M33 75C37 72 42 73 46 76L50 80C46 85 38 84 34 81Z M67 75C63 72 58 73 54 76L50 80C54 85 62 84 66 81Z"/>,
  [replyPoses.mail]: <>
    <path d="M33 70l28-4 4 18-28 4Z" fill="#FFF3D9"/>
    <path d="m34 71 15 8 12-12" fill="none" strokeWidth="1.45"/>
    <path d="M49 78C44 76 45 72 48 74C50 70 54 73 52 76Z" fill="#E88570" stroke="none"/>
    <path d="M35 77q6-2 8 3q0 4-7 5q-5-1-5-4Zm26-5q-5 1-4 5q2 4 7 2q5-3 2-6Z"/>
  </>,
  [replyPoses.stamp]: <>
    <path d="m46 81 21-3 4 10-22 3Z" fill="#FFF3D9"/>
    <path d="m48 82 11 3 8-7m-10 9 6-1" fill="none" strokeWidth="1.15"/>
    <path d="M55 76h16v5H54Z" fill="#438C85"/>
    <path d="m59 76 1-5q-4-6 2-7q6-1 6 3l-2 9Z" fill="#70ADA5"/>
    <path d="M60 68q-7-1-6 4q2 4 9 1q2-4-3-5Z"/>
    <path d="m74 73 4-3m-4 7 5-1" fill="none" strokeWidth="1.5"/>
  </>,
  [replyPoses.drift]: <>
    <path d="M48 78l19-4 4 11-18 4Z" fill="#FFF3D9"/>
    <path d="m49 79 11 5 7-9" fill="none" strokeWidth="1.25"/>
    <path d="M57 76q7-3 10 2q-1 5-8 4q-3-1-2-6Z"/>
  </>,
  [replyPoses.cup]: <path d="M34 73Q40 71 44 76Q46 82 39 83Q33 81 34 73Z M66 73Q60 71 56 76Q54 82 61 83Q67 81 66 73Z"/>,
  [replyPoses.pour]: <path d="M35 74Q44 71 47 77Q47 83 39 83Q33 83 35 74Z M62 67Q68 61 73 65Q75 70 70 74Q63 78 60 73Z"/>,
  [replyPoses.fold]: <path d="M33 76Q36 71 44 74Q50 77 47 82Q44 86 37 83Q32 81 33 76Z M67 76Q64 71 56 74Q50 77 53 82Q56 86 63 83Q68 81 67 76Z"/>,
  [replyPoses.letterHold]: <path d="M35 77q6-2 8 3q0 4-7 5q-5-1-5-4Zm26-5q-5 1-4 5q2 4 7 2q5-3 2-6Z"/>,
  [replyPoses.stampHand]: <path d="M60 68q-7-1-6 4q2 4 9 1q2-4-3-5Z"/>,
  [replyPoses.floatHands]: <path d="M57 76q7-3 10 2q-1 5-8 4q-3-1-2-6Z"/>,
  [replyPoses.clap]: <JoinedPaws />,
  [replyPoses.shySend]: <path d="M36 79Q43 77 46 81Q47 85 41 87Q35 87 34 83Z M60 74Q63 70 66 71Q70 73 67 78Q63 82 60 80Z"/>,
  [replyPoses.focusFold]: <path d="M35 78Q42 73 47 76Q51 80 46 83Q41 86 35 83Z M65 78Q58 73 53 76Q49 80 54 83Q59 86 65 83Z"/>,
  [replyPoses.letterLeap]: <>
    <path d="M32 72C36 74 42 73 44 76C47 80 43 83 39 83Q34 83 31 79Z M62 66Q66 65 70 68Q73 72 69 75Q64 77 61 72Z"/>
    <path d="m38 77 2 2m25-10 2 2" fill="none" strokeWidth="1.05" opacity=".55"/>
  </>,
  [replyPoses.squeezeHug]: <>
    <path d="M31 72C35 69 42 72 45 76C47 79 45 82 41 82Q33 82 30 77Z M69 71C65 68 58 71 55 75C53 78 55 81 59 81Q67 81 70 76Z"/>
    <path d="m38 75 2 2m23-3-2 2" fill="none" strokeWidth="1.05" opacity=".58"/>
  </>,
};

export const leafBlanket = 6;
export const heartCushion = 23;
export const replyEffects = { check: 10, hearts: 11, sunrise: 12 } as const;
export const poseHeads: Partial<Record<number, string>> = {
  [replyPoses.peek]: 'translate(10 27) scale(.78)',
  [replyPoses.walk]: 'translate(9 4) rotate(12 50 55)',
  [replyPoses.cheer]: 'translate(-4 0) rotate(-6 50 64)',
  [replyPoses.sleep]: 'translate(1 30) rotate(-25 43 50) scale(.8)',
  [replyPoses.give]: 'translate(-3 7) rotate(9 50 58)',
  [replyPoses.flag]: 'translate(12 -2) rotate(7 50 61)',
  [replyPoses.bow]: 'translate(0 11) rotate(17 50 55)',
  [replyPoses.invite]: 'translate(4 2) rotate(7 50 60)',
  [replyPoses.stretch]: 'translate(0 -3)',
  [replyPoses.shrug]: 'translate(-2 4) rotate(-11 50 60)',
  [replyPoses.roll]: 'translate(-3 13) rotate(-32 50 59) scale(.94)',
  [replyPoses.farewell]: 'translate(-5 3) rotate(-14 50 62)',
  [replyPoses.pause]: 'translate(-4 3) rotate(-7 50 59)',
  [replyPoses.comfort]: 'translate(-9 11) rotate(11 50 59)',
  [replyPoses.slump]: 'translate(-14 44) rotate(-13 50 56) scale(1.01 .67)',
  [replyPoses.nod]: 'translate(0 7) rotate(9 50 55)',
  [replyPoses.point]: 'translate(0 1) rotate(-9 50 54)',
  [replyPoses.hug]: 'translate(0 3)',
  [replyPoses.dash]: 'translate(10 2) rotate(16 50 60)',
  [replyPoses.hide]: 'translate(0 7) scale(1 .95)',
  [replyPoses.offer]: 'translate(0 5) rotate(-4 50 58)',
  [replyPoses.mail]: 'translate(-1 -3) rotate(-5 50 55)',
  [replyPoses.stamp]: 'translate(-3 -4) rotate(7 50 64)',
  [replyPoses.drift]: 'translate(-4 25) rotate(-17 45 54) scale(.94 .84)',
  [replyPoses.cup]: 'translate(0 -2)',
  [replyPoses.pour]: 'translate(-4 1) rotate(6 50 58)',
  [replyPoses.fold]: 'translate(0 3) rotate(-4 50 62)',
  [replyPoses.launch]: 'translate(0 0) rotate(7 50 60)',
  [replyPoses.letterHold]: 'translate(-1 -3) rotate(-5 50 55)',
  [replyPoses.stampHand]: 'translate(-3 -4) rotate(7 50 64)',
  [replyPoses.floatHands]: 'translate(-4 25) rotate(-17 45 54) scale(.94 .84)',
  [replyPoses.checkTime]: 'translate(-2 2) rotate(9 50 60)',
  [replyPoses.clap]: 'translate(0 -3) rotate(-6 50 58)',
  [replyPoses.shySend]: 'translate(-4 7) rotate(-15 50 58)',
  [replyPoses.shelter]: 'translate(0 8) scale(1 .96)',
  [replyPoses.paperPanic]: 'translate(0 -3) rotate(-7 50 57)',
  [replyPoses.unwind]: 'translate(0 29) scale(1 .71)',
  [replyPoses.ringingRun]: 'translate(10 1) rotate(22 50 57)',
  [replyPoses.flare]: 'translate(0 -1) rotate(8 50 57)',
  [replyPoses.focusFold]: 'translate(0 7) rotate(7 50 57) scale(1 .94)',
  [replyPoses.bellyBow]: 'translate(-3 31) rotate(-15 50 56) scale(1 .72)',
  [replyPoses.letterLeap]: 'translate(8 -6) rotate(12 50 59)',
  [replyPoses.squeezeHug]: 'translate(0 5) scale(1 .96)',
  [replyPoses.curlNap]: 'translate(-7 23) rotate(-20 50 58) scale(.88 .86)',
  [replyPoses.satchelRun]: 'translate(11 1) rotate(15 50 60) scale(.94)',
  [replyPoses.lowApology]: 'translate(-10 24) rotate(-12 48 60) scale(.94 .81)',
  [replyPoses.bellyLaugh]: 'translate(-5 29) rotate(-30 46 58) scale(.84)',
};
export const poseBodies: Partial<Record<number, string>> = {
  [replyPoses.sleep]: 'translate(-7 28) scale(1.16 .72)',
  [replyPoses.roll]: 'translate(10 17) rotate(-13 55 70) scale(1 .83)',
  [replyPoses.slump]: 'translate(-2 36) scale(1.21 .62)',
  [replyPoses.drift]: 'translate(7 28) rotate(12 52 75) scale(.96 .72)',
  [replyPoses.floatHands]: 'translate(7 28) rotate(12 52 75) scale(.96 .72)',
  [replyPoses.shelter]: 'translate(-6 14) scale(1.12 .87)',
  [replyPoses.unwind]: 'translate(-7 28) scale(1.14 .72)',
  [replyPoses.bellyBow]: 'translate(5 32) rotate(8 50 73) scale(1 .67)',
  [replyPoses.letterLeap]: 'translate(0 -7) rotate(13 50 78)',
  [replyPoses.curlNap]: 'translate(1 24) scale(1 .76)',
  [replyPoses.lowApology]: 'translate(1 24) rotate(5 50 75) scale(1 .72)',
};
export const firstRefinedFace = 25;
export const poseFaces: Partial<Record<number, Partial<Record<number, number>>>> = {
  [replyPoses.paperPanic]: { 18: 21, 27: 30 },
  [replyPoses.unwind]: { 18: 22, 20: 24, 27: 31, 29: 33 },
  [replyPoses.bellyBow]: { 18: 22, 27: 31 },
  [replyPoses.flare]: { 20: 23, 29: 32 },
};
export const poseEars: Partial<Record<number, Partial<Record<number, number>>>> = {
  [replyPoses.ringingRun]: { 15: 16, 18: 19 },
};
export const poseBodyArt: Partial<Record<number, Partial<Record<number, ReactNode>>>> = {
  [replyPoses.shelter]: { 12: <SparrowBody wings={false} />, 17: <RefinedSparrowBody wings={false} /> },
  [replyPoses.curlNap]: { 16: curledOtterBody },
  [replyPoses.satchelRun]: { 16: runningOtterBody },
  [replyPoses.bellyLaugh]: { 16: laughingOtterBody },
};

export const posedBlanket: Partial<Record<number, { behind: ReactNode; front?: ReactNode }>> = {
  [replyPoses.peek]: {
    behind: <>
      <path d="M14 76C14 54 27 28 43 24C63 18 78 34 84 51C87 61 88 71 84 78C72 90 32 93 14 76Z" fill="#A8B77B"/>
      <path d="M19 69C22 49 30 31 44 27C51 25 59 27 64 31C42 25 30 50 29 68Z" fill="#C6CE95" stroke="none"/>
    </>,
    front: <>
      <path d="M14 73C20 66 31 68 37 72C52 81 72 77 86 66C86 74 89 80 93 83C74 92 55 95 34 91C22 89 15 84 14 73Z" fill="#C6CE95"/>
      <path d="M21 78C38 87 57 90 80 80M40 85l-4-6m21 8 5-6" fill="none" stroke="#667549" strokeWidth="1.45"/>
      <path d="M33 72C30 69 30 66 33 65C36 65 39 68 40 72C40 76 35 75 33 72Z" strokeWidth="1.7"/>
    </>,
  },
  [replyPoses.walk]: {
    behind: <>
      <path d="M43 61C39 72 31 79 20 81L8 81C17 89 28 92 42 89C53 88 67 82 71 75C72 71 69 65 66 63Z" fill="#A8B77B"/>
      <path d="M12 83C31 86 54 80 66 67C59 83 32 95 12 83Z" fill="#C6CE95" stroke="none"/>
      <path d="M20 85C34 85 53 78 63 69M37 83l1-5m10 1-5-2" fill="none" stroke="#667549" strokeWidth="1.45"/>
    </>,
  },
  [replyPoses.sleep]: {
    behind: <>
      <path d="M10 81C9 63 26 47 48 49C71 46 88 54 93 68C102 86 81 93 54 94C31 95 14 91 10 81Z" fill="#A8B77B"/>
      <path d="M55 53C72 47 88 53 93 68C85 64 72 64 60 71Z" fill="#E0DEAE" stroke="none"/>
    </>,
    front: <>
      <path d="M11 76C22 82 40 83 53 76C63 69 66 62 77 62C87 62 93 68 94 76C95 88 78 93 56 94C30 96 11 90 11 76Z" fill="#C6CE95"/>
      <path d="M19 84C46 92 75 85 84 72m-29 13 2-5m13 1 5 1" fill="none" stroke="#667549" strokeWidth="1.45"/>
      <path d="M77 69c8 1 7 8 0 9m4-8 4 1" fill="none" stroke="#667549" strokeWidth="1.3"/>
    </>,
  },
  [replyPoses.give]: {
    behind: <>
      <path d="M30 67C41 67 56 61 64 62C71 69 68 79 77 83C65 92 43 94 32 87C24 82 25 73 30 67Z" fill="#ABB67C"/>
      <path d="M30 73Q43 87 68 84" fill="none" stroke="#667549" strokeWidth="1.5"/>
    </>,
    front: <>
      <path d="M26 75C29 70 36 69 42 72L45 78C38 82 30 81 26 75Zm41 0C64 69 58 68 53 72L50 77C56 82 64 80 67 75Z"/>
      <path d="M33 73Q40 74 46 71Q53 73 61 69C58 78 53 85 48 87C43 83 36 79 33 73Z" fill="#CDD39A"/>
      <path d="M46 77C34 72 37 63 44 65Q47 66 48 70Q52 64 57 67C62 73 53 79 48 81Z" fill="#EAA18B" strokeWidth="1.8"/>
      <path d="M42 70q1-2 3-1" fill="none" stroke="#F9D1B5" strokeWidth="1.2"/>
    </>,
  },
  [replyPoses.flag]: {
    behind: <>
      <path d="M28 69C38 65 53 68 64 60Q67 72 77 78C67 88 49 87 39 85Q30 84 28 69Z" fill="#ABB67C"/>
      <path d="M32 74Q48 81 68 77" fill="none" stroke="#667549" strokeWidth="1.5"/>
      <path d="M27 68Q23 49 23 31" fill="none"/>
      <path d="M24 49C15 44 8 41 6 30Q4 25 5 17C13 20 31 18 34 30C36 39 31 44 24 49Z" fill="#C6CE95"/>
      <path d="M26 45Q23 34 12 25m10 9-8-2m11 6 3-8" fill="none" stroke="#667549" strokeWidth="1.4"/>
    </>,
    front: <path d="M24 56C21 55 19 58 20 61C22 64 26 64 29 62C31 60 30 57 27 58Q26 55 24 56Z"/>,
  },
  [replyPoses.roll]: {
    behind: <>
      <path d="M49 62C62 55 84 63 88 73C94 87 75 96 61 91C55 89 49 83 45 78Z" fill="#A8B77B"/>
      <path d="M59 66q5 15 23 16m-15-8 8-3" fill="none" stroke="#667549" strokeWidth="1.45"/>
    </>,
    front: <path d="M56 76C52 73 47 75 49 79C51 83 59 85 63 81C64 78 61 75 56 76Z"/>,
  },
  [replyPoses.comfort]: {
    behind: <>
      <path d="M26 70C34 64 47 66 56 74C62 81 61 88 53 91C43 96 25 92 23 85C21 80 22 74 26 70Z" fill="#ABB67C"/>
      <path d="M24 80Q35 86 53 83" fill="none" stroke="#667549" strokeWidth="1.5"/>
    </>,
    front: <>
      <path d="M61 83C63 73 74 72 83 75Q93 78 96 86C88 94 66 93 59 89Z" fill="#C6CE95"/>
      <path d="M64 86q13 4 27 0m-16 2 3-6" fill="none" stroke="#667549" strokeWidth="1.6"/>
      <path d="M57 74C63 71 68 67 74 67C80 67 83 71 80 75C76 80 65 79 60 81Z"/>
      <path d="m75 73-1 2m5-13 2-4m4 8 5-2" fill="none" stroke="#986C51" strokeWidth="1.7"/>
    </>,
  },
  [replyPoses.slump]: {
    behind: <>
      <path d="M47 72C59 64 80 67 86 76C91 84 84 91 73 92L40 92C31 89 36 79 47 72Z" fill="#A8B77B"/>
      <path d="M55 77Q67 86 80 82m-19 3 4-4" fill="none" stroke="#667549" strokeWidth="1.5"/>
    </>,
    front: <path d="M36 83C29 80 27 82 25 85C22 88 15 88 15 92C16 96 30 95 36 91Z"/>,
  },
};

export const catalog = {
  face: { label: "얼굴", viewBox: "10 8 80 67", options: [
    { label: "둥근형", art: <><circle cx="50" cy="41" r="26"/></> },
    { label: "둥근 네모", art: <><rect x="23" y="15" width="54" height="52" rx="12"/></> },
    { label: "세모형", art: <><path d="M25 21Q49 10 75 21Q82 25 71 42L57 65Q50 74 43 65L29 42Q18 25 25 21Z"/></> },
    { label: "배 모양", art: <><path d="M50 14Q67 14 69 32Q86 66 53 68Q20 69 26 47Q32 14 50 14Z"/></> },
    { label: "구름형", art: <><path d="M27 31Q26 18 40 21Q48 8 59 20Q74 15 74 31Q87 36 77 49Q82 64 65 63Q51 76 41 65Q22 69 23 53Q11 43 27 31Z"/></> },
    { label: "납작한 타원", art: <><ellipse cx="50" cy="41" rx="29" ry="22"/></> },
    { label: "볼빵빵형", art: <><path d="M25 35Q25 14 50 14Q75 14 75 35Q88 48 76 60Q69 68 50 68Q31 68 24 60Q12 48 25 35Z"/></> },
    { label: "솜뭉치형", art: <><path d="M22 38Q15 28 28 23Q24 11 41 16Q50 7 60 17Q77 10 77 27Q89 30 79 44Q86 56 73 60Q70 70 57 65Q47 74 39 65Q24 69 25 57Q11 50 22 38Z"/></> },
    { label: "물방울형", art: <><path d="M54 13Q65 16 74 35Q85 54 70 64Q64 68 49 68Q30 68 24 58Q18 48 28 33Q43 11 54 13Z"/></> },
    { label: "밤톨형", art: <path d="M26 22Q41 11 50 16Q59 11 74 22Q85 29 80 45Q76 60 50 70Q24 60 20 45Q15 29 26 22Z"/> },
    { label: "팬케이크형", art: <path d="M24 26Q35 19 51 20Q72 19 80 29Q90 41 76 52Q68 63 46 63Q24 63 18 50Q11 37 24 26Z"/> },
    { label: "말랑 마름모형", art: <path d="M46 15Q50 11 54 15L79 34Q86 41 79 49L56 68Q50 74 44 68L21 49Q14 41 21 34Z"/> },
    { label: "긴 조약돌형", art: <path d="M42 9C54 5 67 12 72 26C80 46 73 63 62 69C51 76 34 70 28 57C21 43 24 15 42 9Z"/> },
    { label: "펼친 부채형", art: <path d="M16 27C20 13 35 12 48 20C60 11 77 10 83 23C93 42 78 53 61 66C54 72 47 73 40 67C27 57 11 46 16 27Z"/> },
    { label: "작은 주머니형", art: <path d="M23 26C25 20 34 17 42 18L58 19C68 17 77 21 79 28C82 43 87 54 76 63C68 69 32 71 23 64C13 56 17 39 23 26Z"/> },
    { label: "넓적한 버섯형", art: <path d="M13 40C14 23 31 12 50 12C69 12 88 21 89 37C90 48 76 51 69 52C72 63 62 70 50 70C38 70 29 64 31 53C21 53 12 49 13 40Z"/> },
    { label: "수달 볼살형", art: <path d="M24 26C32 13 48 10 61 15C73 18 79 27 81 38C83 45 87 51 82 59C77 69 59 72 49 70C37 72 20 67 17 58C13 50 18 44 20 39C20 34 21 30 24 26Z"/> },
    { label: "톳톳 참새 얼굴", art: <path d="M14 42C13 33 21 26 29 25C33 16 43 12 51 15Q55 9 64 10L61 18C72 21 82 27 85 38C90 49 85 59 76 63C65 68 37 69 25 64C16 61 12 52 14 42Z"/> },
    { label: "솔방울 고슴도치 얼굴", art: <path d="M18 59L12 52Q10 49 14 44L9 36Q9 33 20 31L16 24Q15 21 29 21L30 15Q30 12 42 16L49 9Q51 7 59 17L70 14Q73 13 74 24L83 23Q88 24 86 32L93 37Q96 39 89 47L94 53Q95 56 86 59Q79 69 54 72C40 73 27 70 18 59Z"/> },
    { label: "동그란 시계 얼굴", art: <path d="M49 14C69 13 81 24 82 41C83 58 70 70 50 70C32 70 18 60 18 43C17 26 30 14 49 14Z"/> },
    { label: "살랑이는 불씨 얼굴", art: <path d="M54 8Q60 7 58 13C53 27 74 26 81 39C93 57 75 72 53 72C29 73 13 62 18 44C20 36 29 34 32 26C31 32 35 36 39 33C43 28 36 18 54 8Z"/> },
    { label: "바짝 선 고슴도치 가시", art: <path d="M15 58L6 53L15 44L5 34L22 30L14 17L31 22L33 8L44 17L52 4L61 18L74 9L73 23L90 19L85 32L96 35L88 46L96 55L82 59C77 70 62 73 49 72C32 73 22 68 15 58Z"/> },
    { label: "차분히 누운 고슴도치 가시", art: <path d="M12 44Q16 32 31 28L26 22L43 23L39 15L57 20L56 13L72 23L74 17L86 32Q96 43 87 55C81 67 65 72 47 71C26 72 13 64 11 56Q7 48 12 44Z"/> },
    { label: "높이 반짝이는 불씨", art: <path d="M51 7Q58 2 61 4C56 18 66 25 72 29L77 19C77 31 87 37 88 49C89 65 73 73 53 72C33 73 14 65 16 50C16 41 28 37 27 27Q33 33 31 39C43 33 36 18 51 7Z"/> },
    { label: "조용히 낮아진 불씨", art: <path d="M48 28Q52 20 56 21C55 36 76 37 82 49C92 65 72 74 51 72C32 74 17 65 18 52C18 46 27 41 33 39Q35 46 39 43C44 39 44 33 48 28Z"/> },
    ...refinedFaces,
    { label: "눌린 호두형 얼굴", art: <path d="M19 35C22 25 30 21 39 22C46 15 58 17 65 21C76 22 86 28 87 41C89 59 74 68 53 69C34 70 13 64 13 51Q12 42 19 35Z"/> },
  ] },
  ears: { label: "귀", viewBox: "8 3 84 54", options: [
    { label: "동글 귀", art: <>
      <path d="M21 30C12 27 12 16 18 11C25 5 35 9 38 20L32 31Z M79 30C88 27 88 16 82 11C75 5 65 9 62 20L68 31Z"/>
      <path d="M18 21C18 15 26 13 30 17L32 25C25 28 19 25 18 21Z M82 21C82 15 74 13 70 17L68 25C75 28 81 25 82 21Z" fill="#F2A4A2" stroke="none" opacity=".82"/>
    </> },
    { label: "뾰족 귀", art: <>
      <path d="M18 32C16 24 17 13 20 5C22 2 34 9 43 22L34 33Z M82 32C84 24 83 13 80 5C78 2 66 9 57 22L66 33Z"/>
      <path d="M23 12C22 17 22 25 24 28L35 25C31 18 26 13 23 12Z M77 12C78 17 78 25 76 28L65 25C69 18 74 13 77 12Z" fill="#EE9D9E" stroke="none" opacity=".75"/>
    </> },
    { label: "접힌 귀", art: <>
      <path d="M34 24C29 15 21 13 16 19C11 25 13 42 21 43C28 43 28 34 35 32Z M66 24C71 15 79 13 84 19C89 25 87 42 79 43C72 43 72 34 65 32Z"/>
      <path d="M19 24C17 29 17 36 22 38M81 24C83 29 83 36 78 38" fill="none" strokeWidth="1.5" opacity=".44"/>
    </> },
    { label: "귀 없이", art: null },
    { label: "짝짝이 귀", art: <>
      <path d="M22 32C15 26 12 13 20 9C30 4 36 13 39 25L35 33Z M66 23C73 13 83 13 86 20C91 30 82 37 72 33L64 30Z"/>
      <path d="M23 16C18 16 20 25 25 28L31 25C29 19 27 15 23 16Z M74 25C78 20 84 22 82 27C80 31 76 31 73 29Z" fill="#F2A4A2" stroke="none" opacity=".75"/>
    </> },
    { label: "작은 새싹", art: <>
      <path d="M50 20C48 15 49 11 52 7" fill="none"/>
      <path d="M51 14C43 16 37 11 35 5C44 3 50 7 51 14Z M51 12C52 6 59 2 66 3C65 10 58 14 51 12Z" fill="#ACC98B"/>
      <path d="m43 8 6 4m5-2 6-4" fill="none" strokeWidth="1.15" opacity=".62"/>
    </> },
    { label: "긴 접힌 귀", art: <>
      <path d="M34 25C27 17 14 19 10 29C5 40 7 53 15 55C21 57 25 51 27 41C28 37 31 33 35 31Z M66 25C73 17 86 19 90 29C95 40 93 53 85 55C79 57 75 51 73 41C72 37 69 33 65 31Z"/>
      <path d="M21 27C14 28 11 44 14 49C16 52 20 49 22 42C23 35 25 31 27 28Z M79 27C86 28 89 44 86 49C84 52 80 49 78 42C77 35 75 31 73 28Z" fill="#D98E75" stroke="none" opacity=".58"/>
    </> },
    { label: "잎사귀 귀", art: <>
      <path d="M36 28C25 32 15 25 11 14C21 11 34 11 40 25Z M64 28C75 32 85 25 89 14C79 11 66 11 60 25Z" fill="#A4BA81"/>
      <path d="M17 16C24 17 31 20 36 25M83 16C76 17 69 20 64 25" fill="none" strokeWidth="1.45"/>
      <path d="M18 16C22 14 27 15 30 16M82 16C78 14 73 15 70 16" fill="none" stroke="#E4EDCC" strokeWidth="1.2"/>
    </> },
    { label: "리본 귀", art: <>
      <path d="M47 19C39 7 31 6 27 12C24 16 26 25 32 25L47 23Z M53 19C61 7 69 6 73 12C76 16 74 25 68 25L53 23Z" fill="#EE9FA9"/>
      <path d="M35 16C39 16 42 18 45 21M65 16C61 16 58 18 55 21" fill="none" strokeWidth="1.4"/>
      <path d="M46 18Q50 16 54 18L55 23Q50 27 45 23Z" fill="#F5C5B5"/>
    </> },
    { label: "한쪽 잎 꼭지", art: <>
      <path d="M50 18Q48 13 49 8" stroke="#684430" fill="none"/>
      <path d="M49 13C51 6 58 4 66 6C63 13 56 16 49 13Z" fill="#9EAD69"/>
      <path d="m53 12 7-3" fill="none" stroke="#52603A" strokeWidth="1.1"/>
    </> },
    { label: "길쭉한 쌍방울 귀", art: <>
      <path d="M31 27C25 20 22 10 26 5C30 0 38 3 40 12L41 26Z M69 27C75 20 78 10 74 5C70 0 62 3 60 12L59 26Z"/>
      <path d="M31 8q5 2 5 10m33-10q-5 2-5 10" fill="none" strokeWidth="1.4" opacity=".5"/>
    </> },
    { label: "바깥으로 핀 꽃잎 귀", art: <>
      <path d="M25 37C7 40 5 21 18 17C23 10 34 15 38 24L33 37Z M75 37C93 40 95 21 82 17C77 10 66 15 62 24L67 37Z"/>
      <path d="M15 25q7-4 15 0m55 0q-7-4-15 0" fill="none" strokeWidth="1.5" opacity=".52"/>
    </> },
    { label: "꼬불 안테나", art: <>
      <path d="M43 23C46 15 49 12 47 8C44 3 37 5 37 10C37 14 44 14 44 10" fill="none"/>
      <path d="M57 23C55 15 56 10 62 7C68 4 72 10 69 14C67 17 61 15 62 12" fill="none"/>
    </> },
    { label: "작은 삼각 귀", art: <path d="M26 27L24 16Q24 13 28 14L42 22Z M74 27L76 16Q76 13 72 14L58 22Z"/> },
    { label: "수달 단추귀", art: <>
      <path d="M22 34C13 32 11 23 16 18C22 12 31 16 34 24L29 33Z M74 31C76 21 84 18 89 24C94 30 90 39 83 40L77 37Z"/>
      <path d="M17 26q1-5 6-5m61 5q4 1 3 6" fill="none" stroke="#F3C9A3" strokeWidth="2.1"/>
    </> },
    { label: "알람 종 두 개", art: <>
      <path d="M24 27l-5-6m57 6 5-6" fill="none"/>
      <path d="M12 24C8 17 12 10 20 7Q29 5 34 12Z M66 12Q71 5 80 7Q93 11 88 24Z" fill="#E8B36C"/>
      <path d="M46 15q0-5 4-5q4 0 4 5" fill="none"/>
    </> },
    { label: "튀어 오르는 알람 종", viewBox: "4 1 92 53", art: <>
      <path d="m25 26-8-8m59 8 9-8m-38-2 3-7 4 6" fill="none"/>
      <path d="M8 19Q5 10 14 6Q24 1 30 8Z M72 8Q79 1 88 6Q97 10 93 19Z" fill="#E8B36C"/>
      <path d="m9 29-5-3m89 3 5-3M38 7l-3-4m28 4 3-5" fill="none" stroke="#A95A4A" strokeWidth="1.65"/>
    </> },
    ...refinedEars,
    { label: "한쪽만 접힌 조개 귀", art: <>
      <path d="M18 36Q8 31 13 22C17 15 27 16 32 23Q35 29 28 36Z M74 26C80 21 88 23 90 29Q91 36 84 37Q78 38 76 34Z"/>
      <path d="M17 29q2-5 7-4m55 5q5-2 7 1" fill="none" stroke="#F7C8A5" strokeWidth="1.35"/>
    </> },
    { label: "접힌 잎 귀", art: <>
      <path d="M29 19C19 17 12 9 13 5C15 1 28 3 34 9Q38 15 33 22Z M69 20C76 22 85 15 86 7Q82 1 73 8Q68 12 65 18Z" fill="#D39E83"/>
      <path d="M17 6q8 0 12 7m52-6q-7 3-9 9" fill="none" stroke="#F3C4A1" strokeWidth="1.4"/>
    </> },
  ] },
  hood: { label: "후드", viewBox: "3 1 94 82", options: [
    { label: "후드 없이", art: null },
    { label: "등불 산책 후드", art: <>
      <path d="M50 7C65 4 79 10 88 23C97 37 96 55 88 66C80 78 66 79 52 78C38 80 20 78 12 66C2 52 5 35 15 22C24 10 36 7 50 7Z" fill="#2F625C" stroke="#233F3E"/>
      <path d="M12 44C16 28 28 17 38 15M84 24C91 34 92 44 90 53M16 64Q28 77 46 74" fill="none" stroke="#79A895" strokeWidth="1.55"/>
    </> },
    { label: "봉긋한 구름 후드", art: <>
      <path d="M11 46C4 38 9 25 20 21C20 11 34 7 43 12C51 3 64 6 69 14C80 11 89 18 89 28C99 33 98 47 91 53C95 65 84 76 71 74C61 81 48 76 42 76C29 80 13 74 10 65Q5 56 11 46Z" fill="#B7A3C7" stroke="#574863"/>
      <path d="M14 36Q16 28 25 27M28 19Q33 15 38 17M75 20q6 1 10 7" fill="none" stroke="#E5D6ED" strokeWidth="1.6"/>
    </> },
    { label: "접힌 빗방울 후드", art: <>
      <path d="M49 5Q55 5 59 13C71 15 83 24 90 37C99 55 88 71 71 75Q51 82 28 75C10 71 3 58 9 41C15 27 30 18 38 14Q41 7 49 5Z" fill="#C57767" stroke="#73473F"/>
      <path d="M43 15Q51 11 59 14M17 38Q23 28 34 25M70 70Q83 68 87 57" fill="none" stroke="#F1B9A1" strokeWidth="1.5"/>
    </> },
  ] },
  faceTrim: { label: "얼굴 테두리", viewBox: "8 9 84 69", options: [
    { label: "덧테 없이", art: null, color: "transparent", width: 0 },
    { label: "크림색 천 테두리", art: <ellipse cx="50" cy="43" rx="31" ry="24" fill="none" stroke="#E9BD84" strokeWidth="6"/>, color: "#E9BD84", width: 7 },
    { label: "연초록 둥근 덧테", art: <ellipse cx="50" cy="43" rx="31" ry="24" fill="none" stroke="#A7CBAC" strokeWidth="6"/>, color: "#A7CBAC", width: 9 },
    { label: "분홍 박음질", art: <ellipse cx="50" cy="43" rx="31" ry="24" fill="none" stroke="#E9A798" strokeWidth="6" strokeDasharray="5 3"/>, color: "#E9A798", width: 6, dash: "5 3" },
  ] },
  headCharm: { label: "장식", viewBox: "67 5 27 28", options: [
    { label: "장식 없이", art: null },
    { label: "작은 등불 배지", art: <g transform="rotate(12 79 19)" stroke="#453C2F" strokeWidth="1.2">
      <path d="M76 13v-2q2-4 5 0v2" fill="none"/>
      <path d="M74 17l3-4h4l4 4-1 8-5 3-5-3Z" fill="#F3C57E"/>
      <path d="M74 17h11m-11 8h10m-5-7v5" fill="none" stroke="#9B653E"/>
      <path d="m87 12 4-2m-2 6h3" fill="none" stroke="#DFC89B"/>
    </g> },
    { label: "동백꽃 배지", art: <>
      <path d="M80 12q5-5 7 1q6 2 2 7q1 6-5 6q-3 5-7 0q-6-1-5-6q-3-5 3-7q1-3 5-1Z" fill="#E58C82" stroke="#884F4D" strokeWidth="1.2"/>
      <circle cx="81" cy="19" r="3.1" fill="#FFE2A2" stroke="none"/>
    </> },
    { label: "물방울 단추", art: <>
      <path d="M81 10C84 15 91 20 89 25C87 31 77 31 74 26C71 22 77 15 81 10Z" fill="#91C5CB" stroke="#40636B" strokeWidth="1.3"/>
      <path d="m78 24 4-4m0 5 3-3" fill="none" stroke="#E2F4DF" strokeWidth="1.3"/>
    </> },
  ] },
  marks: { label: "무늬", viewBox: "23 18 54 51", options: [
    { label: "무늬 없이", art: null },
    { label: "이마 줄", art: <><path d="M43 23l2 5m5-7v6m7-4-2 5"/></> },
    { label: "점 세 개", art: <><path d="M32 51h.1m4-2h.1m3 3h.1m22 0h.1m3-3h.1m4 2h.1"/></> },
    { label: "미니 별", art: <><path d="M50 20l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/></> },
    { label: "한쪽 볼 점", art: <><path d="M35 49h.1m-4 2h.1" strokeWidth="2.8"/></> },
    { label: "밤톨 꼭지", art: <path d="M45 24q4 1 7-6m-5 7q5 0 8-4" strokeWidth="1.7"/> },
    { label: "버터 조각", art: <rect x="46" y="21" width="8" height="6" rx="2" transform="rotate(-13 50 24)" fill="#FFF3BC" strokeWidth="1.4"/> },
    { label: "얼굴 별 점", art: <path d="M67 48q1 4 5 5q-4 1-5 5q-1-4-5-5q4-1 5-5Z" fill="#FFFDF7" strokeWidth="1.3"/> },
    { label: "밤껍질 결", art: <>
      <path d="M26 28C30 22 38 20 43 22M25 33l1-1" fill="none" stroke="#FADEC0" strokeWidth="2.1"/>
      <path d="M27 56C33 62 43 65 50 68C57 65 67 62 73 56C65 59 60 60 54 58Q50 57 46 58C40 60 35 59 27 56Z" fill="#F6D3A5" stroke="none"/>
      <path d="M38 61l1.4.5m21.2 0 1.4-.5" fill="none" stroke="#AA714D" strokeWidth="1.15"/>
    </> },
    { label: "수달 크림 볼", art: <>
      <path d="M22 50C26 43 37 44 43 46Q50 48 56 45C62 42 77 44 79 51C82 59 71 67 60 67Q50 65 42 67C30 67 20 61 22 50Z" fill="#F6D5AE" stroke="none"/>
      <path d="M28 53l-5-2m6 6-5 1m48-5 5-2m-6 6 5 1" stroke="#79523E" strokeWidth="1.25"/>
      <path d="M31 25q4-5 11-6m2 2 2-.5" stroke="#F0BD93" strokeWidth="1.7" opacity=".8"/>
    </> },
    { label: "참새 깃과 볼", art: <>
      <path d="M17 48Q19 38 31 40Q39 39 43 44Q50 48 57 44Q66 38 76 42Q85 45 83 53C79 63 62 65 50 64C36 66 19 63 17 52Z" fill="#FFF1D7" stroke="none"/>
      <path d="M28 52l4-2m-2 5 4-2m32 0 4 2m-2-5 4 2" fill="none" stroke="#D17461" strokeWidth="1.65"/>
      <path d="M55 23q4 0 9 2m-8 1 4 1" stroke="#9F754B" strokeWidth="1.4"/>
    </> },
    { label: "고슴도치 가시 결", art: <>
      <path d="M24 54Q21 47 27 41Q32 35 40 39Q45 40 50 44Q59 36 65 39Q74 39 77 48Q83 59 73 64Q57 70 40 66Q28 65 24 54Z" fill="#F9DBB5" stroke="none"/>
      <path d="m24 30 5-3 3 4m12-8 4 3m12-2 4 3 4-1m8 6 4 4" fill="none" stroke="#F1E6FA" strokeWidth="1.45"/>
      <path d="m31 54 4 1m30 0 4-1" stroke="#D78985" strokeWidth="1.6"/>
    </> },
    { label: "시계 눈금과 바늘", art: <>
      <path d="M51 20C66 20 76 29 76 42C76 56 65 64 50 64C35 64 24 56 24 42C24 29 35 20 51 20Z" fill="#FFF3DA" stroke="#799D9D" strokeWidth="1.5"/>
      <path d="M50 23v3m0 33v3m-23-20h3m40 0h3m-38-13 2 2m26 22 2 2m-30 0 2-2m26-22 2-2" stroke="#927F67" strokeWidth="1.3"/>
      <path d="M50 34v-5m0 5 7-3" stroke="#C6745C" strokeWidth="1.7"/>
    </> },
    { label: "불씨의 노란 속불", art: <>
      <path d="M49 34Q52 30 55 33C57 41 70 41 72 51C77 64 61 68 50 67C33 68 25 60 29 52C32 45 37 45 39 40Q43 44 46 41Z" fill="#FFE1A0" stroke="none"/>
      <path d="M58 23q6 4 9 8m-35 5-2 3" fill="none" stroke="#FFDC99" strokeWidth="1.7"/>
    </> },
    ...refinedMarks,
    { label: "사선 물결 볼무늬", art: <>
      <path d="M18 54Q22 46 34 47Q44 48 49 51Q58 45 71 46Q81 48 82 56Q82 65 66 66Q52 68 48 64Q34 69 23 64Q18 62 18 54Z" fill="#F5D6BA" stroke="none"/>
      <path d="m23 56 5-2m-3 7 5-2m43-5 5 2m-7 3 5 2" stroke="#AA775D" fill="none" strokeWidth="1.2"/>
    </> },
    { label: "볼 위에 내려앉은 솔잎", art: <>
      <path d="M24 54C24 43 34 38 42 42Q46 45 50 47Q57 40 65 41C75 39 81 48 77 57C71 66 60 69 49 68C34 69 24 64 24 54Z" fill="#F4D7B5" stroke="none"/>
      <path d="m31 54 4-2m-3 4 4-2m28 0 4 2m-2-4 4 2m-39-24 4-3m35 0 4 3" fill="none" stroke="#BA806F" strokeWidth="1.35"/>
    </> },
    { label: "작은 깃 부채 무늬", art: <>
      <path d="M22 49Q25 35 39 35Q46 34 51 40Q57 35 65 36Q77 37 81 50C84 61 70 66 51 67C35 67 22 63 22 49Z" fill="#FFF0D6" stroke="none"/>
      <path d="m28 50 4-2m-2 5 4-2m33 0 4 2m-2-5 4 2M45 24q7-3 12 0" fill="none" stroke="#B87C58" strokeWidth="1.35"/>
    </> },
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
    { label: "윙크", art: <>
      <path d="M34.5 44.5C36.8 40.9 40.6 40.6 43.7 43.7" fill="none"/>
      <ellipse cx="61" cy="42.8" rx="2.05" ry="2.55" fill="currentColor" stroke="none"/>
    </> },
    { label: "길쭉 눈", art: <><ellipse cx="39" cy="43" rx="2.3" ry="4"/><ellipse cx="61" cy="43" rx="2.3" ry="4"/></> },
    { label: "졸린 눈", art: <><path d="M34 44h10m12 0h10m-17 9h.1"/></> },
    { label: "반짝 눈", art: <><path d="M39 39v8m-4-4h8m18-4v8m-4-4h8"/></> },
    { label: "초승달 눈", art: <path d="M34 40q5 2 10 0q-1 7-5 7t-5-7Zm22 0q5 2 10 0q-1 7-5 7t-5-7Z" fill="currentColor"/> },
    { label: "한쪽만 빼꼼", art: <><path d="M56 39q4 2 7 .5" strokeWidth="1.7"/><path d="M60 44v2" strokeWidth="3.5"/></> },
    { label: "힘 빠진 눈", art: <path d="M35 42q4 4 9 2m13-2q4 4 9 2" /> },
    { label: "쑥스러워 곁눈질", art: <path d="M35 43q4-3 9 0m13 0q4-3 9 0m-24 1v1m22-1v1"/> },
    { label: "동그래진 동공", art: <><ellipse cx="38" cy="43" rx="4" ry="5.5" fill="#FFF8E9"/><ellipse cx="62" cy="43" rx="4" ry="5.5" fill="#FFF8E9"/><path d="M38 45v.1m24-.1v.1" strokeWidth="3.2"/></> },
    ...refinedEyes,
    { label: "한곳에 모이는 집중 눈", art: <path d="M35 42q5 3 9 1m12 0q4 2 9-1m-22 2v1m14-1v1" fill="none" strokeWidth="1.75"/> },
    { label: "후 하고 풀린 눈", art: <path d="M35 42q4 5 9 1m12 0q5 4 9-1" fill="none" strokeWidth="1.55"/> },
  ] },
  nose: { label: "코", viewBox: "39 41 22 17", options: [
    { label: "작은 점", art: <><circle cx="50" cy="49" r="1.5"/></> },
    { label: "세모 코", art: <><path d="M47 50l3-5 3 5Z"/></> },
    { label: "코 없이", art: null },
    { label: "수달 콩코", art: <path d="M46 48q1-3 5-3q4 0 4 3q-1 3-5 4q-3-1-4-4Z" fill="#56382C" strokeWidth="1.1"/> },
    { label: "작은 참새 부리", art: <path d="M43 49Q49 45 53 47L58 51Q59 53 54 54Q47 55 43 52Z M44 51h12" fill="#E2A452" strokeWidth="1.4"/> },
    { label: "고슴도치 밤코", art: <path d="M45 47Q50 44 55 47Q57 50 51 53Q46 52 45 49Z" fill="#583D43" strokeWidth="1.15"/> },
    ...refinedNoses,
  ] },
  mouth: { label: "입", viewBox: "37 48 26 17", options: [
    { label: "미소", art: <><path d="M44 53q6 7 12 0"/></> },
    { label: "동그란 입", art: <><circle cx="50" cy="55" r="4"/></> },
    { label: "활짝", art: <><path d="M43 53h14q-7 12-14 0Z"/></> },
    { label: "일자 입", art: <><path d="M45 55h10"/></> },
    { label: "삐죽 입", art: <><path d="M44 55q4-5 7 0q3-5 6-2"/></> },
    { label: "오리 입", art: <path d="M43 54q3-4 7-2q4-2 7 2q-2 5-7 4q-5 1-7-4Z"/> },
    { label: "고양이 입", art: <path d="M44 53q2 5 6 0q4 5 6 0"/> },
    { label: "짧은 한숨", art: <path d="m48 54 5 1.5" /> },
    { label: "꾹 다문 입", art: <path d="M45 56q5-5 11-2" /> },
    { label: "입 없이", art: null },
    { label: "숨이 빠지는 입", art: <path d="M47 54q4-1 6 1q-1 2-4 2q-2 0-2-3Z" fill="none" strokeWidth="1.4"/> },
    { label: "활짝 웃는 입", art: <>
      <path d="M43 53Q50 56 57 53C56 60 53 63 50 63C47 63 44 60 43 53Z" fill="#684039" stroke="none"/>
      <path d="M47 60Q50 57 54 60Q52 63 50 63Q48 62 47 60Z" fill="#F19887" stroke="none"/>
    </> },
  ] },
  cheeks: { label: "볼터치", viewBox: "24 45 52 16", options: [
    { label: "둥근 볼", art: <><circle cx="33" cy="52" r="3"/><circle cx="67" cy="52" r="3"/></> },
    { label: "빗금 볼", art: <><path d="m30 54 3-4m1 4 3-4m26 4 3-4m1 4 3-4"/></> },
    { label: "볼터치 없이", art: null },
  ] },
  body: { label: "몸통", viewBox: "27 57 46 39", options: [
    { label: "둥근 몸", art: <>
      <path d="M49 60C59 59 65 67 66 77C67 85 61 90 50 90C39 90 33 86 34 78C35 68 41 61 49 60Z"/>
      <path d="M40 80C40 75 45 72 50 72S60 75 60 81Q59 86 50 86Q41 86 40 80Z" fill="#FFF9E9" stroke="none" opacity=".55"/>
    </> },
    { label: "네모 몸", art: <>
      <path d="M42 61C46 61 54 60 60 62C66 64 67 73 66 80C65 87 63 89 51 89C40 89 35 88 34 81C33 75 34 64 42 61Z"/>
      <path d="M38 79Q47 86 62 81" fill="none" strokeWidth="1.4" opacity=".30"/>
    </> },
    { label: "물방울 몸", art: <>
      <path d="M48 60C54 58 64 70 65 79C67 86 60 89 50 89C39 89 33 86 35 79C37 73 43 64 48 60Z"/>
      <path d="M41 81Q43 76 47 76" fill="none" stroke="#FFF9E9" strokeWidth="2.4" opacity=".8"/>
    </> },
    { label: "콩주머니 몸", art: <>
      <path d="M44 61C55 57 65 65 67 76C69 85 64 89 52 90C38 90 33 85 34 77C35 70 38 64 44 61Z"/>
      <path d="M40 80C41 75 46 73 50 74C57 74 60 77 61 82C58 87 45 87 40 80Z" fill="#FFE3BD" stroke="none" opacity=".58"/>
    </> },
    { label: "짧은 쿠션 몸", art: <>
      <path d="M40 65C45 61 56 61 62 66C69 70 71 80 67 85C63 90 40 91 34 86C29 83 33 71 40 65Z"/>
      <path d="M37 82Q48 87 64 82" fill="none" stroke="#AB674C" strokeWidth="1.6" opacity=".62"/>
    </> },
    { label: "종 모양 몸", art: <>
      <path d="M47 60Q54 57 60 65C63 72 62 76 68 83C71 89 60 91 50 91C39 91 29 89 32 84C38 77 37 70 41 65Q44 61 47 60Z"/>
      <path d="M35 84Q49 90 65 84" fill="none" strokeWidth="1.4" opacity=".39"/>
      <circle cx="50" cy="77" r="3.2" fill="#FFF3C2" strokeWidth="1.5"/>
    </> },
    { label: "한 잎 담요", art: <>
      <path d="M32 65C42 69 56 71 65 61C70 65 69 71 73 76Q76 81 79 82C68 92 46 95 35 88C27 83 27 72 32 65Z" fill="#A8B77B"/>
      <path d="M32 66C38 75 53 82 75 83C66 91 50 94 39 90C32 87 28 78 32 66Z" fill="#C6CE95" stroke="none"/>
      <path d="M32 68C41 78 55 83 74 83M47 79l-4-5m13 8-4 4m12-3-3-4" fill="none" stroke="#58643D" strokeWidth="1.35"/>
      <path d="M33 78q2 5 6 7" fill="none" stroke="#F0EBC2" strokeWidth="1.65"/>
    </> },
    { label: "긴 단추 몸", art: <>
      <path d="M42 57C49 53 59 55 62 62L65 83Q66 90 60 92H40Q34 91 35 83L37 65Q38 59 42 57Z"/>
      <circle cx="50" cy="76" r="1.7" fill="#FFF2D7"/><circle cx="50" cy="83" r="1.7" fill="#FFF2D7"/>
    </> },
    { label: "물결 치마 몸", art: <>
      <path d="M39 62Q50 56 60 62Q63 72 70 82Q73 88 65 89Q61 94 55 89Q50 94 44 89Q37 93 32 87Q27 84 32 79Z"/>
      <path d="M37 79q13 6 26 0" fill="none" strokeWidth="1.5" opacity=".5"/>
    </> },
    { label: "가로 쿠션 몸", art: <>
      <path d="M36 65Q51 61 65 66C75 69 79 80 72 87C67 93 33 93 27 86C22 79 26 70 36 65Z"/>
      <path d="M33 83q17 6 34 0" fill="none" strokeWidth="1.5" opacity=".5"/>
    </> },
    { label: "멜빵 통통 몸", art: <>
      <path d="M39 60Q50 57 61 60C66 65 70 78 66 85C62 92 37 92 33 85C31 78 35 65 39 60Z"/>
      <path d="M40 66l3 10h14l3-10m-20 12h20v8H40Z" fill="#F8E1AA" strokeWidth="1.4"/>
    </> },
    { label: "우편 가방 수달 몸", viewBox: "26 57 73 41", art: <>
      <path d="M61 78C69 77 82 79 88 72C91 69 96 70 95 75C94 85 80 91 65 89Z"/>
      <path d="M36 64Q46 56 58 60C67 65 70 81 66 88C61 95 36 94 32 86C29 80 32 69 36 64Z"/>
      <path d="M41 70q10-7 17 1q6 7 3 15q-12 6-21 0q-6-8 1-16Z" fill="#F6D5AE" stroke="none"/>
      <path d="M39 64q10 13 23 18" fill="none" stroke="#38766F" strokeWidth="3.6"/>
      <path d="M56 77h14q4 1 4 5l-1 8q-1 2-4 2H57q-3-1-3-4v-8q0-3 2-3Z" fill="#70ADA5"/>
      <path d="m55 80 9 5 9-5m-10 6h2" fill="none" stroke="#285951" strokeWidth="1.4"/>
    </> },
    { label: "목도리 참새 몸", viewBox: "12 57 76 42", art: <SparrowBody /> },
    { label: "작업 앞치마 고슴도치 몸", art: <>
      <path d="M34 68Q40 60 51 61Q65 61 70 76Q75 87 67 91Q55 95 40 92Q28 90 30 81Q29 76 34 68Z" fill="#F9DBB5"/>
      <path d="M37 69q3 8 7 9h13q4-1 8-9m-24 8q9 2 20 0l5 13q-16 4-32-1Z" fill="#709493" strokeWidth="1.6"/>
      <path d="M46 82h10v5q-4 3-9 0Z" fill="#ACC8BE" strokeWidth="1.15"/>
    </> },
    { label: "태엽 멜빵 몸", art: <>
      <path d="M37 64Q48 58 60 62Q70 66 69 83Q68 92 60 93H40Q31 92 31 83Q31 70 37 64Z"/>
      <path d="M37 72l5 6h16l5-6m-24 7h22v10H39Z" fill="#E9B773" strokeWidth="1.35"/>
      <path d="M46 83q4-4 8 0q-1 4-4 4q-3 0-4-4Z" fill="#FFF3DA" strokeWidth="1.1"/>
    </> },
    { label: "말랑 불꽃 몸", art: <>
      <path d="M33 74Q34 66 42 63Q49 58 56 63Q65 66 66 74Q64 80 72 84Q74 89 65 90Q59 96 51 91Q46 96 39 91Q27 92 29 85Q34 81 33 74Z"/>
      <path d="M39 81Q50 75 61 81Q58 88 50 88Q42 89 39 81Z" fill="#FFE1A0" stroke="none"/>
    </> },
    ...refinedBodies,
    { label: "등불 산책 판초", viewBox: "20 55 60 43", art: <>
      <path d="M38 63Q50 57 61 63C67 69 73 80 75 87Q67 95 51 91C41 95 28 93 25 88Q27 75 38 63Z" fill="#2F625C" stroke="#233F3E"/>
      <path d="M31 85Q42 88 50 86Q62 89 70 85M43 67l7 9 8-9" fill="none" stroke="#85AB8F" strokeWidth="1.4"/>
      <path d="M50 75l3 4-3 3-3-3Z" fill="#E9BD84" stroke="#7C6848" strokeWidth="1"/>
    </> },
  ] },
  pose: { label: "동작", viewBox: "8 48 84 50", options: [
    { label: "손 흔들기", art: <Limbs
      left="M40 67C34 68 30 72 27 77C24 82 27 86 31 85C36 82 40 78 44 73Z"
      right="M59 68C66 68 71 63 72 57C71 55 71 52 73 50C75 49 77 51 78 53C81 49 85 51 86 55C88 65 78 75 63 77Z" /> },
    { label: "두 팔 들기", art: <Limbs
      left="M43 67C35 68 29 62 27 58C26 54 24 49 21 50C18 50 17 53 17 56C14 58 14 62 17 65C23 72 30 77 40 77Z" /> },
    { label: "손 모으기", art: <Limbs
      left="M42 67C34 67 29 72 30 78C30 83 36 86 43 82L46 72Z" feet={closeFeet} /> },
    { label: "한 발 들기", art: <Limbs
      left="M42 68C35 67 27 69 22 73C18 76 18 80 22 81C29 81 36 78 42 76Z"
      right="M60 69C65 69 71 72 77 76C81 79 80 83 75 83C69 82 63 80 58 76Z"
      feet="M44 83C41 85 38 90 40 93C43 95 49 93 50 90L51 84Z M58 80C64 82 68 81 71 83C74 87 70 90 65 89C61 89 57 86 55 85Z" /> },
    { label: "컵 들기", art: <Limbs
      left="M42 68C35 71 31 69 27 66C24 63 19 64 18 68C18 73 28 79 40 77Z"
      right="M59 68C65 70 71 74 72 79C73 83 70 86 66 84C62 82 59 79 56 75Z" feet={closeFeet} /> },
    { label: "깜짝 놀라기", art: <Limbs
      left="M41 67C35 65 29 60 26 56C22 52 18 54 18 58C16 60 17 65 21 68C26 73 32 79 40 77Z"
      feet="M41 82C38 85 33 88 33 92C34 95 42 95 47 91L49 85Z M59 82C62 85 67 88 67 92C66 95 58 95 53 91L51 85Z" /> },
    { label: "담요 꼭 쥐기", art: <path d={closeFeet}/> },
    { label: "손만 빼꼼", art: <>
      <path d={closeFeet}/>
      <path d="M38 70C29 70 24 63 23 57C22 54 20 52 18 54C17 55 17 56 17 58C13 56 11 60 13 64C17 73 26 79 36 78Z"/>
      <path d="m16 62 2 2" fill="none" strokeWidth="1.2"/>
    </> },
    { label: "담요 속 빼꼼", art: <>
      <path d="M42 76C38 81 31 82 34 86C37 90 45 88 50 85C55 89 64 90 67 86C69 82 62 81 58 76Z"/>
      <path d="M88 50q4-4 8-4m-5 11 7-1" fill="none" stroke="#986C51" strokeWidth="1.5"/>
    </> },
    { label: "담요 끌고 한 발", art: <>
      <path d="M42 77C40 84 34 86 30 86C23 87 24 92 32 93C40 95 48 91 53 86L55 80Z"/>
      <path d="M54 80C58 85 65 86 74 84C81 83 84 88 80 92C75 96 63 95 56 92L49 86Z"/>
      <path d="M14 68q4 3 10 2M8 77l10 1" fill="none" stroke="#986C51" strokeWidth="1.5"/>
    </> },
    { label: "씩씩하게 주먹 들기", art: <>
      <path d={standingFeet}/>
      <path d="M38 66C30 70 22 72 20 78C18 84 24 86 30 83C34 81 40 77 43 72Z"/>
      <path d="M59 68C69 61 75 53 76 46C73 42 75 39 78 38C78 34 81 32 84 34C87 31 91 34 91 37C95 38 97 42 95 46C91 58 78 74 65 78Z"/>
      <path d="M82 38q-1-2-3-1m8 1 2 3m-9-12-2-5m10 3 2-5m5 10 4-2" fill="none" strokeWidth="1.5"/>
    </> },
    { label: "담요 말고 잠들기", art: <path d="M20 78C16 83 18 88 28 89C40 93 63 92 74 89C83 86 79 78 71 76Z"/> },
    { label: "두 손으로 마음 건네기", art: <Limbs
      left="M38 69C32 68 25 69 23 74C22 79 28 82 34 80L42 74Z"
      right="M55 69C62 67 69 69 70 74C72 79 64 82 58 79L53 74Z" feet={closeFeet} /> },
    { label: "잎담요 깃발 올리기", art: <Limbs
      left="M37 68Q29 69 27 60C27 56 20 55 19 60C19 68 23 76 34 77Z"
      right="M62 66C72 64 76 60 80 54C84 50 90 54 87 60C83 70 73 75 65 75Z"
      feet="M41 79c-7 4-8 9-5 11c4 2 10-1 13-7l1-4Zm16-1c5 2 10 4 12 2c4-3 8 1 6 4c-4 6-13 6-21 1Z" /> },
    { label: "두 손 모아 꾸벅", art: <Limbs
      left="M40 65C34 66 29 74 32 79C35 83 43 80 46 74Z" feet={closeFeet} /> },
    { label: "손 내밀어 같이 가기", art: <Limbs
      left="M43 68C32 68 25 63 20 57C15 52 10 55 12 60C8 61 10 66 15 69C23 75 32 77 41 77Z"
      right="M59 67C65 65 70 69 71 74C72 80 66 83 62 80L55 73Z" /> },
    { label: "기지개 켜기", art: <Limbs
      left="M40 68C27 65 20 54 17 43C15 37 17 32 21 33C26 33 27 39 29 43C32 53 38 58 45 62Z" feet={closeFeet} /> },
    { label: "어깨 으쓱", art: <Limbs
      left="M40 69C33 70 26 69 22 65C18 61 12 63 13 68C13 72 23 79 37 77Z"
      feet={closeFeet} /> },
    { label: "배 잡고 데굴데굴", art: <>
      <path d="M73 65C73 60 78 58 82 62C85 65 84 69 81 72L74 72Z M81 73C86 68 92 69 94 74C96 79 89 83 85 82Z"/>
      <path d="M18 86q5 3 12 2m-9 6 9 1" fill="none" stroke="#986C51" strokeWidth="1.55"/>
    </> },
    { label: "뒤돌아 손 흔들기", art: <Limbs
      left="M38 67C28 66 22 60 20 50C19 47 16 45 13 48C11 50 13 55 14 58C10 57 10 63 14 65C20 74 31 77 37 76Z"
      right="M62 69C65 63 70 62 74 65C78 68 73 75 67 77L61 76Z"
      feet="M42 84c-9 1-15 4-14 8c1 4 12 4 17 0l5-6Zm15 1c7 0 13 1 15 4c2 4-5 7-10 4l-8-4Z" /> },
    { label: "손바닥 내밀기", art: <>
      <Limbs left="M41 69C31 70 27 76 28 82C28 86 33 86 37 83L46 74Z"
        right="M58 70C67 68 68 65 70 59C66 57 66 52 69 51C71 50 73 52 74 53L73 47C72 42 77 40 79 45L81 50L82 45C82 40 88 41 88 46L89 51C94 47 98 51 96 55L93 63C90 71 85 76 78 77L63 78Z" />
      <path d="M75 63q5-5 11-3" fill="none" strokeWidth="1.35"/>
    </> },
    { label: "곁을 토닥이기", art: <Limbs
      left="M41 71C32 70 25 73 25 78C25 82 32 84 40 81L45 77Z"
      right="M55 73C61 69 67 67 73 69C78 71 77 76 71 79L58 82Z" feet={closeFeet} /> },
    { label: "바닥에 늘어지기", art: <>
      <path d="M54 79C65 76 80 77 86 82C93 84 94 89 90 92C86 95 76 92 70 92L51 90Z"/>
      <path d="M24 91h-8m79 2h-4" fill="none" strokeWidth="1.5"/>
    </> },
    { label: "작게 끄덕이기", art: <>
      <Limbs left="M42 68C36 67 30 73 31 78C32 82 36 84 42 80L46 73Z" feet={closeFeet}/>
      <path d="M81 46q5 4 3 9m5-12q6 7 3 13" fill="none" strokeWidth="1.5"/>
    </> },
    { label: "한쪽 가리키기", art: <Limbs left="M42 69C33 71 27 69 25 72C22 77 26 82 32 81L45 75Z"
      right="M61 66Q69 67 76 59Q80 52 85 50L93 48Q98 48 98 51Q98 54 90 56L86 57Q90 63 83 67Q72 76 62 77Z"/> },
    { label: "두 팔 벌려 안기", art: <Limbs left="M42 74C33 74 24 69 19 63C16 59 13 57 10 60C8 61 8 65 11 69Q14 78 37 83Z" feet={closeFeet}/> },
    { label: "허둥지둥 달리기", art: <>
      <Limbs left="M43 67Q35 65 29 70Q25 75 29 78Q33 82 43 74Z" right="M60 68Q68 69 71 62Q74 55 78 57Q85 60 78 69Q72 77 61 77Z"
        feet="M41 79Q29 78 24 84Q21 87 25 90Q31 92 45 86Z M54 81Q62 85 71 87Q77 90 74 94Q71 98 64 94L51 88Z"/>
      <path d="M6 72h16m-11 6 9 1m-6 7h7" fill="none" strokeWidth="1.4"/>
    </> },
    { label: "두 손으로 얼굴 가리기", art: <Limbs left="M41 73Q32 70 29 60Q26 56 24 60Q21 71 33 81L43 81Z" feet={closeFeet}/> },
    { label: "두 손 앞으로 내밀기", art: <Limbs left="M41 68Q32 69 27 73Q23 78 29 82Q36 86 46 79L46 74Z" feet={closeFeet}/> },
    { label: "편지 건네기", art: <Limbs left="M40 66Q29 69 27 77Q27 82 33 83Q39 83 45 75Z" feet={closeFeet}/> },
    { label: "톡 도장 찍기", art: <Limbs left="M40 67Q28 69 29 78Q29 85 37 85L47 75Z" feet={closeFeet}/> },
    { label: "물에 동동 뜨기", art: <>
      <path d="M62 80q12-5 19 0q4 5-2 8q-8 3-18-1Z M40 82q-11-2-13 3q-1 5 12 5Z"/>
      <path d="M9 83q7-4 14 0m-6 9q11-4 17 0m45-5q8-4 17 0m-13 6h8" fill="none" stroke="#498E9B" strokeWidth="1.55"/>
    </> },
    { label: "두 손으로 잔 건네기", art: <Limbs left="M39 67Q29 69 28 76Q28 82 34 82Q40 78 44 72Z" feet={closeFeet} /> },
    { label: "한 손 높이 들기", art: <Limbs left="M40 67Q32 69 30 75Q29 83 35 84Q42 81 45 75Z"
      right="M63 66Q70 66 74 58Q78 53 82 57Q86 62 80 70Q75 75 64 76Z" feet={closeFeet} /> },
    { label: "종이 꾹꾹 접기", art: <Limbs left="M38 69Q31 71 31 80Q34 86 42 82L46 74Z" feet={closeFeet} /> },
    { label: "하늘로 날려 보내기", art: <Limbs left="M40 74Q33 77 27 73Q23 69 19 73Q17 78 23 82Q30 87 41 80Z"
      right="M63 67Q73 66 77 58L80 54Q79 48 84 47Q90 47 91 52Q87 68 69 76L62 76Z" /> },
    { label: "양손으로 내밀기", art: <Limbs left="M40 66Q29 69 27 77Q27 82 33 83Q39 83 45 75Z" feet={closeFeet}/> },
    { label: "한 손 꾹 누르기", art: <Limbs left="M40 67Q28 69 29 78Q29 85 37 85L47 75Z" feet={closeFeet}/> },
    { label: "물 위에 몸 기대기", art: <>
      <path d="M62 80q12-5 19 0q4 5-2 8q-8 3-18-1Z M40 82q-11-2-13 3q-1 5 12 5Z"/>
      <path d="M9 83q7-4 14 0m-6 9q11-4 17 0m45-5q8-4 17 0m-13 6h8" fill="none" stroke="#498E9B" strokeWidth="1.55"/>
    </> },
    { label: "팔목 톡 짚기", art: <Limbs
      left="M42 67Q33 68 25 63Q19 60 18 64Q18 71 26 74L41 76Z"
      right="M60 66Q66 67 70 72Q72 77 67 79Q62 78 56 74Z" feet={closeFeet}/> },
    { label: "두 손 모아 박수치기", art: <>
      <Limbs left="M43 67Q34 65 28 69Q24 75 30 80Q34 83 42 78Z" feet={closeFeet}/>
      <path d="m19 70-5-3m69 2 5-4m-68 12-6 1m69-2 6 1" fill="none" strokeWidth="1.5"/>
    </> },
    { label: "고개 돌리고 살짝 내밀기", art: <Limbs left="M42 68Q36 67 30 71Q25 76 29 81Q34 85 43 80L47 72Z"
      right="M60 69Q66 68 71 73Q74 80 68 83Q62 84 57 78Z" feet={closeFeet}/> },
    { label: "날개 넓게 펴서 감싸기", art: <>
      <path d="M42 71C31 73 22 64 15 58C9 51 4 58 7 65C13 79 23 85 40 84Z M58 71C69 73 78 64 85 58C91 51 96 58 93 65C87 79 77 85 60 84Z"/>
      <path d="M13 65q6 9 14 10m60-10q-6 9-14 10" fill="none" strokeWidth="1.3"/>
    </> },
    { label: "허둥대며 두 손 치켜들기", art: <Limbs
      left="M39 67Q31 63 28 55Q26 51 23 53Q18 55 20 63Q21 73 37 79Z" feet={closeFeet}/> },
    { label: "바닥에 몸 이완하기", art: <>
      <path d="M40 79Q29 83 21 84Q16 85 19 90Q23 95 39 90Z M60 79Q71 83 79 84Q84 85 81 90Q77 95 61 90Z"/>
      <path d="M11 94q39 3 78 0" fill="none" stroke="#997A89" strokeWidth="1.25" opacity=".58"/>
    </> },
    { label: "앞으로 쏠려 전력 질주", art: <>
      <path d="M41 69Q31 67 21 70Q17 72 20 75Q26 81 43 76Z M59 69Q70 61 76 61Q82 62 80 67Q75 77 63 78Z
        M42 80Q31 78 24 81Q19 84 23 89Q28 94 45 87Z M54 81Q65 84 77 91Q80 94 76 97Q70 99 55 90Z"/>
      <path d="M5 69h12m-9 8h12m-13 10h10" fill="none" strokeWidth="1.7"/>
    </> },
    { label: "두 팔 벌려 활짝 뛰기", art: <>
      <Limbs left="M40 71Q31 69 24 54Q22 49 18 51Q13 54 16 61Q22 77 37 81Z"
        feet="M40 80Q36 83 31 86Q26 91 31 94Q36 97 46 88Z M57 81Q65 82 70 86Q77 92 71 94Q66 97 55 89Z"/>
      <path d="m10 54-3-5m81 3 5-6m-85 17H4m87-2h5" fill="none" stroke="#C47D56" strokeWidth="1.55"/>
    </> },
    { label: "팔꿈치를 모아 집중하기", art: <Limbs left="M40 67Q33 68 30 75Q27 82 33 85Q39 87 45 77L47 73Z" feet={closeFeet}/> },
    { label: "배를 낮추고 푹 엎드리기", art: <>
      <path d="M41 78Q31 84 20 82Q15 82 16 87Q18 92 32 91Q39 92 43 88Z M58 81Q67 84 76 85Q85 86 84 90Q83 94 68 93L57 89Z"/>
      <path d="M10 95q39 3 78 0" fill="none" stroke="#997A89" strokeWidth="1.25" opacity=".6"/>
    </> },
    { label: "한 발 들고 뛰어오기", art: <>
      <Limbs left="M41 65Q31 64 25 70Q23 75 30 78Q36 80 44 73Z"
        right="M59 65Q66 61 73 61Q78 62 77 66Q74 72 63 74Z"
        feet="M45 76Q35 80 26 78Q19 78 19 83Q22 89 34 87Q42 86 49 81Z M54 79Q63 80 68 85Q71 90 66 93Q60 94 55 86Z"/>
      <path d="m13 74 8-2m-13 9 6-1" fill="none" stroke="#AD7659" strokeWidth="1.45"/>
    </> },
    { label: "품에 꼭 안기", art: <Limbs left="M40 67Q29 67 27 75Q27 81 35 82Q40 79 43 74Z" feet={closeFeet}/> },
    { label: "몸을 둥글게 말고 자기", art: <path d="M43 80Q30 79 24 84Q22 88 30 91Q38 94 49 89Z M61 82Q74 80 79 85Q83 91 73 92Q64 93 57 89Z"/> },
    { label: "한 팔 뻗고 달리기", art: <>
      <path d="M54 70Q66 68 72 61C76 57 82 60 80 65Q75 75 61 78Z M44 73Q35 68 28 71Q24 75 28 79Q36 83 45 80Z
        M47 81Q42 86 32 89Q27 92 32 96Q41 98 51 89Z M58 80Q69 80 76 83Q81 86 78 90Q73 93 65 89L56 85Z"/>
      <path d="M11 61h13M7 67h9m3 3h4" fill="none" stroke="#A7745C" strokeWidth="1.45"/>
    </> },
    { label: "몸을 낮춰 사과하기", art: <>
      <path d="M46 79Q36 78 28 84Q24 88 29 90Q38 92 46 86Z M56 82Q67 78 75 84Q80 88 75 91Q67 93 57 88Z"/>
      <path d="M21 94q13 2 23 0m21 0h11" fill="none" stroke="#BE9479" strokeWidth="1.25"/>
    </> },
    { label: "뒤로 굴러 웃기", art: <>
      <path d="M48 70Q39 67 34 72Q30 77 35 80Q42 83 50 77Z M64 68Q69 63 74 64Q80 68 74 72L67 75Z
        M69 77Q75 73 79 69Q82 65 87 67Q90 70 87 76Q83 83 75 84Z M76 83Q82 82 87 77Q91 75 94 79Q97 84 90 89Q83 92 76 89Z"/>
      <path d="M7 66q4 8 11 11m-9 5q4 3 9 4M82 56l3-5m3 8 5-3" fill="none" stroke="#AF795D" strokeWidth="1.45"/>
    </> },
  ] },
  effect: { label: "효과", viewBox: "73 17 25 30", options: [
    { label: "효과 없이", art: null },
    { label: "반짝임", art: <><path d="M85 22v12m-6-6h12m0 7v6m-3-3h6"/></> },
    { label: "놀람선", art: <><path d="m81 30 5-9m1 13 8-5m-7 11h8"/></> },
    { label: "졸음선", art: <><path d="M81 25h6l-6 7h6m1-14h5l-5 5h5"/></> },
    { label: "축하 조각", art: <><path d="m81 17 4 4m6-5-1 5m-5 6 4 2m3 8 3-3m-17 6 3 2"/></> },
    { label: "땀방울", art: <><path d="M86 25q-8 9 0 11q8-2 0-11Z"/></> },
    { label: "충전 한 칸", art: <g transform="rotate(12 85 24)" strokeWidth="1.65">
      <rect x="77" y="19" width="17" height="10" rx="2.4" fill="#FFF3D7"/>
      <path d="M94 22h2v4h-2" fill="#FFF3D7"/>
      <rect x="79.5" y="21.5" width="4.2" height="5" rx="1" fill="#E09970" stroke="none"/>
      <path d="m80 15 1 1m8-2-1 2" fill="none"/>
    </g> },
    { label: "마음 한 잎", art: <g strokeWidth="1.55">
      <path d="M84 32C70 25 79 19 84 24C88 16 99 23 84 32Z" fill="#EEA28E"/>
      <path d="M82 23q-2-5-6-5q0 5 6 5Z" fill="#A8B77B"/>
      <path d="m91 34 2 2m-5 1 1 2" fill="none" stroke="#A16A51"/>
    </g> },
    { label: "작은 달과 별", art: <g strokeWidth="1.55">
      <path d="M86 21C82 31 87 36 94 34C90 43 79 40 78 32C77 26 81 22 86 21Z" fill="#F8D896"/>
      <path d="M94 19v6m-3-3h6m-24 3v4m-2-2h4" fill="none" stroke="#9E774C"/>
    </g> },
    { label: "와르르 흩어지는 쪽지", viewBox: "3 15 94 67", art: <g stroke="#73586F" strokeWidth="1.35" fill="#FFF1D9">
      <path d="m7 65 13 3-3 9-13-3Zm75 0 11-3 3 10-11 3Zm4-39 9-4 2 8-9 4Z"/>
      <path d="m7 68 7 2m72-2 5-2m-2-36 5-2M6 51l7 4m75-8 7-5" fill="none"/>
    </g> },
    { label: "초록 확인 표시", viewBox: "75 8 25 26", art: <>
      <circle cx="88" cy="20" r="9" fill="#D3EADB" stroke="#396655" strokeWidth="1.25"/>
      <path d="m84 20 3 3 5-6" fill="none" stroke="#396655" strokeWidth="1.8"/>
    </> },
    { label: "작은 하트 두 개", viewBox: "5 13 92 28", art: <>
      <path d="M88 31C75 25 83 17 88 22C93 15 103 24 88 31Z M13 34C4 29 10 23 14 27C20 23 24 31 13 34Z"
        fill="#EE9C91" stroke="#945357" strokeWidth="1.2"/>
    </> },
    { label: "아침 해", viewBox: "73 8 27 25", art: <>
      <path d="M80 27a8 8 0 0 1 16 0Z" fill="#F8D585" stroke="#9B623A" strokeWidth="1.25"/>
      <path d="M88 12v3m-9 0 2 3m14-3-2 3m-17 4 3 1m21-1-3 1" fill="none" stroke="#9B623A" strokeWidth="1.25"/>
    </> },
  ] },
  prop: { label: "소품", viewBox: "4 53 31 39", options: [
    { label: "소품 없이", art: null },
    { label: "작은 깃발", art: <><path d="M9 87V66l14 4-14 5"/></> },
    { label: "작은 꽃", art: <><path d="M14 87V73m0 9 5-4"/><circle cx="14" cy="70" r="4"/></> },
    { label: "찻잔", art: <><path d="M8 75h11v6q0 5-5 5t-6-5Zm11 2q7-2 4 3l-4 2"/></> },
    { label: "출근 커피", art: <><path d="M21 56h12l-2 14h-8Zm-1 0h14m-11-4h8m-7 10h6" fill="#FFF9F4"/></> },
    { label: "축하 폭죽", art: <><path d="m8 81 6-17 10 10Zm7-20 4-5m1 8 6-3m-2 7 6-1"/></> },
    { label: "하트 편지", art: <><path d="M5 70h18v14H5Zm0 1 9 7 9-7m-9-5q-8-6-4-8q2-1 4 2q2-3 4-2q4 2-4 8Z" fill="#FFF9F4"/></> },
    { label: "작은 손팻말", art: <><path d="M14 88V75"/><rect x="5" y="63" width="18" height="13" rx="2" fill="#FFF9F4"/><path d="M10 69h8"/></> },
    { label: "도토리 찻잔", art: <g strokeWidth="1.6">
      <path d="M20 75Q27 72 26 77Q25 81 20 80" fill="#F5D1A7"/>
      <path d="M7 73Q14 70 22 73Q23 85 15 86Q7 85 7 73Z" fill="#F5D1A7"/>
      <path d="M7 73Q11 68 17 69Q21 70 22 73Q17 75 7 73Z" fill="#B77B55"/>
      <path d="M13 67q-4-4 0-7m4 6q-2-2 0-4" stroke="#A47152"/>
    </g> },
    { label: "확인 잎팻말", art: <g strokeWidth="1.7">
      <path d="M17 85l-2-14" fill="none"/>
      <path d="M6 68C9 61 19 60 24 64C23 73 15 77 8 72Z" fill="#C6CE95"/>
      <path d="m11 68 3 2 5-5" fill="none" stroke="#4B5730" strokeWidth="2"/>
    </g> },
    { label: "파란 회신 도장", art: <g strokeWidth="1.55">
      <path d="M8 69H27v16H8Z" fill="#FCEDD4" transform="rotate(-12 17 77)"/>
      <path d="M13 75q5-4 10-1v6q-6 3-11 0Z" fill="#70ADA5" stroke="#38766F"/>
      <path d="m15 77 2 2 4-4" fill="none" stroke="#FFF8E7"/>
    </g> },
    { label: "봉투 한 통", art: <g strokeWidth="1.55">
      <path d="M6 69l22-2 2 15-22 2Z" fill="#FFF3D9"/>
      <path d="m7 70 11 7 10-9" fill="none"/><path d="m15 75 6-.5-2 5Z" stroke="none" fill="#E88570"/>
      <path d="m5 66-3-3m8 1-1-4" fill="none" stroke="#467D77"/>
    </g> },
    { label: "김 나는 밤색 찻잔", viewBox: "33 57 40 37", art: <g strokeWidth="1.7">
      <path d="M59 73q13-3 12 5q-1 7-12 5Z" fill="#F3C98B"/>
      <path d="M39 71H62L60 84Q58 89 51 89Q43 89 41 84Z" fill="#CF8761"/>
      <ellipse cx="50.5" cy="71.5" rx="11.5" ry="3.5" fill="#F4D2A4"/>
      <path d="M47 80q4 4 8 0m-10-15q-3-4 0-7m8 7q4-4 2-8" fill="none" stroke="#654735" strokeWidth="1.35"/>
    </g> },
    { label: "동글 주전자", viewBox: "51 51 44 42", art: <g strokeWidth="1.65">
      <path d="M78 71q10-9 14-2q3 7-11 12" fill="none"/>
      <path d="M63 75q-9-10-12-5l8 12q11 10 20 5q9-5 3-14q-6-9-19-2Z" fill="#E9B86C"/>
      <path d="M64 70q4-5 13-3m-9 12q5 1 9-2m-20-13q0-6 4-8" fill="none"/>
    </g> },
    { label: "반쯤 접은 쪽지", viewBox: "30 64 44 31", art: <g strokeWidth="1.65">
      <path d="M36 78l14-10l15 9l-11 13l-15-3Z" fill="#FFF0D9"/>
      <path d="m36 78 12 2 2-12m-2 12 17-3m-22 8 8 1" fill="none" stroke="#745A72" strokeWidth="1.25"/>
    </g> },
    { label: "보라 종이비행기", viewBox: "61 20 37 40", art: <g strokeWidth="1.55">
      <path d="m65 39 31-14-16 29-3-12Z" fill="#F3EDF8"/>
      <path d="m77 42 16-14-12 19" fill="#DDC9EE"/>
      <path d="m62 46 8-4m-2 10 6-4" fill="none" stroke="#775B80"/>
    </g> },
    { label: "손에 드는 하트 봉투", viewBox: "29 62 40 30", art: <g strokeWidth="1.75">
      <path d="M33 70l28-4 4 18-28 4Z" fill="#FFF3D9"/>
      <path d="m34 71 15 8 12-12" fill="none" strokeWidth="1.45"/>
      <path d="M49 78C44 76 45 72 48 74C50 70 54 73 52 76Z" fill="#E88570" stroke="none"/>
    </g> },
    { label: "찍는 도장과 편지", viewBox: "41 62 40 33", art: <g strokeWidth="1.65">
      <path d="m46 81 21-3 4 10-22 3Z" fill="#FFF3D9"/>
      <path d="m51 85 3 2 4-5m3 4 4-1" fill="none" stroke="#427464" strokeWidth="1.3"/>
      <path d="M55 76h16v5H54Z" fill="#438C85"/>
      <path d="m59 76 1-5q-4-6 2-7q6-1 6 3l-2 9Z" fill="#70ADA5"/>
      <path d="m74 73 4-3m-4 7 5-1" fill="none" strokeWidth="1.5"/>
    </g> },
    { label: "떠 있는 작은 편지", viewBox: "44 68 33 25", art: <g strokeWidth="1.65">
      <path d="M48 78l19-4 4 11-18 4Z" fill="#FFF3D9"/>
      <path d="m49 79 11 5 7-9" fill="none" strokeWidth="1.25"/>
    </g> },
    { label: "약속 시간표", viewBox: "5 54 29 39", art: <g transform="rotate(-10 18 74)" strokeWidth="1.55">
      <rect x="8" y="63" width="22" height="23" rx="3" fill="#FFF3DA"/>
      <path d="M8 70h22m-16-10v6m10-6v6" fill="none"/>
      <path d="m13 78 4 3 8-7" fill="none" stroke="#40857F" strokeWidth="2.1"/>
    </g> },
    { label: "여기 표시 핀", viewBox: "68 26 29 40", art: <g strokeWidth="1.65">
      <path d="M83 28q11 0 11 10q0 8-11 19q-11-11-11-19q0-10 11-10Z" fill="#D98273"/>
      <circle cx="83" cy="38" r="4" fill="#FFF3DA"/>
      <path d="M77 61q6-3 12 0" fill="none"/>
    </g> },
    { label: "한 일에 붙이는 금별", viewBox: "6 56 29 39", art: <g strokeWidth="1.65">
      <path d="m15 75-3 14 7-4 5 5 1-14Z" fill="#D58072"/>
      <path d="m20 59 4 8 8 1-6 6 1 8-7-4-7 4 1-8-6-6 8-1Z" fill="#F8CD72"/>
    </g> },
    { label: "엄지 만세 팻말", viewBox: "67 36 32 50", art: <g strokeWidth="1.65">
      <path d="m81 72 2 10" fill="none"/>
      <path d="M72 54Q72 47 78 47Q81 46 82 41Q84 39 87 41L88 48Q97 47 96 53L94 62Q92 67 83 66L73 65Z" fill="#FFF2D6"/>
      <path d="M72 54h7v11m7-16-1 5" fill="none" stroke="#C07750"/>
    </g> },
    { label: "하트 쿠션", viewBox: "32 63 36 29", art: <>
      <path d="M50 88C45 86 34 80 34 73C34 66 43 64 50 70C56 64 66 66 66 73C66 80 55 86 50 88Z" fill="#EB8B80" stroke="#864A47" strokeWidth="1.45"/>
      <path d="M38 72Q41 69 45 71" fill="none" stroke="#FFC0AB" strokeWidth="1.55"/>
    </> },
  ] },
  back: { label: "배경", viewBox: "0 0 100 100", options: [
    { label: "투명", art: null },
    { label: "종이색", art: <><rect width="100" height="100" rx="9" fill="#FFF9F4" stroke="none"/></> },
    { label: "옅은 초록", art: <><rect width="100" height="100" rx="9" fill="#F8EDC6" stroke="none"/></> },
    { label: "점무늬", art: <><rect width="100" height="100" rx="9" fill="#FFF9F4" stroke="none"/><path d="M15 18h.1m15-6h.1m55 13h.1m-6 45h.1m-64 3h.1m12 14h.1m60-2h.1"/></> },
  ] },
} as const;
const rechargeStarter = {
  label: "잎담요 밤톨",
  parts: { face: 9, ears: 9, marks: 8, brows: 3, nose: 2, body: 6, pose: 6, mouth: 6, cheeks: 1 },
  color: 5,
};
const otterStarter = {
  label: '우편 수달 모루',
  parts: { face: 25, ears: 17, marks: 14, nose: 6, body: 16, eyes: 12, brows: 3, mouth: 6, cheeks: 2, pose: replyPoses.letterHold, prop: 16 },
  color: 8,
  edgeStyle: 'fine' as const,
};
const sparrowStarter = {
  label: '목도리 참새 보리',
  parts: { face: 26, ears: 3, marks: 15, nose: 7, body: 17, eyes: 12, brows: 3, mouth: 9, cheeks: 2, pose: replyPoses.cup },
  color: 6,
  edgeStyle: 'fine' as const,
};
const hedgehogStarter = {
  label: '종이 접는 고슴도치 담이',
  parts: { face: 27, ears: 3, marks: 16, nose: 8, body: 18, eyes: 12, brows: 3, mouth: 6, cheeks: 2, pose: replyPoses.fold },
  color: 7,
  edgeStyle: 'fine' as const,
};
const clockStarter = {
  label: '알람시계 똑이',
  parts: { face: 28, ears: 18, marks: 17, nose: 2, body: 19, eyes: 12, brows: 3, mouth: 0, cheeks: 2, pose: replyPoses.checkTime },
  color: 4,
  edgeStyle: 'fine' as const,
};
const emberStarter = {
  label: '작은 불씨 포리',
  parts: { face: 29, ears: 3, marks: 18, nose: 2, body: 20, eyes: 14, brows: 3, mouth: 2, cheeks: 2, pose: replyPoses.clap },
  color: 9,
  edgeStyle: 'fine' as const,
};
const lanternStarter = {
  label: '등불 토끼 루미',
  parts: { face: 14, ears: 21, hood: 1, faceTrim: 1, headCharm: 1, marks: 0, nose: 2, brows: 3, eyes: 12, mouth: 6, cheeks: 1, body: 21, pose: replyPoses.farewell },
  color: 1,
  edgeStyle: 'fine' as const,
};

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
  },
  { label: "잎귀 밤톨", parts: { face: 9, ears: 7, marks: 5, brows: 4, eyes: 7, nose: 2, body: 3, mouth: 6 }, color: 5 },
  { label: "팬케이크 강아지", parts: { face: 10, ears: 6, marks: 6, brows: 3, nose: 1, body: 4, mouth: 5 }, color: 6 },
  { label: "리본 마름모", parts: { face: 11, ears: 8, marks: 7, brows: 3, eyes: 6, nose: 2, body: 5, mouth: 6 }, color: 7 },
  rechargeStarter,
  { label: "긴돌 단추콩", parts: { face: 12, ears: 10, marks: 2, body: 7, nose: 2, mouth: 0 }, color: 3 },
  { label: "부채잎 꽃귀", parts: { face: 13, ears: 11, marks: 3, body: 8, eyes: 1, nose: 2, mouth: 6 }, color: 2 },
  { label: "멜빵 주머니", parts: { face: 14, ears: 13, marks: 0, body: 10, eyes: 4, nose: 2, mouth: 3 }, color: 4 },
  { label: "꼬불 버섯", parts: { face: 15, ears: 12, marks: 1, body: 9, eyes: 0, nose: 2, mouth: 5 }, color: 7 },
  { label: "노랑 볼쿠션", parts: { face: 6, ears: 13, marks: 2, body: 9, eyes: 2, nose: 2, mouth: 0 }, color: 6 },
  { label: "갈색 꽃잎 돌멩이", parts: { face: 12, ears: 11, marks: 5, body: 3, eyes: 8, nose: 2, mouth: 7 }, color: 5 },
  otterStarter,
  sparrowStarter,
  hedgehogStarter,
  clockStarter,
  emberStarter,
  lanternStarter,
];
export const rechargeStarterIndex = starters.indexOf(rechargeStarter);
export const otterStarterIndex = starters.indexOf(otterStarter);
export const sparrowStarterIndex = starters.indexOf(sparrowStarter);
export const hedgehogStarterIndex = starters.indexOf(hedgehogStarter);
export const clockStarterIndex = starters.indexOf(clockStarter);
export const emberStarterIndex = starters.indexOf(emberStarter);
export const lanternStarterIndex = starters.indexOf(lanternStarter);
export const starterShapes = [
  { label: '둥글고 통통한 형', indices: [0, 1, 11, otterStarterIndex, clockStarterIndex, lanternStarterIndex] },
  { label: '길고 갸름한 형', indices: [2, 7, 12, emberStarterIndex] },
  { label: '넓고 납작한 형', indices: [4, 8, 10, sparrowStarterIndex] },
  { label: '각과 꼭지가 있는 형', indices: [3, 5, 6, 9, hedgehogStarterIndex] },
] as const;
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
