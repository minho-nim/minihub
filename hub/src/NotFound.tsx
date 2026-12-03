// 출시 준비 O3: 모르는 주소(/아무거나)로 들어오면 앱을 띄우지 않고 '없는 화면' 안내. 화면 이동은 # 주소라 경로는 '/'뿐이다.
const KNOWN = ['/', '/index.html', '/share'];
export const isKnownPath = (path: string) => KNOWN.includes(path.replace(/\/+$/, '') || '/');

export function NotFound({ app }: { app: string }) {
  return (
    <main className="login" style={{ textAlign: 'center' }}>
      <section className="card" aria-labelledby="nf-title" style={{ display: 'grid', gap: 10, justifyItems: 'center' }}>
        <h1 id="nf-title" style={{ margin: 0, fontSize: '1.3rem' }}>없는 화면이에요</h1>
        <p className="muted small" style={{ margin: 0 }}>주소가 바뀌었거나 잘못 들어왔어요. {app} 처음 화면으로 가 주세요.</p>
        <a className="btn primary" href="/">처음으로</a>
      </section>
    </main>
  );
}
