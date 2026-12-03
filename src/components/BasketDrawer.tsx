import React, { useEffect } from 'react';
import type { User } from 'firebase/auth';
import { QWILL_BRAND, QWILL_PRODUCTS } from '../data/qwillCatalog';
import {
  buildShopifyCartPermalink,
  computeBasketTotals,
  computeBoxTotalMinor,
  formatINR,
  type CartBoxItem,
  type CartSingleItem,
} from '../utils/storefrontMath';
import type { SavedBoxDoc } from '../services/userStore';

interface BasketDrawerProps {
  open: boolean;
  user: User | null;
  authLoading: boolean;
  singleItems: CartSingleItem[];
  boxes: CartBoxItem[];
  savedBoxes: SavedBoxDoc[];
  onClose: () => void;
  onUpdateSingleQty: (productIndex: number, variantId: number, delta: number) => void;
  onRemoveSingle: (productIndex: number, variantId: number) => void;
  onUpdateBoxQty: (boxId: string, delta: number) => void;
  onRemoveBox: (boxId: string) => void;
  onAddSavedBoxToBasket: (box: SavedBoxDoc) => void;
  onDeleteSavedBox: (boxId: string) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const BasketDrawer: React.FC<BasketDrawerProps> = ({
  open,
  user,
  authLoading,
  singleItems,
  boxes,
  savedBoxes,
  onClose,
  onUpdateSingleQty,
  onRemoveSingle,
  onUpdateBoxQty,
  onRemoveBox,
  onAddSavedBoxToBasket,
  onDeleteSavedBox,
  onSignIn,
  onSignOut,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const { badgeCount, subtotalMinor } = computeBasketTotals(singleItems, boxes);
  const permalink = buildShopifyCartPermalink(singleItems, boxes);
  const freeShippingRemaining = Math.max(
    0,
    QWILL_BRAND.activeOffer.thresholdMinor - subtotalMinor
  );

  return (
    <div
      id="basket-drawer"
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="basket-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-head">
          <div>
            <h2 id="basket-drawer-title" className="disp" style={{ margin: 0, fontSize: '22px' }}>
              YOUR BASKET ({badgeCount})
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '12px', fontFamily: '"DM Mono", monospace', opacity: 0.78 }}>
              {freeShippingRemaining === 0 && subtotalMinor > 0
                ? 'Unlocked Free Shipping on Qwill.co.in (₹1,499+)'
                : `Add ${formatINR(freeShippingRemaining)} more for free shipping (₹1,499+)`}
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            aria-label="Close basket"
            onClick={onClose}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M18 6L6 18" />
              <path d="M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="drawer-body">
          {/* Firebase Account Bar */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '14px',
              background: '#ffffff',
              border: '1px solid rgba(32,26,32,0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            {authLoading ? (
              <span style={{ fontSize: '12.5px', fontFamily: '"DM Mono", monospace' }}>
                Checking account...
              </span>
            ) : user ? (
              <>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.displayName || 'Qwill Member'}
                  </div>
                  <div style={{ fontSize: '11.5px', fontFamily: '"DM Mono", monospace', opacity: 0.72, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '999px',
                    border: '1px solid rgba(32,26,32,0.25)',
                    background: '#fbf6f2',
                    color: '#201a20',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <span style={{ fontSize: '12.5px', lineHeight: 1.35 }}>
                  Sign in with Google to sync your basket & saved 3-pack boxes.
                </span>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '999px',
                    border: 'none',
                    background: '#201a20',
                    color: '#fbf6f2',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  Google Sign-In
                </button>
              </>
            )}
          </div>

          {singleItems.length === 0 && boxes.length === 0 ? (
            <div style={{ padding: '28px 12px', textAlign: 'center', opacity: 0.72 }}>
              <p style={{ margin: '0 0 8px', fontWeight: 600 }}>Your basket is empty.</p>
              <p style={{ margin: 0, fontSize: '13px' }}>
                Pick a pack from Shop the Selection or build a custom 3-pack box.
              </p>
            </div>
          ) : (
            <>
              {/* Single pack lines */}
              {singleItems.map((item) => {
                const product = QWILL_PRODUCTS[item.productIndex];
                const variant =
                  product?.variants.find((v) => v.id === item.variantId) ?? product?.variants[0];
                if (!product || !variant) return null;
                return (
                  <div
                    key={`${item.productIndex}-${item.variantId}`}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '56px 1fr auto',
                      gap: '12px',
                      alignItems: 'center',
                      padding: '12px',
                      borderRadius: '14px',
                      background: '#ffffff',
                      border: '1px solid rgba(32,26,32,0.1)',
                    }}
                  >
                    <div
                      style={{
                        width: '56px',
                        height: '68px',
                        borderRadius: '10px',
                        background: product.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '6px',
                      }}
                    >
                      <img
                        src={product.frontSrc}
                        alt={product.officialTitle}
                        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                      />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>{product.heroTitle}</div>
                      <div style={{ fontSize: '12px', fontFamily: '"DM Mono", monospace', opacity: 0.74 }}>
                        {variant.weightLabel} · {formatINR(variant.priceMinor)}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${product.heroTitle}`}
                          onClick={() => onUpdateSingleQty(item.productIndex, item.variantId, -1)}
                          style={{
                            width: '26px',
                            height: '26px',
                            borderRadius: '50%',
                            border: '1px solid rgba(32,26,32,0.22)',
                            background: '#fbf6f2',
                            cursor: 'pointer',
                          }}
                        >
                          −
                        </button>
                        <span style={{ fontFamily: '"DM Mono", monospace', fontSize: '12.5px', minWidth: '18px', textAlign: 'center' }}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${product.heroTitle}`}
                          onClick={() => onUpdateSingleQty(item.productIndex, item.variantId, 1)}
                          style={{
                            width: '26px',
                            height: '26px',
                            borderRadius: '50%',
                            border: '1px solid rgba(32,26,32,0.22)',
                            background: '#fbf6f2',
                            cursor: 'pointer',
                          }}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${product.heroTitle}`}
                          onClick={() => onRemoveSingle(item.productIndex, item.variantId)}
                          style={{
                            marginLeft: '6px',
                            border: 'none',
                            background: 'transparent',
                            fontSize: '11.5px',
                            fontFamily: '"DM Mono", monospace',
                            textDecoration: 'underline',
                            cursor: 'pointer',
                            color: '#201a20',
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <div style={{ fontFamily: '"DM Mono", monospace', fontWeight: 600, fontSize: '13.5px' }}>
                      {formatINR(variant.priceMinor * item.quantity)}
                    </div>
                  </div>
                );
              })}

              {/* Grouped 3-Pack Boxes */}
              {boxes.map((box) => {
                const unitMinor = computeBoxTotalMinor(box.productIndices);
                return (
                  <div
                    key={box.id}
                    style={{
                      padding: '12px',
                      borderRadius: '14px',
                      background: '#ffffff',
                      border: '1.5px solid rgba(32,26,32,0.16)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontWeight: 800, fontSize: '13px', textTransform: 'uppercase' }}>
                        Custom 3-Pack Box
                      </span>
                      <span style={{ fontFamily: '"DM Mono", monospace', fontWeight: 600, fontSize: '13.5px' }}>
                        {formatINR(unitMinor * box.quantity)}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '10px' }}>
                      {box.productIndices.map((pIdx, slot) => {
                        const p = QWILL_PRODUCTS[pIdx];
                        return (
                          <div
                            key={`${box.id}-${slot}`}
                            style={{
                              borderRadius: '8px',
                              background: p.color,
                              padding: '6px 4px',
                              textAlign: 'center',
                            }}
                          >
                            <img
                              src={p.frontSrc}
                              alt={p.heroTitle}
                              style={{ height: '42px', width: 'auto', objectFit: 'contain' }}
                            />
                            <div style={{ fontSize: '9.5px', fontWeight: 700, marginTop: '2px', lineHeight: 1.15 }}>
                              {p.heroTitle}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        aria-label="Decrease quantity of 3-pack box"
                        onClick={() => onUpdateBoxQty(box.id, -1)}
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '50%',
                          border: '1px solid rgba(32,26,32,0.22)',
                          background: '#fbf6f2',
                          cursor: 'pointer',
                        }}
                      >
                        −
                      </button>
                      <span style={{ fontFamily: '"DM Mono", monospace', fontSize: '12.5px' }}>
                        {box.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity of 3-pack box"
                        onClick={() => onUpdateBoxQty(box.id, 1)}
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '50%',
                          border: '1px solid rgba(32,26,32,0.22)',
                          background: '#fbf6f2',
                          cursor: 'pointer',
                        }}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        aria-label="Remove 3-pack box"
                        onClick={() => onRemoveBox(box.id)}
                        style={{
                          marginLeft: 'auto',
                          border: 'none',
                          background: 'transparent',
                          fontSize: '11.5px',
                          fontFamily: '"DM Mono", monospace',
                          textDecoration: 'underline',
                          cursor: 'pointer',
                          color: '#201a20',
                        }}
                      >
                        Remove box
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {/* Saved boxes from Firestore */}
          {user && savedBoxes.length > 0 && (
            <div style={{ marginTop: '6px' }}>
              <div
                style={{
                  fontFamily: '"DM Mono", monospace',
                  fontSize: '11px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  opacity: 0.72,
                  marginBottom: '8px',
                }}
              >
                Saved 3-Pack Mixes
              </div>
              <div style={{ display: 'grid', gap: '8px' }}>
                {savedBoxes.map((sb) => (
                  <div
                    key={sb.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '12px',
                      background: '#ffffff',
                      border: '1px solid rgba(32,26,32,0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '13px' }}>{sb.label}</div>
                      <div style={{ fontSize: '11.5px', fontFamily: '"DM Mono", monospace', opacity: 0.75 }}>
                        {sb.productIndices.map((i) => QWILL_PRODUCTS[i]?.heroTitle.split(' ')[1] || QWILL_PRODUCTS[i]?.heroTitle).join(' + ')} · {formatINR(sb.totalMinor)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => onAddSavedBoxToBasket(sb)}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '999px',
                          border: 'none',
                          background: '#201a20',
                          color: '#fbf6f2',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete saved box ${sb.label}`}
                        onClick={() => void onDeleteSavedBox(sb.id)}
                        style={{
                          padding: '6px 8px',
                          borderRadius: '999px',
                          border: '1px solid rgba(32,26,32,0.22)',
                          background: 'transparent',
                          color: '#201a20',
                          fontSize: '11px',
                          cursor: 'pointer',
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="drawer-foot">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '12px' }}>
            <span style={{ fontWeight: 600, fontSize: '14px' }}>Subtotal (INR)</span>
            <span
              data-testid="basket-subtotal"
              style={{ fontFamily: '"DM Mono", monospace', fontWeight: 700, fontSize: '20px' }}
            >
              {formatINR(subtotalMinor)}
            </span>
          </div>

          {permalink ? (
            <a
              href={permalink}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                height: '46px',
                borderRadius: '999px',
                background: '#201a20',
                color: '#fbf6f2',
                fontWeight: 700,
                fontSize: '14.5px',
                textDecoration: 'none',
              }}
            >
              Continue to Qwill.co.in Checkout ↗
            </a>
          ) : (
            <button
              type="button"
              disabled
              style={{
                width: '100%',
                height: '46px',
                borderRadius: '999px',
                border: 'none',
                background: 'rgba(32,26,32,0.2)',
                color: '#201a20',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'not-allowed',
              }}
            >
              Add items to checkout
            </button>
          )}
          <p style={{ margin: '8px 0 0', fontSize: '11.5px', textAlign: 'center', opacity: 0.72 }}>
            Checkout happens directly on Qwill’s official Shopify store (qwill.co.in).
          </p>
        </div>
      </div>
    </div>
  );
};
