// A local business is invited, describes itself, and is advertised beside the
// item it gave.
//
// One test per stage of journeys/vendor-joins-the-auction.yml, in its order.
import { expect, test, type Page } from '@playwright/test';
import { mailSubjects, mailedLink, newWalk, slide } from '../world';
import * as accounts from '../steps/accounts';
import * as auctions from '../steps/auctions';
import * as vendors from '../steps/vendors';

test.describe.configure({ mode: 'serial' });

let page: Page; // the organiser's
let theirs: Page; // the vendor's
let auction: string;
let organiser: accounts.Person, vendor: accounts.Person;
let business: vendors.Business;
let item: auctions.Item;
const links: Record<string, string> = {};

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  theirs = await (await browser.newContext()).newPage();
  const walk = newWalk();
  auction = walk.name('St Brigid Fun Fair');
  organiser = { name: 'Olive Organiser', phone: '555-0100', email: walk.email('organiser') };
  vendor = { name: 'Vera Vendor', phone: '555-0102', email: walk.email('vendor') };
  business = {
    name: walk.name('Larkspur Bakery'),
    description: 'Bread and cakes, baked every morning on Larkspur Lane.',
    website: 'https://larkspurbakery.example',
    phone: '555-0199',
  };
  item = { title: 'A dozen birthday cupcakes', startingBid: 25, donor: business.name };
  await accounts.startsWhereGiven('vendor-joins-the-auction', walk, { organiser: page, vendor: theirs }, links);
});

test.afterEach(async ({}, info) => slide(page, info));

test('organiser-invites-the-vendor', async () => {
  await accounts.registers(page, organiser);
  await auctions.startsAnAuction(page, auction);
  await auctions.madeTheAuction(page, auction);
  links.auction = page.url();
  await vendors.invitesAVendor(page, vendor.email);
  links.vendors = page.url();
  await accounts.told(page, 'Invitation sent');
  await expect(page.getByRole('main').getByRole('row').filter({ hasText: vendor.email })).toHaveText(/Pending/);
  expect(await mailSubjects(vendor.email, 1)).toEqual([`You're invited to ${auction}`]);
});

test('vendor-accepts', async () => {
  await vendors.acceptsTheInvitation(theirs, vendor);
  await accounts.told(theirs, 'Tell bidders about your business.');
  await accounts.sees(theirs, 'No items yet.');
  // A mailed invitation works once.
  const again = await (await theirs.context().browser()!.newContext()).newPage();
  await again.goto(await mailedLink(vendor.email, '/invitations/'));
  await accounts.told(again, 'This invitation has already been accepted.');
  await again.close();
});

test('vendor-describes-the-business', async () => {
  await theirs.getByRole('link', { name: 'Edit profile' }).click();
  await accounts.seesTheFormFields(theirs, ['Business name', 'Description', 'Website', 'Phone', 'Logo']);
  await theirs.getByRole('button', { name: 'Save profile' }).click();
  await accounts.toldRequired(theirs, 1); // the name
  await vendors.fillsInTheProfile(theirs, business);
  await accounts.told(theirs, 'Profile saved');
  await vendors.seesTheBusiness(theirs, business);
});

test('organiser-names-the-donor', async () => {
  await page.goto(links.auction);
  await page.getByRole('link', { name: 'Add item', exact: true }).click();
  links.addItem = page.url();
  await auctions.fillsInTheItem(page, item);
  await accounts.told(page, 'Item added');
  await auctions.onTheItem(page, item.title);
  const main = page.getByRole('main');
  await expect(main.getByText('Graciously donated by:')).toBeVisible();
  await expect(main.getByRole('img', { name: `${business.name} logo` })).toBeVisible();
  // The donor's name leads to the business's public page, which anyone can open.
  await main.getByRole('link', { name: business.name }).click();
  await vendors.seesTheBusiness(page, business);
  await expect(main.getByRole('link', { name: item.title })).toBeVisible();
  await page.goto(links.auction);
  await page.getByRole('link', { name: 'Sponsors', exact: true }).click();
  const sponsor = main.getByRole('listitem').filter({ hasText: business.name });
  await expect(sponsor.getByRole('link', { name: business.name })).toBeVisible();
  await expect(sponsor.getByRole('img', { name: `${business.name} logo` })).toBeVisible();
});

test('vendor-sees-their-items', async () => {
  await theirs.getByRole('link', { name: 'My business', exact: true }).click();
  await vendors.seesTheBusiness(theirs, business);
  const given = theirs.getByRole('main').getByRole('listitem').filter({ hasText: item.title });
  await expect(given.getByText('Starting bid: $25', { exact: true })).toBeVisible();
  for (const name of ['Add item', 'Vendors'])
    await expect(theirs.getByRole('link', { name, exact: true })).toHaveCount(0);
  for (const link of [links.addItem, links.vendors]) {
    await theirs.goto(link);
    await accounts.toldNoAccess(theirs);
  }
});
