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
  meet["/meet/"] -- "free times, booking" --> times["GET /times, POST /meetings"]
  panel -- "password" --> content["GET, PUT /content"]
  times --> script[Google script in the owner's account]
  message --> script
  script --> calendar[(Google Calendar and Gmail)]
  content -- commit --> github[(GitHub)]
  github -- "test, build, publish" --> page
```

## Meetings

`google/Code.gs` runs as an Apps Script in the Google account of the owner and only answers to a key that the server knows. It says when the owner is busy, makes the event with a Meet link, and Google sends the invitation. The calendar is the only place where meetings are kept: what is moved or deleted there is moved or deleted here.

- `src/slots.js` works out the free times from the hours set in the panel, the calendar, and a gap around everything else. Summer time is followed.
- Visitors see free and busy times within these hours. What makes a time busy never leaves the Google account.
- The script looks at the calendar once more, under a lock, before it makes the event. So two people cannot get the same time.
- A guest can look at and cancel a meeting with the address in the invitation. It holds 160 random bits.
- One person can book three times a day, everybody together twenty times. Links are not accepted in the topic, because Google sends it to the address that was entered.

## Editing the site

The panel makes its forms from `../src/data/schema.js`, and the server checks every change with the same file. It can only write `content.json`, pictures of projects, and the CV. Each change is one commit on `main`. If the tests or the build fail, the site stays as it was. "Earlier versions" loads an old text back into the forms.

The server needs a fine-grained GitHub token for this one repository with read and write access to its contents. Such a token cannot change the workflows. Whoever has the password of the panel can change the site, so it has to be a long one.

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
npm test          # 30 tests. The real server runs with a pretend Google and GitHub, so nothing is sent anywhere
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

# for meetings: replace the key in google/Code.gs with a long random one, add the service "Google Calendar API",
# run allow() once, and deploy it as a web app that runs as you and is open to anyone
npx wrangler secret put GOOGLE_SCRIPT_KEY
npx wrangler secret put GOOGLE_SCRIPT_URL
# for editing
npx wrangler secret put GITHUB_TOKEN
```

Then write the address of the Worker and the site key into `../src/server.json` and push. In another copy of this project, change `ORIGINS`, `OWNER`, `GITHUB_REPO` and `EMAILJS` in `wrangler.jsonc` first.

The server keeps each message. With the Google script connected it also sends the mail, with the subject and an answer address. Without it, the page sends the mail through EmailJS. To close that door too, allow API access in the EmailJS security settings, run `npx wrangler secret put EMAILJS_PRIVATE_KEY`, and require the private key there. From then on only the server can send.
