import { expect, test } from '@playwright/test';
import { CODE_D } from '../playwright.config';
import { login } from './helpers';

const plusDays = (n: number) => new Date(Date.now() + 9 * 3600000 + n * 86400000).toISOString().slice(0, 10);
const lastMonth = () => { const d = new Date(Date.now() + 9 * 3600000); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 10); };

test('협찬 돈 한눈에: 돈 막대·숫자 카드(지난달보다 ▲)·밀린 정산·다음 마감·협찬별 진행 막대, 누르면 고치기', async ({ page }) => {
  await login(page, CODE_D);
  const ids = await page.evaluate(async ([late, soon, last]) => {
    const post = async (body: unknown) => (await (await fetch('/api/campaigns', { method: 'POST', body: JSON.stringify(body) })).json()).campaign.id as string;
    return [
      await post({ brand: '돈막대늦은정산', amount: 70000, status: 'posted', posted_on: late }),
      await post({ brand: '돈막대곧마감', title: '겨울 체험단', amount: 30000, status: 'in_progress', deadline: soon }),
      await post({ brand: '돈막대받음', amount: 900000, status: 'paid', paid_on: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10) }),
      await post({ brand: '돈막대지난달', amount: 1000, status: 'paid', paid_on: last }),
    ];
  }, [plusDays(-20), plusDays(1), lastMonth()]);
  await page.goto('/#campaigns'); // 메뉴 이름에 빨간 숫자가 붙어 주소로 감
  const money = page.getByRole('region', { name: '돈 한눈에' });
  await expect(money.getByRole('img', { name: /받음 .*원, 정산 기다림 .*원, 진행 중 .*원/ })).toBeVisible();
  await expect(money.locator('.kpi').filter({ hasText: '받은 금액' }).locator('.hint')).toContainText('▲');
  await expect(money.locator('.kpi').filter({ hasText: '밀린 정산' }).locator('.value')).not.toHaveText('0건');
  await expect(money.locator('.kpi').filter({ hasText: '다음 마감' })).toContainText(/D-\d+|D-day/);
  const row = money.locator('.money-rows li').filter({ hasText: '돈막대늦은정산' });
  await expect(row.locator('.mr-steps .now')).toHaveText('게시');
  await expect(money.locator('.money-rows li').filter({ hasText: '돈막대곧마감' }).locator('.mr-steps .now')).toHaveText('진행');
  await row.getByRole('button').click();
  await expect(page.getByLabel('업체')).toHaveValue('돈막대늦은정산');
  await page.evaluate(async ids => { for (const id of ids) await fetch(`/api/campaigns/${id}`, { method: 'DELETE' }); }, ids);
});
