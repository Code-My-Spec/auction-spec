// The organiser sets when bidding closes; when the time comes each item is won
// by its highest bidder, and the organiser sees who won what.
//
// One test per stage of journeys/organiser-closes-the-auction.yml, in its order.
import { expect, test, type Page } from '@playwright/test';
import { newWalk, slide } from '../world';
import * as accounts from '../steps/accounts';
import * as auction from '../steps/auction';

test.describe.configure({ mode: 'serial' });

let page: Page; // the organiser's
let theirs: Page; // the bidder's
let wanted: auction.Item, unwanted: auction.Item;
let bidder: accounts.Person;
const links: Record<string, string> = {};

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  theirs = await (await browser.newContext()).newPage();
  const walk = newWalk();
  wanted = { title: walk.name('Front-row seats at the school play'), startingPrice: 60, donor: 'The drama club' };
  unwanted = { title: walk.name('A jar of buttons'), startingPrice: 5, donor: 'Lost and found' };
  bidder = { name: 'Bea Bidder', phone: '555-0105', email: walk.email('bidder') };
});

test.afterEach(async ({}, info) => slide(page, info));

test('bids-come-in', async () => {
  await accounts.signsInAsOrganiser(page);
  await auction.opensBidding(page);
  await auction.putsUpAnItem(page, wanted);
  await auction.putsUpAnItem(page, unwanted);
  await accounts.signsUp(theirs, bidder);
  await auction.opensTheItem(theirs, wanted.title);
  await auction.bids(theirs, 60);
  await accounts.told(theirs, 'Bid placed');
  await page.getByRole('banner').getByRole('link', { name: 'Winners', exact: true }).click();
  links.winners = page.url();
  await expect(page.getByRole('heading', { name: 'Winners', level: 1 })).toBeVisible();
  await accounts.sees(page, 'The fair is still open.');
});

test('bidding-closes-on-time', async () => {
  test.setTimeout(120_000);
  const at = await auction.setsBiddingToCloseSoon(page);
  // A bidder has an item open, its bid form ready, as the time runs out.
  await auction.opensTheItem(theirs, unwanted.title);
  await expect(theirs.getByRole('button', { name: 'Place bid' })).toBeVisible();
  // No reload: the organiser watches it close.
  await auction.seesBiddingClose(page, at);
  // Too late, by a moment.
  await auction.bids(theirs, 5);
  await expect(theirs.getByRole('alert').filter({ hasText: 'Bidding has closed' })).toBeVisible();
  // The highest bid at that moment won.
  await page.goto('/');
  await expect(auction.card(page, wanted.title)).toContainText(`Won by ${bidder.email} for $60`);
  await expect(auction.card(page, unwanted.title)).toContainText('No bids');
  await auction.opensTheItem(theirs, wanted.title);
  await accounts.sees(theirs, 'Bidding has closed');
  await accounts.told(theirs, `Won by ${bidder.email} for $60`);
});

test('sees-the-winners', async () => {
  await page.getByRole('banner').getByRole('link', { name: 'Winners', exact: true }).click();
  const rows = page.getByRole('main').getByRole('listitem');
  await expect(rows.filter({ hasText: wanted.title })).toContainText(`${bidder.name} · ${bidder.email} · ${bidder.phone} · $60 · not paid`);
  await expect(rows.filter({ hasText: unwanted.title })).toContainText('No bids');
  await expect(page.getByRole('main').getByText(/Total raised: \$\d+/)).toBeVisible();
  await theirs.goto(links.winners);
  await accounts.told(theirs, 'Only the organiser can see the winners');
  await expect(theirs.getByRole('heading', { name: 'Winners', level: 1 })).toHaveCount(0);
});
