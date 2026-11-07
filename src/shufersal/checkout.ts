import { chromium, type Page } from 'playwright-core';

import type { ShoppingConfig } from '../config.js';
import { CookieJar } from './cookies.js';
import { SessionError } from './transport.js';
import { SHUFERSAL_ORIGIN } from './types.js';

const CART = `${SHUFERSAL_ORIGIN}/online/he/cart/cartsummary`;

/**
 * The site's own checkout, driven in Chrome with the saved session.
 * Review stops on the confirm button. Pay clicks it. That click places
 * a real order on the card already saved in the Shufersal account.
 * There is no field for a new card number.
 */
export async function checkout(config: ShoppingConfig, pay: boolean): Promise<{ paid: boolean; url: string; summary: string }> {
  if (!config.password) {
    throw new SessionError('SHUFERSAL_PASSWORD is not set. Checkout asks for the account password again. Put it in the server env, not in the chat.');
  }
  const jar = CookieJar.load(config.cookieFile);
  if (!jar || jar.size === 0) throw new SessionError('No saved Shufersal session. Log in first.');

  const browser = await chromium.launch({
    channel: config.browserChannel,
    executablePath: config.browserExecutable,
    headless: true,
  });
  try {
    const context = await browser.newContext();
    await context.addCookies(
      jar.all().map((cookie) => ({
        name: cookie.name,
        value: cookie.value,
        domain: cookie.domain,
        path: cookie.path || '/',
        expires: cookie.expires > 0 ? cookie.expires : undefined,
        secure: cookie.secure,
      })),
    );
    const page = await context.newPage();
    await page.goto(CART, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    if (page.url().includes('/login')) throw new SessionError('The saved session was not accepted. Log in again.');

    await page.click('.miglog-cart-summary-checkoutLink', { timeout: 30_000 });
    const gift = await page.waitForSelector('.giftProductsModal', { timeout: 4_000 }).catch(() => null);
    if (gift) {
      await page.click('.giftProductsModal .modal-header .btnClose');
      await page.click('.miglog-cart-summary-checkoutLink');
    }

    await page.fill('#j_password', config.password, { timeout: 30_000 });
    await page.click('#checkoutPwd button[type="submit"]');
    await page.waitForFunction(() => !window.location.href.includes('/cart/cartsummary'), { timeout: 30_000 });

    const missing = await page.waitForSelector('#missingProducts', { timeout: 4_000 }).catch(() => null);
    if (missing) await page.click('#missingProducts .bottomContainer button');
    const over18 = await page.waitForSelector('.over-18 .checkboxPic', { timeout: 3_000 }).catch(() => null);
    if (over18) await page.click('.over-18 .checkboxPic');

    await page.waitForSelector('.btnConfirm', { timeout: 30_000 });
    const summary = await pageText(page);
    if (!pay) return { paid: false, url: page.url(), summary };

    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 45_000 }),
      page.click('.btnConfirm'),
    ]);
    return { paid: true, url: page.url(), summary: await pageText(page) };
  } finally {
    await browser.close();
  }
}

async function pageText(page: Page): Promise<string> {
  const text = await page.locator('body').innerText();
  return text.replace(/\n{2,}/g, '\n').slice(0, 1500);
}
