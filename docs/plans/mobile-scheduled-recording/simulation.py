"""Design-only simulation. No iPhone, push, mail, microphone or production API.

Run: python simulation.py
All schedules, users, locations and recorder responses below are synthetic.
"""
import asyncio
import copy
import json
import math
from datetime import datetime
from pathlib import Path


NOW = datetime.fromisoformat('2026-12-05T14:00:00+09:00').timestamp()
OFFICE = {'lat': 37.5665, 'lon': 126.9780, 'accuracy': 10}
NEW_VENUE = {'lat': 37.4979, 'lon': 127.0276, 'accuracy': 10}


def distance(a, b):
    """Meters, excluding estimated positioning uncertainty."""
    r = math.pi / 180
    dlat = (b['lat'] - a['lat']) * r
    dlon = (b['lon'] - a['lon']) * r
    h = math.sin(dlat / 2) ** 2 + math.cos(a['lat'] * r) * math.cos(b['lat'] * r) * math.sin(dlon / 2) ** 2
    return 6371000 * 2 * math.atan2(math.sqrt(h), math.sqrt(1 - h))


def location_valid(location):
    if not isinstance(location, dict):
        return False
    return (all(isinstance(location.get(k), (int, float)) and math.isfinite(location[k])
                for k in ('lat', 'lon', 'accuracy'))
            and -90 <= location['lat'] <= 90 and -180 <= location['lon'] <= 180
            and 0 <= location['accuracy'] <= 100)


class FakeServer:
    def __init__(self):
        self.schedule = {'id': 'demo-meeting', 'owner': 'demo-user', 'revision': 1,
                         'start': NOW, 'end': NOW + 3600, 'cancelled': False,
                         'record': True, 'location': OFFICE.copy(), 'radius': 200,
                         'without_location': 'skip'}
        self.online = True
        self.reads = 0

    async def get(self, user, identifier):
        self.reads += 1
        await asyncio.sleep(0)
        if not self.online:
            raise ConnectionError('synthetic offline')
        if user != self.schedule['owner'] or identifier != self.schedule['id']:
            raise PermissionError('synthetic access denied')
        return copy.deepcopy(self.schedule)


class FakeRecorder:
    def __init__(self):
        self.attempts = 0
        self.started = 0
        self.fail = False
        self.outcome = 'recording'

    async def start(self):
        self.attempts += 1
        await asyncio.sleep(0)
        if self.fail:
            raise PermissionError('synthetic microphone denied')
        if self.outcome == 'recording':
            self.started += 1
        return self.outcome


class Client:
    """Single-device concurrency/acknowledgment model, not production code."""
    def __init__(self, server, recorder):
        self.server, self.recorder = server, recorder
        self.lock = asyncio.Lock()
        self.done = set()
        self.busy = False

    async def handle(self, signal, location, now=NOW, user='demo-user', before_confirm=None):
        async with self.lock:
            try:
                latest = await self.server.get(user, signal['id'])
                # A second read models confirming changes made while locating the phone.
                if before_confirm:
                    before_confirm(self.server.schedule)
                current = await self.server.get(user, signal['id'])
                if latest['revision'] != current['revision']:
                    return 'changed_during_check'
                if current['cancelled']:
                    return 'cancelled'
                if not current['record']:
                    return 'disabled'
                if current['start'] != signal['occurrence_start']:
                    return 'rescheduled'
                if now < current['start']:
                    return 'too_early'
                # Proposed policy: at most 120 seconds late; never after the meeting ends.
                if now > current['start'] + 120 or now >= current['end']:
                    return 'expired'
                key = (current['id'], current['start'])
                if key in self.done:
                    return 'duplicate'
                if self.busy:
                    return 'another_recording_active'
                target = current['location']
                if target is None:
                    if current['without_location'] != 'allow':
                        return 'missing_schedule_location'
                else:
                    if not location_valid(target) or not location_valid(location):
                        return 'location_unavailable_or_uncertain'
                    # Ambiguous boundary readings do not silently start recording.
                    if distance(target, location) + location['accuracy'] + target['accuracy'] > current['radius']:
                        return 'outside_or_boundary'
                outcome = await self.recorder.start()
                if outcome != 'recording':
                    return 'start_not_confirmed'
                self.done.add(key)
                self.busy = True
                return 'started_fake_recorder'
            except ConnectionError:
                return 'server_unavailable'
            except PermissionError:
                return 'permission_denied'


def fixture():
    server, recorder = FakeServer(), FakeRecorder()
    return server, recorder, Client(server, recorder), {'id': 'demo-meeting', 'occurrence_start': NOW}


