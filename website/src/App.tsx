import { useCallback, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { ROLES, normalizeRole } from './content';
import type { ActiveRole } from './types';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { WhoSection } from './components/WhoSection';
import { DaySection } from './components/DaySection';
import { SplitSection } from './components/SplitSection';
import { BossSection } from './components/BossSection';
import { FaqSection } from './components/FaqSection';
import { FinalCta } from './components/FinalCta';
import { Footer } from './components/Footer';

const FIRST = ROLES[0];

export default function App() {
  const [activeRole, setActiveRole] = useState<ActiveRole>({
    index: 0,
    label: FIRST.label,
    word: FIRST.word,
    custom: false,
  });

  const selectRole = useCallback((index: number) => {
    const role = ROLES[index];
    setActiveRole({ index, label: role.label, word: role.word, custom: false });
  }, []);

  const cycleRole = useCallback(() => {
    setActiveRole((previous) => {
      const index = (previous.index + 1) % ROLES.length;
      const role = ROLES[index];
      return { index, label: role.label, word: role.word, custom: false };
    });
  }, []);

  const applyCustom = useCallback(
    (raw: string) => {
      const cleaned = normalizeRole(raw);
      if (!cleaned) return false;

      const builtIn = ROLES.findIndex((role) => role.word === cleaned);
      if (builtIn >= 0) {
        selectRole(builtIn);
        return true;
      }

      setActiveRole((previous) => {
        let hash = 7;
        for (const char of cleaned) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
        const offset = (hash % (ROLES.length - 1)) + 1;
        const index = (previous.index + offset) % ROLES.length;
        const label = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
        return { index, label, word: cleaned, custom: true };
      });
      return true;
    },
    [selectRole],
  );

  const palette = ROLES[activeRole.index];
  const activeKey = activeRole.custom ? null : palette.key;

  return (
    <MotionConfig reducedMotion="user">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Hero activeRole={activeRole} palette={palette} onCycle={cycleRole} onApplyCustom={applyCustom} />
        <WhoSection displayIndex={activeRole.index} activeKey={activeKey} onSelect={selectRole} />
        <DaySection />
        <SplitSection />
        <BossSection />
        <FaqSection />
        <FinalCta suggestedRole={activeRole.word} palette={palette} />
      </main>
      <Footer />
    </MotionConfig>
  );
}
