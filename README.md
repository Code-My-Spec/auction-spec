# Auction spec

A specification of a school's silent auction that any app, in any language,
can be built to and checked against. A draft: the journeys are written, the
tests are not yet.

It has two halves that say the same thing:

- `journeys/*.yml`: each journey as stages, each stage with a plain sentence
  of what is true when it is done. This is what a person reads.
- `tests/*.spec.ts` (to come): one Playwright test per stage, in the same
  order, under the stage's id. This is what a machine runs.

An app conforms when every test passes against it.

## The journeys

| Journey | Who | Stages |
|---|---|---|
| `organiser-opens-an-auction` | the organiser | 5 |
| `vendor-joins-the-auction` | the organiser and a vendor | 5 |
| `parent-bids-and-wins` | a parent, a second bidder, the organiser | 7 |
| `organiser-closes-and-hands-over` | the organiser and two winners | 5 |

## What the app is

- Anyone registers with their full name, phone and email, and signs in by a
  mailed link. There are no passwords.
- Whoever starts an auction is its organiser. An app holds any number of
  auctions, so every walk of a journey starts one of its own and the suite
  runs again and again, journeys side by side, against one database that is
  never reset.
- A vendor is someone the organiser invited to that auction.
- A bidder puts a card on file before their first bid. When the organiser
  closes bidding, each winner's card is charged the winning bid.
- A new highest bid reaches every open page of that item without a reload.

## What an app must do to be tested

1. **Serve its start page at `BASE_URL`.** Every other page is reached by
   the links and buttons a person would use, or by an address read off the
   address bar earlier in the journey.
2. **Send its mail by SMTP** to `127.0.0.1:2525` (`SMTP_PORT` moves it), with
   no TLS and no login. The suite's catcher listens there.
3. **Take cards through the suite's card processor** at `PAYMENTS_URL`
   (default `http://127.0.0.1:2527`), which stands in for Stripe or Square:
   - `POST /cards` `{name, number, expiry, code}` answers `{card, last4}`,
     or 402 `{error: "Your card was declined."}`.
   - `POST /charges` `{card, amount_cents, reference}` answers
     `{charge, status: "paid"}`, or 402 `{status: "declined"}`. The same
     `reference` is never charged twice.
   - `4242 4242 4242 4242` saves and pays. `4000 0000 0000 0341` saves and
     is declined when charged. Any other number is declined when saved.
   - `GET /charges?card=<card>` is the suite's own: what was charged.
   The app's own form takes the card's number and passes it on. A real
   deployment swaps this for its processor's hosted fields; the journeys do
   not change.
4. **Be findable the way a person finds things**: fields by their accessible
   name, buttons and links by their words, headings by their level, dialogs
   and tables by their role, the rest by visible text. No CSS classes, ids or
   test attributes. The page content sits in a `main` landmark and the top
   bar in a `banner`.
5. **Optionally, supply givens** (`GIVEN_CMD <journey> <stage> <walk id>`),
   so a stage's test starts after the stage before it instead of from
   nothing. The contract is the CRM spec's.
