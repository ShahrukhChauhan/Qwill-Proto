import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QWILL_PRODUCTS } from '../data/qwillCatalog';
import { clamp, formatINR } from '../utils/storefrontMath';

interface InsideSectionProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  inBarRef: React.RefObject<HTMLDivElement | null>;
  inFrontRef: React.RefObject<HTMLDivElement | null>;
  inDarkRef: React.RefObject<HTMLDivElement | null>;
  stormLayerRef: React.RefObject<HTMLDivElement | null>;
  frameScale: number;
  selectedProductIndex: number;
  activeStep: number;
  reducedMotion: boolean;
  onSelectStep: (step: number) => void;
}

const STEP_LABELS = [
  'Step 1: meet the selection',
  'Step 2: inside the pack',
  'Step 3: snack, share, bake',
  'Step 4: selected product',
];

function getStepCopy(productIndex: number, step: number): { headLines: string[]; caption: string; num: string } {
  const product = QWILL_PRODUCTS[productIndex] ?? QWILL_PRODUCTS[1];
  const variant = product.variants[0];
  const s = clamp(Math.round(step), 0, 3);
  const num = `0${s + 1}`;

  if (s === 0) {
    return {
      num,
      headLines: ['MEET THE', 'SELECTION'],
      caption: product.originFact,
    };
  }
  if (s === 1) {
    return {
      num,
      headLines: ['INSIDE', 'THE PACK'],
      caption: product.insideFact,
    };
  }
  if (s === 2) {
    return {
      num,
      headLines: ['SNACK.', 'SHARE.', 'BAKE.'],
      caption: product.servingFact,
    };
  }
  return {
    num,
    headLines: product.heroTitle.split(' '),
    caption: `${variant.weightLabel} · ${formatINR(variant.priceMinor)}`,
  };
}

