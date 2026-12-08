// Signing up, signing in, and being told things.
import { expect, type Page } from '@playwright/test';
import { organiser, settled } from '../world';

export type Person = { name: string; phone: string; email: string };
export const password = 'a-long-spec-password';

const banner = (page: Page) => page.getByRole('banner');

// --- What a person does ------------------------------------------------------

/** On the sign-up page, however they came to it: fills it in and signs up, which signs them in. */
export async function fillsInWhoTheyAre(page: Page, person: Person) {
  await expect(page.getByRole('heading', { name: 'Sign up to bid', level: 1 })).toBeVisible();
  await settled(page);
  await page.getByRole('textbox', { name: 'Full name' }).fill(person.name);
  await page.getByRole('textbox', { name: 'Phone' }).fill(person.phone);
  await page.getByRole('textbox', { name: 'Email' }).fill(person.email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();
}

/** From the start page's top bar, signs up as `person`. */
export async function signsUp(page: Page, person: Person) {
  await page.goto('/');
  await banner(page).getByRole('link', { name: 'Sign up', exact: true }).click();
  await fillsInWhoTheyAre(page, person);
  await told(page, 'Account created successfully!');
}

/** Signs in with the password form. */
export async function signsIn(page: Page, email: string) {
  await page.goto('/');
  await banner(page).getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in', level: 1 })).toBeVisible();
  await settled(page);
  const form = page.locator('form').filter({ has: page.getByRole('textbox', { name: 'Password' }) });
  await form.getByRole('textbox', { name: 'Email' }).fill(email);
  await form.getByRole('textbox', { name: 'Password' }).fill(password);
  await form.getByRole('button', { name: 'Sign in only this time' }).click();
}

/**
 * Signs in as the organiser: the one person the app was told is its
 * organiser (ORGANISER_EMAIL). The first walk against a database signs them
 * up; every later one signs them in.
 */
export async function signsInAsOrganiser(page: Page) {
  await signsIn(page, organiser.email);
  const refused = page.getByText('Invalid email or password');
  await expect(refused.or(page.getByText('Welcome back!')).first()).toBeVisible();
  if (await refused.isVisible()) await signsUp(page, organiser);
  await signedInAs(page, organiser.email);
}

// --- What they then see ------------------------------------------------------

/** The top bar shows who is signed in. */
export async function signedInAs(page: Page, email: string) {
  await expect(banner(page).getByText(email, { exact: true })).toBeVisible();
}

/** The top bar offers each of `links`, and none of `absent`. */
export async function topBarOffers(page: Page, links: string[], absent: string[] = []) {
  for (const name of links) await expect(banner(page).getByRole('link', { name, exact: true })).toBeVisible();
  for (const name of absent) await expect(banner(page).getByRole('link', { name, exact: true })).toHaveCount(0);
}

/** The page says `message`, as a notice or under a field. */
export async function told(page: Page, message: string) {
  await expect(page.getByText(message).first()).toBeVisible();
}

/** The page's content shows each of `lines` exactly as written. */
export async function sees(page: Page, ...lines: string[]) {
  for (const line of lines) await expect(page.getByRole('main').getByText(line, { exact: true }).first()).toBeVisible();
}

/** The page's form has a field under each of `labels`. */
export async function seesTheFormFields(page: Page, labels: string[]) {
  for (const label of labels) await expect(page.getByRole('main').getByLabel(label).first()).toBeVisible();
}

/** The form will not be sent with the field labelled `label` left empty. */
export async function mustFillIn(page: Page, label: string) {
  await expect(page.getByRole('main').getByLabel(label, { exact: true })).toHaveAttribute('required', '');
}
