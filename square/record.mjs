// Records, from Square's sandbox, the calls an app makes to keep a card on
// file and charge it when bidding closes. Run again to refresh:
//
//   SQUARE_ACCESS_TOKEN=... SQUARE_LOCATION_ID=... node square/record.mjs
//
// Each file in square/recorded/ is one call: what was asked and what Square
// answered. The access token is never written.
import { writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const api = 'https://connect.squareupsandbox.com';
const version = '2025-10-16';
const token = process.env.SQUARE_ACCESS_TOKEN;
const location = process.env.SQUARE_LOCATION_ID;
if (!token || !location) throw new Error('set SQUARE_ACCESS_TOKEN and SQUARE_LOCATION_ID');

async function call(name, method, path, body) {
  const res = await fetch(api + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Square-Version': version, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const answer = await res.json();
  writeFileSync(
    new URL(`recorded/${name}.json`, import.meta.url),
    JSON.stringify({ request: { method, path, version, body }, response: { status: res.status, body: answer } }, null, 2) + '\n',
  );
  console.log(name, res.status);
  return answer;
}

const key = () => randomUUID();
const charge = (source_id, customer_id, amount) => ({
  idempotency_key: key(),
  source_id,
  customer_id,
  location_id: location,
  amount_money: { amount, currency: 'USD' },
  autocomplete: true,
  reference_id: 'item-1',
  note: 'Fun fair auction: Weekend at the lake',
});

// A bidder becomes a customer.
const { customer } = await call('create-customer', 'POST', '/v2/customers', {
  idempotency_key: key(),
  given_name: 'Pat',
  family_name: 'Parent',
  email_address: 'parent@auction-spec.example',
  phone_number: '+12065550103',
  reference_id: 'user-1',
});

// The card form's token for a good card is kept on file.
const { card } = await call('create-card', 'POST', '/v2/cards', {
  idempotency_key: key(),
  source_id: 'cnon:card-nonce-ok',
  card: { customer_id: customer.id, cardholder_name: 'Pat Parent', reference_id: 'user-1' },
});

// The card form's token for a card Square will not keep.
await call('create-card-refused', 'POST', '/v2/cards', {
  idempotency_key: key(),
  source_id: 'cnon:card-nonce-declined',
  card: { customer_id: customer.id },
});

// Bidding closes: the card on file is charged the winning bid, $50.
await call('charge-card', 'POST', '/v2/payments', charge(card.id, customer.id, 5000));

// A card on file that is declined when charged.
await call('charge-card-declined', 'POST', '/v2/payments', charge('ccof:customer-card-id-declined', customer.id, 5000));

// The card on file, read back and taken off.
await call('get-card', 'GET', `/v2/cards/${card.id}`);
await call('disable-card', 'POST', `/v2/cards/${card.id}/disable`);
