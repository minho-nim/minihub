export const refinedFaces = [
  { label: '물방울 볼 수달', art: <path d="M22 35C24 21 39 14 53 15C69 15 80 25 81 39C82 48 88 55 79 63C71 70 58 71 47 70C33 71 16 66 16 56C15 48 20 43 22 35Z"/> },
  { label: '밤톨빛 참새 머리', art: <path d="M19 46C17 32 26 22 40 19C47 17 55 19 59 19Q65 14 71 17L67 23C78 29 84 38 83 49C82 62 68 69 51 68C34 69 21 64 19 52Z"/> },
  { label: '솔잎 단발 고슴도치', art: <path d="M16 54Q9 50 16 41L11 35Q9 32 24 29L22 23Q22 20 37 20L41 13Q44 10 53 18L64 13Q68 11 73 23L81 23Q85 23 83 33L89 37Q92 40 86 48Q92 57 81 63C72 70 62 72 49 71C35 71 23 66 16 54Z"/> },
  { label: '조약돌 탁상시계', art: <path d="M35 16C44 13 61 14 69 17C80 20 84 30 83 43C83 56 78 65 67 68C58 71 42 71 32 68C20 65 16 56 17 43C16 30 21 20 35 16Z"/> },
  { label: '말랑한 불씨 얼굴', art: <path d="M53 12Q58 9 59 13C56 28 71 30 78 39C88 51 81 64 69 69C59 73 38 73 27 67C14 61 15 51 21 43C26 38 31 38 33 28Q36 33 37 38C43 32 39 21 53 12Z"/> },
  { label: '삐친 솔잎 고슴도치', art: <path d="M14 53L7 48Q5 46 15 39L9 31Q8 28 24 27L21 18Q21 15 37 20L42 9Q44 7 53 17L67 8Q70 7 72 21L86 19Q90 19 85 32L94 37Q97 39 88 47L93 53Q94 56 81 62C71 69 61 72 48 71C34 71 20 66 14 53Z"/> },
  { label: '옆으로 눕는 솔잎 고슴도치', art: <path d="M14 45Q17 34 31 31L27 24Q27 22 43 25L40 18Q42 15 57 21L57 15Q59 12 72 22L75 20Q78 19 86 34Q95 44 86 57C78 68 65 72 49 71C33 72 19 67 13 58Q8 51 14 45Z"/> },
  { label: '쭉 피어난 불씨 얼굴', art: <path d="M51 9Q57 3 62 5C59 18 64 27 71 30L76 22Q79 20 79 27C80 38 91 43 87 56C84 67 69 72 52 72C35 74 15 67 15 54C15 43 24 39 27 31Q26 27 30 27Q36 32 34 40C43 34 39 20 51 9Z"/> },
  { label: '잠들기 직전 불씨 얼굴', art: <path d="M49 31Q54 23 58 25C56 36 69 39 76 45C86 54 84 64 71 69C63 72 39 74 28 68C16 63 16 55 22 49C26 45 31 44 34 39Q36 43 41 43Q47 40 49 31Z"/> },
] as const;

export const refinedEars = [
  { label: '조개 단추 수달 귀', art: <>
    <path d="M23 34C14 33 13 25 16 20C20 14 30 17 32 26L28 34Z M75 33C75 26 82 22 88 26C93 29 88 40 82 39L77 38Z"/>
    <path d="M18 25C18 21 23 19 26 22Q29 25 27 29Q21 31 18 25Z M80 32Q83 26 87 29Q89 32 85 35Q81 36 80 32Z" fill="#E9AB89" stroke="none"/>
  </> },
  { label: '황동 시계 종', art: <>
    <path d="M24 25l-6-7m57 7 7-7M46 16q0-6 4-6t4 6" fill="none"/>
    <path d="M12 22Q8 17 10 13Q16 3 26 9L33 15Z M67 15l7-6q10-6 16 4q2 4-2 9Z" fill="#E7B97C"/>
    <path d="M14 15q5-5 11-3m50 0q6-2 11 3" fill="none" stroke="#F8DCA5" strokeWidth="1.35"/>
  </> },
  { label: '통통 튀는 황동 시계 종', art: <>
    <path d="m23 24-8-9m63 9 8-9M46 15q0-6 4-6t4 6" fill="none"/>
    <path d="M8 17Q3 12 10 6Q19 0 27 8Z M73 8q8-8 17-2q7 6 2 11Z" fill="#E7B97C"/>
    <path d="m5 27-3-2m93 2 3-2M34 7l-3-3m38 3 3-3" fill="none" stroke="#A86151" strokeWidth="1.55"/>
  </> },
] as const;

