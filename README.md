# Auction spec

A school fun fair's silent auction, written down as journeys a person takes
through it and browser tests that walk each one. An app in any language
passes or fails by what a person sees in the browser, nothing else.

It describes the app that already runs a school's fair (`fun_fair_auction`,
Phoenix LiveView), in its own words, with many auctions and cards on file.
That app passes all 21 stages.

## The journeys

| Journey | Stages |
|---|---|
| `organiser-starts-an-auction` | starts an auction, sets the closing time, puts up an item, the auction is public, only organisers put up items |
| `vendor-joins-the-auction` | invited, accepts, describes the business, named as an item's donor, sees their items |
| `parent-bids-and-wins` | finds an item, signs up, puts a card on file, bids, is outbid while watching, bids again and wins (and has paid) |
| `organiser-closes-and-hands-over` | bids come in, bidding closes on time, sees who paid, the declined winner replaces their card, hands over the items |

`journeys/<slug>.yml` says, per stage, what is true when it is done.
`tests/<slug>.spec.ts` has one test per stage, in order. `steps/` holds what
people do and see, shared between journeys.

## What an app must do to be tested

- Serve at `BASE_URL`.
- Send mail by SMTP to `127.0.0.1:2525`; the suite catches it.
- If a page is shown before it can be used (a live or hydrated page), mark
  `<body aria-busy="true">` until it can. The suite waits for that before it
  types or presses.
- Take cards through Square: load Square's card form from
  `SQUARE_WEB_SDK_URL` and call Square's API at `SQUARE_API_URL`. The suite
  runs `square/replay.mjs` on port 2527, which answers as Square's sandbox
  did (`square/recorded/`, re-recorded with `square/record.mjs`) and serves a
  plain stand-in for the card form. The winner's card is charged when
  bidding closes.
- Be findable the way the tests look: by label, role and the words in the
  journeys.

## Running

    npm ci && npx playwright install chromium
    BASE_URL=http://127.0.0.1:4190 npx playwright test

The suite can run again and again against one database: every walk starts
its own auction with its own names and emails, so journeys run side by side.

`drill/cost.py <folder>` adds up what building an app cost, from the Claude
Code session files of its working copies.
