import { AUTHOR, EMAIL, MAILTO, PHONE, SOCIALS } from '../content';
import { SocialIcon } from './Icons';

const FOOTER_LINKS = [
  { href: '#top', label: 'Back to top' },
  { href: '#who', label: 'Who he can be' },
  { href: '#day', label: 'What he does' },
  { href: '#team', label: 'How he splits' },
  { href: '#questions', label: 'Questions' },
];

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-top">
          <a className="footer-brand" href="#top" aria-label="Jeq — back to the top">
            <span className="brand-dot" aria-hidden="true" />
            <span>Jeq</span>
          </a>
          <nav className="footer-nav" aria-label="Footer">
            {FOOTER_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
            <a href={MAILTO} className="footer-get">
              Get Jeq
            </a>
          </nav>
        </div>

        <div className="footer-contact">
          <div className="footer-contact-item">
            <span className="footer-label">Email</span>
            <a className="footer-contact-link" href={MAILTO}>
              {EMAIL}
            </a>
          </div>
          <div className="footer-contact-item">
            <span className="footer-label">Phone</span>
            <a className="footer-contact-link" href={`tel:${PHONE}`}>
              {PHONE}
            </a>
          </div>
          <div className="footer-contact-item">
            <span className="footer-label">Follow</span>
            <div className="footer-social">
              {SOCIALS.map((social) => (
                <a
                  key={social.id}
                  className="footer-social-link"
                  href={social.href}
                  target="_blank"
                  rel="me noopener noreferrer"
                  aria-label={`${social.label}: ${social.handle}`}
                >
                  <SocialIcon kind={social.id} size={16} />
                  <span>{social.label}</span>
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <p className="footer-copy">© 2026 {AUTHOR}. All rights reserved.</p>
          <p className="footer-note">
            Jeq is an original project by {AUTHOR}, in active development for Windows 11. Not
            affiliated with any other product.
          </p>
        </div>
      </div>
    </footer>
  );
}
