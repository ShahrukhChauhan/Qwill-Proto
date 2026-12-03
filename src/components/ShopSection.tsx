import React, { useEffect, useRef, useState } from 'react';
import { QWILL_PRODUCTS } from '../data/qwillCatalog';
import { formatINR } from '../utils/storefrontMath';

interface ShopSectionProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  activeProductIndex: number;
  liveCardPkRefs: React.MutableRefObject<Array<HTMLElement | null>>;
  reducedMotion: boolean;
  onCardTilt: (productIndex: number, tilt: { x: number; y: number } | null) => void;
  onPokePack: (productIndex: number) => void;
  onAddSingle: (productIndex: number, sourceEl: HTMLElement | null) => void;
  onOpenProduct: (handle: string) => void;
}

export const ShopSection: React.FC<ShopSectionProps> = ({
  sectionRef,
  activeProductIndex,
  liveCardPkRefs,
  reducedMotion,
  onCardTilt,
  onPokePack,
  onAddSingle,
  onOpenProduct,
}) => {
  const [revealed, setRevealed] = useState(reducedMotion);
  const [pressedIdx, setPressedIdx] = useState<number | null>(null);
  const [tilts, setTilts] = useState<Record<number, { x: number; y: number }>>({});
  const cardsContainerRef = useRef<HTMLDivElement | null>(null);
  const finePointerRef = useRef(true);

  useEffect(() => {
    finePointerRef.current = window.matchMedia('(pointer: fine)').matches;
  }, []);

  useEffect(() => {
    if (reducedMotion || revealed) return;
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.18)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: [0.18] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [sectionRef, reducedMotion, revealed]);

  const handleCardPointerMove = (idx: number, e: React.PointerEvent<HTMLElement>) => {
    if (!finePointerRef.current || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    const clamped = {
      x: Math.max(-0.5, Math.min(0.5, x)),
      y: Math.max(-0.5, Math.min(0.5, y)),
    };
    setTilts((prev) => ({ ...prev, [idx]: clamped }));
    onCardTilt(idx, clamped);
  };

  const handleCardPointerLeave = (idx: number) => {
    setPressedIdx((prev) => (prev === idx ? null : prev));
    setTilts((prev) => {
      if (!prev[idx]) return prev;
      const copy = { ...prev };
      delete copy[idx];
      return copy;
    });
    onCardTilt(idx, null);
  };

  const triggerPoke = (idx: number) => {
    onPokePack(idx);
    if (reducedMotion) return;
    const pkEl = liveCardPkRefs.current[idx]?.querySelector<HTMLElement>('.pk');
    if (pkEl && typeof pkEl.animate === 'function' && idx !== activeProductIndex) {
      pkEl.animate(
        [
          { transform: 'scale(1, 1)', offset: 0 },
          { transform: 'scale(1.06, 0.93)', offset: 0.3 },
          { transform: 'scale(0.97, 1.04)', offset: 0.6 },
          { transform: 'scale(1, 1)', offset: 1 },
        ],
        { duration: 500, easing: 'ease-out' }
      );
    }
  };

  return (
    <section id="shop" ref={sectionRef} aria-label="Shop the Selection">
      <h2 className="shop-head disp">
        <span className={`line-clip${revealed ? ' shown' : ''}`}>
          <span className="line-inner">SHOP THE</span>
        </span>
        <span className={`line-clip${revealed ? ' shown' : ''}`}>
          <span className="line-inner delay">SELECTION</span>
        </span>
      </h2>

      <p className={`shop-cap${revealed ? ' shown' : ''}`}>
        Pick a favourite or build a box with three packs.
      </p>

      <div ref={cardsContainerRef} className="cards" data-testid="shop-cards">
        {QWILL_PRODUCTS.map((product, idx) => {
          const isLive = idx === activeProductIndex;
          const variant = product.variants[0];
          const tilt = tilts[idx];
          const isPressed = pressedIdx === idx;

          let transformStyle: string | undefined;
          let boxShadowStyle: string | undefined;
          if (revealed && tilt) {
            const rx = (-tilt.y * 12).toFixed(2);
            const ry = (tilt.x * 12).toFixed(2);
            transformStyle = `translateY(-8px) rotateX(${rx}deg) rotateY(${ry}deg)`;
            boxShadowStyle = '0 24px 40px -18px rgba(40, 30, 20, 0.35)';
          }

          return (
            <article
              key={product.handle}
              className={`card${revealed ? ' shown' : ''}${isLive ? ' live' : ''}${isPressed ? ' pressed' : ''}`}
              data-product-handle={product.handle}
              style={{
                background: product.color,
                transitionDelay: revealed && !tilt ? `${idx * 80}ms` : '0ms',
                transform: transformStyle,
                boxShadow: boxShadowStyle,
              }}
              onPointerMove={(e) => handleCardPointerMove(idx, e)}
              onPointerLeave={() => handleCardPointerLeave(idx)}
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button, a')) {
                  setPressedIdx(idx);
                }
              }}
              onPointerUp={() => setPressedIdx(null)}
            >
              <a
                href={`#product/${product.handle}`}
                className="card-name-link"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenProduct(product.handle);
                }}
              >
                {product.heroTitle}
              </a>

              <button
                type="button"
                className="pk-btn"
                ref={(el) => {
                  liveCardPkRefs.current[idx] = el;
                }}
                aria-label={`Inspect ${product.heroTitle} pack`}
                onClick={() => triggerPoke(idx)}
              >
                <img
                  src={product.frontSrc}
                  alt={product.officialTitle}
                  className="pk"
                />
              </button>

              <div className="card-meta">
                <div>{variant.weightLabel}</div>
                <div>{formatINR(variant.priceMinor)}</div>
              </div>

              <button
                type="button"
                className="card-add"
                aria-label={`Add ${product.heroTitle} to the cart`}
                onClick={() => {
                  if (product.variants.length !== 1 || !variant.available) {
                    onOpenProduct(product.handle);
                    return;
                  }
                  onAddSingle(idx, liveCardPkRefs.current[idx]);
                }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M12 5v14" />
                  <path d="M5 12h14" />
                </svg>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
};