export const refinedMarks = [
  { label: '밀크티 수달 볼', art: <>
    <path d="M20 54C24 47 35 45 44 48Q51 43 57 48C62 44 76 45 81 52C85 60 74 67 63 67Q52 66 47 67C36 69 21 64 20 54Z" fill="#FADEC0" stroke="none"/>
    <ellipse cx="30" cy="53" rx="5.5" ry="3" fill="#E69A82" stroke="none"/>
    <ellipse cx="71" cy="53" rx="5.5" ry="3" fill="#E69A82" stroke="none"/>
    <path d="m27 53 3 1m42-1 3-1" fill="none" stroke="#9B664F" strokeWidth="1.15"/>
    <path d="M28 30Q33 23 41 22" fill="none" stroke="#E8B896" strokeWidth="1.65"/>
  </> },
  { label: '그을린 참새 깃', art: <>
    <path d="M23 44Q28 31 41 31Q47 32 51 35Q58 31 65 33Q77 36 80 46C85 58 70 66 51 66C35 67 21 62 22 50Z" fill="#FFF0D6" stroke="none"/>
    <path d="M29 51q3-2 6 0m30 0q3-2 6 0" fill="none" stroke="#C47561" strokeWidth="1.55"/>
    <path d="M44 24q6-2 13 0" fill="none" stroke="#C47D50" strokeWidth="1.25"/>
  </> },
  { label: '보랏빛 솔잎과 콩볼', art: <>
    <path d="M26 54C24 47 28 41 34 39Q42 35 50 43C58 35 65 37 71 42C77 47 79 57 73 62C65 69 37 69 29 61Q26 58 26 54Z" fill="#F6DCBD" stroke="none"/>
    <path d="M23 32l4-3 4 2m12-8 4 2m11-1 5 2m9 2 3 4" fill="none" stroke="#F7EDF8" strokeWidth="1.45"/>
    <path d="M33 53h4m26 0h4" fill="none" stroke="#D69583" strokeWidth="1.45"/>
  </> },
  { label: '도자기 시계 테두리', art: <>
    <path d="M35 21Q49 17 65 21C75 23 79 31 78 43C79 54 74 62 64 64Q52 68 37 64C26 62 22 54 22 43C21 32 25 23 35 21Z" fill="#FFF3DB" stroke="#86A3A2" strokeWidth="1.2"/>
    <path d="M50 23v3m0 33v3m-24-20h3m42 0h3m-39-14 2 2m27 1 2-2m-31 28 2-2m27-1 2 2" fill="none" stroke="#9B856D" strokeWidth="1.2"/>
    <path d="M50 34v-5m0 5 6-2" fill="none" stroke="#BB6F5D" strokeWidth="1.5"/>
  </> },
  { label: '살구 불씨와 금빛 속불', art: <>
    <path d="M48 32Q53 28 55 33C55 41 68 40 72 50C77 60 65 68 52 68C38 69 25 64 28 54C30 47 37 46 39 39Q43 43 46 39Z" fill="#FFDC92" stroke="none"/>
    <path d="M56 21Q58 25 64 28m-36 18-2 3" fill="none" stroke="#FFF0B7" strokeWidth="1.4"/>
  </> },
] as const;

export const refinedEyes = [
  { label: '조용한 콩알 눈', art: <g fill="currentColor" stroke="none"><ellipse cx="39" cy="43" rx="1.65" ry="2.35"/><ellipse cx="61" cy="43" rx="1.65" ry="2.35"/></g> },
  { label: '살짝 접힌 눈매', art: <path d="M35 43q4 4 8-.5m14 0q4 4 8-.5" fill="none" strokeWidth="1.7"/> },
  { label: '해맑은 반달 눈', art: <path d="M35 44q3-6 8 0m14 0q5-6 8 0" fill="none" strokeWidth="1.7"/> },
] as const;

export const refinedNoses = [
  { label: '작은 원두 수달 코', art: <path d="M47 48Q50 44 54 47Q56 49 51 52Q47 51 47 48Z" fill="#61463C" strokeWidth=".9"/> },
  { label: '조그만 삼각 부리', art: <path d="M44 50Q50 45 56 50Q54 54 50 54Q47 54 44 50Z" fill="#DB9F57" strokeWidth="1.1"/> },
  { label: '작고 둥근 밤코', art: <path d="M47 48Q50 45 54 47Q56 49 51 52Q47 51 47 48Z" fill="#664750" strokeWidth=".9"/> },
] as const;

export function RefinedSparrowBody({ wings = true }: { wings?: boolean }) {
  return <>
    {wings && <path d="M34 71Q24 70 20 76Q23 83 36 84M64 71Q75 70 79 76Q77 82 65 84"/>}
    <path d="M37 66Q46 59 59 64C70 70 74 89 62 93C53 97 35 94 30 86Q27 75 37 66Z"/>
    <path d="M39 76Q50 71 59 77Q66 83 62 87C55 93 40 92 36 86Q33 81 39 76Z" fill="#FFF0D6" stroke="none"/>
    <path d="M34 66Q49 70 65 65L67 70Q62 74 55 73L60 83L55 86L49 74Q39 75 32 71Z" fill="#C77461"/>
    <path d="m55 77 2 4" fill="none" stroke="#F4B9A4" strokeWidth="1.15"/>
  </>;
}