async def main():
    results = []

    async def case(name, expected, setup=None, where=OFFICE, now=NOW, user='demo-user', before_confirm=None):
        server, recorder, client, signal = fixture()
        if setup:
            setup(server, recorder, client, signal)
        actual = await client.handle(signal, where, now, user, before_confirm)
        assert actual == expected, (name, expected, actual)
        if expected != 'started_fake_recorder':
            assert recorder.started == 0, name
        results.append({'scenario': name, 'expected': expected, 'actual': actual, 'pass': True})

    await case('정시·일정 장소 일치', 'started_fake_recorder')
    await case('장소 변경 후 새 장소에서 실행', 'started_fake_recorder',
               lambda s, r, c, e: s.schedule.update(location=NEW_VENUE.copy(), revision=2), where=NEW_VENUE)
    await case('장소 변경 후 이전 장소에서는 건너뜀', 'outside_or_boundary',
               lambda s, r, c, e: s.schedule.update(location=NEW_VENUE.copy(), revision=2))
    await case('다른 장소', 'outside_or_boundary', where=NEW_VENUE)
    await case('위치 권한 없음', 'location_unavailable_or_uncertain', where=None)
    await case('GPS 정확도가 낮음', 'location_unavailable_or_uncertain', where={**OFFICE, 'accuracy': 400})
    await case('잘못된 위치 데이터', 'location_unavailable_or_uncertain', where={**OFFICE, 'lat': float('nan')})
    await case('일정에 장소 없음·기본은 건너뜀', 'missing_schedule_location',
               lambda s, r, c, e: s.schedule.update(location=None))
    await case('장소 없을 때 진행하도록 사용자가 명시', 'started_fake_recorder',
               lambda s, r, c, e: s.schedule.update(location=None, without_location='allow'), where=None)
    await case('일정 취소', 'cancelled', lambda s, r, c, e: s.schedule.update(cancelled=True))
    await case('자동 녹음 끄기', 'disabled', lambda s, r, c, e: s.schedule.update(record=False))
    await case('일정 시간 변경·옛 실행 신호', 'rescheduled', lambda s, r, c, e: s.schedule.update(start=NOW+600))
    await case('시작 전 신호', 'too_early', now=NOW-1)
    await case('2분 지연은 제안 허용 범위', 'started_fake_recorder', now=NOW+120)
    await case('2분 초과 지연', 'expired', now=NOW+121)
    await case('종료된 일정', 'expired', lambda s, r, c, e: s.schedule.update(end=NOW))
    await case('최신 일정 조회 실패', 'server_unavailable', lambda s, r, c, e: setattr(s, 'online', False))
    await case('다른 사용자의 일정', 'permission_denied', user='another-demo-user')
    await case('이미 다른 녹음 중', 'another_recording_active', lambda s, r, c, e: setattr(c, 'busy', True))
    await case('마이크 오류 가짜 응답', 'permission_denied', lambda s, r, c, e: setattr(r, 'fail', True))
    await case('동작 호출만 성공·실제 시작 미확인', 'start_not_confirmed', lambda s, r, c, e: setattr(r, 'outcome', 'unknown'))
    await case('확인 중 장소 수정', 'changed_during_check', before_confirm=lambda s: s.update(location=NEW_VENUE.copy(), revision=2))
    await case('확인 중 일정 취소', 'changed_during_check', before_confirm=lambda s: s.update(cancelled=True, revision=2))

    server, recorder, client, signal = fixture()
    concurrent = await asyncio.gather(*(client.handle(signal, OFFICE) for _ in range(10)))
    assert concurrent.count('started_fake_recorder') == 1 and concurrent.count('duplicate') == 9
    assert recorder.started == 1
    results.append({'scenario': '같은 기기에 동시에 신호 10개·시작은 1회', 'pass': True})

    server, recorder, client, signal = fixture()
    recorder.fail = True
    assert await client.handle(signal, OFFICE) == 'permission_denied' and not client.done
    recorder.fail = False
    assert await client.handle(signal, OFFICE) == 'started_fake_recorder'
    assert recorder.started == 1 and recorder.attempts == 2
    results.append({'scenario': '실패를 성공 처리하지 않고 다시 시도', 'pass': True})

    report = {'scope': '독립 설계 모형: 실제 앱·서버·아이폰·마이크·푸시·메일을 사용하지 않음',
              'assumptions': ['실행 신호 도착은 가정', '기기 위치·정확도는 가짜 값',
                              '녹음 결과는 가짜 응답', '120초·200m는 시험용 제안값',
                              '동시 실행 제어는 단일 기기·단일 프로세스 모형에 한정'],
              'passed': len(results), 'cases': results,
              'not_tested': ['아이폰 잠금 중 단축어 실행', 'PWA의 알림 자동화 대상 선택',
                             '알림 전달 및 정각 도착', '실제 녹음 파일 생성·저장·지속',
                             '앱 강제 종료·재부팅·기기간 중복 제어', '실제 위치 권한·정확도']}
    Path(__file__).with_name('results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print(f'독립 설계 모의 테스트: {len(results)}개 통과')
    for item in results:
        print('PASS', item['scenario'])
    print('주의: 가짜 녹음기 호출을 검증했으며 아이폰 녹음 성공을 의미하지 않습니다.')


if __name__ == '__main__':
    asyncio.run(main())
