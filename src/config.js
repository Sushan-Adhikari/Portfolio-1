// Where the site's own server is (see worker/README.md). Both values are public.
// As long as they are empty, only GoatCounter counts visits and the contact form sends its mail from the page.
import settings from './server.json' with { type: 'json' }

const env = import.meta.env ?? {}

export const SERVER = (env.VITE_SERVER ?? settings.server).replace(/\/$/, '')
export const TURNSTILE_SITE_KEY = env.VITE_TURNSTILE_SITE_KEY ?? settings.turnstileSiteKey
