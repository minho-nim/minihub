import React from 'react';
import { Mic } from 'lucide-react';
import { SHORTCUT_OFF, SHORTCUT_RECORD, SHORTCUT_SET } from '../../utils/recordAlarm';

/** 설정 → 녹음 알람 처음 한 번 준비(아이폰에서만 보임). 단축어 3개 + 자동화 1개를 소유자가 직접 만든다 */
export function RecordAlarmGuide() {
  const b = (t: string) => <b className="text-app-ink">{t}</b>;
  return <details data-record-guide className="p-3 bg-white border border-app-line rounded-xl text-xs">
    <summary className="min-h-9 flex items-center gap-2 cursor-pointer font-bold text-app-ink"><Mic aria-hidden="true" className="w-4 h-4" />녹음 알람 처음 한 번 준비(아이폰)</summary>
    <div className="space-y-2 pt-1 text-app-muted">
      <p>일정 창의 ‘녹음 알람’을 켜면 일정 1분 전 아이폰 시계 알람이 울리고, ‘중단’을 누르면 음성 메모가 녹음해요. 미니어리는 마이크를 켜지 않고, 녹음은 아이폰에만 있어요.</p>
      <ol className="list-decimal list-inside space-y-1.5">
        <li>단축어 앱에서 새 단축어 {b(SHORTCUT_SET)}: ‘단축어 입력(텍스트)’ → ‘텍스트 분할’(사용자 지정 <b className="text-app-ink">|</b>) → 첫 항목은 시각, 마지막 항목은 이름 → ‘알람 켜기/시간 바꾸기’로 이름이 {b('미니어리 녹음')}인 알람을 그 시각에 켜요(처음엔 시계 앱에서 그 이름의 알람을 하나 만들어 두세요).</li>
        <li>새 단축어 {b(SHORTCUT_OFF)}: 이름이 {b('미니어리 녹음')}인 알람 끄기.</li>
        <li>새 단축어 {b(SHORTCUT_RECORD)}: ‘음성 메모’ → ‘녹음 시작’.</li>
        <li>단축어 앱 → 자동화 → 새 자동화 → {b('알람')} → {b('미니어리 녹음')} 알람이 {b('중단될 때')} → {b(SHORTCUT_RECORD)} 실행, {b('즉시 실행')} 켜기.</li>
        <li>음성 메모의 마이크 권한을 허용해요.</li>
      </ol>
      <p>아이폰 알람은 날짜를 정할 수 없어서, 일정 하루 전부터 화면 위에 ‘녹음 알람 맞추기’가 떠요. 누를 때만 단축어가 열려요. 일정 시간을 바꾸면 ‘다시 맞추기’, 녹음 알람을 끄거나 일정을 지우면 ‘알람 끄기’가 떠요.</p>
    </div>
  </details>;
}
