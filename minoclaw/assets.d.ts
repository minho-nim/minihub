declare module '*.webp' { const src: string; export default src }
declare module '*.png' { const src: string; export default src }
interface Window {
  claw?: {
    user: string
    progress: { initial: any; save(state: any):void; status:HTMLElement }
    segment(src: HTMLCanvasElement,x:number,y:number):Promise<HTMLCanvasElement>
    record(kind: 'play' | 'win' | 'scan'): Promise<void>
    account(panel: HTMLElement): void
  }
}
declare module '*.webp' { const src: string; export default src }
declare const __MINO_TRIAL__: boolean
