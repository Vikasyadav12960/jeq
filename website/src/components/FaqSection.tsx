import { useState } from 'react';
import { AUTHOR, EMAIL, FAQS } from '../content';
import { MinusIcon, PlusIcon } from './Icons';
import { JellyDoodle } from './JellyDoodle';
import { Reveal } from './Reveal';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="questions" className="faq" aria-labelledby="faq-title">
      <div className="faq-grain" aria-hidden="true" />
      <div className="container faq-grid">
        <Reveal className="faq-aside">
          <p className="eyebrow eyebrow--dark">
            <span className="eyebrow-dot" aria-hidden="true" />
            Questions
          </p>
          <h2 id="faq-title" className="section-title faq-title">
            Fair questions.
          </h2>
          <p className="faq-lede">Straight answers, no fine print, no “revolutionary AI” talk.</p>

          <div className="faq-mascot" aria-hidden="true">
            <span className="faq-hmm">Hmm.</span>
            <JellyDoodle kind="researcher" className="faq-doodle" />
          </div>

          <p className="faq-ask">
            Still wondering something?{' '}
            <a href={`mailto:${EMAIL}?subject=Question%20about%20Jeq`}>Ask {AUTHOR.split(' ')[0]} directly</a>.
          </p>
        </Reveal>

        <Reveal className="faq-list-wrap" delay={0.08} amount={0.1}>
          <div className="faq-list">
            {FAQS.map((item, index) => {
              const open = openIndex === index;
              return (
                <div key={item.q} className={`faq-item${open ? ' is-open' : ''}`}>
                  <h3 className="faq-q">
                    <button
                      type="button"
                      id={`faq-btn-${index}`}
                      className="faq-trigger"
                      aria-expanded={open}
                      aria-controls={`faq-panel-${index}`}
                      onClick={() => setOpenIndex(open ? null : index)}
                    >
                      <span className="faq-question">{item.q}</span>
                      <span className="faq-icon" aria-hidden="true">
                        {open ? <MinusIcon size={21} /> : <PlusIcon size={21} />}
                      </span>
                    </button>
                  </h3>
                  <div
                    id={`faq-panel-${index}`}
                    className={`faq-panel${open ? ' is-open' : ''}`}
                    role="region"
                    aria-labelledby={`faq-btn-${index}`}
                    aria-hidden={!open}
                  >
                    <div className="faq-panel-inner">
                      <p>{item.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
