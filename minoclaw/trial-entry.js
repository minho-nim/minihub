// Build the guest controls into the first frame. Never replace the wordmark
// or render the account-only scanner while the textures are loading.
export function trialDocument(html,script,font){
 const page=html
  .replace('<title>미노클로 · MinoClaw</title>','<title>미노클로 체험 · MinoClaw</title><link rel="preload" as="script" href="'+script+'">')
  .replace('<link rel="manifest" href="/manifest.webmanifest">','')
  .replace('url(korean.woff2)','local("Apple SD Gothic Neo SemiBold"),local("Noto Sans KR SemiBold"),url('+font+')')
  .replace('<body>','<body data-trial>')
  .replace('<header>','<header inert>')
  .replace('Mino<span>Claw</span>','Mino<span>Claw</span><small>체험</small>')
  .replace(/<button id="studio"[^>]*>.*?<\/button>/,
    '<button id="studio" aria-label="체험 종료 후 로그인">로그인</button><button id="resetTrial" aria-label="체험판 초기화">초기화</button>')
  .replace('<main><section id="view">','<main inert><section id="view"><div id="trialStatus" role="status">인형을 준비하고 있어요…</div>')
  .replace('<script src="game.js"></script>',
   `<script>{
     const ring=new URLSearchParams(location.search).get('machine')==='ring'
     document.body.toggleAttribute('data-ring',ring)
     document.getElementById('model').textContent=ring?'회전 클립 뽑기':'봉제인형 기계'
     document.getElementById('points').textContent='0 P'
    }</script>`+
   '<script async src="'+script+'" onerror="document.getElementById(\'trialStatus\').textContent=\'게임을 불러오지 못했어요. 새로고침해 주세요.\'"></script><div id="trialForecast" hidden></div>')
 if(page.includes('src="game.js"')||!page.includes('id="resetTrial"')||!page.includes('id="trialStatus"')||!page.includes('<small>체험</small>'))
  throw Error('체험판 첫 화면을 만들 수 없어요.')
 return page
}
