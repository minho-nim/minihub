import {NoteDefaultsForm} from '../notes/NoteDefaultsForm';
import { askConfirm } from '../../utils/confirm';
import {formatAppVersion} from '../../utils/appVersion';
import {DesktopAppPanel} from '../common/DesktopAppPanel';
import React, { useState, useRef, useEffect } from 'react';
import { SyncPanel } from '../common/SyncPanel';
import { isDemo, endDemo } from '../../sync/demoMode';
import { SharePanel } from '../common/SharePanel';
import { ReminderSetting } from '../common/ReminderSetting';
import { RecordPushGuide } from '../common/RecordPushGuide';
import { syncEngine, confirmAndLogout } from '../../sync/syncEngine';
import {
  Preset,
  CategoryItem,
  AppSettings,
  AppData,
} from '../../types';
import { X, Sliders, Bookmark, Palette, Download, Upload, Smartphone, Users, Keyboard, Info, ChevronLeft, ChevronRight } from 'lucide-react';
import { CategoryActions, CategoryManager } from './CategoryManager';
import { PhraseManager } from './PhraseManageModal';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';
import { useScheduleDialog } from '../../hooks/useScheduleDialog';
import { DiscardPrompt } from '../common/DiscardPrompt';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface SettingsModalProps extends CategoryActions {
  isOpen: boolean;
  onClose: () => void;
  onOpenShortcuts?: () => void;
  presets: Preset[];
  categories: CategoryItem[];
  settings: AppSettings;
  onSavePreset: (preset: Preset) => Promise<void> | void;
  onReorderPresets: (ids: string[]) => Promise<void> | void;
  onDeletePreset: (presetId: string) => Promise<void> | void;
  onUpdateSettings: (settings: AppSettings) => Promise<void> | void;
  onExportBackup: () => Promise<void> | void;
  onImportBackup: (data: Partial<AppData>, mode: 'merge' | 'replace') => Promise<{ added: number; updated: number; kept: number } | null | void> | void;
}

type SettingsTab = 'notes' | 'presets' | 'categories' | 'calendar' | 'record' | 'share' | 'backup' | 'pwa' | 'keys';
/** N1A(2026-12-04 소유자): 설정은 4묶음 목록으로 열고, 누르면 그 화면(위에 ‹ 뒤로). 묶음 안 화면이 둘 이상이면 작은 탭 */
type SettingsGroup = 'words' | 'calendar' | 'shareBackup' | 'info';
const SETTINGS_GROUPS: { id: SettingsGroup; title: string; sub: string; icon: typeof Bookmark; tabs: { id: SettingsTab; label: string }[] }[] = [
  { id: 'words', title: '내 단어', sub: '프리셋·카테고리·메모 서식', icon: Bookmark, tabs: [{ id: 'presets', label: '프리셋' }, { id: 'categories', label: '카테고리' }, { id: 'notes', label: '메모 서식' }] },
  { id: 'calendar', title: '달력', sub: '시작 요일·알림·녹음 알림(아이폰)', icon: Sliders, tabs: [{ id: 'calendar', label: '달력 설정' }, { id: 'record', label: '녹음 알림' }] },
  { id: 'shareBackup', title: '공유·백업', sub: '일정 공유·동기화·백업 파일', icon: Users, tabs: [{ id: 'share', label: '공유' }, { id: 'backup', label: '백업/복원' }] },
  { id: 'info', title: '정보', sub: '단축키·앱 설치·버전', icon: Info, tabs: [{ id: 'keys', label: '단축키' }, { id: 'pwa', label: '앱 설치' }] },
];

