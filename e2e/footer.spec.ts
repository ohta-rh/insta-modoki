import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { FOOTER_NOTICE } from '../src/shared/ui/brand';
import { VIEWPORTS } from './support/measure';
import { newScreenPage, openSettled, SCREENS, test } from './support/screens';

test('名前は仮称を付けずに出る', async ({ browser, world }) => {
  const page = await newScreenPage(browser, { world, loggedIn: false, ...VIEWPORTS.wide });
  await openSettled(page, '/accounts/login');
  await expect(page).toHaveTitle('ログイン | Mado');
  await openSettled(page, `/p/${world.detailPostId}`);
  await expect(page.getByRole('img', { name: 'Mado', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mado ホーム', exact: true })).toBeVisible();
  expect(await page.content()).not.toContain('仮称');
  await page.context().close();
});

for (const vp of [VIEWPORTS.mobile, VIEWPORTS.wide]) {
  test(`${vp.width}px 全ての画面のフッターに非公式である旨が出て、下部ナビに隠れない`, async ({
    browser,
    world,
  }) => {
    for (const screen of SCREENS) {
      const page = await newScreenPage(browser, {
        world,
        loggedIn: screen.loggedIn,
        width: vp.width,
        height: vp.height,
      });
      await openSettled(page, screen.path(world));
      // The bottom of the page, where the footer sits under (or beside) the bottom nav.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const notice = page.getByText(FOOTER_NOTICE, { exact: true }).locator('visible=true').first();
      await expect(notice, `${vp.width}px ${screen.name}`).toBeVisible();
      const bottomNav = page.locator('nav[data-nav="bottom"]');
      if (await bottomNav.isVisible()) {
        // The text's own box: the footer element has padding below the text to clear the nav.
        const textBottom = await notice.evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect().bottom;
        });
        const nav = await bottomNav.boundingBox();
        expect(
          textBottom,
          `${vp.width}px ${screen.name}: フッターが下部ナビに隠れる`,
        ).toBeLessThanOrEqual(nav!.y);
      }
      await page.context().close();
    }
  });
}

test('フッターのコントラストとランドマークで axe の重大な違反が 0 件', async ({
  browser,
  world,
}) => {
  const page = await newScreenPage(browser, { world, loggedIn: true, ...VIEWPORTS.mobile });
  await openSettled(page, '/accounts/edit');
  await expect(page.getByRole('contentinfo')).toHaveCount(1);
  const { violations } = await new AxeBuilder({ page })
    .include('footer')
    .withRules(['color-contrast'])
    .analyze();
  expect(violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
  const all = await new AxeBuilder({ page }).include('footer').analyze();
  expect(all.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual(
    [],
  );
  await page.context().close();
});
