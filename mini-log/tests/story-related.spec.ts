import { expect, test } from '@playwright/test';
import { relatedPosts, storyCheck } from '../src/DraftCheck';

test('경험 문장 확인: 경험 칸에 없는 경험 문장만 찾는다', () => {
  const src = '점심시간 피해서 1시쯤 감 · 국물이 진하고 면이 꼬들 · 만두 다음에 먹어 볼 것';
  const body = '점심시간을 피해 1시쯤 갔다. 국물이 진하고 면이 꼬들했다. 사장님이 직접 메뉴를 추천해 주셨다. 가격은 [작성자 확인 필요].';
  const found = storyCheck(body, src);
  expect(found).toEqual(['사장님이 직접 메뉴를 추천해 주셨다.']);
  expect(storyCheck(body, '')).toEqual([]); // 경험 칸이 비면 묻지 않음(다른 점검이 경험부터 적게 함)
});

test('같이 보면 좋은 내 글: 겹치는 주제 2개, 거의 같은 글·이미 넣은 주소는 빼기', () => {
  const posts = [
    { id: 'a', title: '망원동 칼국수 3곳 비교', url: 'https://blog.naver.com/me/1', hashtags: ['칼국수', '망원동'] },
    { id: 'b', title: '비 오는 날 국물 맛집', url: 'https://blog.naver.com/me/2', hashtags: ['칼국수'] },
    { id: 'c', title: '연말 선물 후기', url: 'https://blog.naver.com/me/3', hashtags: ['선물'] },
    { id: 'd', title: '망원동 칼국수 맛집', url: 'https://blog.naver.com/me/4', hashtags: ['칼국수', '망원동', '맛집'] },
    { id: 'e', title: '칼국수 주소 없음', url: '', hashtags: ['칼국수'] },
  ];
  const got = relatedPosts('망원동 칼국수 맛집 후기', ['칼국수', '망원동', '맛집'], '', posts).map(p => p.id);
  expect(got.sort()).toEqual(['a', 'b']);
  expect(relatedPosts('망원동 칼국수 맛집 후기', ['칼국수'], '본문 https://blog.naver.com/me/1', posts).map(p => p.id)).not.toContain('a');
});
