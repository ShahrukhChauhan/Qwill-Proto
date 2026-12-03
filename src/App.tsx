import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  DEFAULT_PRODUCT_INDEX,
  PRODUCT_COUNT,
  QWILL_PRODUCTS,
  getProductByHandle,
  getProductByIndex,
} from './data/qwillCatalog';
import {
  clamp,
  computeBasketTotals,
  computeTravellerState,
  getArcSlot,
  getFlipDurationMs,
  getStepTargetAngle,
  lerp,
  mapInsideScroll,
  sanitizeCartBoxes,
  sanitizeCartSingleItems,
  sineEaseInOut,
  solveCubicBezier,
  type CartBoxItem,
  type CartSingleItem,
  type PackScreenState,
} from './utils/storefrontMath';
import { PackStage, type PackRenderSlot } from './three/PackStage';
import { Fallback2DStage, type Fallback2DItem } from './components/Fallback2DStage';
import { IntroOverlay } from './components/IntroOverlay';
import { NavBar, type NavSectionKey, type NavThemeMode } from './components/NavBar';
import { HeroCarousel } from './components/HeroCarousel';
import { InsideSection } from './components/InsideSection';
import { ShopSection } from './components/ShopSection';
import { BuilderSection } from './components/BuilderSection';
import { ProductDetailModal } from './components/ProductDetailModal';
import { BasketDrawer } from './components/BasketDrawer';
import { flyPackToBasket } from './utils/flyToCart';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  deleteSavedBoxFromFirestore,
  ensureUserAccountDoc,
  saveCustomBoxToFirestore,
  subscribeSavedBoxes,
  subscribeUserAccount,
  syncUserStoreState,
  type SavedBoxDoc,
} from './services/userStore';

const LOCAL_STORAGE_KEY = 'qwill_storefront_v1';

interface PersistedState {
  selectedProductIndex: number;
  cartSingleItems: CartSingleItem[];
  cartBoxes: CartBoxItem[];
}

function readLocalState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      return {
        selectedProductIndex: DEFAULT_PRODUCT_INDEX,
        cartSingleItems: [],
        cartBoxes: [],
      };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const idx = Number(parsed.selectedProductIndex);
    return {
      selectedProductIndex:
        Number.isInteger(idx) && idx >= 0 && idx < PRODUCT_COUNT ? idx : DEFAULT_PRODUCT_INDEX,
      cartSingleItems: sanitizeCartSingleItems(parsed.cartSingleItems),
      cartBoxes: sanitizeCartBoxes(parsed.cartBoxes),
    };
  } catch {
    return {
      selectedProductIndex: DEFAULT_PRODUCT_INDEX,
      cartSingleItems: [],
      cartBoxes: [],
    };
  }
}

function parseHashHandle(): string | null {
  const h = window.location.hash || '';
  const m = /^#product\/([^/?#]+)/i.exec(h);
  return m ? decodeURIComponent(m[1]) : null;
}

