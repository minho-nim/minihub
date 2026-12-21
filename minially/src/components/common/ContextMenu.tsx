import {useCallback,useEffect,useLayoutEffect,useRef,useState,type MouseEvent as ReactMouseEvent,type ReactNode} from 'react';
import {createPortal} from 'react-dom';

// 2026-12-21 소유자 '우클릭 동작으로 편의성 개선도': PC에서 메모·날짜·일정을 오른쪽 클릭하면 자주 쓰는 일을 바로 고른다.
// 손가락 길게 누르기(터치)에서는 열지 않는다(달력 끌기·길게 누르기와 겹치지 않게). 키보드: ↑↓ 이동, Enter 고르기, Esc 닫기.
export interface ContextItem {label:string;icon?:ReactNode;onSelect:()=>void;danger?:boolean;disabled?:boolean}
let lastPointer='mouse';
if(typeof window!=='undefined')window.addEventListener('pointerdown',event=>{lastPointer=event.pointerType;},true);

export function useContextMenu(){
 const [menu,setMenu]=useState<{x:number;y:number;title?:string;items:ContextItem[]}|null>(null);
 const open=useCallback((event:ReactMouseEvent,items:ContextItem[],title?:string)=>{
  if(lastPointer==='touch'||event.shiftKey)return;// Shift+우클릭은 브라우저 기본 메뉴(복사 등)
  const usable=items.filter(Boolean);if(!usable.length)return;
  event.preventDefault();event.stopPropagation();setMenu({x:event.clientX,y:event.clientY,title,items:usable});
 },[]);
 const element=menu?<ContextMenu {...menu} onClose={()=>setMenu(null)}/>:null;
 return {open,element};
}

function ContextMenu({x,y,title,items,onClose}:{x:number;y:number;title?:string;items:ContextItem[];onClose:()=>void}){
 const root=useRef<HTMLDivElement>(null),[pos,setPos]=useState({left:x,top:y,ready:false}),back=useRef<Element|null>(document.activeElement);
 useLayoutEffect(()=>{const el=root.current;if(!el)return;const r=el.getBoundingClientRect(),w=innerWidth,h=innerHeight;setPos({left:Math.max(8,Math.min(x,w-r.width-8)),top:Math.max(8,Math.min(y,h-r.height-8)),ready:true});},[x,y]);
 useEffect(()=>{if(pos.ready)root.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus({preventScroll:true});},[pos.ready]);
 useEffect(()=>{
  const away=(event:Event)=>{if(!root.current?.contains(event.target as Node))onClose();};
  const key=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();(back.current as HTMLElement|null)?.focus?.({preventScroll:true});}};
  const close=()=>onClose();
  document.addEventListener('pointerdown',away,true);document.addEventListener('contextmenu',away,true);document.addEventListener('keydown',key,true);window.addEventListener('resize',close);window.addEventListener('blur',close);document.addEventListener('scroll',close,true);
  return()=>{document.removeEventListener('pointerdown',away,true);document.removeEventListener('contextmenu',away,true);document.removeEventListener('keydown',key,true);window.removeEventListener('resize',close);window.removeEventListener('blur',close);document.removeEventListener('scroll',close,true);};
 },[onClose]);
 function move(event:React.KeyboardEvent){
  if(!['ArrowDown','ArrowUp','Home','End','Tab'].includes(event.key))return;event.preventDefault();
  const list=[...(root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')??[])];if(!list.length)return;
  const at=list.indexOf(document.activeElement as HTMLButtonElement),next=event.key==='Home'?0:event.key==='End'?list.length-1:(at+((event.key==='ArrowUp'||(event.key==='Tab'&&event.shiftKey))?-1:1)+list.length)%list.length;list[next].focus();
 }
 return createPortal(<div ref={root} role="menu" aria-label={title??'바로 하기'} data-context-menu onKeyDown={move} onContextMenu={event=>event.preventDefault()} style={{left:pos.left,top:pos.top,visibility:pos.ready?'visible':'hidden'}} className="fixed z-[90] min-w-44 max-w-[min(18rem,calc(100vw-16px))] py-1 rounded-xl border border-app-line bg-white shadow-lg text-sm">
  {title&&<p className="px-3 pt-1 pb-1.5 text-[11px] text-app-muted truncate border-b border-app-line mb-1">{title}</p>}
  {items.map(item=><button key={item.label} type="button" role="menuitem" disabled={item.disabled} onClick={()=>{onClose();item.onSelect();}} className={'w-full min-h-9 px-3 py-1.5 text-left flex items-center gap-2 hover:bg-app-soft focus:bg-app-soft outline-none disabled:opacity-40 '+(item.danger?'text-red-600':'text-app-ink')}>{item.icon&&<span aria-hidden className="w-4 h-4 shrink-0 flex items-center justify-center text-app-muted">{item.icon}</span>}<span className="truncate">{item.label}</span></button>)}
 </div>,document.body);
}
