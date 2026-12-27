# The server behind the portfolio

A Cloudflare Worker with one Durable Object, which holds a small SQLite database. It fits the free plan.

```mermaid
flowchart LR
  page[Open page] -- "visit, clicks, sections" --> seen["POST /seen"]
  form[Contact form] -- "message and Turnstile token" --> message["POST /message"]
  panel["/stats/"] -- "password" --> report["GET /report"]
  message -- "is this a person?" --> turnstile[Turnstile]
  seen --> db[(SQLite)]
  message --> db
  report --> db
  message -- optional --> mail[EmailJS]
```

## What is counted

| | |
|---|---|
| Visit | Each time the page is opened. The page makes a random number for itself and forgets it when it closes |
| Visitor | A code made from network address, browser and a random word that changes every day and is then deleted. The address itself is never stored |
| Place | Country, region and city as Cloudflare derives them from the network address, rounded to about 10 km. The country is nearly always right, the city often is only the nearest big one |
| Clicks | Every link by name, for example `Cosmira / Live demo` |
| Sections | Those that were in the middle of the screen for two seconds |
| Time | Seconds with the page in view. The clock stops after a minute without movement |

Known bots are left out. Visits are deleted after 400 days, messages when you delete them. Nobody can count people exactly: some browsers block counting, and a person who wanted to could send false visits. The limits in `src/counter.js` keep that small.

## Run it here

```sh
npm install
npm test          # 11 tests of the rules, 5 of the real server
```

To look at the panel with invented visits, run these from the folder above and open http://localhost:5173/stats/ with any password:

```sh
node worker/test/sample.mjs
VITE_SERVER=http://localhost:8787 npm run dev
```

## Put it online

```sh
npx wrangler login
npx wrangler turnstile widget create portfolio --mode managed --domain www.sushanadhikari.com.np --domain sushanadhikari.com.np
npx wrangler deploy
npx wrangler secret put TURNSTILE_SECRET    # the secret from the second command
npx wrangler secret put PANEL_PASSWORD      # at least 16 characters
```

Then write the address of the Worker and the site key into `../src/server.json` and push. In another copy of this project, change `ORIGINS` and `EMAILJS` in `wrangler.jsonc` first.

The server keeps each message, and the page then sends the mail through EmailJS as before. To close that open door, allow API access in the EmailJS security settings, run `npx wrangler secret put EMAILJS_PRIVATE_KEY`, and require the private key there. From then on only the server can send.
