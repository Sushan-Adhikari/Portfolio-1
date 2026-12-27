// The text of the site is in content.json. Edit it there, or in the panel at /stats/#edit.
// schema.js says what may be in it.
//
// Rules for the content:
// - AlgoRAG: keep to its summary and the neutral diagram, with no GitHub link and no version 2 title,
//   results or figures, until Sushan confirms that grading has finished.
// - Each paper may carry one `figure`: `src` is the path without its "-<width>.webp" suffix,
//   `widths` are the sizes in public/img/research, and `href` is the paper.
import saved from './content.json' with { type: 'json' }

/** The panel shows unpublished changes in a frame with ?preview. They only exist in that browser tab. */
function draft() {
  if (typeof window === 'undefined' || !new URLSearchParams(window.location.search).has('preview')) return null
  try {
    return JSON.parse(window.sessionStorage.getItem('draft'))
  } catch {
    return null
  }
}
const unpublished = draft()
export const isPreview = Boolean(unpublished)
const content = unpublished ?? saved

export const heroData = content.hero
export const aboutData = content.about
export const researchData = content.research
export const experienceData = content.experience // `type` separates jobs from degrees, on the page and in the CV assistant
export const projectData = content.project
export const startupData = content.startup
export const achievementData = content.achievement
export const leadershipData = content.leadership
export const certificationData = content.certification
export const testimonialData = content.testimonial
export const blogData = content.blog
export const contactData = content.contact

export const navLinks = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'research', label: 'Research' },
  { id: 'experience', label: 'Experience' },
  { id: 'portfolio', label: 'Projects' },
  { id: 'contact', label: 'Contact' },
]

// The Blog section, its menu links and its CV-assistant entries stay hidden until at
// least one post's `href` points at a real article instead of the Medium profile.
const MEDIUM_PROFILE = 'https://medium.com/@sushan.adhikari2060'

export const publishedPosts = blogData.items.filter((post) => {
  const href = (post.href || '').replace(/\/+$/, '')
  return href.startsWith('http') && href !== MEDIUM_PROFILE
})

// Sections that are not in the main menu but are listed in the phone menu and footer.
export const secondaryLinks = [
  { id: 'startups', label: 'Startup' },
  { id: 'achievements', label: 'Awards' },
  { id: 'leadership', label: 'Leadership' },
  { id: 'certifications', label: 'Skills' },
  { id: 'testimonials', label: 'Testimonials' },
  ...(publishedPosts.length ? [{ id: 'blogs', label: 'Blog' }] : []),
]
