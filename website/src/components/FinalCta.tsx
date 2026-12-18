import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AUTHOR, EMAIL, normalizeRole, type Role } from '../content';
import { ArrowIcon, CheckIcon, CopyIcon } from './Icons';
import { JellyDoodle } from './JellyDoodle';
import { Reveal } from './Reveal';

interface FinalCtaProps {
  suggestedRole: string;
  palette: Role;
}

function buildMailto(role: string) {
  const body = [
    `Hi ${AUTHOR.split(' ')[0]},`,
    '',
    `Mine should be a ${role}.`,
    '',
    'Please add me to the early list for Jeq on Windows 11.',
    '',
  ].join('\r\n');
  return `mailto:${EMAIL}?subject=${encodeURIComponent('Get Jeq')}&body=${encodeURIComponent(body)}`;
}

export function FinalCta({ suggestedRole, palette }: FinalCtaProps) {
  const [draft, setDraft] = useState(suggestedRole);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const timer = useRef<number | null>(null);

  useEffect(() => {
    setDraft(suggestedRole);
  }, [suggestedRole]);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const cleanRole = normalizeRole(draft) || 'writer';
  const href = buildMailto(cleanRole);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDraft(cleanRole);
    window.location.href = href;
  };

  const copyEmail = async () => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(EMAIL);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const helper = document.createElement('textarea');
        helper.value = EMAIL;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.top = '0';
        helper.style.left = '-9999px';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        ok = document.execCommand('copy');
        document.body.removeChild(helper);
      } catch {
        ok = false;
      }
    }

    if (timer.current) window.clearTimeout(timer.current);
    if (ok) {
      setCopied(true);
      setCopyError('');
      timer.current = window.setTimeout(() => setCopied(false), 2400);
    } else {
      setCopied(false);
      setCopyError(`Couldn’t copy automatically. The address is ${EMAIL}.`);
    }
  };

  return (
    <section id="get" className="get" aria-labelledby="get-title">
      <div className="get-grain" aria-hidden="true" />
      <div className="container get-inner">
        <Reveal className="get-head">
          <p className="eyebrow eyebrow--dark">
            <span className="eyebrow-dot" aria-hidden="true" />
            Early access
          </p>
          <h2 id="get-title" className="section-title get-title">
            Take him home.
          </h2>
          <p className="get-lede">
            Tell us who your Jeq should be. We will write back when the Windows 11 installer is ready
            for early testers.
          </p>
        </Reveal>

        <Reveal className="get-visual" delay={0.06} y={20}>
          <span className="get-jelly-word" aria-hidden="true">
            Jeq
          </span>
          <JellyDoodle kind={palette.key} className="get-doodle" label={`Jeq as a ${palette.word}`} />
          <span className="get-spark get-spark--a" aria-hidden="true" />
          <span className="get-spark get-spark--b" aria-hidden="true" />
        </Reveal>

        <Reveal className="get-cta" delay={0.1}>
          <form className="cta-bar" onSubmit={onSubmit} noValidate>
            <label className="cta-label" htmlFor="take-role">
              Mine should be a
            </label>
            <input
              id="take-role"
              className="cta-input"
              name="role"
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={() => setDraft(cleanRole)}
              placeholder="writer"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={16}
              enterKeyHint="send"
            />
            <a className="btn btn-ink cta-submit" href={href}>
              Get Jeq
              <ArrowIcon size={18} />
            </a>
          </form>

          <div className="get-secondary">
            <p>
              Opens your email app at <strong>{EMAIL}</strong>.
            </p>
            <button type="button" className="copy-btn" onClick={copyEmail}>
              {copied ? <CheckIcon size={17} /> : <CopyIcon size={17} />}
              {copied ? 'Copied!' : 'Copy email'}
            </button>
            <span className="sr-only" role="status" aria-live="polite">
              {copied ? 'Email address copied to clipboard.' : ''}
            </span>
          </div>
          {copyError && (
            <p className="get-copy-error" role="alert">
              {copyError}
            </p>
          )}

          <p className="get-note">
            <span className="get-note-mark" aria-hidden="true">
              i
            </span>
            Jeq is still in development. There is no installer to download yet — the Windows 11 build
            is in progress, and the early list is how you get in first.
          </p>
        </Reveal>

        <Reveal className="get-status" delay={0.12}>
          <div className="status-col">
            <span className="status-col-label">Platform</span>
            <strong>Windows 11</strong>
            <span>Desktop app · Tauri + local engine</span>
          </div>
          <div className="status-col">
            <span className="status-col-label">Installer</span>
            <strong className="status-pill status-pill--soon">
              <span className="status-dot" aria-hidden="true" />
              In development
            </strong>
            <span>No download available yet</span>
          </div>
          <div className="status-col">
            <span className="status-col-label">Build progress</span>
            <strong>M0 done</strong>
            <span>Engine foundation and desktop shell are in place</span>
          </div>
          <div className="status-col">
            <span className="status-col-label">Early list</span>
            <strong className="status-pill status-pill--open">Open by email</strong>
            <span>Tell us who he should be</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
