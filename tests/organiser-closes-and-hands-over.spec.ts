// The organiser sets when bidding closes; when the time comes each item is won
// and its winner's card charged; the organiser sees who paid, a declined
// winner replaces their card, and paid items are handed over.
//
// One test per stage of journeys/organiser-closes-and-hands-over.yml, in its order.
import { expect, test, type Page } from '@playwright/test';
import { newWalk, settled, slide } from '../world';
import * as accounts from '../steps/accounts';
import * as auction from '../steps/auction';
import * as cards from '../steps/cards';

test.describe.configure({ mode: 'serial' });

let page: Page; // the organiser's
let theirs: Page; // the bidder's whose card is good
let declineds: Page; // the bidder's whose card will be declined
let wanted: auction.Item, alsoWanted: auction.Item, unwanted: auction.Item;
let bidder: accounts.Person, declined: accounts.Person;
const links: Record<string, string> = {};
let fair: auction.Auction; // the auction this walk starts
let organiser: accounts.Person, auctionName: string;

const winners = async () => {
  await page.goto(fair.url);
  await page.getByRole('main').getByRole('link', { name: 'Winners', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Winners', level: 1 })).toBeVisible();
  await settled(page);
  return page.getByRole('main').getByRole('listitem');
};

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  theirs = await (await browser.newContext()).newPage();
  declineds = await (await browser.newContext()).newPage();
  const walk = newWalk();
  organiser = { name: 'Olive Organiser', phone: '555-0100', email: walk.email('organiser') };
  auctionName = walk.name('Spring fun fair');
  wanted = { title: walk.name('Front-row seats at the school play'), startingPrice: 60, donor: 'The drama club' };
  alsoWanted = { title: walk.name('A tray of lemon bars'), startingPrice: 20, donor: 'The bake sale' };
  unwanted = { title: walk.name('A jar of buttons'), startingPrice: 5, donor: 'Lost and found' };
  bidder = { name: 'Bea Bidder', phone: '555-0105', email: walk.email('bidder') };
  declined = { name: 'Del Declined', phone: '555-0106', email: walk.email('declined') };
});

test.afterEach(async ({}, info) => slide(page, info));

test('bids-come-in', async () => {
  fair = await auction.startsAnAuction(page, organiser, auctionName);
  await auction.opensBidding(page, fair);
  for (const item of [wanted, alsoWanted, unwanted]) await auction.putsUpAnItem(page, fair, item);
  await cards.signsUpWithACard(theirs, bidder);
  await auction.opensTheItem(theirs, fair, wanted.title);
  await auction.bids(theirs, 60);
  await accounts.told(theirs, 'Bid placed');
  await cards.signsUpWithACard(declineds, declined, cards.decliningCard);
  await auction.opensTheItem(declineds, fair, alsoWanted.title);
  await auction.bids(declineds, 20);
  await accounts.told(declineds, 'Bid placed');
  await winners();
  links.winners = page.url();
  await accounts.sees(page, 'The fair is still open.');
});

test('bidding-closes-on-time', async () => {
  test.setTimeout(120_000);
  const at = await auction.setsBiddingToCloseSoon(page, fair);
  // A bidder has an item open, its bid form ready, as the time runs out.
  await auction.opensTheItem(theirs, fair, unwanted.title);
  await expect(theirs.getByRole('button', { name: 'Place bid' })).toBeVisible();
  // No reload: the organiser watches it close.
  await auction.seesBiddingClose(page, at);
  // Too late, by a moment.
  await auction.bids(theirs, 5);
  await expect(theirs.getByRole('alert').filter({ hasText: 'Bidding has closed' })).toBeVisible();
  // The highest bid at that moment won.
  await page.goto(fair.url);
  await expect(auction.card(page, wanted.title)).toContainText(`Won by ${bidder.email} for $60`);
  await expect(auction.card(page, unwanted.title)).toContainText('No bids');
  await auction.opensTheItem(theirs, fair, wanted.title);
  await accounts.sees(theirs, 'Bidding has closed');
  await accounts.told(theirs, `Won by ${bidder.email} for $60`);
});

test('sees-who-paid', async () => {
  // The cards are charged as bidding closes; the page shows it once they are.
  await expect(async () => {
    const rows = await winners();
    await expect(rows.filter({ hasText: wanted.title })).toContainText("$60 · paid", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  const rows = await winners();
  await expect(rows.filter({ hasText: wanted.title })).toContainText(`${bidder.name} · ${bidder.email} · ${bidder.phone} · $60 · paid`);
  await expect(rows.filter({ hasText: alsoWanted.title })).toContainText(`${declined.name} · ${declined.email} · ${declined.phone} · $20 · card declined`);
  await expect(rows.filter({ hasText: unwanted.title })).toContainText('No bids');
  await expect(page.getByRole('main').getByText(/Total raised: \$\d+/)).toBeVisible();
  await theirs.goto(links.winners);
  await accounts.told(theirs, 'Only the organiser can see the winners');
  await expect(theirs.getByRole('heading', { name: 'Winners', level: 1 })).toHaveCount(0);
});

test('declined-winner-replaces-their-card', async () => {
  await auction.myBidsSays(declineds, alsoWanted.title, 20, 'Won');
  await accounts.told(declineds, 'Your card was declined.');
  await declineds.getByRole('main').getByRole('link', { name: 'Replace card' }).click();
  await cards.savesACard(declineds, cards.goodCard);
  await accounts.told(declineds, 'Card saved');
  await expect(declineds.getByRole('heading', { name: 'My bids', level: 1 })).toBeVisible();
  await expect(auction.myBid(declineds, alsoWanted.title)).toContainText('Paid');
  await expect(declineds.getByText('Your card was declined.')).toHaveCount(0);
  const rows = await winners();
  await expect(rows.filter({ hasText: alsoWanted.title })).toContainText('$20 · paid');
});

test('hands-over-the-items', async () => {
  const row = (await winners()).filter({ hasText: wanted.title });
  await row.getByRole('button', { name: 'Hand over' }).click();
  await expect(row).toContainText('paid · handed over');
  await expect(row.getByRole('button', { name: 'Hand over' })).toHaveCount(0);
  await auction.myBidsSays(theirs, wanted.title, 60, 'Won');
  await expect(auction.myBid(theirs, wanted.title)).toContainText('Collected');
});
