# Portfolio

The source of [sushanadhikari.com.np](https://www.sushanadhikari.com.np), my website. React, Vite and Tailwind, rendered to plain HTML when it is built, so it can be read without JavaScript.

The CV assistant answers questions from the text of the site. It is a small search over `src/data/siteData.js`, not a language model, and sends nothing anywhere.

## Run it

```sh
npm install
npm run dev        # local server
npm test           # tests of the CV assistant
npm run lint
npm run build      # writes dist/
npm run preview    # serves dist/
```

## Change it

| | |
|---|---|
| Texts, projects, papers, links | `src/data/siteData.js` |
| CV | `public/Sushan_Adhikari_CV.pdf` |
| "Open to work" label | `heroData.availability` in `siteData.js` |
| A new icon | use it in the code, run `npm run fa:subset`, commit `public/fa/` |
| Visitor counter | `VITE_GOATCOUNTER_URL`, empty turns it off. It uses no cookies |

`npm run build` makes the browser bundle, then a server bundle that `scripts/prerender.mjs` uses once to write the HTML, and a page for wrong addresses. A push to `main` builds and publishes the site.
