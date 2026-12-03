import React, { useEffect, useState } from 'react';
import type { QwillProduct } from '../data/qwillCatalog';
import { formatINR } from '../utils/storefrontMath';

interface ProductDetailModalProps {
  product: QwillProduct | null;
  onClose: () => void;
  onAddToBasket: (productIndex: number, variantId: number, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddToBasket,
}) => {
  const [activeGalleryIdx, setActiveGalleryIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setActiveGalleryIdx(0);
    setSelectedVariantIdx(0);
    setQuantity(1);
  }, [product?.handle]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const variant = product.variants[selectedVariantIdx] ?? product.variants[0];
  const galleryItem = product.gallery[activeGalleryIdx] ?? product.gallery[0];
  const lineTotal = variant.priceMinor * quantity;

  return (
    <div
      className="modal-backdrop centered"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pdp-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <span
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '12px',
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              opacity: 0.72,
            }}
          >
            {product.officialTitle}
          </span>
          <button
            type="button"
            className="icon-close-btn"
            aria-label="Close product details"
            onClick={onClose}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M18 6L6 18" />
              <path d="M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="pdp-grid">
          <div>
            <div className="pdp-gallery-stage" style={{ background: product.color }}>
              <img src={galleryItem.src} alt={`${product.officialTitle} — ${galleryItem.label}`} />
            </div>
            {product.gallery.length > 1 && (
              <div className="pdp-thumbs" role="group" aria-label="Product views">
                {product.gallery.map((g, idx) => (
                  <button
                    key={g.label}
                    type="button"
                    className={`pdp-thumb-btn${idx === activeGalleryIdx ? ' active' : ''}`}
                    onClick={() => setActiveGalleryIdx(idx)}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <h2 id="pdp-title" className="disp" style={{ fontSize: '34px', margin: '0 0 8px' }}>
                {product.heroTitle}
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '22px', fontWeight: 700, fontFamily: '"DM Mono", monospace' }}>
                  {formatINR(lineTotal)}
                </span>
                <span
                  style={{
                    fontSize: '11.5px',
                    fontFamily: '"DM Mono", monospace',
                    padding: '4px 10px',
                    borderRadius: '99px',
                    background: variant.available ? '#cdddac' : '#e4baa1',
                    color: '#201a20',
                    fontWeight: 500,
                  }}
                >
                  {variant.available ? 'In stock on Qwill.co.in' : 'Currently sold out'}
                </span>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: '14.5px', lineHeight: 1.55, color: 'rgba(32,26,32,0.88)' }}>
              {product.summary}
            </p>

            <div>
              <div
                style={{
                  fontFamily: '"DM Mono", monospace',
                  fontSize: '11px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  marginBottom: '8px',
                  opacity: 0.72,
                }}
              >
                Pack size / variant
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {product.variants.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantIdx(idx)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '999px',
                      border: '1.5px solid #201a20',
                      background: idx === selectedVariantIdx ? '#201a20' : '#ffffff',
                      color: idx === selectedVariantIdx ? '#fbf6f2' : '#201a20',
                      fontFamily: '"DM Mono", monospace',
                      fontSize: '12.5px',
                      cursor: 'pointer',
                    }}
                  >
                    {v.weightLabel} — {formatINR(v.priceMinor)}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  border: '1.5px solid rgba(32,26,32,0.25)',
                  borderRadius: '999px',
                  background: '#ffffff',
                }}
              >
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  style={{
                    width: '36px',
                    height: '38px',
                    border: 'none',
                    background: 'transparent',
                    fontSize: '16px',
                    cursor: 'pointer',
                    color: '#201a20',
                  }}
                >
                  −
                </button>
                <span
                  aria-live="polite"
                  style={{
                    minWidth: '28px',
                    textAlign: 'center',
                    fontFamily: '"DM Mono", monospace',
                    fontWeight: 500,
                    fontSize: '13px',
                  }}
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  style={{
                    width: '36px',
                    height: '38px',
                    border: 'none',
                    background: 'transparent',
                    fontSize: '16px',
                    cursor: 'pointer',
                    color: '#201a20',
                  }}
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={!variant.available}
                onClick={() => {
                  onAddToBasket(product.index, variant.id, quantity);
                  onClose();
                }}
                style={{
                  flex: 1,
                  minWidth: '180px',
                  height: '44px',
                  borderRadius: '999px',
                  border: 'none',
                  background: '#201a20',
                  color: '#fbf6f2',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: variant.available ? 'pointer' : 'not-allowed',
                  opacity: variant.available ? 1 : 0.4,
                }}
              >
                {variant.available ? `Add to basket · ${formatINR(lineTotal)}` : 'Unavailable'}
              </button>
            </div>

            <ul style={{ margin: '4px 0 0', paddingLeft: '18px', fontSize: '13px', lineHeight: 1.55, color: 'rgba(32,26,32,0.84)' }}>
              {product.highlights.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>

            <a
              href={product.productUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                alignSelf: 'flex-start',
                fontFamily: '"DM Mono", monospace',
                fontSize: '12px',
                color: '#201a20',
                textDecoration: 'underline',
                textUnderlineOffset: '3px',
              }}
            >
              View verified product page on Qwill.co.in ↗
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
