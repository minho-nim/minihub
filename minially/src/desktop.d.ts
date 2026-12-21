export interface DesktopPreferences {zoomFactor:number;alwaysOnTop:boolean;quickOnTop:boolean;startOnLogin:boolean;closeToTray:boolean;autoDownload:boolean}
export interface DesktopUpdate {kind:'unsupported'|'idle'|'checking'|'current'|'available'|'downloading'|'ready'|'preparing'|'installing'|'error';version:string;percent:number;message?:string}
export interface EdgeNoteState {noteId:string;side:'left'|'right';pinned:boolean;expanded:boolean;count?:number}
export interface DesktopState {edge?:EdgeNoteState|null;window:{maximized:boolean;focused:boolean};version:string;platform:string;preferences:DesktopPreferences;update:DesktopUpdate;shortcutAvailable:boolean;shortcut:string;canStartOnLogin:boolean}
declare global {interface Window {miniallyDesktop?:{
 mode:'main'|'quick'|'edge';edgeAttach:(id:string,side?:'left'|'right')=>Promise<void>;edgeUpdate:(patch:{side?:'left'|'right';pinned?:boolean})=>Promise<void>;edgeDetach:()=>Promise<void>;edgeExpand:()=>Promise<void>;zoom:(action:'in'|'out'|'reset')=>Promise<DesktopState>;windowAction:(action:'minimize'|'maximize'|'close')=>Promise<void>;getState:()=>Promise<DesktopState>;updatePreferences:(patch:Partial<DesktopPreferences>)=>Promise<DesktopState>;showMain:()=>Promise<void>;showQuick:(id?:string)=>Promise<void>;hideQuick:()=>Promise<void>;openNote:(id:string)=>Promise<void>;notifySaved:()=>void;
 checkUpdate:()=>Promise<DesktopUpdate>;downloadUpdate:()=>Promise<DesktopUpdate>;installUpdate:()=>Promise<void>;
 onState:(callback:(state:DesktopState)=>void)=>()=>void;onOpenNote:(callback:(id:string)=>void)=>()=>void;onRefresh:(callback:()=>void)=>()=>void;onQuickFocus:(callback:(id?:string)=>void)=>()=>void;onPrepareClose:(callback:(reason?:'close'|'auto-hide')=>Promise<boolean>)=>()=>void;
}}}
