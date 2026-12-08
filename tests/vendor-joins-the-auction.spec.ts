// A local business is invited, describes itself, and is advertised beside the
// item it gave.
//
// One test per stage of journeys/vendor-joins-the-auction.yml, in its order.
import { expect, test, type Page } from '@playwright/test';
import { mailSubjects, mailedLink, newWalk, slide } from '../world';
import * as accounts from '../steps/accounts';
import * as auction from '../steps/auction';
import * as vendors from '../steps/vendors';

test.describe.configure({ mode: 'serial' });

let page: Page; // the organiser's
let theirs: Page; // the vendor's
let vendor: accounts.Person;
let business: vendors.Business;
let item: auction.Item;
const links: Record<string, string> = {};
let fair: auction.Auction; // the auction this walk starts
let organiser: accounts.Person, auctionName: string;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  theirs = await (await browser.newContext()).newPage();
  const walk = newWalk();
  organiser = { name: 'Olive Organiser', phone: '555-0100', email: walk.email('organiser') };
  auctionName = walk.name('Spring fun fair');
  vendor = { name: 'Vera Vendor', phone: '555-0102', email: walk.email('vendor') };
  business = {
    name: walk.name('Larkspur Bakery'),
    description: 'Bread and cakes, baked every morning on Larkspur Lane.',
    website: 'https://larkspurbakery.example',
    phone: '555-0199',
  };
  item = { title: walk.name('A dozen birthday cupcakes'), startingPrice: 25, business: business.name };
});

test.afterEach(async ({}, info) => slide(page, info));

test('organiser-invites-the-vendor', async () => {
  fair = await auction.startsAnAuction(page, organiser, auctionName);
  await vendors.invitesAVendor(page, fair, vendor.email);
  links.invite = page.url();
  await accounts.told(page, `Invitation sent to ${vendor.email}`);
  expect(await mailSubjects(vendor.email, 1)).toEqual([`You're invited to ${fair.name}`]);
});

test('vendor-accepts', async ({ browser }) => {
  await vendors.acceptsTheInvitation(theirs, vendor);
  await accounts.told(theirs, 'Welcome! Your vendor account is ready.');
  await accounts.signedInAs(theirs, vendor.email);
  await accounts.topBarOffers(theirs, ['My business']);
  // A mailed invitation works once.
  const again = await (await browser.newContext()).newPage();
  await again.goto(await mailedLink(vendor.email, '/invitations/'));
  await accounts.told(again, 'Invitation link is invalid or it has expired.');
  await again.close();
});

test('vendor-describes-the-business', async () => {
  await vendors.opensMyBusiness(theirs);
  await expect(theirs.getByRole('heading', { name: 'Your business', level: 1 })).toBeVisible();
  await theirs.getByRole('link', { name: 'Edit profile' }).click();
  await accounts.seesTheFormFields(theirs, ['Business name', 'Short description', 'Website', 'Phone', 'Logo (jpg or png, up to 5 MB)']);
  await accounts.mustFillIn(theirs, 'Business name');
  await vendors.fillsInTheProfile(theirs, business);
  await accounts.told(theirs, 'Profile saved');
  await vendors.opensMyBusiness(theirs);
  await vendors.seesTheBusiness(theirs, business);
  await accounts.sees(theirs, business.website, business.phone);
});

test('organiser-names-the-donor', async () => {
  await auction.opensBidding(page, fair);
  await page.goto(fair.url);
  await page.getByRole('main').getByRole('link', { name: 'Put up an item' }).click();
  await expect(page.getByRole('heading', { name: 'Put up an item', level: 1 })).toBeVisible();
  links.itemForm = page.url();
  await auction.fillsInTheItem(page, item);
  await auction.onTheItem(page, item.title);
  const donor = page.locator('#item-donor');
  await expect(donor).toContainText('Donated by');
  // The donor's name leads to the business's public page, which anyone can open.
  await donor.getByRole('link', { name: business.name }).click();
  await vendors.seesTheBusiness(page, business);
  await expect(page.getByRole('heading', { name: 'Items they gave', level: 2 })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: item.title })).toBeVisible();
  await page.goto(fair.url);
  await page.getByRole('main').getByRole('link', { name: 'Sponsors', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Our sponsors', level: 1 })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: business.name })).toBeVisible();
});

test('vendor-sees-their-items', async () => {
  await vendors.opensMyBusiness(theirs);
  await expect(theirs.getByRole('heading', { name: 'Items given in your name', level: 2 })).toBeVisible();
  const given = theirs.getByRole('main').getByRole('listitem').filter({ hasText: item.title });
  await expect(given).toContainText('Current bid: $25');
  await auction.opensTheAuction(theirs, fair);
  for (const name of ['Put up an item', 'Invite vendor', 'Winners']) await expect(theirs.getByRole('link', { name, exact: true })).toHaveCount(0);
  await theirs.goto(links.itemForm);
  await accounts.told(theirs, 'Only administrators can access that page.');
  await theirs.goto(links.invite);
  await accounts.told(theirs, 'Only the organiser can invite vendors');
});
