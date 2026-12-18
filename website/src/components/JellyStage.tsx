import { Component, Suspense, lazy, useMemo, useState, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { JellyFallback } from './JellyFallback';

const JellyScene = lazy(() => import('../three/JellyScene'));

interface JellyStageProps {
  color: string;
  colorDark: string;
  colorLight: string;
  roleKey: string;
  roleLabel: string;
}

function detectWebGL() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    // A failed 3D chunk or lost context should never take the page down.
    console.warn('Jeq 3D scene fell back to the static jelly.', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Lazy 3D stage. Text paints first; the static jelly shows while the WebGL chunk loads,
 * and stays put when WebGL is missing or the visitor prefers reduced motion.
 */
export function JellyStage({ color, colorDark, colorLight, roleKey, roleLabel }: JellyStageProps) {
  const reducedMotion = usePrefersReducedMotion();
  const webgl = useMemo(detectWebGL, []);
  const [failed, setFailed] = useState(false);

  const fallback = <JellyFallback color={color} colorDark={colorDark} colorLight={colorLight} className="jelly-svg" />;
  const canUse3D = webgl && !reducedMotion && !failed;

  return (
    <div
      className="jelly-stage"
      role="img"
      aria-label={`Jeq, a glossy jelly character with googly eyes, currently shaped like a ${roleLabel}.`}
    >
      <div className="jelly-halo" aria-hidden="true" />
      {canUse3D ? (
        <SceneBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <JellyScene
              color={color}
              colorDark={colorDark}
              colorLight={colorLight}
              roleKey={roleKey}
              onFailure={() => setFailed(true)}
            />
          </Suspense>
        </SceneBoundary>
      ) : (
        fallback
      )}
    </div>
  );
}
