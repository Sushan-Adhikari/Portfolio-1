// The tests use a fixed copy of the content, so that a change to the site's text never breaks them.
// content.test.mjs is the one that looks at the real text.
import { registerHooks } from 'node:module'

registerHooks({
  resolve: (name, context, next) => next(name.endsWith('/content.json') && !name.startsWith('file:') ? new URL('./content.sample.json', import.meta.url).href : name, context),
})
