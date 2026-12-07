// From a person's first sign-up to a public auction page with an item on it
// that only its organiser can change.
//
// One test per stage of journeys/organiser-opens-an-auction.yml, in its order.
import { expect, test, type Page } from '@playwright/test';
import { mailSubjects, newWalk, slide } from '../world';
import * as accounts from '../steps/accounts';
import * as auctions from '../steps/auctions';

test.describe.configure({ mode: 'serial' });

const item = { title: 'Weekend at the lake', startingBid: 40, raise: 5, value: 300 };

let page: Page; // the organiser's
let others: Page; // a second person's
let auction: string;
let organiser: accounts.Person, other: accounts.Person;
const links: Record<string, string> = {};

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  others = await (await browser.newContext()).newPage();
  const walk = newWalk();
  auction = walk.name('St Brigid Fun Fair');
  organiser = { name: 'Olive Organiser', phone: '555-0100', email: walk.email('organiser') };
  other = { name: 'Otto Other', phone: '555-0101', email: walk.email('other') };
  await accounts.startsWhereGiven('organiser-opens-an-auction', walk, { organiser: page, other: others }, links);
});

test.afterEach(async ({}, info) => slide(page, info));

test('registers-and-signs-in', async () => {
  await accounts.registers(page, organiser);
  await accounts.told(page, 'You have no auctions yet.');
  await expect(page.getByRole('link', { name: 'Start an auction' })).toBeVisible();
  expect(await mailSubjects(organiser.email, 1)).toEqual(['Confirmation instructions']);
});

test('starts-the-auction', async () => {
  await page.getByRole('link', { name: 'Start an auction' }).click();
  await page.getByLabel('Bidding closes').fill('2030-06-01T20:00');
  await page.getByRole('button', { name: 'Save auction' }).click();
  await accounts.toldRequired(page, 1); // the name
  await auctions.fillsInTheAuction(page, auction);
  await auctions.madeTheAuction(page, auction);
  await accounts.sees(page, 'No items yet.');
  links.auction = page.url();
});

test('adds-an-item', async () => {
  await page.getByRole('link', { name: 'Add item', exact: true }).click();
  links.addItem = page.url();
  await accounts.seesTheFormFields(page, ['Title', 'Description', 'Photo', 'Starting bid', 'Minimum raise', 'Value', 'Donated by']);
  await auctions.fillsInTheItem(page, { ...item, startingBid: 0 });
  await accounts.told(page, 'must be at least $1');
  await auctions.fillsInTheItem(page, item);
  await accounts.told(page, 'Item added');
  await auctions.onTheItem(page, item.title);
  await accounts.sees(page, 'Starting bid: $40', 'Value: $300', 'No bids yet.');
  links.item = page.url();
});

test('the-auction-is-public', async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(links.auction);
  await auctions.onTheAuction(visitor, auction);
  await auctions.seesItemListed(visitor, item.title, '$40');
  await visitor.getByRole('main').getByRole('link', { name: item.title }).click();
  await auctions.onTheItem(visitor, item.title);
  await accounts.sees(visitor, 'Starting bid: $40', 'Value: $300');
  await expect(visitor.getByRole('link', { name: 'Log in or register to bid' })).toBeVisible();
  await expect(visitor.getByRole('button', { name: 'Place bid' })).toHaveCount(0);
  await visitor.close();
});

test('only-the-organiser-adds-items', async () => {
  await accounts.registers(others, other);
  await others.goto(links.auction);
  await auctions.onTheAuction(others, auction);
  await expect(others.getByRole('link', { name: 'Add item', exact: true })).toHaveCount(0);
  await others.goto(links.addItem);
  await accounts.toldNoAccess(others);
});
