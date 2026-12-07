// Registering, signing in, and being told things.
import { expect, type Locator, type Page } from '@playwright/test';
import { mailedLink, startsAfter } from '../world';

export type Person = { name: string; phone: string; email: string };

// --- What a person does ------------------------------------------------------

/** From wherever they are, registers and confirms from the mailed link, which signs them in. */
export async function registers(page: Page, person: Person) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Register', exact: true }).click();
  await fillsInWhoTheyAre(page, person);
}

/** On the Register page, however they came to it: fills it in and confirms from the mailed link. */
export async function fillsInWhoTheyAre(page: Page, person: Person) {
  await page.getByRole('textbox', { name: 'Full name' }).fill(person.name);
  await page.getByRole('textbox', { name: 'Phone' }).fill(person.phone);
  await page.getByRole('textbox', { name: 'Email' }).fill(person.email);
  await page.getByRole('button', { name: 'Create an account' }).click();
  await expect(page.getByText(`An email was sent to ${person.email}`)).toBeVisible();
  await page.goto(await mailedLink(person.email, '/users/log-in/'));
  await page.getByRole('button', { name: 'Confirm and log in' }).click();
}

/** Opens the newest log-in link mailed to `email`, already confirmed, and logs in. */
export async function logsInFromMail(page: Page, email: string) {
  await page.goto(await mailedLink(email, '/users/log-in/', 'Log in instructions'));
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await told(page, 'Welcome back!');
}

/**
 * Starts the walk where GIVEN says, when it says: each person signed in there
 * logs in on their page of `pages` (by role) and goes to the address they
 * stood on, and `links` takes the addresses the walk had kept.
 */
export async function startsWhereGiven(journey: string, walk: { id: string; email(role: string): string }, pages: Record<string, Page>, links: Record<string, string>) {
  const start = startsAfter(journey, walk.id);
  if (!start) return;
  Object.assign(links, start.links);
  for (const [role, at] of Object.entries(start.signedIn)) {
    await logsInFromMail(pages[role], walk.email(role));
    await pages[role].goto(at);
  }
}

/** Presses `button` until `opened` shows: a press made before a page is ready to take it is lost, and a person presses again. */
export async function opens(button: Locator, opened: Locator) {
  await expect(async () => {
    if (!(await opened.isVisible())) await button.click();
    await expect(opened).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

/** Presses `action` and confirms in the dialog that asks `question`, with its `confirm` button. */
export async function confirms(page: Page, action: Locator, question: string, confirm: string) {
  const dialog = page.getByRole('dialog').filter({ hasText: question });
  await opens(action, dialog.getByText(question));
  await dialog.getByRole('button', { name: confirm, exact: true }).click();
}

// --- What they then see ------------------------------------------------------

/** The page says `message`, as a notice or under a field. */
export async function told(page: Page, message: string) {
  await expect(page.getByText(message).first()).toBeVisible();
}

/** Told this page is not theirs to open. */
export async function toldNoAccess(page: Page) {
  await told(page, "You don't have access to that page.");
}

/** The form says "is required" under exactly `fields` of its fields. */
export async function toldRequired(page: Page, fields: number) {
  await expect(page.getByRole('main').getByText('is required', { exact: true })).toHaveCount(fields);
}

/** The page's content shows each of `lines` exactly as written. */
export async function sees(page: Page, ...lines: string[]) {
  for (const line of lines) await expect(page.getByRole('main').getByText(line, { exact: true })).toBeVisible();
}

/** The form on the page has exactly the fields labelled `labels`, in that order. */
export async function seesTheFormFields(page: Page, labels: string[]) {
  await expect(page.getByRole('main').locator('form label')).toHaveText(labels);
}
