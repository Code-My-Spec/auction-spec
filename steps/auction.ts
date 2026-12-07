// The auction: its items, its closing time, bidding and the winners.
import { expect, type Page } from '@playwright/test';
import { settled } from '../world';
import { told } from './accounts';

export type Item = { title: string; startingPrice: number; increment?: number; value?: number; donor?: string; business?: string };

const main = (page: Page) => page.getByRole('main');
/** The item's card on the start page. */
export const card = (page: Page, title: string) => main(page).getByRole('listitem').filter({ hasText: title }).last();

// --- What a person does ------------------------------------------------------

/** On the start page, the organiser sets when bidding closes: `when` as a datetime-local value. */
export async function setsTheClosingTime(page: Page, when: string) {
  await page.goto('/');
  await settled(page);
  await page.getByLabel('Bidding closes at').fill(when);
  await page.getByRole('button', { name: 'Set closing time' }).click();
  await told(page, 'Closing time set');
}

/** Opens bidding until next year. */
export const opensBidding = (page: Page) => setsTheClosingTime(page, `${new Date().getFullYear() + 1}-06-01T20:00`);
/** Closes bidding: a closing time that has passed. */
export const closesBidding = (page: Page) => setsTheClosingTime(page, '2020-06-01T20:00');

/** On the item form: fills it in, with a photo unless told otherwise, and puts it up. */
export async function fillsInTheItem(page: Page, item: Item, { photo = true } = {}) {
  await settled(page);
  await page.getByRole('textbox', { name: 'Title' }).fill(item.title);
  await page.getByRole('textbox', { name: 'Description' }).fill(`${item.title}, given to the fair.`);
  await page.getByLabel('Starting price ($)').fill(String(item.startingPrice));
  if (item.increment) await page.getByLabel('Minimum bid increment ($)').fill(String(item.increment));
  if (item.business) await page.getByLabel('Donor business').selectOption({ label: item.business });
  if (item.donor) await page.getByLabel('Donor (if not a business above)').fill(item.donor);
  if (item.value) await page.getByLabel('Value ($)').fill(String(item.value));
  if (photo) await main(page).locator('input[type=file]').setInputFiles('fixtures/photo.png');
  await page.getByRole('button', { name: 'Put it up' }).click();
}

/** From the start page, the organiser puts up an item; lands on its page. */
export async function putsUpAnItem(page: Page, item: Item) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Put up an item' }).click();
  await fillsInTheItem(page, item);
  await onTheItem(page, item.title);
}

/** From the start page, opens the item's page. */
export async function opensTheItem(page: Page, title: string) {
  await page.goto('/');
  await card(page, title).getByRole('link', { name: title }).click();
  await onTheItem(page, title);
}

/** On the item's page, bids `amount`. */
export async function bids(page: Page, amount: number) {
  await settled(page);
  await page.getByLabel('Your bid ($)').fill(String(amount));
  await page.getByRole('button', { name: 'Place bid' }).click();
}

// --- What they then see ------------------------------------------------------

/** On the page of the item titled `title`, with its photo. */
export async function onTheItem(page: Page, title: string) {
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  await expect(main(page).getByRole('img', { name: title })).toBeVisible();
}

/** My bids, from the top bar, lists the item with `amount` and `status`. */
export async function myBidsSays(page: Page, title: string, amount: number, status: 'Winning' | 'Outbid' | 'Won' | 'Lost') {
  await page.getByRole('banner').getByRole('link', { name: 'My bids', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My bids', level: 1 })).toBeVisible();
  await expect(main(page).getByRole('listitem').filter({ hasText: title })).toContainText(`$${amount} · ${status}`);
}
