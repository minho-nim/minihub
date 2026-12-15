declare module '*.png' { const src: string; export default src }
interface Window {
  claw?: {
    user: string
    record(kind: 'play' | 'win' | 'scan'): Promise<void>
    account(panel: HTMLElement): void
  }
}
