import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { QWILL_BRAND } from '../data/qwillCatalog';

export type NavSectionKey = 'flavors' | 'inside' | 'shop' | 'range';
export type NavThemeMode = 'hero' | 'light' | 'dark';

interface NavBarProps {
  entered: boolean;
  activeSection: NavSectionKey;
  themeMode: NavThemeMode;
  badgeCount: number;
  onNavigate: (section: NavSectionKey) => void;
  onOpenBasket: () => void;
}

const NAV_LINKS: Array<{ key: NavSectionKey; label: string; href: string }> = [
  { key: 'flavors', label: 'Explore', href: '#flavors' },
  { key: 'inside', label: 'Inside', href: '#inside' },
  { key: 'shop', label: 'Shop', href: '#shop' },
  { key: 'range', label: 'Build a Box', href: '#range' },
];

export const NavBar: React.FC<NavBarProps> = ({
  entered,
  activeSection,
  themeMode,
  badgeCount,
  onNavigate,
  onOpenBasket,
}) => {
  const pillRef = useRef<HTMLDivElement | null>(null);
  const hiRef = useRef<HTMLSpanElement | null>(null);
  const linkRefs = useRef<Record<NavSectionKey, HTMLAnchorElement | null>>({
    flavors: null,
    inside: null,
    shop: null,
    range: null,
  });

  const updateHighlight = () => {
    const pill = pillRef.current;
    const hi = hiRef.current;
    const activeEl = linkRefs.current[activeSection];
    if (!pill || !hi || !activeEl) return;

    const left = activeEl.offsetLeft;
    const width = activeEl.offsetWidth;
    hi.style.left = `${left}px`;
    hi.style.width = `${width}px`;
  };

  useLayoutEffect(() => {
    updateHighlight();
  }, [activeSection, entered]);

  useEffect(() => {
    const onResize = () => updateHighlight();
    window.addEventListener('resize', onResize);
    void document.fonts?.ready?.then(updateHighlight);
    return () => window.removeEventListener('resize', onResize);
  }, [activeSection]);

  const navClasses = [
    entered ? 'entered' : '',
    themeMode === 'light' ? 'light' : '',
    themeMode === 'dark' ? 'dark' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <nav id="nav" className={navClasses} aria-label="Primary navigation">
      <a
        href="#flavors"
        className="nav-logo-link"
        aria-label="Qwill Dry Fruits"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('flavors');
        }}
      >
        <img
          src={themeMode === 'dark' ? QWILL_BRAND.logoWhiteSrc : QWILL_BRAND.logoBlackSrc}
          alt=""
          className="nav-logo-img"
        />
        <span className="nav-logo-wordmark">Dry Fruits</span>
      </a>

      <div ref={pillRef} className="nav-pill">
        <span ref={hiRef} className="nav-hi" aria-hidden="true" />
        {NAV_LINKS.map((item) => {
          const isActive = activeSection === item.key;
          return (
            <a
              key={item.key}
              ref={(el) => {
                linkRefs.current[item.key] = el;
              }}
              href={item.href}
              className={`nav-link${isActive ? ' active' : ''}`}
              aria-current={isActive ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.key);
              }}
            >
              {item.label}
            </a>
          );
        })}
      </div>

      <div className="nav-right">
        <span className="nav-offer" title={QWILL_BRAND.activeOffer.description}>
          {QWILL_BRAND.activeOffer.label}
        </span>

        <button
          id="nav-basket"
          type="button"
          aria-label={`Open shopping basket (${badgeCount} ${badgeCount === 1 ? 'item' : 'items'})`}
          onClick={onOpenBasket}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 7h12l1 12H5L6 7z" />
            <path d="M9 7a3 3 0 0 1 6 0" />
          </svg>
          <span id="nav-badge" data-testid="basket-badge">
            {badgeCount}
          </span>
        </button>

        <a
          href="#range"
          className="nav-cta"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('range');
          }}
        >
          Build a box
        </a>
      </div>
    </nav>
  );
};
