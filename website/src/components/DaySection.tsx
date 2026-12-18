import { DAY_BLOCKS, type DayBlock } from '../content';
import { JellyDoodle } from './JellyDoodle';
import { Reveal } from './Reveal';

function DayArticle({ block, position }: { block: DayBlock; position: number }) {
  const headingId = `day-${block.id}-title`;
  return (
    <article
      className={`day-block day-block--${block.id}${block.visual === 'right' ? ' day-block--flip' : ''}`}
      aria-labelledby={headingId}
    >
      <div className="container day-grid">
        <Reveal className="day-visual" y={34} amount={0.2}>
          <div className="day-time-wrap">
            <span className="day-time" aria-hidden="true">
              {block.time}
            </span>
            <span className="day-blob-accent" aria-hidden="true" />
            <JellyDoodle
              kind={block.kind}
              className="day-doodle"
              label={`Jeq as a ${block.kind}, a glossy jelly character with googly eyes`}
            />
          </div>
        </Reveal>

        <Reveal className="day-copy" delay={0.08} amount={0.2}>
          <p className="day-say">
            <span className="day-say-label">
              <span className="day-step" aria-hidden="true">
                0{position + 1}
              </span>
              {block.time} · You say
            </span>
            <span className="day-bubble">{block.user}</span>
          </p>
          <h3 id={headingId} className="day-title">
            {block.title}
          </h3>
          <p className="day-body">{block.body}</p>
          <p className="day-get">
            <span>You get</span>
            {block.get}
          </p>
        </Reveal>
      </div>
    </article>
  );
}

export function DaySection() {
  return (
    <section id="day" className="day" aria-labelledby="day-title">
      <div className="day-intro">
        <div className="container day-intro-grid">
          <Reveal>
            <p className="eyebrow eyebrow--dark">
              <span className="eyebrow-dot" aria-hidden="true" />
              What he does
            </p>
            <h2 id="day-title" className="section-title">
              He changes with your day.
            </h2>
          </Reveal>
          <Reveal className="day-intro-copy" delay={0.08}>
            <p>
              Imagine a small bakery, two ovens and one very full Tuesday. Jeq does not need a new app
              for every problem — he changes hats.
            </p>
            <p className="day-intro-tag">
              <span className="tuesday-pin" aria-hidden="true" />
              One Tuesday · four hats · zero new tabs
            </p>
          </Reveal>
        </div>
      </div>

      {DAY_BLOCKS.map((block, index) => (
        <DayArticle key={block.id} block={block} position={index} />
      ))}
    </section>
  );
}
