// The organiser signs in, sets when bidding closes and puts up an item that
// anyone can see and only organisers can add.
//
// One test per stage of journeys/organiser-puts-up-an-item.yml, in its order.
import { expect, test, type Page } from '@playwright/test';
import { newWalk, slide } from '../world';
import * as accounts from '../steps/accounts';
import * as auction from '../steps/auction';

test.describe.configure({ mode: 'serial' });

let page: Page; // the organiser's
let item: auction.Item;
let bidder: accounts.Person;
const links: Record<string, string> = {};

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  const walk = newWalk();
  item = { title: walk.name('Weekend at the lake'), startingPrice: 40, increment: 5, value: 300, donor: 'The Whitlock family' };
  bidder = { name: 'Bea Bidder', phone: '555-0101', email: walk.email('bidder') };
});

test.afterEach(async ({}, info) => slide(page, info));

test('organiser-signs-in', async () => {
  await accounts.signsInAsOrganiser(page);
  await accounts.topBarOffers(page, ['Winners', 'Invite vendor']);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Put up an item' })).toBeVisible();
});

test('sets-the-closing-time', async () => {
  await auction.opensBidding(page);
  const closes = page.locator('#closing');
  await expect(closes).toContainText('Bidding closes');
  await expect(closes).toContainText(String(new Date().getFullYear() + 1));
  await expect(closes).toContainText(/\d+d \d+h \d+m \d+s left/);
  // Every page says so.
  await page.getByRole('banner').getByRole('link', { name: 'Sponsors', exact: true }).click();
  await expect(page.locator('#closing')).toContainText(/left/);
});

test('puts-up-an-item', async () => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Put up an item' }).click();
  await expect(page.getByRole('heading', { name: 'Put up an item', level: 1 })).toBeVisible();
  links.itemForm = page.url();
  await accounts.seesTheFormFields(page, [
    'Title',
    'Description',
    'Starting price ($)',
    'Minimum bid increment ($)',
    'Donor business',
    'Donor (if not a business above)',
    'Value ($)',
    'Photo (jpg or png, up to 5 MB)',
  ]);
  await auction.fillsInTheItem(page, item, { photo: false });
  await accounts.told(page, "Photo can't be blank");
  await auction.fillsInTheItem(page, item);
  await auction.onTheItem(page, item.title);
  await accounts.sees(page, 'Starting bid: $40', 'Value: $300', 'Minimum bid increment: $5', `Graciously donated by: ${item.donor}`);
});

test('the-auction-is-public', async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto('/');
  const card = auction.card(visitor, item.title);
  await expect(card.getByRole('img', { name: item.title })).toBeVisible();
  await expect(card).toContainText(/Starting bid\s*\$40/);
  await expect(card).toContainText(`Donated by ${item.donor}`);
  await expect(card).toContainText('Worth $300');
  await card.getByRole('link', { name: item.title }).click();
  await auction.onTheItem(visitor, item.title);
  await accounts.sees(visitor, 'Starting bid: $40', 'Value: $300');
  const main = visitor.getByRole('main');
  await expect(main.getByRole('link', { name: 'Sign up to bid' })).toBeVisible();
  await expect(main.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(visitor.getByRole('button', { name: 'Place bid' })).toHaveCount(0);
  await visitor.close();
});

test('only-organisers-put-up-items', async ({ browser }) => {
  const theirs = await (await browser.newContext()).newPage();
  await accounts.signsUp(theirs, bidder);
  await theirs.goto('/');
  await expect(theirs.getByRole('link', { name: 'Put up an item' })).toHaveCount(0);
  await theirs.goto(links.itemForm);
  await accounts.told(theirs, 'Only administrators can access that page.');
  await expect(theirs.getByRole('heading', { name: 'Put up an item' })).toHaveCount(0);
  await theirs.close();
});
