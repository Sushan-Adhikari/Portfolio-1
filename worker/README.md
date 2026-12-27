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
  chat[Questions] -- "question" --> ask["POST /ask"]
  ask --> model[Workers AI]
  ask -- "text of the site" --> page
  meet["/meet/"] -- "free times, booking" --> times["GET /times, POST /meetings"]
  panel -- "password" --> content["GET, PUT /content"]
  times --> script[Google script in the owner's account]
  message --> script
  script --> calendar[(Google Calendar and Gmail)]
  content -- commit --> github[(GitHub)]
  github -- "test, build, publish" --> page
```

## Meetings

`google/Code.gs` runs as an Apps Script in the Google account of the owner and only answers to a key that the server knows. The calendar is the only place where meetings are kept: what is moved or deleted there is moved or deleted here.

What visitors can do at `/meet/`:

- They choose a kind of meeting, online or in person, a length and a free time. A link such as `/meet/?for=career-advice` opens one kind directly, also when it is not in the list.
- A kind is booked at once, or waits for the owner's yes, or lets the visitor name the time and place, for invitations to events. Nobody is invited before the yes.
- They can add up to eight people, with or without a name, who all get the invitation. The note is only for the owner.
- Nobody is offered a time in their own night, from midnight to 6. So hours after midnight in Nepal are only there for people far away. In person, the clock of the owner counts.
- They see free and busy, never why. What is in the calendar only leaves the Google account when the owner is signed in.
- With the address in the invitation they can look at the meeting and cancel it. It holds 160 random bits.

What the owner can do in the panel:

- See everything in one calendar: classes, duties, meetings, requests, and all calendars that are ticked in Google Calendar.
- Enter a class with its group, block and room for a whole semester, leave out a single one, or enter an exam duty. These times are then busy for visitors.
- Make a meeting, move it, or cancel it, with a message. Google tells everybody.

The same time every week, for teams (`/meet/?for=project-supervision&every=week`):

- It is there once the owner has set the last day of the semester, and only for kinds of meetings that allow it.
- A time is offered when it is free in at least three weeks and in 70% of the weeks that are left. The other weeks are left out, and the team sees their dates before it asks.
- It always waits for the owner's yes, and keeps its time until then. In Google it is one entry that repeats.
- Both sides can cancel one week or all of them, and the owner can move one week or all of them. When it ends or moves after it has begun, the meetings that are over stay in the calendar.

How it works:

- `src/slots.js` works out the free times from the hours set in the panel, the calendar, and a gap around everything else. Summer time is followed.
- The script looks at the calendar once more, under a lock, before it makes an event. So two people cannot get the same time.
- One address can book eight times a day, everybody together thirty times, and three meetings can be ahead for one email address. Links are not accepted in the topic, because Google sends it to the addresses that were entered.

## The assistant

`POST /ask` answers questions about the site with a language model on Workers AI (`src/ask.js`).

- The model gets the whole text of the site with every question, from `/llms.txt`, which the build writes from `content.json`. It is about 6,000 tokens, so nothing has to be searched for and no part can be missed. A change made in the panel is known here a few minutes after it is published.
- It is told to say so when the site does not have the answer. The page turns only those addresses into links that are in the content of the site.
- Of four free models tried in December 2026, Gemma 4 26B did best. In 24 questions it made one mistake, with the length of a job, which is why the text now adds up the time at one place. GLM 4.7 Flash got the same 24 and wrote a poem on request, showed its rules, and claimed a skill that is not on the site. gpt-oss-20b gave no answer to one of eight questions. Mistral Small did not accept the settings used here, so it was not judged.
- It can still be wrong, and the window says so.
- One address can ask 12 questions in ten minutes and 40 a day. Workers AI gives 10,000 units a day for free, enough for roughly 150 questions, and then stops until the next day. The page then searches its own text with `../src/lib/cvAssistant`.
- Questions and answers are not stored.

`npm test` runs without the model, because Workers AI has no local version and needs an account. `../test/assistant.test.mjs` tests everything around it.

## The panel as an app

Each device signs in once with the password and then keeps a random word, of which the server stores only a hash. A device can be signed out from another one, and a new password signs out all of them.

Notifications go through the push service of the browser and are encrypted for the one device (`src/push.js`, after RFC 8291 and RFC 8292). The server makes its own keys for this. While a device wants notifications, the server looks at the calendar every quarter of an hour, tells when somebody has declined, and reminds before meetings and classes. Without a connection, the app shows the calendar as it was last seen.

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
npm test          # 41 tests. The real server runs with a pretend Google, GitHub and phone, so nothing is sent anywhere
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
