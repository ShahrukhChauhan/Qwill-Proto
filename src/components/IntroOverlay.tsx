import React, { useEffect, useRef, useState } from 'react';
import { QWILL_BRAND, QWILL_PRODUCTS } from '../data/qwillCatalog';

interface IntroOverlayProps {
  visible: boolean;
  onComplete: () => void;
}

const BURST_ANGLES = [-126, -54, 18, 90, 162];

export const IntroOverlay: React.FC<IntroOverlayProps> = ({ visible, onComplete }) => {
  const [phase, setPhase] = useState<'burst' | 'logo' | 'leaving'>('burst');
  const finishedRef = useRef(false);
  const imgRefs = useRef<Array<HTMLImageElement | null>>([]);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const finishImmediately = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('leaving');
    onCompleteRef.current();
  };

  useEffect(() => {
    if (!visible || finishedRef.current) return;

    const anims: Animation[] = [];
    // §7 Cue window: play compact ingredient burst (max ~2.4s within 0.55–4.6s bounds), then Qwill logo pop
    const burstDuration = 1650;

    imgRefs.current.forEach((el, idx) => {
      if (!el || typeof el.animate !== 'function') return;
      const rad = (BURST_ANGLES[idx] * Math.PI) / 180;
      const dist = 148 + (idx % 2) * 32;
      const tx = Math.cos(rad) * dist;
      const ty = Math.sin(rad) * dist;
      const spin = (idx % 2 === 0 ? 1 : -1) * (140 + idx * 24);

      const anim = el.animate(
        [
          {
            transform: 'translate(-50%, -50%) scale(0.18) rotate(0deg)',
            opacity: 0,
            offset: 0,
          },
          {
            transform: `translate(calc(-50% + ${tx * 0.65}px), calc(-50% + ${ty * 0.65}px)) scale(1.08) rotate(${spin * 0.5}deg)`,
            opacity: 1,
            offset: 0.35,
          },
          {
            transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0.95) rotate(${spin}deg)`,
            opacity: 1,
            offset: 0.78,
          },
          {
            transform: `translate(calc(-50% + ${tx * 1.2}px), calc(-50% + ${ty * 1.2}px)) scale(0.6) rotate(${spin * 1.15}deg)`,
            opacity: 0,
            offset: 1,
          },
        ],
        {
          duration: burstDuration,
          delay: idx * 75,
          easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)',
          fill: 'forwards',
        }
      );
      anims.push(anim);
    });

    const toLogoTimer = window.setTimeout(() => {
      if (finishedRef.current) return;
      setPhase('logo');
    }, burstDuration + 250);

    // Logo pop 380ms + 650ms hold = 1030ms after logo appears
    const finishTimer = window.setTimeout(() => {
      finishImmediately();
    }, burstDuration + 250 + 380 + 650);

    // §7 9s failsafe
    const failsafeTimer = window.setTimeout(() => {
      finishImmediately();
    }, 9000);

    return () => {
      anims.forEach((a) => a.cancel());
      window.clearTimeout(toLogoTimer);
      window.clearTimeout(finishTimer);
      window.clearTimeout(failsafeTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      id="intro"
      className={phase === 'logo' ? 'logo-phase' : phase === 'leaving' ? 'leaving' : ''}
      role="dialog"
      aria-modal="true"
      aria-label="Qwill Dry Fruits intro"
    >
      <button
        id="skip"
        type="button"
        onClick={finishImmediately}
      >
        Skip intro
      </button>

      {phase === 'burst' ? (
        <div className="intro-burst" aria-hidden="true">
          {QWILL_PRODUCTS.map((p, idx) => (
            <img
              key={p.handle}
              ref={(el) => {
                imgRefs.current[idx] = el;
              }}
              src={p.bitSrc}
              alt=""
              className="intro-bit"
              onError={() => setPhase('logo')}
            />
          ))}
        </div>
      ) : (
        <div className="intro-brand-pop">
          <img src={QWILL_BRAND.logoBlackSrc} alt="Qwill Dry Fruits" />
          <span className="intro-brand-sub">Naturally Processed Dry Fruits</span>
        </div>
      )}
    </div>
  );
};
