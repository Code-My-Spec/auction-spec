// Square, replayed. Answers the calls in square/recorded/ as Square's sandbox
// answered them, and serves a stand-in for Square's card form.
//
// An app under test is pointed here:
//   SQUARE_API_URL=http://127.0.0.1:2527
//   SQUARE_WEB_SDK_URL=http://127.0.0.1:2527/v1/square.js
//
// What is Square's: every answer's shape and content, from the recordings.
// What is ours: fresh ids per customer, card and payment, the amount and
// references echoed from the request, and the card form, which is a plain
// "Card number" field in place of Square's framed one. The form gives
// Square's own sandbox tokens:
//   4532 7597 3454 5858  cnon:card-nonce-ok        kept (as Visa ending 5858), and charges
//   4000 0000 0000 0002  cnon:card-nonce-declined  not kept
//   4000 0000 0000 0341  kept, and declined when charged (Square's sandbox
//                        card id ccof:customer-card-id-declined)
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const port = Number(process.env.SQUARE_REPLAY_PORT ?? 2527);
const recorded = (name) => JSON.parse(readFileSync(new URL(`recorded/${name}.json`, import.meta.url))).response;
const id = (n = 12) => randomBytes(n).toString('base64url');
const DECLINES_WHEN_CHARGED = 'cnon:spec-declined-when-charged';
const DECLINED_CARD = 'ccof:customer-card-id-declined';

const calls = []; // every API call made, for the suite to read
const cards = new Map(); // card id -> card

const sdk = `
window.Square = { payments(applicationId, locationId) {
  if (!applicationId || !locationId) throw new Error('Square.payments needs an application id and a location id');
  return { async card() {
    let input;
    return {
      async attach(selector) {
        const at = typeof selector === 'string' ? document.querySelector(selector) : selector;
        const label = document.createElement('label');
        label.textContent = 'Card number';
        input = document.createElement('input');
        input.name = 'card-number'; input.inputMode = 'numeric'; input.autocomplete = 'cc-number';
        label.appendChild(input); at.replaceChildren(label);
      },
      async tokenize() {
        const number = input.value.replace(/\\D/g, '');
        const tokens = { '4532759734545858': 'cnon:card-nonce-ok', '4000000000000002': 'cnon:card-nonce-declined', '4000000000000341': '${DECLINES_WHEN_CHARGED}' };
        if (!tokens[number]) return { status: 'Invalid', errors: [{ type: 'VALIDATION_ERROR', field: 'cardNumber', message: 'Credit card number is not valid' }] };
        return { status: 'OK', token: tokens[number], details: { card: { brand: 'VISA', last4: number.slice(-4) } } };
      },
      async destroy() {},
    };
  } };
} };`;

function answer(method, path, body) {
  if (method === 'POST' && path === '/v2/customers') {
    const r = recorded('create-customer');
    const customer = { ...r.body.customer, id: id(19).toUpperCase().replace(/[-_]/g, 'X').slice(0, 26) };
    for (const k of ['given_name', 'family_name', 'email_address', 'phone_number', 'reference_id']) {
      if (body[k] === undefined) delete customer[k]; else customer[k] = body[k];
    }
    return { status: r.status, body: { customer } };
  }
  if (method === 'POST' && path === '/v2/cards') {
    if (body.source_id === 'cnon:card-nonce-declined') return recorded('create-card-refused');
    const r = recorded('create-card');
    const declines = body.source_id === DECLINES_WHEN_CHARGED;
    const card = { ...r.body.card, id: declines ? DECLINED_CARD : `ccof:${id()}`, customer_id: body.card?.customer_id };
    for (const k of ['cardholder_name', 'reference_id']) {
      if (body.card?.[k] === undefined) delete card[k]; else card[k] = body.card[k];
    }
    if (declines) card.last_4 = '0341';
    cards.set(card.id, card);
    return { status: r.status, body: { card } };
  }
  if (method === 'POST' && path === '/v2/payments') {
    const r = recorded(body.source_id === DECLINED_CARD ? 'charge-card-declined' : 'charge-card');
    const payment = { ...r.body.payment, id: id(16), order_id: id(16), amount_money: body.amount_money, total_money: body.amount_money, customer_id: body.customer_id, location_id: body.location_id };
    if (payment.approved_money) payment.approved_money = body.amount_money;
    for (const k of ['reference_id', 'note']) {
      if (body[k] === undefined) delete payment[k]; else payment[k] = body[k];
    }
    return { status: r.status, body: { ...r.body, payment } };
  }
  const one = path.match(/^\/v2\/cards\/([^/]+)(\/disable)?$/);
  if (one && cards.has(decodeURIComponent(one[1]))) {
    const card = cards.get(decodeURIComponent(one[1]));
    if (method === 'POST' && one[2]) card.enabled = false;
    return { status: 200, body: { card } };
  }
  return { status: 404, body: { errors: [{ category: 'INVALID_REQUEST_ERROR', code: 'NOT_FOUND', detail: `Not recorded: ${method} ${path}` }] } };
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  const send = (status, body, type = 'application/json') => {
    res.writeHead(status, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*' });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
  if (pathname === '/v1/square.js') return send(200, sdk, 'text/javascript');
  if (pathname === '/calls') return send(200, calls);
  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (!/^Bearer \S+/.test(req.headers.authorization ?? '')) {
    return send(401, { errors: [{ category: 'AUTHENTICATION_ERROR', code: 'UNAUTHORIZED', detail: 'This request could not be authorized.' }] });
  }
  const body = raw ? JSON.parse(raw) : undefined;
  const { status, body: out } = answer(req.method, pathname, body ?? {});
  calls.push({ method: req.method, path: pathname, body, status });
  send(status, out);
}).listen(port, '127.0.0.1', () => console.log(`Square replay on http://127.0.0.1:${port}`));
