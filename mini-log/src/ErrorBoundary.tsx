import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '../../shared/client/appReport';

// 출시 준비 L4: 한 칸에서 오류가 나도 앱 전체가 흰 화면이 되지 않게. 오류는 기록(O1)하고 다시 불러오기를 준다.
export class ErrorBoundary extends Component<{ children: ReactNode; where: string; version: string; note?: string }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(error, `${this.props.where} ${(info.componentStack ?? '').trim().split('\n')[0]?.trim().slice(0, 60) ?? ''}`, this.props.version);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="card crash" role="alert" aria-labelledby="crash-title">
        <h2 id="crash-title" style={{ margin: 0, fontSize: '1.1rem' }}>이 화면에서 문제가 생겼어요</h2>
        <p className="muted small" style={{ margin: 0 }}>{this.props.note ?? '다른 화면은 그대로 쓸 수 있어요.'} 문제는 자동으로 기록됐어요.</p>
        <div className="ai-row">
          <button type="button" className="btn primary" onClick={() => this.setState({ error: null })}>이 화면 다시 불러오기</button>
          <button type="button" className="btn" onClick={() => location.reload()}>새로고침</button>
        </div>
      </section>
    );
  }
}
