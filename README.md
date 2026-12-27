# Portfolio

The source of [sushanadhikari.com.np](https://www.sushanadhikari.com.np), my website. React, Vite and Tailwind, rendered to plain HTML when it is built, so it can be read without JavaScript.

"Ask about my work" answers questions with a language model that is given the text of this site and nothing else. The question goes to my server and to Workers AI at Cloudflare, and is not stored. When the model is not available, the page searches its own text instead. [`worker/README.md`](worker/README.md) says how it was tested and where it fails. The same text is at [`/llms.txt`](https://www.sushanadhikari.com.np/llms.txt) for other AI tools.

## Run it

```sh
npm install
npm run dev        # local server
npm test           # needs Node 22.13 or newer
npm run lint
npm run build      # writes dist/
npm run preview    # serves dist/
```

## Change it

| | |
|---|---|
| Texts, projects, papers, links | `src/data/content.json`, or the panel at `/stats/#edit`. `src/data/schema.js` says what may be in it |
| CV | `public/Sushan_Adhikari_CV.pdf` |
| "Open to work" label | `hero.availability` in `content.json` |
| A new icon | use it in the code, run `npm run fa:subset`, commit `public/fa/` |
| Address of the server | `src/server.json` |

## Visits and messages

Two counters run side by side, both without cookies: [GoatCounter](https://www.goatcounter.com), and a small server of my own in [`worker/`](worker). Every link has its own name, such as `project/cosmira/live-demo`, so it is clear which project was opened.

The server also takes the messages of the contact form, after Cloudflare Turnstile has checked that a person sent them. At `/meet/` people choose what they want to talk about and book a time that is free in my Google Calendar, online or in person, alone or as a team. The panel at `/stats/` needs a password, and can be installed as an app with notifications. It shows my whole calendar with classes, duties and meetings, the visits on a map, the clicks for each project and the messages, and it can change the text of the site: a change there becomes a commit here, and goes online like any other. [`worker/README.md`](worker/README.md) explains how it works and how to put it online. While `src/server.json` is empty, GoatCounter counts alone and the form sends its mail from the page.

`npm run build` makes the browser bundle, then a server bundle that `scripts/prerender.mjs` uses once to write the HTML, and a page for wrong addresses. A push to `main` builds and publishes the site.
