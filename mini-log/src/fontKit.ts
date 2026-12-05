import { loadFont } from './myFonts';

// 무료 글씨체 모음: 캡컷 자막 레시피(오뜨 노션 '캡컷 자막레시피 폰트 다운 링크')에 나온 글씨체를 앱에 같이 넣었다(2026-12-04 소유자 요청).
// 모두 상업용 무료(눈누 안내: 영상·임베딩 허용) 또는 OFL·100% Free. 파일은 public/fonts에 있고, 고를 때만 불러온다(앱 첫 화면 무게는 그대로).
// 출처와 라이선스는 public/fonts/LICENSES.md
export interface KitFont { id: string; name: string; file: string; maker: string; link: string; kind: '고딕' | '명조' | '손글씨' | '장식' }

export const KIT: KitFont[] = [
  { id: 'hankyoreh', name: '한겨레결체', file: 'hankyoreh.woff2', maker: '한겨레', link: 'https://noonnu.cc/font_page/24', kind: '고딕' },
  { id: 'kjd2beol', name: '김정대2벌체', file: 'kjd2beol.woff2', maker: '김씨폰트공방', link: 'https://noonnu.cc/font_page/1690', kind: '장식' },
  { id: 'eland-m', name: '이랜드 초이스체', file: 'eland-choice-m.woff2', maker: '이랜드리테일', link: 'https://noonnu.cc/font_page/502', kind: '고딕' },
  { id: 'eland-b', name: '이랜드 초이스체 굵게', file: 'eland-choice-b.woff2', maker: '이랜드리테일', link: 'https://noonnu.cc/font_page/502', kind: '고딕' },
  { id: 'distort', name: '뒤틀림체', file: 'distort-bold.woff2', maker: '페어타입', link: 'https://www.peartype.kr/#font-twist', kind: '장식' },
  { id: 'ssum', name: '온글잎 쑴체', file: 'ownglyph-ssum.woff2', maker: '온글잎', link: 'https://www.ownglyph.com/trial/78ad097b-b1ab-4062-bca1-86a342f7d064', kind: '손글씨' },
  { id: 'paperlogy', name: '페이퍼로지 8 ExtraBold', file: 'paperlogy-8.woff2', maker: '이주임 X 김도균', link: 'https://noonnu.cc/font_page/1456', kind: '고딕' },
  { id: 'aquiline', name: 'Aquiline Two', file: 'aquiline-two.woff2', maker: 'Manfred Klein', link: 'https://www.dafont.com/aquiline-two.font', kind: '손글씨' },
  { id: 'freesentation', name: '프리젠테이션', file: 'freesentation-4.woff2', maker: '이주임', link: 'https://noonnu.cc/font_page/1369', kind: '고딕' },
  { id: 'flowershop', name: '꽃집막내딸', file: 'flowershop-daughter.woff2', maker: '상상토끼', link: 'https://noonnu.cc/font_page/863', kind: '손글씨' },
  { id: 'chosun-gulim', name: '조선굴림체', file: 'chosun-gulim.woff2', maker: '조선일보', link: 'https://noonnu.cc/font_page/415', kind: '고딕' },
  { id: 'nexon-lv2', name: '넥슨 Lv.2 고딕', file: 'nexon-lv2-gothic.woff2', maker: '넥슨', link: 'https://noonnu.cc/font_page/435', kind: '고딕' },
  { id: 'pretendard', name: '프리텐다드 굵게', file: 'pretendard-bold.woff2', maker: '길형진', link: 'https://noonnu.cc/font_page/694', kind: '고딕' },
  { id: 'daegu', name: '대구북성로', file: 'daegu-bukseongro.woff2', maker: '대구 중구청', link: 'https://noonnu.cc/font_page/1701', kind: '장식' },
  { id: 'sokcho', name: '속초바다 바탕체', file: 'sokcho-bada-batang.woff2', maker: '속초시', link: 'https://noonnu.cc/font_page/1337', kind: '명조' },
  { id: 'neujoh', name: '느좋체', file: 'neujoh-b.woff2', maker: 'AI올컷', link: 'https://noonnu.cc/font_page/1966', kind: '장식' },
  { id: 'dagyeong', name: '온글잎 의청수 다경체', file: 'ownglyph-dagyeong.woff2', maker: '온글잎', link: 'https://www.ownglyph.com/trial/0ada6a71-a1d4-4fae-b3b1-1c41916bd6e5', kind: '손글씨' },
  { id: 'moneygraphy', name: '머니그라피 라운디드', file: 'moneygraphy-rounded.woff2', maker: '비바리퍼블리카', link: 'https://noonnu.cc/font_page/1539', kind: '고딕' },
  { id: 'gmarket', name: 'G마켓 산스 굵게', file: 'gmarket-sans-bold.woff2', maker: 'G마켓', link: 'https://noonnu.cc/font_page/366', kind: '고딕' },
  { id: 'wanju', name: '완주누리체', file: 'wanju-nuri.woff2', maker: '완주군청', link: 'https://noonnu.cc/font_page/1158', kind: '장식' },
  { id: 'jeju-myeongjo', name: '제주명조', file: 'jeju-myeongjo.woff2', maker: '제주도청', link: 'https://noonnu.cc/font_page/50', kind: '명조' },
  { id: 's-core', name: '에스코어드림', file: 's-core-dream-6.woff2', maker: 'S-Core', link: 'https://noonnu.cc/font_page/223', kind: '고딕' },
  { id: 'bookk', name: '부크크 고딕', file: 'bookk-gothic-bold.woff2', maker: '부크크', link: 'https://noonnu.cc/font_page/1082', kind: '고딕' },
  // 투명자막(글자 속 사진, 2026-12-05): 획이 굵어 글자 안에 사진이 잘 보인다. SIL OFL 1.1
  { id: 'black-han', name: '검은고딕(Black Han Sans)', file: 'black-han-sans.woff2', maker: 'Zess Type', link: 'https://fonts.google.com/specimen/Black+Han+Sans', kind: '고딕' },
  { id: 'byeoljari', name: '학교안심 별자리', file: 'hakgyoansim-byeoljari.woff2', maker: '한국교육학술정보원', link: 'https://noonnu.cc/font_page/1473', kind: '손글씨' },
];
const BY_ID = new Map(KIT.map(f => [f.id, f]));
export const kitFont = (id: string) => BY_ID.get(id);
export const kitFamily = (id: string) => `kit-${id}`;

const loaded = new Map<string, Promise<boolean>>();
/** 글씨체를 불러온다(같은 주소 /fonts/라서 보안 헤더를 바꾸지 않음). 실패하면 false(기본 글씨로 그림) */
export function loadKit(id: string): Promise<boolean> {
  const f = BY_ID.get(id);
  if (!f || typeof FontFace === 'undefined') return Promise.resolve(false);
  let p = loaded.get(id);
  if (!p) {
    p = new FontFace(kitFamily(id), `url(/fonts/${f.file})`).load().then(face => { document.fonts.add(face); return true; }).catch(() => { loaded.delete(id); return false; });
    loaded.set(id, p);
  }
  return p;
}
/** 글씨체 키('my:내 글씨체 id' 또는 'kit:모음 id')를 불러온다 */
export function loadFontKey(key: string): Promise<boolean> {
  if (key.startsWith('kit:')) return loadKit(key.slice(4));
  if (key.startsWith('my:')) return loadFont(key.slice(3));
  return Promise.resolve(true);
}
