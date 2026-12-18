import { useState } from 'react';
import { PhoneSketch } from './Connect';

// 키 받는 법 그림 안내(2026-12-18 소유자 "설명을 쉽게, 예전 연결 창 같은 도식으로").
// 단계 번호를 누르면 오른쪽 작은 화면 그림에 '어디를 누르는지'가 바뀌고, 아래에 '그 화면 이름 → 이 칸' 짝을 보여 준다.
export interface KeyGuideData {
  link: { href: string; label: string };
  steps: { text: string; screen: string; mark: string }[];
  /** [그 사이트 화면의 이름, 미니로그의 칸 이름] */
  map: [string, string][];
  note?: string;
}

export const KEY_GUIDES = {
  trend: {
    link: { href: 'https://console.ncloud.com/', label: '네이버 클라우드 열기' },
    steps: [
      { text: '네이버 클라우드에 네이버 아이디로 로그인', screen: '네이버 클라우드', mark: '로그인' },
      { text: 'NAVER API HUB → 애플리케이션 등록', screen: 'NAVER API HUB', mark: '애플리케이션 등록' },
      { text: "'검색어 트렌드'와 '검색' 고르기", screen: '애플리케이션 등록', mark: '☑ 검색어 트렌드  ☑ 검색' },
      { text: '인증 정보에서 두 줄 복사', screen: '인증 정보', mark: 'Client ID · Client Secret' },
    ],
    map: [['Client ID', 'Client ID 칸'], ['Client Secret', 'Client Secret 칸']],
    note: '검색어 트렌드는 검색량 그래프, 검색은 상위 글 참고·사진 찾기에 써요.',
  },
  searchad: {
    link: { href: 'https://searchad.naver.com/', label: '네이버 검색광고 열기' },
    steps: [
      { text: '네이버 검색광고에 로그인(광고를 켜지 않아도 돼요)', screen: '네이버 검색광고', mark: '로그인' },
      { text: '오른쪽 위 도구 → API 사용 관리', screen: '광고 관리', mark: '도구 › API 사용 관리' },
      { text: '처음이면 API 사용 신청(라이선스 발급)', screen: 'API 사용 관리', mark: '네이버 검색광고 API 서비스 신청' },
      { text: '세 값을 복사(비밀키는 보기를 눌러야 보여요)', screen: 'API 사용 관리', mark: 'CUSTOMER_ID · 액세스라이선스 · 비밀키' },
    ],
    map: [['CUSTOMER_ID', '고객 ID 칸(숫자만)'], ['액세스라이선스', '액세스라이선스 칸'], ['비밀키', '비밀키 칸']],
  },
  coupang: {
    link: { href: 'https://partners.coupang.com/', label: '쿠팡 파트너스 열기' },
    steps: [
      { text: '쿠팡 파트너스에 로그인', screen: '쿠팡 파트너스', mark: '로그인' },
      { text: '추가 기능 → 파트너스 API', screen: '쿠팡 파트너스', mark: '추가 기능 › 파트너스 API' },
      { text: '두 키를 복사', screen: '파트너스 API', mark: 'Access Key · Secret Key' },
    ],
    map: [['Access Key', 'Access Key 칸'], ['Secret Key', 'Secret Key 칸']],
    note: '파트너스 API 메뉴가 없으면 쿠팡의 최종 승인을 받은 뒤에 열려요.',
  },
} satisfies Record<string, KeyGuideData>;

export function KeyGuide({ guide, title }: { guide: KeyGuideData; title: string }) {
  const [at, setAt] = useState(0);
  const step = guide.steps[at];
  return (
    <div className="key-guide" role="group" aria-label={`${title} 키 받는 법`}>
      <div className="kg-body">
        <ol className="kg-steps">
          {guide.steps.map((s, i) => (
            <li key={s.text} className={i === at ? 'now' : i < at ? 'done' : ''}>
              <button type="button" className="link-btn" aria-current={i === at ? 'step' : undefined} onClick={() => setAt(i)}><span className="n">{i + 1}</span>{s.text}</button>
            </li>
          ))}
        </ol>
        <PhoneSketch screen={step.screen} marks={[step.mark]} />
      </div>
      <div className="kg-foot">
        <a className="btn small" href={guide.link.href} target="_blank" rel="noopener noreferrer">{guide.link.label} ↗</a>
        {at < guide.steps.length - 1 && <button type="button" className="btn small ghost" onClick={() => setAt(at + 1)}>다음 그림 ({at + 2}/{guide.steps.length}) →</button>}
      </div>
      <dl className="kg-map small" aria-label="어디에 붙여 넣나요">
        {guide.map.map(([from, to]) => <div key={from}><dt>{from}</dt><dd>→ {to}</dd></div>)}
      </dl>
      {guide.note && <p className="muted small" style={{ margin: 0 }}>{guide.note}</p>}
    </div>
  );
}
