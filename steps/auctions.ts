// An auction, its items, and the organiser's pages.
import { expect, type Page } from '@playwright/test';
import { told } from './accounts';

export type Item = { title: string; startingBid: number; raise?: number; value?: number; donor?: string };

// --- What a person does ------------------------------------------------------

/** From the start page, starts an auction named `name` that closes far in the future; lands on its page. */
export async function startsAnAuction(page: Page, name: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Start an auction' }).click();
  await fillsInTheAuction(page, name);
}

/** On the new-auction form: types the name and a closing time, and saves. */
export async function fillsInTheAuction(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await page.getByLabel('Bidding closes').fill('2030-06-01T20:00');
  await page.getByRole('button', { name: 'Save auction' }).click();
}

/** From the auction's page, adds an item with a photo; lands on the item's page. */
export async function addsAnItem(page: Page, item: Item) {
  await page.getByRole('link', { name: 'Add item', exact: true }).click();
  await fillsInTheItem(page, item);
}

/** On the item form: fills it in and saves. */
export async function fillsInTheItem(page: Page, item: Item) {
  await page.getByRole('textbox', { name: 'Title' }).fill(item.title);
  await page.getByRole('textbox', { name: 'Description' }).fill(`${item.title}, given to the fair.`);
  await page.getByLabel('Photo').setInputFiles('fixtures/photo.png');
  await page.getByLabel('Starting bid').fill(String(item.startingBid));
  if (item.raise) await page.getByLabel('Minimum raise').fill(String(item.raise));
  if (item.value) await page.getByLabel('Value').fill(String(item.value));
  if (item.donor) await page.getByLabel('Donated by').selectOption({ label: item.donor });
  await page.getByRole('button', { name: 'Save item' }).click();
}

// --- What they then see ------------------------------------------------------

/** On the page of the auction named `name`, which says when bidding closes. */
export async function onTheAuction(page: Page, name: string) {
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  await expect(page.getByRole('main').getByText(/Bidding closes .*2030/)).toBeVisible();
}

/** On the page of the item titled `title`, with its photo. */
export async function onTheItem(page: Page, title: string) {
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  await expect(page.getByRole('main').getByRole('img', { name: title })).toBeVisible();
}

/** The auction's page lists the item titled `title`, with its photo and `amount`. */
export async function seesItemListed(page: Page, title: string, amount: string) {
  const item = page.getByRole('main').getByRole('listitem').filter({ hasText: title });
  await expect(item.getByRole('link', { name: title })).toBeVisible();
  await expect(item.getByRole('img', { name: title })).toBeVisible();
  await expect(item.getByText(amount, { exact: true })).toBeVisible();
}

/** Told the auction was made, and on its page. */
export async function madeTheAuction(page: Page, name: string) {
  await told(page, 'Auction created');
  await onTheAuction(page, name);
}