function OtterSatchel() {
  return <>
    <path d="M38 63Q47 74 60 81" fill="none" stroke="#396D66" strokeWidth="2.5"/>
    <path d="M53 77Q62 75 71 78L70 89Q69 92 65 92H56Q51 92 51 88L52 80Z" fill="#70ADA5"/>
    <path d="M52 78Q60 76 70 78Q68 84 61 85Q55 84 52 78Z" fill="#91C6B4" stroke="#345D55" strokeWidth="1"/>
    <path d="M59 86Q61 82 64 86Q64 88 61 89Q59 88 59 86Z" fill="#FFE0A6" stroke="none"/>
  </>;
}

export const refinedBodies = [
  { label: '조개 단추 우편 가방 수달 몸', viewBox: '24 55 75 43', art: <>
    <path d="M60 81C70 84 79 80 86 74C91 70 97 72 97 77C96 86 82 94 70 94Q64 94 59 91Z"/>
    <path d="M73 87Q83 86 90 79" fill="none" stroke="#E8B896" strokeWidth="1.45"/>
    <path d="M36 64Q48 57 60 63C69 70 72 87 64 92C57 97 34 95 31 88Q26 78 36 64Z"/>
    <path d="M39 73Q49 67 57 74C62 80 62 89 54 90Q41 94 36 86Q33 79 39 73Z" fill="#F4D6B6" stroke="none"/>
    <OtterSatchel />
  </> },
  { label: '낮게 두른 목도리 참새 몸', viewBox: '16 58 66 39', art: <RefinedSparrowBody/> },
  { label: '연녹색 앞치마 고슴도치 몸', art: <>
    <path d="M35 68Q43 60 54 62C65 65 70 73 70 84Q70 92 59 93C45 95 30 93 29 84Q28 74 35 68Z" fill="#F6DCBD"/>
    <path d="M38 70l4 8h15l4-8m-23 8q9 2 22 0l5 11q-14 5-31 1Z" fill="#8BA7A1" strokeWidth="1.1"/>
    <path d="M47 82h9l-1 5q-5 2-8 0Z" fill="#BED0BF" strokeWidth=".9"/>
  </> },
  { label: '황동 단추 시계 몸', art: <>
    <path d="M39 64Q49 59 59 63C66 67 69 76 68 85Q67 92 60 93H41Q32 92 32 84C31 76 34 69 39 64Z"/>
    <path d="M39 71l4 7h13l5-7m-22 8h22v9q-10 4-21 0Z" fill="#DDB681" strokeWidth="1.15"/>
    <circle cx="50" cy="84" r="2.1" fill="#FFF1D8" strokeWidth=".9"/>
  </> },
  { label: '살구색 불씨 몸', art: <>
    <path d="M34 72Q37 65 46 62Q59 60 65 70Q64 79 70 83Q74 87 69 90Q64 94 56 91Q50 96 44 91Q35 95 30 90Q25 86 31 82Q36 79 34 72Z"/>
    <path d="M41 82Q47 78 58 81Q60 86 52 88Q44 90 41 87Z" fill="#FFDC92" stroke="none"/>
  </> },
] as const;

export const curledOtterBody = <>
  <path d="M33 67Q48 59 67 66C79 70 84 81 76 88Q66 96 46 93Q31 92 25 83Q20 75 33 67Z"/>
  <path d="M37 78Q49 70 63 75Q69 80 64 86Q53 90 39 86Q32 84 37 78Z" fill="#FADEC0" stroke="none"/>
  <path d="M72 75Q84 73 90 78Q94 84 85 88Q76 92 60 90Q55 89 57 86Q63 82 75 84" />
  <path d="M70 82Q80 84 85 81" fill="none" stroke="#E8B896" strokeWidth="1.3"/>
  <path d="M31 82Q42 80 47 84Q50 88 43 90Q35 90 30 87Z"/>
</>;

export const runningOtterBody = <>
  <path d="M43 79Q28 85 16 78Q10 75 8 80C6 88 22 92 37 88L47 85Z"/>
  <path d="M43 68Q53 60 62 66C73 72 72 84 63 89Q52 95 40 88C34 85 35 76 43 68Z"/>
  <path d="M45 76Q54 70 61 75C67 80 63 87 56 88Q45 89 42 84Q40 80 45 76Z" fill="#FADEC0" stroke="none"/>
  <g transform="translate(-10 9) rotate(-20 57 81)"><OtterSatchel /></g>
</>;

export const laughingOtterBody = <>
  <path d="M68 83Q78 87 85 83Q92 79 94 84Q94 91 81 94Q71 95 63 91Z"/>
  <path d="M45 68Q52 59 62 63C72 64 82 75 80 84Q77 94 63 94C49 95 39 88 39 80Q39 75 45 68Z"/>
  <path d="M48 75C53 67 68 68 73 77Q76 85 67 89Q55 92 47 85Q43 81 48 75Z" fill="#FADEC0" stroke="none"/>
  <g transform="rotate(22 55 79) translate(2 -4)"><OtterSatchel /></g>
</>;