export default function App() {
  const initialLocal = useRef<PersistedState>(readLocalState());
  const reducedMotionRef = useRef<boolean>(
    typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const autostartRef = useRef<boolean>(
    typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1'
  );
  const skipIntro = reducedMotionRef.current || autostartRef.current;

  // UI React states (discrete changes only)
  const [introVisible, setIntroVisible] = useState(!skipIntro);
  const [entered, setEntered] = useState(skipIntro);
  const [activeIndex, setActiveIndex] = useState<number>(DEFAULT_PRODUCT_INDEX);
  const [swapDirection, setSwapDirection] = useState<number>(1);
  const [autoplay, setAutoplay] = useState<boolean>(!reducedMotionRef.current);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [activeNav, setActiveNav] = useState<NavSectionKey>('flavors');
  const [navTheme, setNavTheme] = useState<NavThemeMode>('hero');
  const [frameScale, setFrameScale] = useState<number>(1);

  const [revealColor, setRevealColor] = useState<string>('transparent');
  const [revealMask, setRevealMask] = useState<string>('');

  const [modalHandle, setModalHandle] = useState<string | null>(() => parseHashHandle());
  const [basketOpen, setBasketOpen] = useState<boolean>(false);

  const [cartSingleItems, setCartSingleItems] = useState<CartSingleItem[]>(
    initialLocal.current.cartSingleItems
  );
  const [cartBoxes, setCartBoxes] = useState<CartBoxItem[]>(initialLocal.current.cartBoxes);

  // Firebase auth & saved boxes state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [savedBoxes, setSavedBoxes] = useState<SavedBoxDoc[]>([]);

  // Stage mode: WebGL PackStage or 2D fallback (also shown seamlessly while Three.js boots)
  const [stageReady, setStageReady] = useState<boolean>(false);
  const [useFallback2D, setUseFallback2D] = useState<boolean>(false);
  const [fallbackItems, setFallbackItems] = useState<Fallback2DItem[]>([]);

  // DOM Refs
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const packStageRef = useRef<PackStage | null>(null);
  const insideSectionRef = useRef<HTMLElement | null>(null);
  const shopSectionRef = useRef<HTMLElement | null>(null);
  const rangeSectionRef = useRef<HTMLElement | null>(null);
  const inBarRef = useRef<HTMLDivElement | null>(null);
  const inFrontRef = useRef<HTMLDivElement | null>(null);
  const inDarkRef = useRef<HTMLDivElement | null>(null);
  const stormLayerRef = useRef<HTMLDivElement | null>(null);
  const liveCardPkRefs = useRef<Array<HTMLElement | null>>([]);

  // Choreography mutable ref (zero 60Hz React re-renders)
  const choreoRef = useRef({
    entered: skipIntro,
    target: DEFAULT_PRODUCT_INDEX,
    pos: skipIntro ? DEFAULT_PRODUCT_INDEX : -2.6,
    slideActive: false,
    slideStart: 0,
    slideDur: 1700,
    slideFrom: skipIntro ? DEFAULT_PRODUCT_INDEX : -2.6,
    slideTo: DEFAULT_PRODUCT_INDEX,
    slideMode: (skipIntro ? 'none' : 'entrance') as 'none' | 'entrance' | 'glide',
    swapFired: true,
    nextColor: QWILL_PRODUCTS[DEFAULT_PRODUCT_INDEX].color,
    nextIdx: DEFAULT_PRODUCT_INDEX,
    revealActive: false,
    revealStart: 0,
    revealColor: 'transparent',
    lastInteraction: performance.now(),
    isDragging: false,
    dragStartX: 0,
    dragStartPos: DEFAULT_PRODUCT_INDEX,
    dragMoved: false,
    dragVelocity: 0,
    lastPointerX: 0,
    lastPointerTime: 0,
    step: 0,
    flipAngle: 0,
    flipFrom: 0,
    flipTo: 0,
    flipStart: 0,
    flipDur: 720,
    flipActive: false,
    liveCardTilt: null as { x: number; y: number } | null,
    pokeActive: false,
    pokeStart: 0,
    mobileCardsCentered: false,
    smoothScrollActive: false,
    smoothTarget: 0,
    smoothCurrent: 0,
    lastFallbackPaint: 0,
    lastNav: 'flavors' as NavSectionKey,
    lastTheme: 'hero' as NavThemeMode,
  });

  // Persist cart & active selection locally and to Firestore
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const skipRemoteSyncRef = useRef(false);

  useEffect(() => {
    const state: PersistedState = {
      selectedProductIndex: activeIndex,
      cartSingleItems,
      cartBoxes,
    };
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }

    if (userRef.current && !skipRemoteSyncRef.current) {
      void syncUserStoreState(userRef.current.uid, state).catch(() => {
        // Logged by handleFirestoreError
      });
    }
  }, [activeIndex, cartSingleItems, cartBoxes]);

  // Body lock while intro is visible
  useEffect(() => {
    if (introVisible) {
      document.body.classList.add('locked');
    } else {
      document.body.classList.remove('locked');
    }
    return () => {
      document.body.classList.remove('locked');
    };
  }, [introVisible]);

  // Hash modal routing (#product/<handle>)
  useEffect(() => {
    const onHashChange = () => {
      setModalHandle(parseHashHandle());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openProductModal = useCallback((handle: string) => {
    const targetHash = `#product/${encodeURIComponent(handle)}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    setModalHandle(handle);
  }, []);

  const closeProductModal = useCallback(() => {
    if (window.location.hash.startsWith('#product/')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setModalHandle(null);
  }, []);

  // Firebase Auth & Firestore subscriptions
  useEffect(() => {
    let unsubUserDoc: (() => void) | null = null;
    let unsubSaved: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      unsubUserDoc?.();
      unsubSaved?.();
      unsubUserDoc = null;
      unsubSaved = null;

      if (!nextUser) {
        setSavedBoxes([]);
        return;
      }

      const local = readLocalState();
      await ensureUserAccountDoc(nextUser, local).catch(() => {});

      unsubUserDoc = subscribeUserAccount(nextUser.uid, (remote) => {
        skipRemoteSyncRef.current = true;
        if (remote.cartSingleItems.length > 0 || remote.cartBoxes.length > 0) {
          setCartSingleItems(remote.cartSingleItems);
          setCartBoxes(remote.cartBoxes);
        }
        window.setTimeout(() => {
          skipRemoteSyncRef.current = false;
        }, 50);
      });

      unsubSaved = subscribeSavedBoxes(nextUser.uid, (list) => {
        setSavedBoxes(list);
      });
    });

    return () => {
      unsubAuth();
      unsubUserDoc?.();
      unsubSaved?.();
    };
  }, []);

  // Finish reveal immediately when starting a new swap or completing reveal
  const finishReveal = useCallback((colorToApply: string) => {
    const ch = choreoRef.current;
    document.documentElement.style.setProperty('--flav', colorToApply);
    ch.revealActive = false;
    setRevealColor('transparent');
    setRevealMask('');
  }, []);

  const applySwapVisuals = useCallback(
    (nextTarget: number, dir: number) => {
      const idx = ((Math.round(nextTarget) % PRODUCT_COUNT) + PRODUCT_COUNT) % PRODUCT_COUNT;
      const prod = getProductByIndex(idx);
      const ch = choreoRef.current;

      setSwapDirection(dir);
      setActiveIndex(idx);

      if (reducedMotionRef.current) {
        document.documentElement.style.setProperty('--flav', prod.color);
        ch.revealActive = false;
        setRevealColor('transparent');
        setRevealMask('');
        return;
      }

      if (ch.revealActive && ch.revealColor !== 'transparent') {
        document.documentElement.style.setProperty('--flav', ch.revealColor);
      }

      ch.revealActive = true;
      ch.revealStart = performance.now();
      ch.revealColor = prod.color;
      setRevealColor(prod.color);
    },
    []
  );

  const goTo = useCallback(
    (newTarget: number, customDurMs?: number) => {
      const ch = choreoRef.current;
      const roundedTarget = Math.round(newTarget);
      ch.lastInteraction = performance.now();

      const oldIdx = ((Math.round(ch.target) % PRODUCT_COUNT) + PRODUCT_COUNT) % PRODUCT_COUNT;
      const newIdx = ((roundedTarget % PRODUCT_COUNT) + PRODUCT_COUNT) % PRODUCT_COUNT;
      const dir = roundedTarget >= ch.target ? 1 : -1;

      if (ch.revealActive && ch.revealColor !== 'transparent') {
        finishReveal(ch.revealColor);
      }

      ch.target = roundedTarget;
      const deltaSlots = Math.abs(roundedTarget - ch.pos);

      if (reducedMotionRef.current) {
        ch.pos = roundedTarget;
        ch.slideActive = false;
        ch.swapFired = true;
        if (oldIdx !== newIdx) {
          applySwapVisuals(roundedTarget, dir);
        }
        return;
      }

      const dur =
        customDurMs ?? 650 + 160 * Math.max(0, Math.round(Math.abs(roundedTarget - ch.pos)) - 1);

      ch.slideFrom = ch.pos;
      ch.slideTo = roundedTarget;
      ch.slideStart = performance.now();
      ch.slideDur = Math.max(380, dur);
      ch.slideMode = 'glide';
      ch.slideActive = true;
      ch.nextIdx = newIdx;
      ch.nextColor = getProductByIndex(newIdx).color;

      if (deltaSlots < 0.05) {
        ch.swapFired = true;
        if (oldIdx !== newIdx) applySwapVisuals(roundedTarget, dir);
      } else {
        ch.swapFired = false;
      }
    },
    [applySwapVisuals, finishReveal]
  );

  // Intro completion -> entrance carousel sweep (§7)
  const handleIntroComplete = useCallback(() => {
    const ch = choreoRef.current;
    setIntroVisible(false);
    setEntered(true);
    ch.entered = true;
    ch.lastInteraction = performance.now();
    document.body.classList.remove('locked');

    if (reducedMotionRef.current) {
      ch.pos = DEFAULT_PRODUCT_INDEX;
      ch.target = DEFAULT_PRODUCT_INDEX;
      ch.slideActive = false;
      return;
    }

    ch.pos = -2.6;
    ch.target = DEFAULT_PRODUCT_INDEX;
    ch.slideFrom = -2.6;
    ch.slideTo = DEFAULT_PRODUCT_INDEX;
    ch.slideStart = performance.now();
    ch.slideDur = 1700;
    ch.slideMode = 'entrance';
    ch.slideActive = true;
    ch.swapFired = true;
  }, []);

  // Init default background color & stage WebGL / 2D fallback
  useEffect(() => {
    document.documentElement.style.setProperty('--flav', QWILL_PRODUCTS[DEFAULT_PRODUCT_INDEX].color);
    let mounted = true;

    const canvas = glCanvasRef.current;
    if (!canvas) {
      setUseFallback2D(true);
      return;
    }

    const stage = new PackStage(canvas);
    packStageRef.current = stage;

    void stage.init().then((ok) => {
      if (!mounted) return;
      choreoRef.current.lastInteraction = performance.now();
      if (ok) {
        setStageReady(true);
      } else {
        setUseFallback2D(true);
      }
    });

    return () => {
      mounted = false;
      stage.dispose();
      packStageRef.current = null;
    };
  }, []);

  // Keyboard arrows on hero carousel (§6)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalHandle || basketOpen || introVisible) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const heroEl = document.getElementById('flavors');
        if (!heroEl) return;
        const rect = heroEl.getBoundingClientRect();
        const visibleRatio = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0)) / Math.max(1, rect.height);
        if (visibleRatio < 0.5) return;

        e.preventDefault();
        goTo(choreoRef.current.target + (e.key === 'ArrowRight' ? 1 : -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [basketOpen, goTo, introVisible, modalHandle]);

  // Desktop smooth wheel scrolling (§6)
  useEffect(() => {
    const ch = choreoRef.current;

    const onWheel = (e: WheelEvent) => {
      if (reducedMotionRef.current || introVisible || basketOpen || modalHandle) return;
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const isCoarseTouch =
        navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches;
      if (isCoarseTouch) return;

      e.preventDefault();
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (!ch.smoothScrollActive) {
        ch.smoothCurrent = window.scrollY;
        ch.smoothTarget = window.scrollY;
        ch.smoothScrollActive = true;
      }
      ch.smoothTarget = clamp(ch.smoothTarget + e.deltaY, 0, maxScroll);
    };

    const stopSmooth = () => {
      ch.smoothScrollActive = false;
    };

    const onKeyScroll = (e: KeyboardEvent) => {
      if (
        ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', 'Home', 'End'].includes(e.code)
      ) {
        stopSmooth();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerdown', stopSmooth, { passive: true });
    window.addEventListener('keydown', onKeyScroll);

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerdown', stopSmooth);
      window.removeEventListener('keydown', onKeyScroll);
    };
  }, [introVisible, basketOpen, modalHandle]);

  // Main unified requestAnimationFrame choreography loop
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();

    const syncSizes = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isPhone = vw < 820;
      const scale = isPhone ? Math.min(vw / 390, vh / 780) : Math.min(vw / 1440, vh / 900);
      setFrameScale(scale);
      if (glCanvasRef.current) {
        glCanvasRef.current.style.height = `${vh}px`;
      }
      packStageRef.current?.resize(vw, vh);
    };

    syncSizes();
    window.addEventListener('resize', syncSizes);

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(64, Math.max(1, now - lastNow));
      lastNow = now;
      const ch = choreoRef.current;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isPhone = vw < 820;
      const heroEl = document.getElementById('flavors');
      const heroH = heroEl ? heroEl.clientHeight : vh;
      const u = isPhone ? Math.min(vw / 560, heroH / 980) : Math.min(vw / 1440, vh / 900);
      const xSpread = isPhone ? 1.02 : 1;

      // 1. Desktop smooth scrolling glide
      if (ch.smoothScrollActive) {
        const factor = 1 - Math.exp(-dt / 120);
        ch.smoothCurrent += (ch.smoothTarget - ch.smoothCurrent) * factor;
        if (Math.abs(ch.smoothTarget - ch.smoothCurrent) <= 0.5) {
          window.scrollTo(0, ch.smoothTarget);
          ch.smoothScrollActive = false;
        } else {
          window.scrollTo(0, ch.smoothCurrent);
        }
      }

      // 2. Hero Autoplay trigger
      if (
        autoplay &&
        ch.entered &&
        !ch.isDragging &&
        !ch.slideActive &&
        document.visibilityState === 'visible' &&
        heroEl
      ) {
        const hRect = heroEl.getBoundingClientRect();
        const vis =
          Math.max(0, Math.min(hRect.bottom, vh) - Math.max(hRect.top, 0)) / Math.max(1, hRect.height);
        if (vis >= 0.6 && now - ch.lastInteraction >= 3200) {
          goTo(ch.target + 1);
        }
      }

      // 3. Hero Slide interpolation
      if (ch.slideActive) {
        const t = clamp((now - ch.slideStart) / ch.slideDur, 0, 1);
        const eased =
          ch.slideMode === 'entrance'
            ? solveCubicBezier(t, 0.16, 1, 0.3, 1)
            : solveCubicBezier(t, 0.25, 0.75, 0.2, 1);

        ch.pos = lerp(ch.slideFrom, ch.slideTo, eased);

        if (ch.slideMode === 'glide' && !ch.swapFired && t >= 0.12) {
          ch.swapFired = true;
          const dir = ch.slideTo >= ch.slideFrom ? 1 : -1;
          applySwapVisuals(ch.slideTo, dir);
        }

        if (t >= 1) {
          ch.pos = ch.slideTo;
          ch.slideActive = false;
          ch.lastInteraction = now;
        }
      }

      // 4. Feathered circular colour reveal mask
      if (ch.revealActive) {
        const rt = clamp((now - ch.revealStart) / 420, 0, 1);
        const reased = solveCubicBezier(rt, 0.25, 0.75, 0.2, 1);
        const cx = vw / 2;
        const cy = isPhone ? heroH * 0.4 : heroH / 2 - 78 * u;
        const maxCorner = Math.max(
          Math.hypot(cx, cy),
          Math.hypot(vw - cx, cy),
          Math.hypot(cx, heroH - cy),
          Math.hypot(vw - cx, heroH - cy)
        );
        const R = 1.45 * maxCorner;
        const r = R * reased;
        const f = Math.max(60, 0.35 * r);
        setRevealMask(
          `radial-gradient(circle at ${cx.toFixed(1)}px ${cy.toFixed(1)}px, #000 ${Math.max(0, r - f).toFixed(1)}px, transparent ${r.toFixed(1)}px)`
        );
        if (rt >= 1) {
          finishReveal(ch.revealColor);
        }
      }

      // 5. Read Section rects
      const insideEl = insideSectionRef.current;
      const shopEl = shopSectionRef.current;
      const rangeEl = rangeSectionRef.current;

      const insideRect = insideEl?.getBoundingClientRect();
      const shopRect = shopEl?.getBoundingClientRect();
      const rangeRect = rangeEl?.getBoundingClientRect();

      // Update Nav active link & theme (§12)
      let nextNav: NavSectionKey = 'flavors';
      const cut = vh * 0.35;
      if (insideRect && insideRect.top <= cut) nextNav = 'inside';
      if (shopRect && shopRect.top <= cut) nextNav = 'shop';
      if (rangeRect && rangeRect.top <= cut) nextNav = 'range';
      if (nextNav !== ch.lastNav) {
        ch.lastNav = nextNav;
        setActiveNav(nextNav);
      }

      let nextTheme: NavThemeMode = 'hero';
      if (rangeRect && rangeRect.top <= 60) nextTheme = 'dark';
      else if (shopRect && shopRect.top <= 60) nextTheme = 'light';
      if (nextTheme !== ch.lastTheme) {
        ch.lastTheme = nextTheme;
        setNavTheme(nextTheme);
      }

      // 6. Section 2 fixed #inFront pin + scroll mapping + flip + storm (§8)
      let p1 = 0;
      let p3 = 0;
      let qStorm = 0;

      if (insideRect) {
        p1 = clamp(1 - insideRect.top / Math.max(1, vh), 0, 1);
        const { step, q } = mapInsideScroll(insideRect.top, insideRect.height, vh);
        qStorm = q;

        if (step !== ch.step) {
          ch.step = step;
          setActiveStep(step);
          const targetAngle = getStepTargetAngle(step);
          if (reducedMotionRef.current) {
            ch.flipAngle = targetAngle;
            ch.flipActive = false;
          } else {
            ch.flipFrom = ch.flipAngle;
            ch.flipTo = targetAngle;
            ch.flipStart = now;
            ch.flipDur = getFlipDurationMs(targetAngle - ch.flipAngle);
            ch.flipActive = true;
          }
        }

        if (ch.flipActive) {
          const ft = clamp((now - ch.flipStart) / ch.flipDur, 0, 1);
          ch.flipAngle = lerp(ch.flipFrom, ch.flipTo, sineEaseInOut(ft));
          if (ft >= 1) {
            ch.flipAngle = ch.flipTo;
            ch.flipActive = false;
          }
        }

        const inFrontEl = inFrontRef.current;
        if (inFrontEl) {
          const intersects = insideRect.bottom > 0 && insideRect.top < vh;
          inFrontEl.classList.toggle('active', intersects);
          if (intersects) {
            const pinY =
              insideRect.top > 0
                ? insideRect.top
                : insideRect.bottom < vh
                  ? insideRect.bottom - vh
                  : 0;
            inFrontEl.style.transform = `translateY(${pinY.toFixed(2)}px)`;

            const frameFade = 1 - clamp(4 * q, 0, 1);
            const stageFront = inFrontEl.querySelector<HTMLElement>('.stage-frame');
            const numBack = insideEl?.querySelector<HTMLElement>('.in-num');
            if (stageFront) stageFront.style.opacity = `${frameFade}`;
            if (numBack) numBack.style.opacity = `${frameFade}`;
          }
        }

        if (inDarkRef.current) {
          inDarkRef.current.style.opacity = `${clamp(3.5 * q, 0, 1) * 0.42}`;
        }

        // Update 20 storm pieces directly
        if (stormLayerRef.current) {
          const pieces = stormLayerRef.current.children;
          const R = 0.55 * Math.hypot(vw, vh);
          const baseSize = 0.085 * Math.min(vw, vh);
          const hideAll = q <= 0 || q >= 1 || reducedMotionRef.current;
          for (let i = 0; i < pieces.length; i++) {
            const el = pieces[i] as HTMLElement;
            if (hideAll) {
              el.style.opacity = '0';
              continue;
            }
            const angle = Number(el.dataset.angle || 0);
            const phase = Number(el.dataset.phase || 0);
            const spin = Number(el.dataset.spin || 180);
            const sizeFactor = Number(el.dataset.size || 1);

            const s = clamp((q - 0.45 * phase) / 0.55, 0, 1);
            if (s <= 0 || s >= 1) {
              el.style.opacity = '0';
              continue;
            }
            const radius = (0.06 + Math.pow(s, 1.5) * 0.95) * R;
            const px = Math.cos(angle) * radius;
            const py = Math.sin(angle) * radius * 0.8;
            const sc = (0.2 + 1.7 * s) * sizeFactor;
            const op = Math.sin(Math.PI * s) * clamp(5 * q, 0, 1) * clamp(6 * (1 - q), 0, 1);

            el.style.width = `${baseSize.toFixed(1)}px`;
            el.style.height = `${baseSize.toFixed(1)}px`;
            el.style.transform = `translate(calc(-50% + ${px.toFixed(1)}px), calc(-50% + ${py.toFixed(1)}px)) scale(${sc.toFixed(3)}) rotate(${(spin * s).toFixed(1)}deg)`;
            el.style.opacity = `${op.toFixed(3)}`;
          }
        }
      }

      if (shopRect) {
        p3 = clamp((vh - shopRect.top) / (0.7 * Math.max(1, vh)), 0, 1);
        if (isPhone && p3 > 0 && !ch.mobileCardsCentered) {
          ch.mobileCardsCentered = true;
          const selectedIdx =
            ((Math.round(ch.target) % PRODUCT_COUNT) + PRODUCT_COUNT) % PRODUCT_COUNT;
          const cardEl = liveCardPkRefs.current[selectedIdx]?.closest('.card') as HTMLElement | null;
          cardEl?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      }

      // 7. Build 11 pooled hero arc slots + 1 traveller (§6 & §10)
      const cxHero = vw / 2;
      const cyHero = isPhone ? heroH * 0.4 : heroH / 2 - 78 * u;
      const heroScrollOffset = heroEl ? heroEl.getBoundingClientRect().top : 0;

      const floorPos = Math.floor(ch.pos);
      const jT = Math.round(ch.target);
      const heroFade = 1 - clamp(1.6 * p1, 0, 1);

      const slots: PackRenderSlot[] = [];
      const fallbackFrame: Fallback2DItem[] = [];

      const idleFloat = (j: number): { dy: number; rz: number } => {
        if (reducedMotionRef.current) return { dy: 0, rz: 0 };
        const b = Math.sin((now / 4600) * Math.PI * 2 + 1.37 * j);
        return {
          dy: -(0.5 * b + 0.5) * 9 * u,
          rz: 0.4 * b,
        };
      };

      for (let j = floorPos - 5; j <= floorPos + 5; j++) {
        if (j === jT) continue; // Traveller draws jT separately
        const pIdx = ((j % PRODUCT_COUNT) + PRODUCT_COUNT) % PRODUCT_COUNT;
        const k = j - ch.pos;
        const arc = getArcSlot(k, u, xSpread);
        const flt = idleFloat(j);
        const op = arc.op * heroFade;

        const state: PackScreenState = {
          x: cxHero + arc.dx,
          y: cyHero + arc.dy + flt.dy + heroScrollOffset,
          h: arc.h,
          rz: arc.rz + flt.rz,
          ry: arc.ry,
          rx: 0,
          z: arc.z,
          op,
          sx: 1,
          sy: 1,
          shadow: 1,
        };
        slots.push({ productIndex: pIdx, state, slotOffsetK: k });
        if (op > 0.01) {
          fallbackFrame.push({
            key: `arc-${j}`,
            productIndex: pIdx,
            state,
            slotOffsetK: k,
          });
        }
      }

      // Traveller anchors A (hero), B (section 2), C (live shop card)
      const travProdIdx = ((jT % PRODUCT_COUNT) + PRODUCT_COUNT) % PRODUCT_COUNT;
      const kTrav = jT - ch.pos;
      const arcTrav = getArcSlot(kTrav, u, xSpread);
      const fltTrav = idleFloat(jT);
      const A: PackScreenState = {
        x: cxHero + arcTrav.dx,
        y: cyHero + arcTrav.dy + fltTrav.dy + heroScrollOffset,
        h: arcTrav.h,
        rz: arcTrav.rz + fltTrav.rz,
        ry: arcTrav.ry,
        rx: 0,
        z: arcTrav.z,
        op: arcTrav.op,
        sx: 1,
        sy: 1,
        shadow: 1,
      };

      const inBarRect = inBarRef.current?.getBoundingClientRect();
      const bob = reducedMotionRef.current ? 0 : Math.sin((now / 2600) * Math.PI * 2) * 6;
      const stormSpin = reducedMotionRef.current ? 0 : 720 * qStorm;
      const B: PackScreenState =
        inBarRect && inBarRect.height > 0
          ? {
              x: inBarRect.left + inBarRect.width / 2,
              y: inBarRect.top + inBarRect.height / 2 + bob,
              h: inBarRect.height,
              rz: 14,
              ry: ch.flipAngle + stormSpin,
              rx: 0,
              z: 0,
              op: 1,
              sx: 1,
              sy: 1,
              shadow: 1,
            }
          : A;

      const pkEl = liveCardPkRefs.current[travProdIdx];
      const pkRect = pkEl?.getBoundingClientRect();
      const tiltX = ch.liveCardTilt?.x ?? 0;
      const tiltY = ch.liveCardTilt?.y ?? 0;
      let pokeSx = 1;
      let pokeSy = 1;
      if (ch.pokeActive && !reducedMotionRef.current) {
        const pt = (now - ch.pokeStart) / 500;
        if (pt >= 1) {
          ch.pokeActive = false;
        } else if (pt < 0.3) {
          const s = pt / 0.3;
          pokeSx = lerp(1, 1.06, s);
          pokeSy = lerp(1, 0.93, s);
        } else if (pt < 0.6) {
          const s = (pt - 0.3) / 0.3;
          pokeSx = lerp(1.06, 0.97, s);
          pokeSy = lerp(0.93, 1.04, s);
        } else {
          const s = (pt - 0.6) / 0.4;
          pokeSx = lerp(0.97, 1, s);
          pokeSy = lerp(1.04, 1, s);
        }
      }

      const nearestTurn = Math.round(ch.flipAngle / 360) * 360;
      const C: PackScreenState =
        pkRect && pkRect.height > 0
          ? {
              x: pkRect.left + pkRect.width / 2,
              y: pkRect.top + pkRect.height / 2,
              h: pkRect.height * 0.96,
              rz: 0,
              ry: nearestTurn + tiltX * 14,
              rx: -tiltY * 14,
              z: 14,
              op: 1,
              sx: pokeSx,
              sy: pokeSy,
              shadow: 0.7,
            }
          : B;

      const travellerState = computeTravellerState(A, B, C, p1, p3);
      slots.push({
        productIndex: travProdIdx,
        state: travellerState,
        slotOffsetK: p1 < 0.1 ? kTrav : undefined,
      });
      fallbackFrame.push({
        key: 'traveller',
        productIndex: travProdIdx,
        state: travellerState,
        slotOffsetK: p1 < 0.1 ? kTrav : undefined,
      });

      if (packStageRef.current && stageReady && !useFallback2D) {
        packStageRef.current.render(slots);
      } else if (now - ch.lastFallbackPaint >= 32) {
        ch.lastFallbackPaint = now;
        setFallbackItems(fallbackFrame);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncSizes);
    };
  }, [applySwapVisuals, autoplay, finishReveal, goTo, stageReady, useFallback2D]);

  // Hero drag / flick / tap raycast handlers (§6)
  const handleArcPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const ch = choreoRef.current;
    ch.isDragging = true;
    ch.dragStartX = e.clientX;
    ch.dragStartPos = ch.pos;
    ch.dragMoved = false;
    ch.dragVelocity = 0;
    ch.lastPointerX = e.clientX;
    ch.lastPointerTime = performance.now();
    ch.lastInteraction = performance.now();
  };

  const handleArcPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ch = choreoRef.current;
    if (!ch.isDragging) return;
    const dx = e.clientX - ch.dragStartX;
    const now = performance.now();
    ch.lastInteraction = now;

    if (!ch.dragMoved && Math.abs(dx) > 6) {
      ch.dragMoved = true;
      ch.slideActive = false;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
      document.body.classList.add('dragging');
    }

    if (ch.dragMoved) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isPhone = vw < 820;
      const heroEl = document.getElementById('flavors');
      const heroH = heroEl ? heroEl.clientHeight : vh;
      const u = isPhone ? Math.min(vw / 560, heroH / 980) : Math.min(vw / 1440, vh / 900);
      const xSpread = isPhone ? 1.02 : 1;
      const slotPx = Math.max(80, 245 * u * xSpread);

      const newPos = ch.dragStartPos - dx / slotPx;
      const dtMs = Math.max(4, now - ch.lastPointerTime);
      const instV = (newPos - ch.pos) / dtMs;
      ch.dragVelocity = lerp(ch.dragVelocity, instV, 0.4);
      ch.pos = newPos;
      ch.lastPointerX = e.clientX;
      ch.lastPointerTime = now;
    }
  };

  const handleArcPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const ch = choreoRef.current;
    if (!ch.isDragging) return;
    ch.isDragging = false;
    document.body.classList.remove('dragging');

    if (ch.dragMoved) {
      const snapTo = Math.round(ch.pos + clamp(ch.dragVelocity * 220, -2, 2));
      const snapDur = Math.max(380, 650 * Math.min(1, Math.abs(snapTo - ch.pos) + 0.35));
      if (e.type !== 'pointercancel' || Math.abs(ch.pos - Math.round(ch.pos)) > 0.02) {
        goTo(snapTo, snapDur);
      }
      return;
    }

    // Tap/click <= 6px: raycast hit pack
    const hit = packStageRef.current?.hitTestHeroPack(e.clientX, e.clientY);
    if (hit && Math.abs(hit.slotOffsetK) > 0.35) {
      goTo(ch.target + Math.round(hit.slotOffsetK));
    }
  };

  const handleArcHoverMove = (clientX: number, clientY: number): boolean => {
    const hit = packStageRef.current?.hitTestHeroPack(clientX, clientY);
    return Boolean(hit);
  };

  // Section 2 step icon smooth scroll
  const handleSelectInsideStep = (step: number) => {
    const insideEl = insideSectionRef.current;
    if (!insideEl) return;
    const vh = window.innerHeight;
    const totalScrollable = Math.max(1, insideEl.offsetHeight - vh);
    const pMid = step * 0.19 + 0.095;
    const targetY = insideEl.offsetTop + pMid * totalScrollable;
    choreoRef.current.smoothScrollActive = false;
    window.scrollTo({
      top: targetY,
      behavior: reducedMotionRef.current ? 'auto' : 'smooth',
    });
  };

  // Nav smooth jump
  const handleNavigateSection = (key: NavSectionKey) => {
    const targetEl = document.getElementById(key);
    if (!targetEl) return;
    choreoRef.current.smoothScrollActive = false;
    window.scrollTo({
      top: targetEl.offsetTop,
      behavior: reducedMotionRef.current ? 'auto' : 'smooth',
    });
  };

  // Cart & Basket mutations
  const addSingleToBasket = (productIndex: number, variantId: number, quantity = 1) => {
    setCartSingleItems((prev) => {
      const existingIdx = prev.findIndex(
        (item) => item.productIndex === productIndex && item.variantId === variantId
      );
      if (existingIdx >= 0) {
        return prev.map((item, i) =>
          i === existingIdx ? { ...item, quantity: Math.min(99, item.quantity + quantity) } : item
        );
      }
      return [...prev, { productIndex, variantId, quantity }];
    });
  };

  const handleShopAddSingle = (productIndex: number, sourceEl: HTMLElement | null) => {
    const product = getProductByIndex(productIndex);
    const variant = product.variants[0];
    if (!variant || !variant.available) return;

    flyPackToBasket(sourceEl, product.frontSrc, {
      onLand: () => addSingleToBasket(productIndex, variant.id, 1),
    });
  };

  const handleAddBoxToBasket = (productIndices: [number, number, number]) => {
    const variantIds: [number, number, number] = [
      getProductByIndex(productIndices[0]).variants[0].id,
      getProductByIndex(productIndices[1]).variants[0].id,
      getProductByIndex(productIndices[2]).variants[0].id,
    ];
    const id = `box_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setCartBoxes((prev) => [...prev, { id, productIndices, variantIds, quantity: 1 }]);
  };

  const handleUpdateSingleQty = (productIndex: number, variantId: number, delta: number) => {
    setCartSingleItems((prev) =>
      prev
        .map((item) =>
          item.productIndex === productIndex && item.variantId === variantId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveSingle = (productIndex: number, variantId: number) => {
    setCartSingleItems((prev) =>
      prev.filter((item) => !(item.productIndex === productIndex && item.variantId === variantId))
    );
  };

  const handleUpdateBoxQty = (boxId: string, delta: number) => {
    setCartBoxes((prev) =>
      prev
        .map((box) => (box.id === boxId ? { ...box, quantity: box.quantity + delta } : box))
        .filter((box) => box.quantity > 0)
    );
  };

  const handleRemoveBox = (boxId: string) => {
    setCartBoxes((prev) => prev.filter((box) => box.id !== boxId));
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch {
      // Popup closed or blocked
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const handleSaveCustomBox = async (
    label: string,
    productIndices: [number, number, number]
  ) => {
    if (!user) return;
    await saveCustomBoxToFirestore(user, label, productIndices);
  };

  const { badgeCount } = computeBasketTotals(cartSingleItems, cartBoxes);
  const modalProduct = modalHandle ? getProductByHandle(modalHandle) ?? null : null;

  return (
    <>
      {!useFallback2D && (
        <canvas
          id="gl"
          ref={glCanvasRef}
          data-testid="three-canvas"
          aria-hidden="true"
          style={{ opacity: stageReady ? 1 : 0 }}
        />
      )}
      {(!stageReady || useFallback2D) && (
        <Fallback2DStage
          items={fallbackItems}
          onPackClick={(k) => {
            if (Math.abs(k) > 0.35) goTo(choreoRef.current.target + Math.round(k));
          }}
        />
      )}

      <IntroOverlay visible={introVisible} onComplete={handleIntroComplete} />

      <NavBar
        entered={entered}
        activeSection={activeNav}
        themeMode={navTheme}
        badgeCount={badgeCount}
        onNavigate={handleNavigateSection}
        onOpenBasket={() => setBasketOpen(true)}
      />

      <main>
        <HeroCarousel
          entered={entered}
          activeIndex={activeIndex}
          swapDirection={swapDirection}
          autoplay={autoplay}
          revealMask={revealMask}
          revealColor={revealColor}
          reducedMotion={reducedMotionRef.current}
          onNext={() => goTo(choreoRef.current.target + 1)}
          onToggleAutoplay={() => {
            setAutoplay((a) => !a);
            choreoRef.current.lastInteraction = performance.now();
          }}
          onDragStart={handleArcPointerDown}
          onDragMove={handleArcPointerMove}
          onDragEnd={handleArcPointerEnd}
          onHoverMove={handleArcHoverMove}
        />

        <InsideSection
          sectionRef={insideSectionRef}
          inBarRef={inBarRef}
          inFrontRef={inFrontRef}
          inDarkRef={inDarkRef}
          stormLayerRef={stormLayerRef}
          frameScale={frameScale}
          selectedProductIndex={activeIndex}
          activeStep={activeStep}
          reducedMotion={reducedMotionRef.current}
          onSelectStep={handleSelectInsideStep}
        />

        <ShopSection
          sectionRef={shopSectionRef}
          activeProductIndex={activeIndex}
          liveCardPkRefs={liveCardPkRefs}
          reducedMotion={reducedMotionRef.current}
          onCardTilt={(idx, tilt) => {
            if (idx === activeIndex) {
              choreoRef.current.liveCardTilt = tilt;
            }
          }}
          onPokePack={(idx) => {
            if (idx === activeIndex) {
              choreoRef.current.pokeActive = true;
              choreoRef.current.pokeStart = performance.now();
            }
          }}
          onAddSingle={handleShopAddSingle}
          onOpenProduct={openProductModal}
        />

        <BuilderSection
          sectionRef={rangeSectionRef}
          activeProductIndex={activeIndex}
          user={user}
          reducedMotion={reducedMotionRef.current}
          onAddBoxToBasket={handleAddBoxToBasket}
          onSaveCustomBox={handleSaveCustomBox}
          onSignIn={handleSignIn}
        />
      </main>

      <ProductDetailModal
        product={modalProduct}
        onClose={closeProductModal}
        onAddToBasket={(pIdx, vId, qty) => addSingleToBasket(pIdx, vId, qty)}
      />

      <BasketDrawer
        open={basketOpen}
        user={user}
        authLoading={authLoading}
        singleItems={cartSingleItems}
        boxes={cartBoxes}
        savedBoxes={savedBoxes}
        onClose={() => setBasketOpen(false)}
        onUpdateSingleQty={handleUpdateSingleQty}
        onRemoveSingle={handleRemoveSingle}
        onUpdateBoxQty={handleUpdateBoxQty}
        onRemoveBox={handleRemoveBox}
        onAddSavedBoxToBasket={(sb) => {
          setCartBoxes((prev) => [
            ...prev,
            {
              id: `box_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              productIndices: sb.productIndices,
              variantIds: sb.variantIds,
              quantity: 1,
            },
          ]);
        }}
        onDeleteSavedBox={(boxId) =>
          user ? deleteSavedBoxFromFirestore(user.uid, boxId) : Promise.resolve()
        }
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    </>
  );
}
