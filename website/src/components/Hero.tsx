import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AUTHOR, normalizeRole, type Role } from '../content';
import type { ActiveRole } from '../types';
import { SwapIcon } from './Icons';
import { JellyStage } from './JellyStage';

interface HeroProps {
  activeRole: ActiveRole;
  palette: Role;
  onCycle: () => void;
  onApplyCustom: (raw: string) => boolean;
}

function wordSizeClass(word: string) {
  if (word.length > 12) return 'is-xl';
  if (word.length > 9) return 'is-long';
  if (word.length > 6) return 'is-mid';
  return 'is-short';
}

export function Hero({ activeRole, palette, onCycle, onApplyCustom }: HeroProps) {
  const [draft, setDraft] = useState(activeRole.word);

  useEffect(() => {
    setDraft(activeRole.word);
  }, [activeRole.word, activeRole.index, activeRole.custom]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = normalizeRole(draft);
    if (!typed) {
      setDraft(activeRole.word);
      return;
    }
    if (typed === activeRole.word) {
      onCycle();
      return;
    }
    const applied = onApplyCustom(typed);
    setDraft(applied ? typed : activeRole.word);
  };

  const word = activeRole.label;
  const roleKey = `${palette.key}-${activeRole.word}-${activeRole.index}`;
  const heroStyle = {
    '--hero-accent': palette.color,
    '--hero-accent-soft': palette.colorLight,
    '--hero-word-color': palette.wordColor,
  } as CSSProperties;

  return (
    <section id="top" className="hero" style={heroStyle} aria-labelledby="hero-title">
      <div className="hero-role-glow" aria-hidden="true" />
      <div className="hero-grain" aria-hidden="true" />

      <div className="container hero-inner">
        <h1 id="hero-title" className="hero-title">
          <span className="hero-title-line">What do you want</span>
          <span className="hero-title-line">
            your{' '}
            <span className="hero-title-accent">
              agent
              <svg
                className="hero-squiggle"
                viewBox="0 0 200 24"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M7 15 C 38 5, 70 21, 103 12 S 168 5, 193 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
              </svg>
            </span>{' '}
            to be?
          </span>
        </h1>

        <p className="hero-sub">
          Jeq is <strong>one AI agent</strong> that turns into whoever you need. For a big job, he splits
          into a whole team.
        </p>

        <div className="hero-stage">
          <div className="hero-word" aria-hidden="true">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={roleKey}
                className={wordSizeClass(word)}
                initial={{ opacity: 0, y: 26, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -22, scale: 0.96 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
                {word}
              </motion.span>
            </AnimatePresence>
          </div>

          <div className="hero-character">
            <JellyStage
              color={palette.color}
              colorDark={palette.colorDark}
              colorLight={palette.colorLight}
              roleKey={roleKey}
              roleLabel={activeRole.word}
            />
          </div>

          <div className="hero-decor" aria-hidden="true">
            <svg className="spark spark-a" viewBox="0 0 40 40">
              <path d="M20 2 C22 14 26 18 38 20 C26 22 22 26 20 38 C18 26 14 22 2 20 C14 18 18 14 20 2Z" />
            </svg>
            <svg className="spark spark-b" viewBox="0 0 40 40">
              <path d="M20 2 C22 14 26 18 38 20 C26 22 22 26 20 38 C18 26 14 22 2 20 C14 18 18 14 20 2Z" />
            </svg>
            <svg className="spark spark-c" viewBox="0 0 40 40">
              <path d="M20 2 C22 14 26 18 38 20 C26 22 22 26 20 38 C18 26 14 22 2 20 C14 18 18 14 20 2Z" />
            </svg>
            <span className="decor-dot decor-dot-a" />
            <span className="decor-dot decor-dot-b" />
            <span className="decor-ring" />
          </div>
        </div>

        <p className="hero-caption">Pull hard and a piece comes off.</p>

        <form className="make-bar" onSubmit={onSubmit} noValidate>
          <label className="make-label" htmlFor="hero-role">
            Make him a
          </label>
          <input
            id="hero-role"
            className="make-input"
            name="role"
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={activeRole.word}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={16}
            enterKeyHint="done"
            aria-describedby="make-hint"
          />
          <span id="make-hint" className="sr-only">
            Type any role and press Enter, or press Swap to cycle through Writer, Designer, Researcher,
            Assistant and Coach.
          </span>
          <button type="submit" className="btn btn-cream make-swap" aria-label="Swap role">
            Swap
            <SwapIcon size={19} />
          </button>
        </form>

        <div className="hero-foot">
          <p className="hero-credit">
            Design by <strong>{AUTHOR}</strong>
          </p>
          <p className="hero-status">
            <span className="status-dot" aria-hidden="true" />
            In active development · Windows 11 first
          </p>
        </div>
      </div>
    </section>
  );
}