const SHOW_OLD_TABS = false;

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onOpenShortcuts,
  presets,
  categories,
  schedules, onReorderCategories,
  settings,
  onSavePreset,
  onReorderPresets,
  onDeletePreset,
  onSaveCategory,
  onDeleteCategory,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('presets');
  const [group, setGroup] = useState<SettingsGroup | null>(null);
  const groupDef = SETTINGS_GROUPS.find(g => g.id === group) ?? null;

  const [backupStatus, setBackupStatus] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [replaceAll, setReplaceAll] = useState(false);
  const [backupDetail, setBackupDetail] = useState('');

  const [panelDirty, setPanelDirty] = useState(false), [panelBusy, setPanelBusy] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false), [settingsError, setSettingsError] = useState('');
  const guard = useDiscardGuard(panelDirty, panelBusy || backupBusy || settingsSaving);
  const modalRef = useRef<HTMLDivElement>(null);
  const requestClose = () => { if (guard.confirming) { guard.cancel(); return false; } return guard.request(onClose); };
  useScheduleDialog(isOpen, false, modalRef, requestClose, requestClose);
  useEffect(() => { if (isOpen) { setGroup(null); setPanelDirty(false); setPanelBusy(false); setSettingsError(''); setBackupStatus(''); } }, [isOpen]);
  const openGroup = (g: SettingsGroup | null) => guard.request(() => { setGroup(g); setPanelDirty(false); setPanelBusy(false); const first = SETTINGS_GROUPS.find(x => x.id === g)?.tabs[0].id; if (first) setActiveTab(first); });
  const changeTab = (tab: SettingsTab) => { if (tab === activeTab) return; guard.request(() => { setActiveTab(tab); setPanelDirty(false); setPanelBusy(false); }); };
  const updateSettings = async (next: AppSettings) => { if (settingsSaving) return; setSettingsSaving(true); setSettingsError(''); try { await onUpdateSettings(next); } catch { setSettingsError('설정을 저장하지 못했습니다. 다시 시도해 주세요.'); } finally { setSettingsSaving(false); } };
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!await askConfirm(replaceAll
      ? '백업 파일로 전부 바꿀까요? 지금 데이터는 지워지고 파일 내용으로 바뀝니다.\n(복원 전에 지금 데이터를 백업 파일로 자동으로 내려받습니다)'
      : '백업 파일과 합칠까요? 지금 데이터는 지우지 않고, 없는 항목은 더하고 더 최신인 항목만 바꿉니다.\n(복원 전에 지금 데이터를 백업 파일로 자동으로 내려받습니다)')) return;
    setBackupBusy(true);
    setBackupStatus(''); setBackupDetail('');
    try {
      const result = await onImportBackup(JSON.parse(await file.text()), replaceAll ? 'replace' : 'merge');
      setBackupStatus('백업을 복원했습니다.');
      setBackupDetail(result ? `새로 더함 ${result.added}개 · 더 최신으로 바꿈 ${result.updated}개 · 그대로 둠 ${result.kept}개. 복원 전 데이터는 이름 끝이 before-restore인 백업 파일로 받아 두었어요.` : "백업 파일 내용으로 전부 바꿨어요. 복원 전 데이터는 이름 끝이 before-restore인 백업 파일로 받아 두었어요.");
    } catch {
      setBackupStatus('백업을 복원하지 못했습니다. 파일 형식과 저장 공간을 확인해 주세요.');
    } finally { setBackupBusy(false); }
  };

  return (
    <div ref={modalRef} role="dialog" aria-modal="true" aria-label="설정" className="app-modal fixed inset-x-0 top-0 h-[var(--modal-height,100dvh)] z-50 flex items-center justify-center p-4 bg-[rgba(52,40,35,0.30)]" onClick={event => { if (event.target === event.currentTarget) requestClose(); }}>
      <div className="w-full sm:max-w-xl bg-white rounded-2xl shadow-xl border border-app-line overflow-hidden flex flex-col max-h-[calc(var(--modal-height,100dvh)-40px)] pb-safe safe-bottom">

        {/* Header */}
        <div className="px-4 py-3 border-b border-app-line flex items-center justify-between bg-white shrink-0">
          <h3 className="text-base font-bold text-app-ink">설정</h3>
          {onOpenShortcuts && <button type="button" onClick={() => { if (requestClose() !== false) onOpenShortcuts(); }} aria-label="단축키 도움말" title="단축키 도움말" className="ml-auto mr-1 w-7 h-7 flex items-center justify-center rounded-full border border-app-line text-sm font-bold text-app-muted hover:text-app-ink hover:bg-app-soft cursor-pointer">?</button>}
          <button
            onClick={requestClose}
            aria-label="설정 닫기"
            className="p-1 text-app-muted hover:text-app-ink hover:bg-app-soft rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* N1A: 묶음 안에서는 ‹ 뒤로 + (화면이 둘 이상이면) 작은 탭. 예전 탭 7개 줄은 SHOW_OLD_TABS로 코드만 남김 */}
        {SHOW_OLD_TABS && <>
        {/* 넘치는 탭은 옆으로 밀어 보되, 끝 탭 뒤에도 여백(스크롤 영역은 오른쪽 padding을 무시해 after로 둠)·누른 탭은 보이게 */}
        <div className="flex border-b border-app-line bg-app-canvas px-4 gap-1 overflow-x-auto text-xs font-semibold shrink-0 no-scrollbar [&>button]:shrink-0 after:block after:w-3 after:shrink-0 after:content-['']" onClickCapture={event => (event.target as HTMLElement).closest('button')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })}>
          <button
            onClick={() => changeTab('presets')}
            className={`py-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'presets'
                ? 'border-app-accent text-app-accent-ink'
                : 'border-transparent text-app-muted hover:text-app-ink'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>프리셋</span>
          </button>
          <button
            onClick={() => changeTab('categories')}
            className={`py-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'categories'
                ? 'border-app-accent text-app-accent-ink'
                : 'border-transparent text-app-muted hover:text-app-ink'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>카테고리</span>
          </button>
          <button type="button" onClick={()=>changeTab('notes')} className={'py-2.5 px-3 border-b-2 whitespace-nowrap '+(activeTab==='notes'?'border-app-accent text-app-accent-ink':'border-transparent text-app-muted')}>메모 서식</button>
          <button
            onClick={() => changeTab('calendar')}
            className={`py-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'calendar'
                ? 'border-app-accent text-app-accent-ink'
                : 'border-transparent text-app-muted hover:text-app-ink'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>달력 설정</span>
          </button>
          <button
            onClick={() => changeTab('share')}
            className={`py-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'share'
                ? 'border-app-accent text-app-accent-ink'
                : 'border-transparent text-app-muted hover:text-app-ink'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>공유</span>
          </button>
          <button
            onClick={() => changeTab('backup')}
            className={`py-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'backup'
                ? 'border-app-accent text-app-accent-ink'
                : 'border-transparent text-app-muted hover:text-app-ink'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>백업/복원</span>
          </button>
          <button
            onClick={() => changeTab('pwa')}
            className={`py-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'pwa'
                ? 'border-app-accent text-app-accent-ink'
                : 'border-transparent text-app-muted hover:text-app-ink'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>앱 설치</span>
          </button>
        </div>

        </>}
        {groupDef && (
          <div className="px-3 py-2 border-b border-app-line bg-app-canvas flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => openGroup(null)} aria-label="설정 목록으로" className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-app-muted hover:text-app-ink hover:bg-app-soft cursor-pointer"><ChevronLeft className="w-5 h-5" aria-hidden="true" /></button>
            <span className="text-sm font-bold text-app-ink shrink-0">{groupDef.title}</span>
            {groupDef.tabs.length > 1 && (
              <div className="ml-auto flex rounded-lg border border-app-line p-0.5 bg-white text-xs">
                {groupDef.tabs.map(t => <button key={t.id} type="button" aria-pressed={activeTab === t.id} onClick={() => changeTab(t.id)} className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer whitespace-nowrap ${activeTab === t.id ? 'bg-app-accent-ink text-white' : 'text-app-muted hover:bg-stone-50'}`}>{t.label}</button>)}
              </div>
            )}
          </div>
        )}

        {guard.confirming && <DiscardPrompt onContinue={guard.cancel} onDiscard={guard.discard} />}
        {settingsError && <p role="alert" className="p-3 text-xs text-red-600">{settingsError}</p>}
        {/* Tab Content */}
        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {!groupDef && (
            <ul className="divide-y divide-app-line border border-app-line rounded-xl overflow-hidden bg-white" aria-label="설정 묶음">
              {SETTINGS_GROUPS.map(g => { const Icon = g.icon; return (
                <li key={g.id}>
                  <button type="button" aria-label={g.title} onClick={() => openGroup(g.id)} className="w-full min-h-[56px] px-3 py-2.5 flex items-center gap-3 text-left hover:bg-app-soft cursor-pointer">
                    <Icon className="w-5 h-5 text-app-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span className="flex-1 min-w-0"><span className="block text-sm font-bold text-app-ink">{g.title}</span><span className="block text-xs text-app-muted truncate">{g.sub}</span></span>
                    <ChevronRight className="w-4 h-4 text-app-muted shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ); })}
            </ul>
          )}
          {groupDef && <>
          {/* TAB 1: PHRASE PRESETS (프리셋 관리) */}
          {activeTab === 'presets' && <PhraseManager presetGroups={settings.presetGroups || []} onDirtyChange={setPanelDirty} onBusyChange={setPanelBusy} presets={presets} onSavePreset={onSavePreset} onDeletePreset={onDeletePreset} onReorderPresets={onReorderPresets} />}

          {activeTab === 'categories' && <CategoryManager allowAdd={false} onDirtyChange={setPanelDirty} onBusyChange={setPanelBusy} categories={categories} schedules={schedules} onSaveCategory={onSaveCategory} onDeleteCategory={onDeleteCategory} onReorderCategories={onReorderCategories} />}

          {/* TAB 3: CALENDAR SETTINGS */}
          {activeTab === 'notes' && <NoteDefaultsForm value={settings.noteDefaults} onSave={async noteDefaults=>{await onUpdateSettings({...settings,noteDefaults});}} onDirtyChange={setPanelDirty} onBusyChange={setPanelBusy}/>}
          {activeTab === 'calendar' && (
            <div className="space-y-3">
              <div>
                <h4 className="text-sm font-bold text-app-ink">달력 환경 설정</h4>
              </div>

              <fieldset disabled={settingsSaving} className="space-y-2.5">
                <ReminderSetting settings={settings} onChange={next => void updateSettings(next)} />
                <div className="p-3 bg-app-canvas border border-app-line rounded-xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-app-ink">시작 요일</p>
                    <p className="text-xs text-app-muted">
                      달력의 첫 번째 요일을 설정합니다.
                    </p>
                  </div>
                  <div className="flex rounded-lg border border-app-line p-0.5 bg-white text-xs">
                    <button
                      type="button"
                      onClick={() => void updateSettings({ ...settings, startDayOfWeek: 0 })}
                      className={`px-2.5 py-1 rounded-md transition-all cursor-pointer font-medium ${
                        settings.startDayOfWeek === 0
                          ? 'bg-app-accent-ink text-white'
                          : 'text-app-muted hover:bg-stone-50'
                      }`}
                    >
                      일요일
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateSettings({ ...settings, startDayOfWeek: 1 })}
                      className={`px-2.5 py-1 rounded-md transition-all cursor-pointer font-medium ${
                        settings.startDayOfWeek === 1
                          ? 'bg-app-accent-ink text-white'
                          : 'text-app-muted hover:bg-stone-50'
                      }`}
                    >
                      월요일
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-app-canvas border border-app-line rounded-xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-app-ink">완료 일정 달력 표시</p>
                    <p className="text-xs text-app-muted">
                      완료된 일정도 달력에 취소선으로 표시합니다.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      aria-label="완료 일정 달력 표시"
                      checked={settings.showCompletedInCalendar}
                      onChange={(e) =>
                        void updateSettings({ ...settings, showCompletedInCalendar: e.target.checked })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-stone-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-app-accent-ink"></div>
                  </label>
                </div>
              </fieldset>
            </div>
          )}

          {/* TAB 4: BACKUP & RESTORE */}
          {activeTab === 'backup' && (
            <div className="space-y-3">
              <SyncPanel />
              <div>
                <h4 className="text-sm font-bold text-app-ink">데이터 백업 및 복원</h4>
                <p className="text-xs text-app-muted">
                  이 기기에 저장된 일정·할 일·메모를 JSON 파일로 백업하거나 복원합니다. 복원 전에는 지금 데이터를 자동으로 한 번 더 백업해요.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={async () => {
                    setBackupBusy(true); setBackupStatus('');
                    try { await onExportBackup(); setBackupStatus('백업 파일을 내보냈습니다.'); }
                    catch { setBackupStatus('백업 파일을 내보내지 못했습니다. 다시 시도해 주세요.'); }
                    finally { setBackupBusy(false); }
                  }}
                  className="p-3.5 border border-app-line bg-app-canvas hover:bg-app-soft rounded-xl text-left transition-colors cursor-pointer"
                >
                  <Download className="w-5 h-5 text-app-accent-ink mb-1.5" />
                  <p className="text-xs font-bold text-app-ink">JSON 백업 다운로드</p>
                  <p className="text-xs text-app-muted mt-0.5">파일로 내보내기</p>
                </button>

                <div
                  role="button" tabIndex={backupBusy ? -1 : 0} aria-label="JSON 백업 복원" onKeyDown={e => { if (!backupBusy && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); fileInputRef.current?.click(); } }}
                  onClick={() => { if (!backupBusy) fileInputRef.current?.click(); }}
                  className="p-3.5 border border-app-line bg-app-canvas hover:bg-app-soft rounded-xl text-left transition-colors cursor-pointer"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <Upload className="w-5 h-5 text-app-accent-ink mb-1.5" />
                  <p className="text-xs font-bold text-app-ink">JSON 백업 복원</p>
                  <p className="text-xs text-app-muted mt-0.5">파일에서 불러오기</p>
                </div>
              </div>

              <label className="flex items-start gap-2 text-xs text-app-muted leading-5">
                <input type="checkbox" className="mt-1 accent-app-accent" checked={replaceAll} disabled={backupBusy} onChange={event => setReplaceAll(event.target.checked)} />
                <span>복원할 때 <b className="text-app-ink">전부 바꾸기</b>(지금 데이터를 지우고 백업 내용으로). 끄면 합치기: 없는 항목은 더하고 더 최신인 것만 바꿔요.</span>
              </label>
              {backupStatus && <p role="status" className="text-xs text-app-muted">{backupStatus}</p>}
              {backupDetail && <p className="text-xs text-app-muted">{backupDetail}</p>}
            </div>
          )}

          {/* TAB 5: PWA INSTALL */}
          {activeTab === 'share' && <SharePanel settings={settings} categories={categories} onUpdateSettings={onUpdateSettings} />}

          {activeTab === 'record' && <RecordPushGuide onGoLogin={() => openGroup('shareBackup')} />}

          {activeTab === 'pwa' && (
            <div className="space-y-3"><DesktopAppPanel/>{!window.miniallyDesktop&&<>
              <div>
                <h4 className="text-sm font-bold text-app-ink">홈 화면에 앱 설치하기 (PWA)</h4>
                <p className="text-xs text-app-muted">
                  스마트폰 홈 화면에 바로가기 앱으로 설치하여 오프라인에서도 즉시 사용할 수 있습니다.
                </p>
              </div>

              <div className="p-4 bg-app-canvas border border-app-line rounded-2xl space-y-3">
                <div className="flex items-center gap-3">
                  <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" aria-hidden="true" className="w-10 h-10 rounded-xl shadow-2xs" />
                  <div>
                    <p className="text-sm font-bold text-app-ink">미니어리 (Minially)</p>
                    <p className="text-xs text-app-muted">
                      {isInstalled ? '앱으로 설치되어 있습니다.' : '홈 화면 설치 가능'}
                    </p>
                  </div>
                </div>

                {isInstallable && (
                  <button
                    type="button"
                    onClick={promptInstall}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-app-accent-ink hover:bg-app-accent-ink-hover rounded-xl transition-all shadow-2xs flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>홈 화면에 앱 설치하기</span>
                  </button>
                )}

                {isIOS && (
                  <div className="p-3 bg-white border border-app-line rounded-xl text-xs space-y-1">
                    <p className="font-bold text-app-ink">iOS Safari 설치 방법:</p>
                    <ol className="list-decimal list-inside space-y-1 text-xs text-app-muted">
                      <li>Safari 하단의 <span className="font-semibold text-app-ink">공유 버튼</span>을 누릅니다.</li>
                      <li>메뉴에서 <span className="font-semibold text-app-ink">'홈 화면에 추가'</span>를 선택합니다.</li>
                      <li>우측 상단 <span className="font-semibold text-app-ink">'추가'</span>를 누르면 홈 화면에 설치됩니다.</li>
                    </ol>
                  </div>
                )}
              </div></>}
            </div>
          )}
          {activeTab === 'keys' && (
            <div className="space-y-3">
              <div className="p-3 bg-app-canvas border border-app-line rounded-xl" aria-label="자주 쓰는 단축키" role="group">
                <div className="flex items-center justify-between mb-1">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-app-ink"><Keyboard className="w-3.5 h-3.5" aria-hidden="true" />자주 쓰는 단축키</span>
                  {onOpenShortcuts && <button type="button" onClick={() => { if (requestClose() !== false) onOpenShortcuts(); }} className="text-xs text-app-muted hover:text-app-ink cursor-pointer">전체 보기 <kbd className="px-1 rounded border border-app-line bg-app-canvas text-xs font-bold">?</kbd></button>}
                </div>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-0.5">
                  {([['새 일정', 'N'], ['오늘로', 'T'], ['월간 / 주간', 'M  W'], ['검색', 'Ctrl K']] as const).map(([label, key]) => (
                    <div key={label} className="flex items-center justify-between text-xs"><dt className="text-app-muted">{label}</dt><dd><kbd className="px-1 rounded border border-app-line bg-app-canvas text-xs font-bold text-app-ink">{key}</kbd></dd></div>
                  ))}
                </dl>
              </div>

            </div>
          )}
          </>}
          <div className="pt-4 flex items-center justify-between gap-2">
            <p className="text-xs text-app-muted" aria-label="앱 버전" title={`빌드 ${__APP_VERSION__}`}>미니어리 {formatAppVersion(__APP_RELEASE__)} · 단축키 ?</p>
            {isDemo() && <button type="button" onClick={() => void endDemo()} className="px-3 py-1.5 text-xs font-bold rounded-lg border border-app-line text-app-muted hover:text-red-600 hover:border-red-200 cursor-pointer">체험 끝내기</button>}
            {syncEngine.connected && <button type="button" onClick={() => void confirmAndLogout()} className="px-3 py-1.5 text-xs font-bold rounded-lg border border-app-line text-app-muted hover:text-red-600 hover:border-red-200 cursor-pointer">로그아웃</button>}
          </div>
        </div>
      </div>
    </div>
  );
};
