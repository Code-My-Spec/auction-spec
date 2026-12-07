// Vendors: the businesses an organiser invites, and how they are advertised.
import { expect, type Page } from '@playwright/test';
import { mailedLink } from '../world';

export type Business = { name: string; description: string; website: string; phone: string };

// --- What a person does ------------------------------------------------------

/** From the auction's page, the organiser invites `email` as a vendor. */
export async function invitesAVendor(page: Page, email: string) {
  await page.getByRole('link', { name: 'Vendors', exact: true }).click();
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('button', { name: 'Send invitation' }).click();
}

/** Opens the invitation mailed to `email`, says who they are and accepts, which signs them in. */
export async function acceptsTheInvitation(page: Page, person: { name: string; phone: string; email: string }) {
  await page.goto(await mailedLink(person.email, '/invitations/'));
  await expect(page.getByText(`To: ${person.email}`)).toBeVisible();
  await page.getByRole('textbox', { name: 'Full name' }).fill(person.name);
  await page.getByRole('textbox', { name: 'Phone' }).fill(person.phone);
  await page.getByRole('button', { name: 'Accept invitation' }).click();
}

/** On the profile form: fills it in with a logo, and saves. */
export async function fillsInTheProfile(page: Page, business: Business) {
  await page.getByRole('textbox', { name: 'Business name' }).fill(business.name);
  await page.getByRole('textbox', { name: 'Description' }).fill(business.description);
  await page.getByRole('textbox', { name: 'Website' }).fill(business.website);
  await page.getByRole('textbox', { name: 'Phone' }).fill(business.phone);
  await page.getByLabel('Logo').setInputFiles('fixtures/logo.png');
  await page.getByRole('button', { name: 'Save profile' }).click();
}

// --- What they then see ------------------------------------------------------

/** The page shows the business: its name as the heading, its logo, and what it says of itself. */
export async function seesTheBusiness(page: Page, business: Business) {
  const main = page.getByRole('main');
  await expect(page.getByRole('heading', { name: business.name, level: 1 })).toBeVisible();
  await expect(main.getByRole('img', { name: `${business.name} logo` })).toBeVisible();
  for (const text of [business.description, business.website, business.phone])
    await expect(main.getByText(text)).toBeVisible();
}
