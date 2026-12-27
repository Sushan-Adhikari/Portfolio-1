import Footer from './components/Footer'
import Navbar from './components/Navbar'
import Assistant from './components/Assistant'
import { useBackToTop } from './hooks/useBackToTop'
import {
  aboutData,
  achievementData,
  certificationData,
  contactData,
  experienceData,
  heroData,
  leadershipData,
  navLinks,
  projectData,
  publishedPosts,
  researchData,
  secondaryLinks,
  startupData,
  testimonialData,
} from './data/siteData'
import AboutSection from './sections/AboutSection'
import AchievementsSection, { LeadershipSection } from './sections/AchievementsSection'
import BlogSection from './sections/BlogSection'
import CertificationsSection from './sections/CertificationsSection'
import ContactSection from './sections/ContactSection'
import ExperienceSection from './sections/ExperienceSection'
import Hero from './sections/Hero'
import PortfolioSection from './sections/PortfolioSection'
import ResearchSection from './sections/ResearchSection'
import StartupsSection from './sections/StartupsSection'
import TestimonialsSection from './sections/TestimonialsSection'

const emails = contactData.methods.map((method) => method.value).filter((value) => /^\S+@\S+$/.test(value))

function App() {
  const showBackToTop = useBackToTop(300)

  return (
    <div className="main-content">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <Navbar links={navLinks} moreLinks={secondaryLinks} social={heroData.socials} />

      <main className="main-wrapper" id="main-content" tabIndex={-1}>
        <Hero data={heroData} />
        <AboutSection data={aboutData} />
        <ResearchSection data={researchData} />
        <ExperienceSection data={experienceData} />
        <PortfolioSection data={projectData} />
        <StartupsSection data={startupData} />
        <AchievementsSection data={achievementData} />
        <LeadershipSection data={leadershipData} />
        <CertificationsSection data={certificationData} skills={aboutData.skills} />
        <TestimonialsSection data={testimonialData} />
        <BlogSection posts={publishedPosts} />
        <ContactSection data={contactData} />
      </main>

      <Footer links={navLinks} moreLinks={secondaryLinks} social={contactData.social} emails={emails} />
      <Assistant aside={!showBackToTop} />

      <button
        className={`back-to-top${showBackToTop ? ' show visible' : ''}`}
        aria-label="Back to top"
        id="backToTop"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      >
        <i className="fas fa-chevron-up"></i>
      </button>
    </div>
  )
}

export default App
