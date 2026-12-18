import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { TRUST_CARDS } from '../content';
import { ArrowIcon, CheckIcon, PauseIcon, SendIcon, TrustIcon } from './Icons';
import { JellyFallback } from './JellyFallback';
import { Reveal } from './Reveal';

type ApprovalStatus = 'idle' | 'sent' | 'held';

const STATUS_COPY: Record<ApprovalStatus, string> = {
  idle: 'Waiting for your OK',
  sent: 'Sent to 214 people — with your OK',
  held: 'Paused — nothing was sent',
};

const AVATAR = {
  color: '#ff6a5c',
  colorDark: '#b83733',
  colorLight: '#ffb39b',
};

export function BossSection() {
  const [status, setStatus] = useState<ApprovalStatus>('idle');

  return (
    <section id="boss" className="boss" aria-labelledby="boss-title">
      <div className="boss-glow boss-glow--a" aria-hidden="true" />
      <div className="boss-glow boss-glow--b" aria-hidden="true" />
      <div className="boss-grain" aria-hidden="true" />

      <div className="container boss-grid">
        <Reveal className="boss-copy">
          <p className="eyebrow eyebrow--light">
            <span className="eyebrow-dot" aria-hidden="true" />
            The rules
          </p>
          <h2 id="boss-title" className="section-title">
            You stay the boss.
          </h2>
          <p className="boss-lede">
            Jeq can plan, draft and build. But anything that sends, spends or deletes waits for your
            yes. Try it yourself.
          </p>

          <ul className="trust-list">
            {TRUST_CARDS.map((card) => (
              <li key={card.id} className="trust-card">
                <span className={`trust-icon trust-icon--${card.id}`} aria-hidden="true">
                  <TrustIcon kind={card.id as 'work' | 'own' | 'forget'} size={23} />
                </span>
                <div>
                  <h3>{card.title}</h3>
                  <p>{card.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal className="boss-demo" delay={0.1} y={34} amount={0.15}>
          <div className="approval-card" data-status={status}>
            <div className="approval-head">
              <div className="approval-id">
                <span className="approval-avatar" aria-hidden="true">
                  <JellyFallback
                    color={AVATAR.color}
                    colorDark={AVATAR.colorDark}
                    colorLight={AVATAR.colorLight}
                  />
                </span>
                <span className="approval-id-text">
                  <strong>Jeq</strong>
                  <span>Bakery launch</span>
                </span>
              </div>
              <span className={`approval-status approval-status--${status}`} role="status" aria-live="polite">
                <span className="approval-status-dot" aria-hidden="true" />
                {STATUS_COPY[status]}
              </span>
            </div>

            <div className="approval-thread">
              <div className="approval-msg">
                <span className="approval-msg-label">Jeq asks</span>
                <p>
                  Done! Your bakery is open online. The newsletter is ready for 214 people. Shall I
                  send it?
                </p>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {status === 'sent' && (
                  <motion.div
                    key="sent"
                    className="approval-reply approval-reply--sent"
                    initial={{ opacity: 0, y: 12, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <span className="approval-reply-icon" aria-hidden="true">
                      <CheckIcon size={17} />
                    </span>
                    <p>
                      <strong>Sent to all 214.</strong> I will flag any bounce, and I will not touch
                      anything else until you ask.
                    </p>
                  </motion.div>
                )}
                {status === 'held' && (
                  <motion.div
                    key="held"
                    className="approval-reply approval-reply--held"
                    initial={{ opacity: 0, y: 12, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <span className="approval-reply-icon" aria-hidden="true">
                      <PauseIcon size={17} />
                    </span>
                    <p>
                      <strong>Held — nothing went out.</strong> The draft is saved. Tell me when, or
                      ask me to change the subject line first.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="approval-actions">
              {status === 'idle' ? (
                <>
                  <button type="button" className="btn btn-mint" onClick={() => setStatus('sent')}>
                    <SendIcon size={18} />
                    Yes, send it
                  </button>
                  <button type="button" className="btn btn-outline" onClick={() => setStatus('held')}>
                    Not yet
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-outline approval-reset" onClick={() => setStatus('idle')}>
                  <ArrowIcon size={17} className="icon-back" />
                  Ask me again
                </button>
              )}
            </div>

            <p className="approval-note">Demo only — no email leaves your browser.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
