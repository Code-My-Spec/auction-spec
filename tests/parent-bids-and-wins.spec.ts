// A parent finds an item, signs up, puts a card on file, bids, is outbid while
// watching, bids again, wins and has paid.
//
// One test per stage of journeys/parent-bids-and-wins.yml, in its order.
import { expect, test, type Page } from '@playwright/test';
import { newWalk, slide } from '../world';
import * as accounts from '../steps/accounts';
import * as auction from '../steps/auction';
import * as cards from '../steps/cards';

test.describe.configure({ mode: 'serial' });

let page: Page; // the parent's
let rivals: Page; // the second bidder's
let organisers: Page;
let item: auction.Item;
let parent: accounts.Person, rival: accounts.Person;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  rivals = await (await browser.newContext()).newPage();
  organisers = await (await browser.newContext()).newPage();
  const walk = newWalk();
  item = { title: walk.name('Weekend at the lake'), startingPrice: 40, increment: 5, value: 300, donor: 'The Whitlock family' };
  parent = { name: 'Pat Parent', phone: '555-0103', email: walk.email('parent') };
  rival = { name: 'Rae Rival', phone: '555-0104', email: walk.email('rival') };
});

test.afterEach(async ({}, info) => slide(page, info));

test('finds-an-item', async () => {
  await accounts.signsInAsOrganiser(organisers);
  await auction.opensBidding(organisers);
  await auction.putsUpAnItem(organisers, item);

  await auction.opensTheItem(page, item.title);
  await page.getByRole('main').getByRole('link', { name: 'Sign up to bid' }).click();
  await expect(page.getByRole('heading', { name: 'Sign up to bid', level: 1 })).toBeVisible();
  await accounts.seesTheFormFields(page, ['Full name', 'Phone', 'Email', 'Password']);
});

test('signs-up-to-bid', async () => {
  await accounts.fillsInWhoTheyAre(page, parent);
  await accounts.told(page, 'Account created successfully!');
  await accounts.signedInAs(page, parent.email);
  await page.getByRole('banner').getByRole('link', { name: 'My bids', exact: true }).click();
  await accounts.told(page, 'You have not bid on anything yet.');
  await auction.opensTheItem(page, item.title);
  await expect(page.getByRole('main').getByRole('link', { name: 'Add a card to bid' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Place bid' })).toHaveCount(0);
});

test('puts-a-card-on-file', async () => {
  await page.getByRole('main').getByRole('link', { name: 'Add a card to bid' }).click();
  await cards.savesACard(page, cards.refusedCard);
  await accounts.told(page, 'That card was not accepted. Try another one.');
  await accounts.sees(page, 'You need a card on file to bid. It is charged only if you win, when bidding closes.');
  await cards.savesACard(page, cards.goodCard);
  await accounts.told(page, 'Card saved');
  // Back where they were, and now they can bid.
  await auction.onTheItem(page, item.title);
  await expect(page.getByLabel('Your bid ($)')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Place bid' })).toBeVisible();
  await accounts.told(page, 'The least you can bid is $40.');
  await page.getByRole('banner').getByRole('link', { name: 'Card', exact: true }).click();
  await accounts.sees(page, 'Card on file: VISA ending in 5858');
});

test('places-a-bid', async () => {
  await auction.opensTheItem(page, item.title);
  await auction.bids(page, 30);
  await accounts.told(page, 'Bid too low: the least you can bid is $40');
  await auction.bids(page, 40);
  await accounts.told(page, 'Bid placed');
  await accounts.sees(page, 'Highest bid: $40');
  await auction.myBidsSays(page, item.title, 40, 'Winning');
});

test('is-outbid', async () => {
  await auction.opensTheItem(page, item.title); // and stays there, watching
  await cards.signsUpWithACard(rivals, rival);
  await auction.opensTheItem(rivals, item.title);
  await auction.bids(rivals, 45);
  await accounts.told(rivals, 'Bid placed');
  // No reload: the page hears of it.
  await accounts.sees(page, 'Highest bid: $45');
  const notice = page.getByRole('alert').filter({ hasText: 'You were outbid on' });
  await expect(notice).toContainText(item.title);
  await expect(notice).toContainText('the highest bid is now $45.');
  await auction.bids(page, 46);
  await accounts.told(page, 'Bid too low: the least you can bid is $50');
  await auction.myBidsSays(page, item.title, 40, 'Outbid');
});

test('bids-again-and-wins', async () => {
  await auction.opensTheItem(page, item.title);
  await auction.bids(page, 50);
  await accounts.told(page, 'Bid placed');
  await auction.myBidsSays(page, item.title, 50, 'Winning');
  await auction.closesBidding(organisers);
  await auction.opensTheItem(page, item.title);
  await accounts.sees(page, 'Bidding has closed');
  await accounts.told(page, `Won by ${parent.email} for $50`);
  await auction.myBidsSays(page, item.title, 50, 'Won');
  await expect(auction.myBid(page, item.title)).toContainText('Paid');
});
