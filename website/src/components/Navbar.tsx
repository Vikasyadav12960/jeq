import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MAILTO } from '../content';
import { ArrowIcon, CloseIcon, MenuIcon } from './Icons';

const NAV_LINKS = [
  { id: 'who', label: 'Who he can be' },
  { id: 'day', label: 'What he does' },
  { id: 'team', label: 'How he splits' },
  { id: 'questions', label: 'Questions' },
];

const WATCHED = ['top', 'who', 'day', 'team', 'boss', 'questions', 'get'];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);

  const close = useCallback(() => setOpen(false), []);

  // Highlight the nav link for whichever section owns the middle of the viewport.
  useEffect(() => {
    const sections = WATCHED.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.id;
          setActive(NAV_LINKS.some((link) => link.id === id) ? id : '');
        }
      },
      { rootMargin: '-42% 0px -52% 0px', threshold: 0 },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  // Close on outside press, Escape, or when the viewport grows past the mobile breakpoint.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const desktop = window.matchMedia('(min-width: 901px)');
    const onBreakpoint = () => {
      if (desktop.matches) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', onBreakpoint);
    const focusTimer = window.setTimeout(() => firstLinkRef.current?.focus(), 40);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', onBreakpoint);
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  return (
    <header className="site-header" data-open={open ? 'true' : 'false'}>
      <div className="nav-wrap" ref={wrapRef}>
        <nav className="nav-shell" aria-label="Main">
          <a className="brand" href="#top" onClick={close} aria-label="Jeq — back to the top">
            <span className="brand-dot" aria-hidden="true" />
            <span>Jeq</span>
          </a>

          <ul className="nav-links">
            {NAV_LINKS.map((link) => (
              <li key={link.id}>
                <a
                  className={`nav-link${active === link.id ? ' is-active' : ''}`}
                  href={`#${link.id}`}
                  aria-current={active === link.id ? 'location' : undefined}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="nav-actions">
            <a className="btn btn-ink nav-cta" href={MAILTO}>
              Get Jeq
              <ArrowIcon size={17} />
            </a>
            <button
              ref={toggleRef}
              type="button"
              className="nav-toggle"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </nav>

        <AnimatePresence>
          {open && (
            <motion.div
              id="mobile-menu"
              className="mobile-menu"
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              <nav aria-label="Mobile">
                {NAV_LINKS.map((link, index) => (
                  <a
                    key={link.id}
                    ref={index === 0 ? firstLinkRef : undefined}
                    className={`mobile-link${active === link.id ? ' is-active' : ''}`}
                    href={`#${link.id}`}
                    aria-current={active === link.id ? 'location' : undefined}
                    onClick={close}
                  >
                    <span>{link.label}</span>
                    <ArrowIcon size={19} />
                  </a>
                ))}
              </nav>
              <p className="mobile-menu-note">
                <span className="status-dot" aria-hidden="true" />
                In active development · Windows 11 first
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
