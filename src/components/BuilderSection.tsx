import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { QWILL_PRODUCTS } from '../data/qwillCatalog';
import { computeBoxTotalMinor, formatINR, sanitizeBoxLabel } from '../utils/storefrontMath';
import { flyPackToBasket } from '../utils/flyToCart';

interface BuilderSectionProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  activeProductIndex: number;
  user: User | null;
  reducedMotion: boolean;
  onAddBoxToBasket: (productIndices: [number, number, number]) => void;
  onSaveCustomBox: (label: string, productIndices: [number, number, number]) => Promise<void>;
  onSignIn: () => Promise<void>;
}

export const BuilderSection: React.FC<BuilderSectionProps> = ({
  sectionRef,
  activeProductIndex,
  user,
  reducedMotion,
  onAddBoxToBasket,
  onSaveCustomBox,
  onSignIn,
}) => {
  const [slots, setSlots] = useState<[number | null, number | null, number | null]>([
    null,
    null,
    null,
  ]);
  const [touched, setTouched] = useState(false);
  const [autoFilledOnce, setAutoFilledOnce] = useState(false);
  const [glowColor, setGlowColor] = useState('rgba(228, 186, 161, 0.72)');
  const [glowPulseKey, setGlowPulseKey] = useState(0);
  const [addedState, setAddedState] = useState(false);
  const [revealed, setRevealed] = useState(reducedMotion);
  const [boxLabel, setBoxLabel] = useState('');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [savingBox, setSavingBox] = useState(false);

  const slotPackRefs = useRef<Array<HTMLImageElement | null>>([null, null, null]);

  const pulseGlow = (hexColor: string) => {
    const r = parseInt(hexColor.slice(1, 3), 16);
    const g = parseInt(hexColor.slice(3, 5), 16);
    const b = parseInt(hexColor.slice(5, 7), 16);
    setGlowColor(`rgba(${r}, ${g}, ${b}, 0.72)`);
    setGlowPulseKey((k) => k + 1);
  };

  const touchedRef = useRef(touched);
  touchedRef.current = touched;
  const autoFilledOnceRef = useRef(autoFilledOnce);
  autoFilledOnceRef.current = autoFilledOnce;
  const activeIndexRef = useRef(activeProductIndex);
  activeIndexRef.current = activeProductIndex;

  // §11 Auto-fill at 30% visibility if visitor hasn't touched builder yet
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const timers: number[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || !entry.isIntersecting || entry.intersectionRatio < 0.3) return;
        setRevealed(true);
        observer.disconnect();

        if (touchedRef.current || autoFilledOnceRef.current) return;
        autoFilledOnceRef.current = true;
        setAutoFilledOnce(true);

        const baseIdx = activeIndexRef.current;
        const picks = [
          baseIdx % QWILL_PRODUCTS.length,
          (baseIdx + 1) % QWILL_PRODUCTS.length,
          (baseIdx + 2) % QWILL_PRODUCTS.length,
        ];

        const delays = reducedMotion ? [0, 0, 0] : [250, 410, 570];
        picks.forEach((pIdx, slotIdx) => {
          const t = window.setTimeout(() => {
            if (touchedRef.current) return;
            setSlots((prev) => {
              const next: [number | null, number | null, number | null] = [...prev];
              if (next[slotIdx] === null) next[slotIdx] = pIdx;
              return next;
            });
            pulseGlow(QWILL_PRODUCTS[pIdx].color);
          }, delays[slotIdx]);
          timers.push(t);
        });
      },
      { threshold: [0.3] }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [sectionRef, reducedMotion]);

  const filledCount = slots.filter((s) => s !== null).length;
  const remaining = 3 - filledCount;
  const isFull = filledCount === 3;
  const totalMinor = computeBoxTotalMinor(slots);

  const handleThumbPick = (productIdx: number) => {
    setTouched(true);
    setSaveMessage(null);
    const emptyIdx = slots.findIndex((s) => s === null);
    if (emptyIdx === -1) return;
    setSlots((prev) => {
      const next: [number | null, number | null, number | null] = [...prev];
      next[emptyIdx] = productIdx;
      return next;
    });
    pulseGlow(QWILL_PRODUCTS[productIdx].color);
  };

  const handleRemoveSlot = (slotIdx: number) => {
    setTouched(true);
    setSaveMessage(null);
    setSlots((prev) => {
      const next: [number | null, number | null, number | null] = [...prev];
      next[slotIdx] = null;
      return next;
    });
  };

  const handleBuyBox = () => {
    if (!isFull || addedState) return;
    const chosen: [number, number, number] = [slots[0]!, slots[1]!, slots[2]!];
    setTouched(true);

    // Fly all 3 slot packs staggered 120ms (§11)
    chosen.forEach((pIdx, i) => {
      const imgEl = slotPackRefs.current[i];
      flyPackToBasket(imgEl, QWILL_PRODUCTS[pIdx].frontSrc, {
        delayMs: i * 120,
        onLand:
          i === 2
            ? () => {
                onAddBoxToBasket(chosen);
              }
            : undefined,
      });
    });

    // 60ms later empty pack and show "Added to cart" on #e4baa1 for 1600ms
    window.setTimeout(() => {
      setSlots([null, null, null]);
      setAddedState(true);
      window.setTimeout(() => {
        setAddedState(false);
      }, 1600);
    }, 60);
  };

  const handleSaveBoxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFull) return;
    const label = sanitizeBoxLabel(boxLabel) || 'My Qwill 3-Pack Box';
    setSavingBox(true);
    setSaveMessage(null);
    try {
      await onSaveCustomBox(label, [slots[0]!, slots[1]!, slots[2]!]);
      setBoxLabel('');
      setSaveMessage('Saved to your Qwill account.');
    } catch {
      setSaveMessage('Could not save box. Please try again.');
    } finally {
      setSavingBox(false);
    }
  };

  const countsByProduct = QWILL_PRODUCTS.map(
    (_, idx) => slots.filter((s) => s === idx).length
  );

  return (
    <section
      id="range"
      ref={sectionRef}
      aria-label="Build your 3-pack box"
      style={{ '--g': glowColor } as React.CSSProperties}
    >
      <div className="range-grid">
        <div className="range-left">
          <h2 className="range-head disp">
            <span className={`line-clip${revealed ? ' shown' : ''}`}>
              <span className="line-inner">BUILD YOUR</span>
            </span>
            <span className={`line-clip${revealed ? ' shown' : ''}`}>
              <span className="line-inner delay">
                <span className="range-box3" aria-label="3">
                  3
                </span>
                -PACK
              </span>
            </span>
            <span className={`line-clip${revealed ? ' shown' : ''}`}>
              <span className="line-inner delay">BOX</span>
            </span>
          </h2>

          <div className="range-thumbs" role="group" aria-label="Choose dry fruit packs">
            {QWILL_PRODUCTS.map((product, idx) => {
              const count = countsByProduct[idx];
              return (
                <button
                  key={product.handle}
                  type="button"
                  className="thumb-item"
                  aria-label={`Add ${product.heroTitle} to 3-pack box`}
                  onClick={() => handleThumbPick(idx)}
                >
                  <span className="thumb-sq" style={{ background: product.color }}>
                    <img src={product.frontSrc} alt="" />
                  </span>
                  <span className="thumb-label">{product.heroTitle}</span>
                  <span className={`thumb-ring${count > 0 ? ' has' : ''}`} aria-hidden="true">
                    {count === 1 ? '✓' : count > 1 ? count : ''}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="builder-actions-row">
            <button
              id="buy"
              type="button"
              className={addedState ? 'added' : ''}
              disabled={!isFull && !addedState}
              onClick={handleBuyBox}
            >
              {addedState ? (
                <span>Added to cart</span>
              ) : isFull ? (
                <>
                  <span>Add box to basket</span>
                  <span className="buy-price">{formatINR(totalMinor)}</span>
                </>
              ) : (
                <span>Pick {remaining} more</span>
              )}
            </button>
          </div>

          <div className="save-box-row">
            {user ? (
              isFull ? (
                <form onSubmit={handleSaveBoxSubmit} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <label htmlFor="save-box-label" className="sr-only">
                    Custom box name
                  </label>
                  <input
                    id="save-box-label"
                    type="text"
                    className="save-box-input"
                    placeholder="Name this 3-pack box..."
                    maxLength={80}
                    value={boxLabel}
                    onChange={(e) => setBoxLabel(e.target.value)}
                  />
                  <button type="submit" className="save-box-btn" disabled={savingBox}>
                    {savingBox ? 'Saving...' : 'Save mix to account'}
                  </button>
                </form>
              ) : (
                <span style={{ fontSize: '12.5px', opacity: 0.78, fontFamily: '"DM Mono", monospace' }}>
                  Fill all 3 slots to save or add this custom mix.
                </span>
              )
            ) : (
              <button
                type="button"
                className="save-box-btn"
                onClick={() => void onSignIn()}
              >
                Sign in with Google to save custom boxes
              </button>
            )}
            {saveMessage && (
              <span
                role="status"
                style={{ fontSize: '12.5px', color: '#e4baa1', fontFamily: '"DM Mono", monospace' }}
              >
                {saveMessage}
              </span>
            )}
          </div>
        </div>

        <div className="range-stage">
          <div key={glowPulseKey} className="range-glow pulse" aria-hidden="true" />
          {[0, 1, 2].map((slotIdx) => {
            const pIdx = slots[slotIdx];
            const product = pIdx !== null ? QWILL_PRODUCTS[pIdx] : null;
            return (
              <div
                key={slotIdx}
                className={`box-slot s${slotIdx}${product ? ' filled' : ''}`}
                data-testid={`builder-slot-${slotIdx}`}
              >
                {product && (
                  <img
                    ref={(el) => {
                      slotPackRefs.current[slotIdx] = el;
                    }}
                    src={product.frontSrc}
                    alt={product.officialTitle}
                    className="slot-pack"
                  />
                )}
                <button
                  type="button"
                  className="slot-x"
                  aria-label={
                    product
                      ? `Remove ${product.heroTitle} from slot ${slotIdx + 1}`
                      : `Empty box slot ${slotIdx + 1}`
                  }
                  disabled={!product}
                  onClick={() => handleRemoveSlot(slotIdx)}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M18 6L6 18" />
                    <path d="M6 6l12 12" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
