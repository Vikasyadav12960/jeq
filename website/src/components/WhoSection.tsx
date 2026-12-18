import { useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ROLES, type RoleKey } from '../content';
import { JellyDoodle } from './JellyDoodle';
import { Reveal } from './Reveal';

interface WhoSectionProps {
  /** Which palette the hero is currently wearing. Also decides the card shown. */
  displayIndex: number;
  /** The active built-in role key, or null when a custom role is active. */
  activeKey: RoleKey | null;
  onSelect: (index: number) => void;
}

const MODEL_CHIPS = ['Ollama', 'LM Studio', 'OpenAI', 'Anthropic', 'Gemini', 'OpenAI-compatible'];

export function WhoSection({ displayIndex, activeKey, onSelect }: WhoSectionProps) {
  const role = ROLES[displayIndex];
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: number) => {
    let next = current;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % ROLES.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current - 1 + ROLES.length) % ROLES.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = ROLES.length - 1;
    else return;
    event.preventDefault();
    tabRefs.current[next]?.focus();
    onSelect(next);
  };

  const cardStyle = {
    '--role-color': role.color,
    '--role-dark': role.colorDark,
    '--role-light': role.colorLight,
    '--role-tint': role.tint,
    '--role-tint-strong': role.tintStrong,
    '--role-ink': role.ink,
  } as CSSProperties;

  return (
    <section id="who" className="who section-pad" aria-labelledby="who-title">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Who he can be
          </p>
          <h2 id="who-title" className="section-title">
            One agent instead of sixteen.
          </h2>
          <p className="section-lede">
            Pick a hat. Underneath it is the same Jeq — same memory, same rules, same you.
          </p>
        </Reveal>

        <Reveal delay={0.06}>
          <div className="role-tabs" role="group" aria-label="Pick who Jeq should be">
            {ROLES.map((item, index) => {
              const pressed = activeKey === item.key;
              return (
                <button
                  key={item.key}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  className={`role-chip${pressed ? ' is-active' : ''}`}
                  aria-pressed={pressed}
                  onClick={() => onSelect(index)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                >
                  <span className="role-chip-dot" style={{ background: item.color }} aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </Reveal>

        <Reveal delay={0.1} amount={0.12}>
          <div className="role-card-shell" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.article
                key={role.key}
                className="role-card"
                style={cardStyle}
                initial={{ opacity: 0, y: 16, scale: 0.992 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.992 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                aria-labelledby={`role-title-${role.key}`}
              >
                <div className="role-visual">
                  <span className="role-watermark" aria-hidden="true">
                    {role.label}
                  </span>
                  <span className="role-visual-glow" aria-hidden="true" />
                  <JellyDoodle kind={role.key} className="role-doodle" label={`Jeq dressed as a ${role.word}`} />
                </div>

                <div className="role-copy">
                  <p className="role-kicker">{role.kicker}</p>
                  <h3 id={`role-title-${role.key}`} className="role-title">
                    {role.title}
                  </h3>
                  <p className="role-desc">{role.description}</p>

                  <ul className="role-tags" aria-label={`${role.label} strengths`}>
                    {role.tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>

                  <p className="role-note">
                    <span className="role-note-mark" aria-hidden="true" />
                    One memory. One set of rules. A new hat whenever the job changes.
                  </p>
                </div>
              </motion.article>
            </AnimatePresence>
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="model-strip">
            <div className="model-strip-copy">
              <h3>He borrows the brain you already trust.</h3>
              <p>
                No model is bundled in. Run Ollama or LM Studio on your own PC, or connect your own
                OpenAI, Anthropic, Gemini or OpenAI-compatible key.
              </p>
            </div>
            <ul className="model-chips" aria-label="Models Jeq can connect to">
              {MODEL_CHIPS.map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
