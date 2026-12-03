import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { QWILL_PRODUCTS } from '../data/qwillCatalog';
import { clamp } from '../utils/storefrontMath';

interface HeroCarouselProps {
  entered: boolean;
  activeIndex: number;
  swapDirection: number;
  autoplay: boolean;
  revealMask: string;
  revealColor: string;
  reducedMotion: boolean;
  onNext: () => void;
  onToggleAutoplay: () => void;
  onDragStart: (e: React.PointerEvent<HTMLDivElement>) => void;
  onDragMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onDragEnd: (e: React.PointerEvent<HTMLDivElement>) => void;
  onHoverMove: (clientX: number, clientY: number) => boolean;
}

const BIT_CONFIG = [
  { x: '12%', y: '20%', size: 120, rot: -18, bitIndex: 0, mobileHidden: false },
  { x: '86%', y: '18%', size: 96, rot: 22, bitIndex: 2, mobileHidden: true },
  { x: '7%', y: '74%', size: 84, rot: 12, bitIndex: 3, mobileHidden: false },
  { x: '65.5%', y: '15%', size: 78, rot: -10, bitIndex: 4, mobileHidden: true },
  { x: '20.5%', y: '88.5%', size: 70, rot: 30, bitIndex: 1, mobileHidden: true },
];

