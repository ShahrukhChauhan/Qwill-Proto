/**
 * §11 Fly-to-cart arc animation along 3 keyframes to #nav-basket,
 * followed by a scale bump on the basket chip and badge pop.
 */
export function flyPackToBasket(
  sourceEl: HTMLElement | null,
  imageSrc: string,
  options?: { delayMs?: number; onLand?: () => void }
): void {
  const delayMs = options?.delayMs ?? 0;
  const onLand = options?.onLand;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const basketEl = document.getElementById('nav-basket');
  if (reduced || !sourceEl || !basketEl) {
    if (delayMs > 0) {
      window.setTimeout(() => {
        bumpBasket();
        onLand?.();
      }, delayMs);
    } else {
      bumpBasket();
      onLand?.();
    }
    return;
  }

  const srcRect = sourceEl.getBoundingClientRect();
  const dstRect = basketEl.getBoundingClientRect();

  if (srcRect.width <= 0 || srcRect.height <= 0 || dstRect.width <= 0) {
    bumpBasket();
    onLand?.();
    return;
  }

  const srcCx = srcRect.left + srcRect.width / 2;
  const srcCy = srcRect.top + srcRect.height / 2;
  const dstCx = dstRect.left + dstRect.width / 2;
  const dstCy = dstRect.top + dstRect.height / 2;

  const dx = dstCx - srcCx;
  const dy = dstCy - srcCy;
  const lift = Math.min(160, 0.35 * Math.abs(dy) + 60);
  const k = Math.min(0.2, 30 / Math.max(1, srcRect.height));

  const flyer = document.createElement('img');
  flyer.src = imageSrc;
  flyer.alt = '';
  flyer.setAttribute('aria-hidden', 'true');
  flyer.style.position = 'fixed';
  flyer.style.left = `${srcRect.left}px`;
  flyer.style.top = `${srcRect.top}px`;
  flyer.style.width = `${srcRect.width}px`;
  flyer.style.height = `${srcRect.height}px`;
  flyer.style.objectFit = 'contain';
  flyer.style.zIndex = '70';
  flyer.style.pointerEvents = 'none';
  flyer.style.filter = 'drop-shadow(0 10px 14px rgba(0,0,0,0.25))';
  flyer.style.transformOrigin = 'center center';
  document.body.appendChild(flyer);

  const anim = flyer.animate(
    [
      {
        transform: 'translate(0px, 0px) scale(1) rotate(0deg)',
        opacity: 1,
        offset: 0,
      },
      {
        transform: `translate(${dx * 0.4}px, ${dy * 0.4 - lift}px) scale(${0.45 + k}) rotate(-10deg)`,
        opacity: 1,
        offset: 0.45,
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(-18deg)`,
        opacity: 0.15,
        offset: 1,
      },
    ],
    {
      duration: 900,
      delay: delayMs,
      easing: 'cubic-bezier(0.5, 0, 0.2, 1)',
      fill: 'forwards',
    }
  );

  const finish = () => {
    flyer.remove();
    bumpBasket();
    onLand?.();
  };

  anim.onfinish = finish;
  anim.oncancel = finish;
}

function bumpBasket(): void {
  const basket = document.getElementById('nav-basket');
  if (basket && typeof basket.animate === 'function') {
    basket.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.18)' },
        { transform: 'scale(1)' },
      ],
      { duration: 320, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' }
    );
  }
  const badge = document.getElementById('nav-badge');
  if (badge) {
    badge.classList.remove('pop');
    void badge.offsetWidth;
    badge.classList.add('pop');
  }
}
