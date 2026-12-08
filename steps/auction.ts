// The auction: its items, its closing time, bidding and the winners.
import { expect, type Page } from '@playwright/test';
import { settled } from '../world';
import { signsUp, told, type Person } from './accounts';

export type Auction = { name: string; url: string };
export type Item = { title: string; startingPrice: number; increment?: number; value?: number; donor?: string; business?: string };

const main = (page: Page) => page.getByRole('main');
/** The item's card on its auction's page. */
export const card = (page: Page, title: string) => main(page).getByRole('listitem').filter({ hasText: title }).last();

// --- What a person does ------------------------------------------------------

/** Signs up, starts an auction named `name` from the top bar, and lands on its page as its organiser. */
export async function startsAnAuction(page: Page, person: Person, name: string): Promise<Auction> {
  await signsUp(page, person);
  await page.getByRole('banner').getByRole('link', { name: 'Start an auction', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Start an auction', level: 1 })).toBeVisible();
  await settled(page);
  await page.getByRole('textbox', { name: 'Name' }).fill(name);
  await page.getByRole('button', { name: 'Start auction' }).click();
  await told(page, 'Auction started');
  await onTheAuction(page, name);
  return { name, url: page.url() };
}

/** From the start page, opens the auction by its name. */
export async function opensTheAuction(page: Page, auction: Auction) {
  await page.goto('/');
  await main(page).getByRole('link', { name: auction.name, exact: true }).click();
  await onTheAuction(page, auction.name);
}

/** On the auction's page, its organiser sets when bidding closes: `when` as a datetime-local value. */
export async function setsTheClosingTime(page: Page, auction: Auction, when: string) {
  await page.goto(auction.url);
  await settled(page);
  await page.getByLabel('Bidding closes at').fill(when);
  await page.getByRole('button', { name: 'Set closing time' }).click();
  await told(page, 'Closing time set');
}

/** Opens bidding until next year. */
export const opensBidding = (page: Page, auction: Auction) => setsTheClosingTime(page, auction, `${new Date().getFullYear() + 1}-06-01T20:00`);
/** Closes bidding: a closing time that has passed. */
export const closesBidding = (page: Page, auction: Auction) => setsTheClosingTime(page, auction, '2020-06-01T20:00');

/**
 * Sets bidding to close at the coming minute (the one after, if that is under
 * 15 seconds off). Answers the moment it closes.
 */
export async function setsBiddingToCloseSoon(page: Page, auction: Auction): Promise<Date> {
  const at = new Date(Date.now() + 15_000);
  at.setSeconds(0, 0);
  at.setMinutes(at.getMinutes() + 1);
  const two = (n: number) => String(n).padStart(2, '0');
  await setsTheClosingTime(page, auction, `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}T${two(at.getHours())}:${two(at.getMinutes())}`);
  return at;
}

/** Watching, without reloading, the page says Bidding closed when `at` comes. */
export async function seesBiddingClose(page: Page, at: Date) {
  await expect(page.locator('#closing')).toContainText(/left/);
  await expect(page.locator('#closing')).toContainText('Bidding closed', { timeout: at.getTime() - Date.now() + 10_000 });
}

/** On the item form: fills it in, with a photo unless told otherwise, and puts it up. */
export async function fillsInTheItem(page: Page, item: Item, { photo = true } = {}) {
  await expect(page.getByRole('heading', { name: 'Put up an item', level: 1 })).toBeVisible();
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

/** From the auction's page, its organiser puts up an item; lands on its page. */
export async function putsUpAnItem(page: Page, auction: Auction, item: Item) {
  await page.goto(auction.url);
  await page.getByRole('link', { name: 'Put up an item' }).click();
  await fillsInTheItem(page, item);
  await onTheItem(page, item.title);
}

/** From the auction's page, opens the item's page. */
export async function opensTheItem(page: Page, auction: Auction, title: string) {
  await page.goto(auction.url);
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

/** On the auction's own page. */
export async function onTheAuction(page: Page, name: string) {
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

/** On the page of the item titled `title`, with its photo. */
export async function onTheItem(page: Page, title: string) {
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  await expect(main(page).getByRole('img', { name: title })).toBeVisible();
}

/** The item's line on My bids. */
export const myBid = (page: Page, title: string) => main(page).getByRole('listitem').filter({ hasText: title });

/** My bids, from the top bar, lists the item with `amount` and `status`. */
export async function myBidsSays(page: Page, title: string, amount: number, status: 'Winning' | 'Outbid' | 'Won' | 'Lost') {
  await page.getByRole('banner').getByRole('link', { name: 'My bids', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My bids', level: 1 })).toBeVisible();
  await expect(main(page).getByRole('listitem').filter({ hasText: title })).toContainText(`$${amount} · ${status}`);
}
