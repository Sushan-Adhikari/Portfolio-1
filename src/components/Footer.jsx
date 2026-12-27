export default function Footer({ links = [], moreLinks = [], social = [], email }) {
  const year = new Date().getFullYear()

  const footerSocial = social.filter((item) => ['LinkedIn', 'GitHub', 'Twitter', 'Medium'].includes(item.label))

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-content">
          <div className="footer-left">
            <div className="footer-logo">
              <img
                src="/img/sushan-logo-64.webp"
                alt="Sushan Adhikari Logo"
                className="logo-img"
                width="40"
                height="40"
                loading="lazy"
                decoding="async"
              />
              <span className="logo-text">Sushan Adhikari</span>
            </div>
            <p className="footer-description">
              Computer Engineering graduate working on low-resource NLP, retrieval-augmented generation and the evaluation
              of language models.
            </p>
            <a href="/Sushan_Adhikari_CV.pdf" download="Sushan_Adhikari_CV.pdf" className="footer-cv-link">
              <i className="fas fa-download"></i>
              <span>Download CV</span>
            </a>
            <div className="footer-social">
              {footerSocial.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.label}
                  className="social-link"
                >
                  <i className={item.iconClass}></i>
                </a>
              ))}
            </div>
          </div>

          <div className="footer-links">
            <div className="footer-section">
              <h4>Quick Links</h4>
              <ul>
                {links.map((link) => (
                  <li key={link.id}>
                    <a href={`#${link.id}`}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="footer-section">
              <h4>More</h4>
              <ul>
                {moreLinks.map((link) => (
                  <li key={link.id}>
                    <a href={`#${link.id}`}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="footer-section">
              <h4>Contact Info</h4>
              <ul>
                <li>
                  <i className="fas fa-envelope"></i>{' '}
                  <a href={`mailto:${email}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                    {email}
                  </a>
                </li>
                <li>
                  <i className="fas fa-phone"></i>{' '}
                  <a href="tel:+9779810538507" style={{ color: 'inherit', textDecoration: 'none' }}>
                    +977 9810538507
                  </a>
                </li>
                <li>
                  <i className="fas fa-map-marker-alt"></i> Dhulikhel, Nepal
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <p>
            © <span suppressHydrationWarning>{year}</span> Sushan Adhikari. Crafted with{' '}
            <span className="heart">❤️</span> and focus.
          </p>
          <p className="footer-note">
            Visits are counted without cookies: the links used, the browser, and roughly which city. Your network address is not
            kept.
          </p>
        </div>
      </div>
    </footer>
  )
}
