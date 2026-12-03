import p0Front from '../assets/qwill/p0_front.png';
import p0Back from '../assets/qwill/p0_back.png';
import p1Front from '../assets/qwill/p1_front.png';
import p1Back from '../assets/qwill/p1_back.png';
import p2Front from '../assets/qwill/p2_front.png';
import p2Back from '../assets/qwill/p2_back.png';
import p3Front from '../assets/qwill/p3_front.png';
import p3Back from '../assets/qwill/p3_back.png';
import p4Front from '../assets/qwill/p4_front.png';
import p4Alt from '../assets/qwill/p4_alt.png';

import bit0 from '../assets/qwill/bit_0.png';
import bit1 from '../assets/qwill/bit_1.png';
import bit2 from '../assets/qwill/bit_2.png';
import bit3 from '../assets/qwill/bit_3.png';
import bit4 from '../assets/qwill/bit_4.png';

import logoBlack from '../assets/qwill/logo_black.png';
import logoWhite from '../assets/qwill/logo_white.png';

import {
  DEFAULT_PRODUCT_INDEX,
  PRODUCT_COUNT,
  QWILL_PRODUCTS_META,
  type QwillProductMeta,
  type QwillVariant,
} from './qwillProductsMeta';

export { DEFAULT_PRODUCT_INDEX, PRODUCT_COUNT, type QwillVariant };

export interface QwillGalleryItem {
  src: string;
  sourceUrl: string;
  label: string;
  role: 'front' | 'back' | 'alternate';
}

export interface QwillProduct extends QwillProductMeta {
  frontSrc: string;
  backSrc: string | null;
  gallery: QwillGalleryItem[];
  bitSrc: string;
}

export const QWILL_BRAND = {
  name: 'Qwill Dry Fruits',
  storeUrl: 'https://qwill.co.in',
  logoBlackSrc: logoBlack,
  logoWhiteSrc: logoWhite,
  logoBlackSourceUrl: 'https://www.qwill.co.in/cdn/shop/files/QWILL_BLACK_LOGO.png?v=1750746798',
  logoWhiteSourceUrl: 'https://www.qwill.co.in/cdn/shop/files/QWILL_WHITE_LOGO.png?v=1762425692',
  activeOffer: {
    label: 'Free shipping ₹1,499+',
    thresholdMinor: 149900,
    description: 'Free Shipping on Orders Above ₹1499/- on Qwill Dry Fruits.',
  },
} as const;

const ASSET_MAP = [
  {
    frontSrc: p0Front,
    backSrc: p0Back,
    bitSrc: bit0,
    gallery: [
      { src: p0Front, sourceUrl: QWILL_PRODUCTS_META[0].frontSourceUrl, label: 'Front pouch', role: 'front' as const },
      { src: p0Back, sourceUrl: QWILL_PRODUCTS_META[0].backSourceUrl!, label: 'Rear label', role: 'back' as const },
    ],
  },
  {
    frontSrc: p1Front,
    backSrc: p1Back,
    bitSrc: bit1,
    gallery: [
      { src: p1Front, sourceUrl: QWILL_PRODUCTS_META[1].frontSourceUrl, label: 'Front pouch', role: 'front' as const },
      { src: p1Back, sourceUrl: QWILL_PRODUCTS_META[1].backSourceUrl!, label: 'Rear label', role: 'back' as const },
    ],
  },
  {
    frontSrc: p2Front,
    backSrc: p2Back,
    bitSrc: bit2,
    gallery: [
      { src: p2Front, sourceUrl: QWILL_PRODUCTS_META[2].frontSourceUrl, label: 'Front pouch', role: 'front' as const },
      { src: p2Back, sourceUrl: QWILL_PRODUCTS_META[2].backSourceUrl!, label: 'Rear label', role: 'back' as const },
    ],
  },
  {
    frontSrc: p3Front,
    backSrc: p3Back,
    bitSrc: bit3,
    gallery: [
      { src: p3Front, sourceUrl: QWILL_PRODUCTS_META[3].frontSourceUrl, label: 'Front pouch', role: 'front' as const },
      { src: p3Back, sourceUrl: QWILL_PRODUCTS_META[3].backSourceUrl!, label: 'Rear label', role: 'back' as const },
    ],
  },
  {
    frontSrc: p4Front,
    backSrc: null,
    bitSrc: bit4,
    gallery: [
      { src: p4Front, sourceUrl: QWILL_PRODUCTS_META[4].frontSourceUrl, label: 'Front carton', role: 'front' as const },
      {
        src: p4Alt,
        sourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/Qwill_Whole_wALNUT_R.png?v=1767017682',
        label: 'Window side view',
        role: 'alternate' as const,
      },
    ],
  },
];

export const QWILL_PRODUCTS: readonly QwillProduct[] = QWILL_PRODUCTS_META.map((meta, idx) => ({
  ...meta,
  frontSrc: ASSET_MAP[idx].frontSrc,
  backSrc: ASSET_MAP[idx].backSrc,
  gallery: ASSET_MAP[idx].gallery,
  bitSrc: ASSET_MAP[idx].bitSrc,
}));

export function getProductByIndex(idx: number): QwillProduct {
  const n = ((Math.round(idx) % PRODUCT_COUNT) + PRODUCT_COUNT) % PRODUCT_COUNT;
  return QWILL_PRODUCTS[n];
}

export function getProductByHandle(handle: string): QwillProduct | undefined {
  return QWILL_PRODUCTS.find((p) => p.handle === handle);
}
