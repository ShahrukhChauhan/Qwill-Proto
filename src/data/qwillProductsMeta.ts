export interface QwillVariant {
  id: number;
  title: string;
  weightLabel: string;
  priceMinor: number;
  available: boolean;
}

export interface QwillProductMeta {
  index: number;
  shopifyId: number;
  heroTitle: string;
  officialTitle: string;
  handle: string;
  productUrl: string;
  color: string;
  silhouette: 'pouch' | 'box';
  frontSourceUrl: string;
  frontWidth: number;
  frontHeight: number;
  aspect: number;
  backSourceUrl: string | null;
  bitSourceUrl: string;
  variants: QwillVariant[];
  originFact: string;
  insideFact: string;
  servingFact: string;
  summary: string;
  highlights: string[];
}

export const QWILL_PRODUCTS_META: readonly QwillProductMeta[] = [
  {
    index: 0,
    shopifyId: 7725301956692,
    heroTitle: 'AMERICAN ALMONDS',
    officialTitle: 'Almond American ( Regular )',
    handle: 'almond-mini',
    productUrl: 'https://qwill.co.in/products/almond-mini',
    color: '#e9d4b5',
    silhouette: 'pouch',
    frontSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/ALMONDGREENBLUE.png?v=1767006565',
    frontWidth: 660,
    frontHeight: 1024,
    aspect: 660 / 1024,
    backSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/ALMONDBLUEBACK.png?v=1767006565',
    bitSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/ALMONDGREENBLUE.png?v=1767006565',
    variants: [
      {
        id: 44754410471508,
        title: '250gm',
        weightLabel: '250gm',
        priceMinor: 36000,
        available: true,
      },
    ],
    originFact: 'ALMOND AMERICAN (REGULAR) · NATURALLY PROCESSED',
    insideFact: '250GM · 100% PURE ALMONDS · VITAMIN E & PROTEIN',
    servingFact: 'ENJOY RAW, SOAKED, ROASTED OR IN SMOOTHIES & SALADS',
    summary:
      'Carefully sourced and naturally processed American almonds with crisp crunch, vitamin E, plant-based protein, and dietary fiber.',
    highlights: [
      '100% natural, chemical-free whole American almonds',
      'Rich in vitamin E, monounsaturated fats, and dietary fiber',
      'Provides magnesium, calcium, phosphorus, and potassium',
      'Ideal raw, soaked overnight, roasted, or in smoothies and desserts',
    ],
  },
  {
    index: 1,
    shopifyId: 7858568134740,
    heroTitle: 'WW180 CASHEWS',
    officialTitle: 'Cashew ( WW180 Premium )',
    handle: 'cashew-ww180-premium',
    productUrl: 'https://qwill.co.in/products/cashew-ww180-premium',
    color: '#f2cd78',
    silhouette: 'pouch',
    frontSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/CASHEWSBROWNFRONT.png?v=1766815411',
    frontWidth: 649,
    frontHeight: 1024,
    aspect: 649 / 1024,
    backSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/CASHEWSBROWNBACK.png?v=1766815411',
    bitSourceUrl: 'https://www.qwill.co.in/cdn/shop/files/2.png?v=1770641122',
    variants: [
      {
        id: 44754529157204,
        title: '250gm',
        weightLabel: '250gm',
        priceMinor: 43000,
        available: true,
      },
    ],
    originFact: 'CASHEW (WW180 PREMIUM) · LARGE WHOLE GRADE',
    insideFact: '250GM · 100% PURE CASHEWS · COPPER & MAGNESIUM',
    servingFact: 'ENJOY RAW, ROASTED OR IN CURRIES, DESSERTS & BAKES',
    summary:
      'Premium-grade WW180 whole cashews known for their large king-size kernels, rich buttery flavour, and smooth texture.',
    highlights: [
      'King-grade WW180 whole natural cashews, 100% chemical-free',
      'Rich in healthy monounsaturated fats and plant-based protein',
      'Natural source of magnesium, copper, phosphorus, and zinc',
      'Delicious raw, roasted, or folded into curries and baked goods',
    ],
  },
  {
    index: 2,
    shopifyId: 7725797736532,
    heroTitle: 'IRANI PISTACHIOS',
    officialTitle: 'Pistachio ( Irani )',
    handle: 'pista-irania',
    productUrl: 'https://qwill.co.in/products/pista-irania',
    color: '#cdddac',
    silhouette: 'pouch',
    frontSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/PISTAIRANIFRONT.png?v=1766755501',
    frontWidth: 649,
    frontHeight: 1024,
    aspect: 649 / 1024,
    backSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/PISTAIRANIBACK.png?v=1766755501',
    bitSourceUrl: 'https://www.qwill.co.in/cdn/shop/files/4.png?v=1770641122',
    variants: [
      {
        id: 44754339889236,
        title: '250gm',
        weightLabel: '250gm',
        priceMinor: 70000,
        available: true,
      },
    ],
    originFact: 'PISTACHIO (IRANI) · SOURCED FROM IRAN',
    insideFact: '250GM · VIBRANT GREEN KERNELS · ANTIOXIDANTS',
    servingFact: 'SNACK BOWL, SALADS, DESSERTS & FESTIVE RECIPES',
    summary:
      'Authentic Irani pistachios naturally processed for rich aroma, vibrant green kernels, and satisfying crunch.',
    highlights: [
      'Carefully sourced from Iran and 100% naturally processed',
      'Rich in plant-based protein, dietary fiber, and antioxidants',
      'Supplies potassium, magnesium, phosphorus, and iron',
      'Great for snacking, desserts, salads, and festive gifting',
    ],
  },
  {
    index: 3,
    shopifyId: 7725305364564,
    heroTitle: 'SILVER RAISINS',
    officialTitle: 'Raisins ( Silver )',
    handle: 'raisins-silver',
    productUrl: 'https://qwill.co.in/products/raisins-silver',
    color: '#e7d6a1',
    silhouette: 'pouch',
    frontSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/BLUEFRONT.png?v=1766826656',
    frontWidth: 676,
    frontHeight: 1024,
    aspect: 676 / 1024,
    backSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/BLUE_BACK.png?v=1766826656',
    bitSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/BLUEFRONT.png?v=1766826656',
    variants: [
      {
        id: 44756111720532,
        title: '250gm',
        weightLabel: '250gm',
        priceMinor: 24000,
        available: true,
      },
    ],
    originFact: 'RAISINS (SILVER) · LIGHT SILVER-GREEN DRIED GRAPES',
    insideFact: '250GM · 100% PURE DRIED GRAPES · IRON & FIBER',
    servingFact: 'SNACK BOWL, SOAKED OVERNIGHT, CEREALS & SWEETS',
    summary:
      'Hygienically processed silver-green raisins with soft texture, mild tangy sweetness, natural sugars, and plant-based iron.',
    highlights: [
      '100% pure, chemical-free silver-green dried grapes',
      'Naturally sweet energy boost with dietary fiber and iron',
      'Contains potassium, calcium, magnesium, and antioxidants',
      'Enjoy soaked overnight, in breakfast cereals, salads, or sweets',
    ],
  },
  {
    index: 4,
    shopifyId: 7725797998676,
    heroTitle: 'CHILEAN WALNUTS',
    officialTitle: 'Walnut Chilean ( 36+ )',
    handle: 'chilean-cernel-walnut',
    productUrl: 'https://qwill.co.in/products/chilean-cernel-walnut',
    color: '#e4baa1',
    silhouette: 'box',
    frontSourceUrl: 'https://cdn.shopify.com/s/files/1/0641/1865/3012/files/MOCKUPS_-CDR_1_e0b77ad1-69cc-4525-b060-30211aaecf67.png?v=1767017405',
    frontWidth: 862,
    frontHeight: 1024,
    aspect: 862 / 1024,
    backSourceUrl: null,
    bitSourceUrl: 'https://www.qwill.co.in/cdn/shop/files/5.png?v=1770642092',
    variants: [
      {
        id: 44756329889876,
        title: '500gm',
        weightLabel: '500gm',
        priceMinor: 50000,
        available: true,
      },
    ],
    originFact: 'WALNUT CHILEAN (36+) · SOURCED FROM CHILE',
    insideFact: '500GM · 36+ COUNT WALNUTS · OMEGA-3 & MINERALS',
    servingFact: 'ENJOY RAW, ROASTED, IN SALADS, SMOOTHIES & BAKING',
    summary:
      'Large-caliber Chilean 36+ walnuts rich in plant-based omega-3 fatty acids, dietary fiber, magnesium, and antioxidants.',
    highlights: [
      'Carefully sourced from Chile · 36+ count whole & original grade',
      'Rich in omega-3 fatty acids, protein, and dietary fiber',
      'Natural source of magnesium, phosphorus, copper, and zinc',
      'Great raw, roasted, or folded into salads, smoothies, and baking',
    ],
  },
];

export const DEFAULT_PRODUCT_INDEX = 1; // WW180 Cashews active on load
export const PRODUCT_COUNT = QWILL_PRODUCTS_META.length;

export function getProductMetaByIndex(idx: number): QwillProductMeta {
  const n = ((Math.round(idx) % PRODUCT_COUNT) + PRODUCT_COUNT) % PRODUCT_COUNT;
  return QWILL_PRODUCTS_META[n];
}