export const HeroCarousel: React.FC<HeroCarouselProps> = ({
  entered,
  activeIndex,
  swapDirection,
  autoplay,
  revealMask,
  revealColor,
  reducedMotion,
  onNext,
  onToggleAutoplay,
  onDragStart,
  onDragMove,
  onDragEnd,
  onHoverMove,
}) => {
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const countRef = useRef<HTMLDivElement | null>(null);
  const bitRefs = useRef<Array<HTMLImageElement | null>>([]);
  const measureCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [renderedIndex, setRenderedIndex] = useState(activeIndex);
  const [counterText, setCounterText] = useState(`0${activeIndex + 1}`);
  const [titleFontSize, setTitleFontSize] = useState<string>('calc(96 * var(--u))');
  const [packHovered, setPackHovered] = useState(false);

  const product = QWILL_PRODUCTS[renderedIndex] ?? QWILL_PRODUCTS[1];

  const computeTitleFontSize = (label: string) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (!measureCanvasRef.current) {
      measureCanvasRef.current = document.createElement('canvas');
    }
    const ctx = measureCanvasRef.current.getContext('2d');
    if (!ctx) return;

    ctx.font = '400 100px "Archivo Black", sans-serif';

    if (vw < 820) {
      const words = label.split(' ');
      let longestW = 1;
      for (const word of words) {
        longestW = Math.max(longestW, ctx.measureText(word).width);
      }
      const clampBase = clamp(vw * 0.125, 40, 64);
      const fitMax = ((vw - 36) * 100) / Math.max(1, longestW);
      setTitleFontSize(`${Math.min(clampBase, fitMax).toFixed(2)}px`);
    } else {
      const u = Math.min(vw / 1440, vh / 900);
      const fullW = Math.max(1, ctx.measureText(label).width);
      const fitted = Math.min(96 * u, (760 * u * 100) / fullW);
      setTitleFontSize(`${fitted.toFixed(2)}px`);
    }
  };

  useLayoutEffect(() => {
    computeTitleFontSize(QWILL_PRODUCTS[activeIndex].heroTitle);
  }, [activeIndex, renderedIndex]);

  useEffect(() => {
    const onResize = () => computeTitleFontSize(QWILL_PRODUCTS[activeIndex].heroTitle);
    window.addEventListener('resize', onResize);
    void document.fonts?.load('400 100px "Archivo Black"').then(() => {
      computeTitleFontSize(QWILL_PRODUCTS[activeIndex].heroTitle);
    });
    return () => window.removeEventListener('resize', onResize);
  }, [activeIndex]);

  // Animate title letters & counter crossfade on product swap
  const prevIndexRef = useRef(activeIndex);
  useEffect(() => {
    if (prevIndexRef.current === activeIndex) return;
    prevIndexRef.current = activeIndex;

    const dir = swapDirection >= 0 ? 1 : -1;
    const targetCounter = `0${activeIndex + 1}`;

    if (reducedMotion) {
      setRenderedIndex(activeIndex);
      setCounterText(targetCounter);
      return;
    }

    // Counter fade out -> swap at 60ms -> fade in
    const countEl = countRef.current;
    if (countEl && typeof countEl.animate === 'function') {
      countEl.animate(
        [
          { translate: '0 0', opacity: 1 },
          { translate: '0 -10px', opacity: 0 },
        ],
        { duration: 220, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' }
      );
    }
    const cTimer = window.setTimeout(() => {
      setCounterText(targetCounter);
      if (countEl && typeof countEl.animate === 'function') {
        countEl.animate(
          [
            { translate: '0 14px', opacity: 0 },
            { translate: '0 0', opacity: 1 },
          ],
          { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
        );
      }
    }, 60);

    // Title letter rise with fade
    const titleEl = titleRef.current;
    const outAnims: Animation[] = [];
    if (titleEl) {
      const letters = Array.from(titleEl.querySelectorAll<HTMLElement>('.ch'));
      letters.forEach((ch, idx) => {
        if (typeof ch.animate !== 'function') return;
        const a = ch.animate(
          [
            { transform: 'translateY(0)', opacity: 1 },
            { transform: `translateY(${dir > 0 ? '-110%' : '110%'})`, opacity: 0 },
          ],
          {
            duration: 300,
            delay: idx * 11,
            easing: 'cubic-bezier(0.45, 0, 0.75, 0.3)',
            fill: 'forwards',
          }
        );
        outAnims.push(a);
      });
    }

    const tSwap = window.setTimeout(() => {
      setRenderedIndex(activeIndex);
      window.requestAnimationFrame(() => {
        const el = titleRef.current;
        if (!el) return;
        const letters = Array.from(el.querySelectorAll<HTMLElement>('.ch'));
        letters.forEach((ch, idx) => {
          if (typeof ch.animate !== 'function') return;
          ch.style.opacity = '0';
          ch.animate(
            [
              { transform: `translateY(${dir > 0 ? '110%' : '-110%'})`, opacity: 0 },
              { transform: 'translateY(0)', opacity: 1 },
            ],
            {
              duration: 620,
              delay: 120 + idx * 22,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'forwards',
            }
          );
        });
      });
    }, 180);

    return () => {
      outAnims.forEach((a) => a.cancel());
      window.clearTimeout(cTimer);
      window.clearTimeout(tSwap);
    };
  }, [activeIndex, swapDirection, reducedMotion]);

  // Entrance bits fade + endless composite drift (§6)
  useEffect(() => {
    if (!entered) return;
    if (reducedMotion) {
      bitRefs.current.forEach((el) => {
        if (el) el.style.opacity = '0.55';
      });
      return;
    }

    const anims: Animation[] = [];
    bitRefs.current.forEach((el, i) => {
      if (!el || typeof el.animate !== 'function') return;
      const fadeAnim = el.animate(
        [{ opacity: 0 }, { opacity: 0.6 }],
        {
          duration: 900,
          delay: 300 + 90 * i,
          easing: 'ease-out',
          fill: 'forwards',
        }
      );
      anims.push(fadeAnim);

      const dx = (i % 2 === 0 ? 1 : -1) * (12 + (i % 3));
      const dy = -(22 + 3 * i);
      const rotDelta = (i % 2 === 0 ? 1 : -1) * (10 + (i % 3));

      const driftAnim = el.animate(
        [
          { transform: 'translate(0px, 0px) rotate(0deg)' },
          { transform: `translate(${dx}px, ${dy}px) rotate(${rotDelta}deg)` },
          { transform: 'translate(0px, 0px) rotate(0deg)' },
        ],
        {
          duration: 7000 + 900 * i,
          easing: 'ease-in-out',
          iterations: Infinity,
          composite: 'add',
        }
      );
      anims.push(driftAnim);
    });

    return () => {
      anims.forEach((a) => a.cancel());
    };
  }, [entered, reducedMotion]);

  const words = product.heroTitle.split(' ');
  const isPhone = typeof window !== 'undefined' && window.innerWidth < 820;

  return (
    <section id="flavors" aria-label="Featured Dry Fruits Carousel">
      <div
        className="reveal"
        style={
          {
            '--rv': revealColor,
            maskImage: revealMask || 'none',
            WebkitMaskImage: revealMask || 'none',
          } as React.CSSProperties
        }
      />

      <div className={`rings${entered ? ' entered' : ''}`} aria-hidden="true" />

      <div className="bits" aria-hidden="true">
        {BIT_CONFIG.map((cfg, i) => {
          const item = QWILL_PRODUCTS[cfg.bitIndex];
          const sizeScale = isPhone ? 1.3 : 1;
          return (
            <img
              key={cfg.bitIndex}
              ref={(el) => {
                bitRefs.current[i] = el;
              }}
              src={item.bitSrc}
              alt=""
              className={`bit${cfg.mobileHidden ? ' mobile-hidden' : ''}`}
              style={{
                left: cfg.x,
                top: cfg.y,
                width: `calc(${cfg.size * sizeScale} * var(--u))`,
                height: `calc(${cfg.size * sizeScale} * var(--u))`,
                transform: `translate(-50%, -50%) rotate(${cfg.rot}deg)`,
              }}
            />
          );
        })}
      </div>

      <div
        className={`arc${packHovered ? ' pack-hover' : ''}`}
        data-testid="hero-arc"
        onPointerDown={onDragStart}
        onPointerMove={(e) => {
          onDragMove(e);
          if (e.pointerType === 'mouse' && e.buttons === 0) {
            setPackHovered(onHoverMove(e.clientX, e.clientY));
          }
        }}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        onPointerLeave={() => setPackHovered(false)}
      />

      <button
        id="play"
        type="button"
        aria-label="Next product"
        className={entered ? 'entered' : ''}
        onClick={onNext}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 12h13" />
          <path d="M13 6l6 6-6 6" />
        </svg>
      </button>

      <h1
        id="title"
        ref={titleRef}
        className="disp"
        aria-live="polite"
        style={{ fontSize: titleFontSize }}
      >
        {words.map((word, wIdx) => (
          <span key={`${product.handle}-${wIdx}`} className="word">
            {Array.from(word).map((ch, cIdx) => (
              <span key={`${wIdx}-${cIdx}`} className="ch">
                {ch}
              </span>
            ))}
          </span>
        ))}
      </h1>

      <div
        id="count"
        ref={countRef}
        className={`disp${entered ? ' entered' : ''}`}
        aria-hidden="true"
      >
        {counterText}
      </div>

      <button
        id="auto"
        type="button"
        aria-pressed={autoplay}
        aria-label={autoplay ? 'Pause carousel autoplay' : 'Start carousel autoplay'}
        className={entered ? 'entered' : ''}
        onClick={onToggleAutoplay}
      >
        <span className="auto-ring" aria-hidden="true">
          {autoplay ? (
            <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor">
              <rect x="2" y="2" width="2.8" height="8" rx="1.2" />
              <rect x="7.2" y="2" width="2.8" height="8" rx="1.2" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor">
              <path d="M3 2.2l6.8 3.8L3 9.8V2.2z" />
            </svg>
          )}
        </span>
        <span className="auto-label">Autoplay</span>
      </button>
    </section>
  );
};
