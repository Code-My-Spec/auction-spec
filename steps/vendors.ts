// Vendors: the businesses an organiser invites, and how they are advertised.
import { expect, type Page } from '@playwright/test';
import { mailedLink, settled } from '../world';
import { password, type Person } from './accounts';
import type { Auction } from './auction';

export type Business = { name: string; description: string; website: string; phone: string };

const main = (page: Page) => page.getByRole('main');

// --- What a person does ------------------------------------------------------

/** From the auction's page, its organiser invites `email` as a vendor. */
export async function invitesAVendor(page: Page, auction: Auction, email: string) {
  await page.goto(auction.url);
  await page.getByRole('main').getByRole('link', { name: 'Invite vendor', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Invite a vendor', level: 1 })).toBeVisible();
  await settled(page);
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('button', { name: 'Send invitation' }).click();
}

/** Opens the invitation mailed to them, says who they are and sets a password, which signs them in. */
export async function acceptsTheInvitation(page: Page, person: Person) {
  await page.goto(await mailedLink(person.email, '/invitations/'));
  await expect(page.getByRole('heading', { name: `Welcome ${person.email}`, level: 1 })).toBeVisible();
  await settled(page);
  await page.getByRole('textbox', { name: 'Full name' }).fill(person.name);
  await page.getByRole('textbox', { name: 'Phone' }).fill(person.phone);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Set password' }).click();
}

/** Opens My business from the top bar. */
export async function opensMyBusiness(page: Page) {
  await page.getByRole('banner').getByRole('link', { name: 'My business', exact: true }).click();
}

/** On the profile form: fills it in with a logo, and saves. */
export async function fillsInTheProfile(page: Page, business: Business) {
  await expect(page.getByRole('heading', { name: 'Business profile', level: 1 })).toBeVisible();
  await settled(page);
  await page.getByRole('textbox', { name: 'Business name' }).fill(business.name);
  await page.getByRole('textbox', { name: 'Short description' }).fill(business.description);
  await page.getByRole('textbox', { name: 'Website' }).fill(business.website);
  await page.getByRole('textbox', { name: 'Phone' }).fill(business.phone);
  await main(page).locator('input[type=file]').setInputFiles('fixtures/logo.png');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
}

// --- What they then see ------------------------------------------------------

/** The page is headed with the business's name and shows its logo. */
export async function seesTheBusiness(page: Page, business: Business) {
  await expect(page.getByRole('heading', { name: business.name, level: 1 })).toBeVisible();
  await expect(main(page).getByRole('img', { name: `${business.name} logo` })).toBeVisible();
  await expect(main(page).getByText(business.description)).toBeVisible();
}
