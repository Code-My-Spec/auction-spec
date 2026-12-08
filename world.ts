// Everything outside the app: who the people are, and their mailbox.
import { execFileSync } from 'node:child_process';
import { expect, type Page } from '@playwright/test';

const mailUrl = `http://127.0.0.1:${process.env.MAIL_HTTP_PORT ?? 2526}/mail`;

/**
 * The people and names of one walk of a journey, which no other walk shares:
 * `email("organiser")` is a fresh address, `name("St Brigid Fun Fair")` a name no
 * earlier walk has taken. Call it in `beforeAll`, once per walk.
 */
export function newWalk() {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    email: (role: string) => `walker-${id}-${role}@example.com`,
    name: (name: string) => `${name} ${id}`,
  };
}

/** Where a walk stands after a stage: who is signed in, on which address, and the addresses the walk had kept. */
export type Start = { signedIn: Record<string, string>; links: Record<string, string> };

/**
 * With GIVEN naming a stage, the walk starts after it instead of from
 * nothing: the app under test makes the state the journey's walk leaves
 * there, for this walk's people and names, with its own command
 * (GIVEN_CMD `<journey> <stage> <walk id>`), and prints where the walk then
 * stands. Each signed-in person has just been mailed a link to log in with.
 */
export function startsAfter(journey: string, id: string): Start | undefined {
  const stage = process.env.GIVEN;
  if (!stage) return;
  const command = process.env.GIVEN_CMD;
  if (!command) throw new Error('GIVEN names a stage to start after, but the app gave no GIVEN_CMD');
  return JSON.parse(execFileSync(command, [journey, stage, id], { encoding: 'utf8' }));
}

/**
 * The organiser: the app is told this email is its organiser's
 * (ORGANISER_EMAIL), and the suite signs up and in as them.
 */
export const organiser = {
  name: 'Olive Organiser',
  phone: '555-0100',
  email: process.env.ORGANISER_EMAIL ?? 'organiser@auction-spec.example',
};

/**
 * Waits until the page can be used. A page may be shown before it is ready,
 * and what is typed or pressed before then can be lost; an app whose pages
 * are like that marks the body aria-busy until they are ready.
 */
export async function settled(page: Page) {
  await page.waitForLoadState('load');
  await expect(page.locator('body[aria-busy="true"]')).toHaveCount(0);
}

export type Mail = { to: string[]; subject: string; text: string };

/** All the mail `address` has received, oldest first. */
export async function mailTo(address: string): Promise<Mail[]> {
  const reply = await fetch(`${mailUrl}?to=${encodeURIComponent(address)}`);
  return reply.json();
}

/** The newest link holding `fragment` that was mailed to `address` (under `subject`, when given); waits for the mail to arrive. */
export async function mailedLink(address: string, fragment: string, subject?: string): Promise<string> {
  let link: string | undefined;
  await expect(async () => {
    const mails = (await mailTo(address)).filter((m) => !subject || m.subject === subject);
    const texts = mails.map((m) => m.text).reverse();
    link = texts.flatMap((t) => t.match(/https?:\/\/\S+/g) ?? []).find((l) => l.includes(fragment));
    expect(link, `a mailed link to ${fragment} for ${address}`).toBeTruthy();
  }).toPass({ timeout: 10_000 });
  // The app may print its own public host; the suite reaches it at BASE_URL.
  const url = new URL(link!);
  return url.pathname + url.search;
}

/** The subject lines of the mail `address` has received, oldest first; waits until there are `count`. */
export async function mailSubjects(address: string, count: number): Promise<string[]> {
  let subjects: string[] = [];
  await expect(async () => {
    subjects = (await mailTo(address)).map((m) => m.subject);
    expect(subjects.length).toBeGreaterThanOrEqual(count);
  }).toPass({ timeout: 10_000 });
  return subjects;
}

// With SLIDES_DIR set, a walk leaves a screenshot of each stage's last page
// there, named <journey>/<nn>-<stage>.png: what a person looks at to approve.
const slides: Record<string, number> = {};
export async function slide(page: { screenshot(o: { path: string; fullPage: boolean }): Promise<unknown> }, info: { file: string; title: string }) {
  const dir = process.env.SLIDES_DIR;
  if (!dir) return;
  const journey = info.file.replace(/^.*\//, '').replace(/\.spec\.ts$/, '');
  const n = (slides[journey] = (slides[journey] ?? 0) + 1);
  await page.screenshot({ path: `${dir}/${journey}/${String(n).padStart(2, '0')}-${info.title}.png`, fullPage: true });
}
