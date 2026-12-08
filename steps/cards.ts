// Cards on file. The numbers are the stand-in card form's (square/replay.mjs).
import { expect, type Page } from '@playwright/test';
import { settled } from '../world';
import { signsUp, told, type Person } from './accounts';

export const goodCard = '4532 7597 3454 5858'; // kept as VISA ending in 5858, and charges
export const refusedCard = '4000 0000 0000 0002'; // Square will not keep it
export const decliningCard = '4000 0000 0000 0341'; // kept, and declined when charged

/** On the card page: types a card number and saves it. */
export async function savesACard(page: Page, number: string) {
  await expect(page.getByRole('heading', { name: 'Your card', level: 1 })).toBeVisible();
  await settled(page);
  await page.getByLabel('Card number').fill(number);
  await page.getByRole('button', { name: 'Save card' }).click();
}

/** Signs up and puts a card on file, from the top bar. */
export async function signsUpWithACard(page: Page, person: Person, number = goodCard) {
  await signsUp(page, person);
  await page.getByRole('banner').getByRole('link', { name: 'Card', exact: true }).click();
  await savesACard(page, number);
  await told(page, 'Card saved');
}
