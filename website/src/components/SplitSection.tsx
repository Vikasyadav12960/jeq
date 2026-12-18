import { useState } from 'react';
import { SPLIT_MASCOTS, SPLIT_STEPS } from '../content';
import { JellyDoodle } from './JellyDoodle';
import { JellyFallback } from './JellyFallback';
import { Reveal } from './Reveal';

const CORE = {
  color: '#2f8fe8',
  colorDark: '#0c4f9b',
  colorLight: '#9ed6ff',
};

export function SplitSection() {
  const [activeStep, setActiveStep] = useState(1);

  return (
    <section id="team" className="split" aria-labelledby="split-title">
      <div className="split-grain" aria-hidden="true" />
      <div className="container split-grid">
        <Reveal className="split-copy">
          <p className="eyebrow eyebrow--blue">
            <span className="eyebrow-dot" aria-hidden="true" />
            How he splits
          </p>
          <h2 id="split-title" className="section-title split-title">
            Too big for one?
            <br />
            <span className="split-title-em">He splits.</span>
          </h2>
          <p className="split-lede">
            Some jobs do not fit in one pair of hands. Jeq peels off a small team, points everyone at
            the same plan, and melts back into one answer.
          </p>

          <ol className="split-steps">
            {SPLIT_STEPS.map((step, index) => {
              const open = activeStep === index;
              return (
                <li key={step.title} className={`split-step-item${open ? ' is-active' : ''}`}>
                  <button
                    type="button"
                    className="split-step-btn"
                    aria-expanded={open}
                    aria-controls={`split-body-${index}`}
                    onClick={() => setActiveStep(index)}
                  >
                    <span className="split-step-num" aria-hidden="true">
                      0{index + 1}
                    </span>
                    <span className="split-step-title">{step.title}</span>
                  </button>
                  <div
                    id={`split-body-${index}`}
                    className={`split-step-panel${open ? ' is-open' : ''}`}
                    aria-hidden={!open}
                  >
                    <div className="split-step-panel-inner">
                      <p>{step.body}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <p className="split-foot">
            Need more hands? <strong>Researcher</strong>, <strong>Bug Hunter</strong> and{' '}
            <strong>Reviewer</strong> can join too.
          </p>
        </Reveal>

        <Reveal className="split-stage-wrap" delay={0.08} amount={0.12} y={34}>
          <div
            className="split-stage"
            data-step={activeStep}
            role="img"
            aria-label="Jeq, a big blue jelly blob, in the middle of four orbiting jelly teammates: Designer draws the pages, Writer writes the words, Coder builds the site, and Marketer spreads the word."
          >
            <svg className="split-orbits" viewBox="0 0 600 600" aria-hidden="true" focusable="false">
              <ellipse cx="300" cy="300" rx="248" ry="238" className="orbit orbit--outer" />
              <ellipse cx="300" cy="300" rx="186" ry="176" className="orbit orbit--inner" />
              <circle cx="300" cy="62" r="7" className="orbit-dot orbit-dot--a" />
              <circle cx="518" cy="356" r="5" className="orbit-dot orbit-dot--b" />
              <circle cx="102" cy="392" r="6" className="orbit-dot orbit-dot--c" />
            </svg>

            <span className="split-spark split-spark--a" aria-hidden="true" />
            <span className="split-spark split-spark--b" aria-hidden="true" />
            <span className="split-spark split-spark--c" aria-hidden="true" />
            <span className="split-dot split-dot--a" aria-hidden="true" />
            <span className="split-dot split-dot--b" aria-hidden="true" />

            <div className="split-core">
              <span className="split-core-pulse" aria-hidden="true" />
              <JellyFallback
                color={CORE.color}
                colorDark={CORE.colorDark}
                colorLight={CORE.colorLight}
                className="split-core-blob"
              />
            </div>

            {SPLIT_MASCOTS.map((mascot) => (
              <div key={mascot.key} className={`split-mascot split-mascot--${mascot.place}`}>
                <span className="mascot-bubble">
                  <JellyDoodle kind={mascot.key} className="mascot-doodle" />
                </span>
                <span className="mascot-label">
                  <strong>{mascot.label}</strong>
                  <span>{mascot.line}</span>
                </span>
              </div>
            ))}

            <span className="split-core-tag" aria-hidden="true">
              Jeq · team lead
            </span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
