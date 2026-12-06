import React from 'react';
import { ActiveNavTab } from '../../types';
import { Calendar, CheckSquare, Settings, FileText } from 'lucide-react';
interface BottomTabBarProps {
 activeTab: ActiveNavTab;
 onTabChange: (tab: ActiveNavTab) => void;
 onOpenSettingsModal: () => void;
}
/** N5-A(2026-12-06 소유자): 휴대폰 아래 탭은 캘린더·할 일·메모 3개, 설정은 위 톱니로(끄면 예전 4칸) */
const SHOW_SETTINGS_TAB = false;
export const BottomTabBar: React.FC<BottomTabBarProps> = ({activeTab,onTabChange,onOpenSettingsModal}) => {
 const items=[
  {id:'calendar',label:'캘린더',icon:Calendar,onClick:()=>onTabChange('calendar')},
  {id:'tasks',label:'할 일',icon:CheckSquare,onClick:()=>onTabChange('tasks')},
  {id:'notes',label:'메모',icon:FileText,onClick:()=>onTabChange('notes')},
  {id:'settings',label:'설정',icon:Settings,onClick:onOpenSettingsModal},
 ].filter(item=>SHOW_SETTINGS_TAB||item.id!=='settings');
 return <nav aria-label="하단 메뉴" className="mobile-bottom-nav md:hidden fixed left-1/2 -translate-x-1/2 z-30 grid items-stretch gap-1 rounded-full border border-app-line bg-white/95 backdrop-blur-lg" style={{gridTemplateColumns:`repeat(${items.length},minmax(0,1fr))`}}>
  {items.map(({id,label,icon:Icon,onClick})=><button key={id} type="button" onClick={onClick} aria-current={activeTab===id?'page':undefined} aria-haspopup={id==='settings'?'dialog':undefined} className={'min-w-0 min-h-9 flex flex-col items-center justify-center gap-0.5 rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-app-accent-hover focus-visible:outline-offset-2 '+(activeTab===id?'bg-app-soft text-app-accent-ink font-semibold':'text-app-muted hover:bg-app-canvas hover:text-app-ink')}><Icon aria-hidden="true" className="w-5 h-5"/><span className="text-[11px]">{label}</span></button>)}
 </nav>;
};
