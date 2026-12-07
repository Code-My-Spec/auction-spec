# Auction spec

A specification of a school's silent auction that any app, in any language,
can be built to and checked against. A draft: all four journeys are written; the tests of the two
with no payment in them are written and have run against no app yet.

It has two halves that say the same thing:

- `journeys/*.yml`: each journey as stages, each stage with a plain sentence
  of what is true when it is done. This is what a person reads.
- `tests/*.spec.ts`: one Playwright test per stage, in the same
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
- A bidder puts a card on file, with Square, before their first bid. When the
  organiser closes bidding, each winner's card is charged the winning bid.
- A new highest bid reaches every open page of that item without a reload.

## What an app must do to be tested

1. **Serve its start page at `BASE_URL`.** Every other page is reached by
   the links and buttons a person would use, or by an address read off the
   address bar earlier in the journey.
2. **Send its mail by SMTP** to `127.0.0.1:2525` (`SMTP_PORT` moves it), with
   no TLS and no login. The suite's catcher listens there. Links in a mail
   may name any host; the suite follows their path on `BASE_URL`. Mailed
   links hold `/users/log-in/` (sign-in) and `/invitations/` (invitations).
3. **Take cards through Square**, as a real deployment does: the card's
   fields are Square's Web Payments SDK in the page, which hands the app a
   token; the app keeps the card on a Square customer and charges it through
   Square's API when bidding closes. The app reads where Square is from its
   settings, `SQUARE_WEB_SDK_URL` and `SQUARE_API_URL`, and the suite points
   both at a stand-in of its own that answers with calls recorded from
   Square's sandbox, so a walk needs no network and no Square account. The
   same tests pass against the sandbox itself.

   Not recorded yet: the calls, the card numbers that save, pay and decline,
   and the names of Square's card fields are pinned when they are. Until
   then the card numbers in the journeys are Square's documented sandbox
   values, from memory.
4. **Be findable the way a person finds things**: fields by their accessible
   name, buttons and links by their words, headings by their level, dialogs
   and tables by their role, the rest by visible text. No CSS classes, ids or
   test attributes. The page content sits in a `main` landmark and the top
   bar in a `banner`.
5. **Optionally, supply givens** (`GIVEN_CMD <journey> <stage> <walk id>`),
   so a stage's test starts after the stage before it instead of from
   nothing. The contract is the CRM spec's.
