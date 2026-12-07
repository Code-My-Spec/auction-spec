# Auction spec

A school fun fair's silent auction, written down as journeys a person takes
through it and browser tests that walk each one. An app in any language
passes or fails by what a person sees in the browser, nothing else.

Version 1 describes the app that already runs the fair (`fun_fair_auction`,
Phoenix LiveView), in its own words. It passes all 18 stages.

## The journeys

| Journey | Stages |
|---|---|
| `organiser-puts-up-an-item` | signs in, sets the closing time, puts up an item, the auction is public, only organisers put up items |
| `vendor-joins-the-auction` | invited, accepts, describes the business, named as an item's donor, sees their items |
| `parent-bids-and-wins` | finds an item, signs up, bids, is outbid while watching, bids again and wins |
| `organiser-closes-the-auction` | bids come in, bidding closes on time, sees the winners |

`journeys/<slug>.yml` says, per stage, what is true when it is done.
`tests/<slug>.spec.ts` has one test per stage, in order. `steps/` holds what
people do and see, shared between journeys.

## Not in version 1

Ruled in, not yet written, because the first app does not do them:

- **Many auctions.** The first app has one, wired in. Until this lands,
  journeys run one at a time: closing bidding closes it for everyone.
- **Card on file.** A card before the first bid, charged at close, through
  Square. The first app instead sends winners to a Square payment link.
  Paying, a declined card and handing over the item wait on this. Square's
  side is ready: `square/recorded/` holds the calls as Square's sandbox
  answered them (keep a card, a card refused, a charge, a charge declined),
  and the suite runs `square/replay.mjs`, which answers them again and serves
  a stand-in for Square's card form. An app will be pointed at it with
  `SQUARE_API_URL` and `SQUARE_WEB_SDK_URL`.

## What an app must do to be tested

- Serve at `BASE_URL`.
- Send mail by SMTP to `127.0.0.1:2525`; the suite catches it.
- Treat the email in `ORGANISER_EMAIL` (default
  `organiser@auction-spec.example`) as its organiser's: that person signs up
  like anyone else and is the organiser.
- Be findable the way the tests look: by label, role and the words in the
  journeys.

## Running

    npm ci && npx playwright install chromium
    BASE_URL=http://127.0.0.1:4190 npx playwright test

The suite can run again and again against one database: every walk makes its
own names and emails.
