declare module '*.webp' { const src: string; export default src }
declare module '*.png' { const src: string; export default src }
interface Window {
  claw?: {
    user: string
    rooms(canvas:HTMLCanvasElement, redraw:()=>void, height:(w:number,h:number,mix:number,machine:number)=>number,
      lights:(ctx:CanvasRenderingContext2D,w:number,h:number)=>void, names:string[], impact:(hits:number,preview:boolean,local?:boolean)=>void): (phase:string,height:number,mix:number,machine:number)=>void
    progress: { initial: any; save(state: any):void; status:HTMLElement }
    segment(src: HTMLCanvasElement,x:number,y:number):Promise<HTMLCanvasElement>
    record(kind: 'play' | 'win' | 'scan'): Promise<void>
    account(panel: HTMLElement): void
  }
}
declare module '*.webp' { const src: string; export default src }
declare const __MINO_TRIAL__: boolean