export const InsideSection: React.FC<InsideSectionProps> = ({
  sectionRef,
  inBarRef,
  inFrontRef,
  inDarkRef,
  stormLayerRef,
  frameScale,
  selectedProductIndex,
  activeStep,
  reducedMotion,
  onSelectStep,
}) => {
  const [displayedStep, setDisplayedStep] = useState(activeStep);
  const [displayedProductIdx, setDisplayedProductIdx] = useState(selectedProductIndex);

  const numRef = useRef<HTMLDivElement | null>(null);
  const headRef = useRef<HTMLHeadingElement | null>(null);
  const capRef = useRef<HTMLParagraphElement | null>(null);

  const prevStepRef = useRef(activeStep);
  const prevProductRef = useRef(selectedProductIndex);

  // Soft crossfade on step change or step 04 product change (§8)
  useEffect(() => {
    const stepChanged = prevStepRef.current !== activeStep;
    const prodChanged = prevProductRef.current !== selectedProductIndex;
    prevStepRef.current = activeStep;
    prevProductRef.current = selectedProductIndex;

    if (!stepChanged && !prodChanged) return;

    if (reducedMotion) {
      setDisplayedStep(activeStep);
      setDisplayedProductIdx(selectedProductIndex);
      return;
    }

    const deltaHalfTurns = Math.abs(activeStep - displayedStep);
    const dur = Math.min(720, Math.max(400, 720 * Math.max(0.4, deltaHalfTurns)));
    const delayOut = stepChanged ? Math.round(0.38 * dur) - 40 : 0;

    const elements = [numRef.current, headRef.current, capRef.current].filter(
      Boolean
    ) as HTMLElement[];

    const t1 = window.setTimeout(() => {
      elements.forEach((el) => {
        if (typeof el.animate !== 'function') return;
        el.animate(
          [
            { transform: 'translateY(0)', opacity: 1 },
            { transform: 'translateY(-10px)', opacity: 0 },
          ],
          { duration: 240, easing: 'ease-in', fill: 'forwards' }
        );
      });
    }, Math.max(0, delayOut));

    const t2 = window.setTimeout(() => {
      setDisplayedStep(activeStep);
      setDisplayedProductIdx(selectedProductIndex);
      window.requestAnimationFrame(() => {
        elements.forEach((el) => {
          if (typeof el.animate !== 'function') return;
          el.animate(
            [
              { transform: 'translateY(14px)', opacity: 0 },
              { transform: 'translateY(0)', opacity: 1 },
            ],
            { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
          );
        });
      });
    }, Math.max(40, delayOut + 40));

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [activeStep, selectedProductIndex, reducedMotion]);

  const copy = useMemo(
    () => getStepCopy(displayedProductIdx, displayedStep),
    [displayedProductIdx, displayedStep]
  );

  // 20 deterministic seeded storm pieces (§8)
  const stormProduct = QWILL_PRODUCTS[selectedProductIndex] ?? QWILL_PRODUCTS[1];
  const stormSeeds = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => {
        const s1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
        const r1 = s1 - Math.floor(s1);
        const s2 = Math.sin(i * 78.233 + 1.23) * 19341.23;
        const r2 = s2 - Math.floor(s2);
        return {
          angle: ((i / 20) * Math.PI * 2) + (r1 - 0.5) * 0.28,
          phase: i / 20 + r2 * 0.03,
          spin: (i % 2 === 0 ? 1 : -1) * (180 + Math.round(r1 * 180)),
          sizeFactor: 0.7 + r2 * 0.7,
        };
      }),
    []
  );

  const frameTransform = `translate(-50%, -50%) scale(${frameScale})`;

  return (
    <>
      <section id="inside" ref={sectionRef} aria-label="Inside the pack story" data-step={activeStep}>
        <div className="pin">
          <div className="in-dark" ref={inDarkRef} aria-hidden="true" />
          <div className="stage-frame" style={{ transform: frameTransform }}>
            <div ref={numRef} className="in-num disp" aria-hidden="true">
              {copy.num}
            </div>
            <div id="inBar" ref={inBarRef} aria-hidden="true" />
          </div>
        </div>
      </section>

      <div id="inFront" ref={inFrontRef} aria-live="polite">
        <div className="stage-frame" style={{ transform: frameTransform }}>
          <h2 ref={headRef} className="in-head disp">
            {copy.headLines.map((line, i) => (
              <React.Fragment key={`${copy.num}-${i}`}>
                {line}
                {i < copy.headLines.length - 1 && <br />}
              </React.Fragment>
            ))}
          </h2>

          <div className="in-icons" role="group" aria-label="Story steps">
            {[0, 1, 2, 3].map((stepIdx) => {
              const isAct = activeStep === stepIdx;
              return (
                <button
                  key={stepIdx}
                  type="button"
                  className={`in-icon-btn${isAct ? ' active' : ''}`}
                  aria-label={STEP_LABELS[stepIdx]}
                  aria-pressed={isAct}
                  onClick={() => onSelectStep(stepIdx)}
                >
                  {stepIdx === 0 && (
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M11 20A7 7 0 0 1 4 13V4h9a7 7 0 0 1 7 7v9h-9z" />
                      <path d="M4 20L15 9" />
                    </svg>
                  )}
                  {stepIdx === 1 && (
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <ellipse cx="8" cy="8" rx="3" ry="4" transform="rotate(-25 8 8)" />
                      <ellipse cx="16" cy="8" rx="3" ry="4" transform="rotate(25 16 8)" />
                      <ellipse cx="8" cy="16" rx="3" ry="4" transform="rotate(25 8 16)" />
                      <ellipse cx="16" cy="16" rx="3" ry="4" transform="rotate(-25 16 16)" />
                    </svg>
                  )}
                  {stepIdx === 2 && (
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 20.5s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10.5c0 5.5-7 10-7 10z" />
                    </svg>
                  )}
                  {stepIdx === 3 && (
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>

          <p ref={capRef} className="in-cap">
            {copy.caption}
          </p>
        </div>

        <div className="storm-layer" ref={stormLayerRef} aria-hidden="true">
          {stormSeeds.map((seed, i) => (
            <img
              key={i}
              src={stormProduct.bitSrc}
              alt=""
              className="storm-piece"
              data-angle={seed.angle}
              data-phase={seed.phase}
              data-spin={seed.spin}
              data-size={seed.sizeFactor}
              style={{ opacity: 0 }}
            />
          ))}
        </div>
      </div>
    </>
  );
};
