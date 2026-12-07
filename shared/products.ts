/**
 * The tumblers a customer can design for.
 *
 * PLACEHOLDER CATALOGUE: these are typical straight-sided sublimation blanks
 * with common template sizes. Replace them with the shop's real products and
 * measured print areas once we know them (later this becomes a per-shop
 * setting, so other shops can have their own list).
 *
 * Every product is printed at PRINT_DPI. The wrap's left and right edges meet
 * at a seam at the back of the cup (under the handle, if there is one).
 */

export const PRINT_DPI = 300;

export interface Product {
  id: string;
  /** Short name shown on buttons, e.g. "20oz Skinny". */
  name: string;
  /** One line for the customer: what it is good for. */
  blurb: string;
  /** Printable area that wraps around the cup, in inches. Width = circumference. */
  wrap: { widthIn: number; heightIn: number };
  /** A handle sits at the back, over the seam. */
  handle: boolean;
}

export const PRODUCTS = [
  {
    id: '12oz-kids',
    name: '12oz Kids',
    blurb: 'Small and light, good for kids',
    wrap: { widthIn: 8.2, heightIn: 6.6 },
    handle: false,
  },
  {
    id: '20oz-skinny',
    name: '20oz Skinny',
    blurb: 'The classic, our most popular',
    wrap: { widthIn: 9.3, heightIn: 8.2 },
    handle: false,
  },
  {
    id: '30oz-skinny',
    name: '30oz Skinny',
    blurb: 'Tall, for a full day of drinks',
    wrap: { widthIn: 9.6, heightIn: 9.6 },
    handle: false,
  },
  {
    id: '40oz-handle',
    name: '40oz Handle',
    blurb: 'Big, with a handle and straw',
    wrap: { widthIn: 11.6, heightIn: 7.6 },
    handle: true,
  },
] as const satisfies readonly Product[];

export type ProductId = (typeof PRODUCTS)[number]['id'];

export const DEFAULT_PRODUCT_ID: ProductId = '20oz-skinny';

export function isProductId(v: unknown): v is ProductId {
  return PRODUCTS.some((p) => p.id === v);
}

/** The product with this id, or the default for unknown ids (e.g. old orders). */
export function getProduct(id: unknown): Product {
  return PRODUCTS.find((p) => p.id === id) ?? PRODUCTS.find((p) => p.id === DEFAULT_PRODUCT_ID)!;
}

/** Print file size in pixels at PRINT_DPI. */
export function wrapPx(p: Product) {
  return { widthPx: Math.round(p.wrap.widthIn * PRINT_DPI), heightPx: Math.round(p.wrap.heightIn * PRINT_DPI) };
}
