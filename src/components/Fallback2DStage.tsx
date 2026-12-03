import React from 'react';
import { QWILL_PRODUCTS } from '../data/qwillCatalog';
import { formatINR, type PackScreenState } from '../utils/storefrontMath';

export interface Fallback2DItem {
  key: string;
  productIndex: number;
  state: PackScreenState;
  slotOffsetK?: number;
}

interface Fallback2DStageProps {
  items: Fallback2DItem[];
  onPackClick?: (slotOffsetK: number) => void;
}

/**
 * 2D CSS-3D fallback stage activated automatically when WebGL or the Three.js CDN is unavailable.
 * Renders the exact same screen-space coordinates, perspective flips, contact shadows, and editorial rear panels.
 */
export const Fallback2DStage: React.FC<Fallback2DStageProps> = ({ items, onPackClick }) => {
  return (
    <div
      id="fallback-2d-stage"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2,
        pointerEvents: 'none',
        perspective: '1400px',
        overflow: 'hidden',
      }}
    >
      {items.map((item) => {
        const { state, productIndex, slotOffsetK } = item;
        if (state.op <= 0.01) return null;
        const product = QWILL_PRODUCTS[productIndex] ?? QWILL_PRODUCTS[1];
        const w = state.h * product.aspect;
        const cosRy = Math.max(0.3, Math.abs(Math.cos((state.ry * Math.PI) / 180)));

        return (
          <React.Fragment key={item.key}>
            {/* Contact shadow */}
            {state.shadow > 0.01 && (
              <div
                style={{
                  position: 'fixed',
                  left: `${state.x}px`,
                  top: `${state.y + 0.32 * state.h}px`,
                  width: `${w * 1.18 * cosRy}px`,
                  height: `${state.h * 0.24}px`,
                  transform: `translate(-50%, -50%) rotateZ(${state.rz}deg)`,
                  background:
                    'radial-gradient(ellipse at center, rgba(30,18,40,0.45) 0%, rgba(30,18,40,0) 70%)',
                  opacity: 0.5 * state.op * state.shadow,
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* 2D CSS-3D Flippable Pack */}
            <div
              onClick={
                slotOffsetK !== undefined && onPackClick
                  ? () => onPackClick(slotOffsetK)
                  : undefined
              }
              style={{
                position: 'fixed',
                left: `${state.x}px`,
                top: `${state.y}px`,
                width: `${w}px`,
                height: `${state.h}px`,
                transformStyle: 'preserve-3d',
                transform: `translate(-50%, -50%) translateZ(${state.z}px) rotateZ(${state.rz}deg) rotateY(${state.ry}deg) rotateX(${state.rx}deg) scale(${state.sx}, ${state.sy})`,
                opacity: state.op,
                pointerEvents: slotOffsetK !== undefined ? 'auto' : 'none',
                cursor: slotOffsetK !== undefined ? 'pointer' : 'default',
              }}
            >
              {/* Front */}
              <img
                src={product.frontSrc}
                alt=""
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
              />
              {/* Back (verified rear image or editorial info panel) */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {product.backSrc ? (
                  <img
                    src={product.backSrc}
                    alt=""
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '92%',
                      height: '92%',
                      borderRadius: '14px',
                      background: '#fbf6f2',
                      border: '2px solid #5c2623',
                      padding: '14px',
                      color: '#201a20',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      fontFamily: 'Inter, sans-serif',
                      boxShadow: '0 8px 20px rgba(0,0,0,0.16)',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: '10px',
                          fontFamily: '"DM Mono", monospace',
                          color: '#5c2623',
                          marginBottom: '6px',
                        }}
                      >
                        QWILL DRY FRUITS
                      </div>
                      <div
                        style={{
                          fontFamily: '"Archivo Black", sans-serif',
                          fontSize: '15px',
                          lineHeight: 0.95,
                          marginBottom: '6px',
                        }}
                      >
                        {product.heroTitle}
                      </div>
                      <div
                        style={{
                          fontSize: '11px',
                          fontFamily: '"DM Mono", monospace',
                          opacity: 0.85,
                        }}
                      >
                        {product.variants[0].weightLabel} · {formatINR(product.variants[0].priceMinor)}
                      </div>
                    </div>
                    <ul
                      style={{
                        listStyle: 'none',
                        padding: 0,
                        margin: 0,
                        fontSize: '10px',
                        lineHeight: 1.35,
                        display: 'grid',
                        gap: '4px',
                      }}
                    >
                      {product.highlights.slice(0, 3).map((fact) => (
                        <li key={fact}>• {fact}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};
