/**
 * Product, address, card and coupon shapes from the public site (November 2026).
 * Product JSON is `GET /online/he/products/{code}`. Address, card and coupon
 * calls are the ones the site's own checkout scripts make. Full card numbers
 * are never returned.
 */

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export type NutritionRow = { name: string; unit: string | null; per100: string | null; perServing: string | null };
export type NamedValue = { name: string; value: string };

export type ProductDetails = {
  code: string;
  sku: string | null;
  name: string;
  brand: string | null;
  summary: string | null;
  unit: string | null;
  priceText: string | null;
  pricePerUnitText: string | null;
  inStock: boolean;
  sellingMethod: string | null;
  image: string | null;
  url: string | null;
  /** Deal printed on the product, for example "השני ב-50%" or "9 יח' ב-30 ₪". */
  promotion: string | null;
  promotionCodes: string[];
  /** Extra text from the promotion tooltip, tags stripped. */
  promotionDetail: string | null;
  calories: number | null;
  nutrition: NutritionRow[];
  ingredients: string | null;
  allergens: string[];
  kosher: NamedValue[];
  health: string[];
  country: string | null;
  adultsOnly: boolean;
};

export type AddressChoice = {
  id: string;
  label: string;
  city: string | null;
  street: string | null;
  number: string | null;
  apartment: string | null;
  floor: string | null;
  isDefault: boolean;
};

export type PaymentMethod = {
  id: string;
  /** Card kind plus the last four digits and expiry. Never a full number. */
  label: string;
  type: string | null;
  expiry: string | null;
};

export type Coupon = {
  code: string;
  title: string | null;
  activated: boolean | null;
};

function named(v: unknown): string | null {
  if (typeof v === 'string') return str(v);
  return str(obj(v)['name']) ?? str(obj(v)['code']);
}

function imageOf(raw: Record<string, unknown>): string | null {
  const direct = str(raw['baseProductImageLarge']);
  if (direct) return direct;
  const images = raw['images'];
  if (!Array.isArray(images)) return null;
  const rows = images.map(obj);
  return str(rows.find((row) => row['format'] === 'large')?.['url']) ?? str(rows.find((row) => row['url'])?.['url']);
}

function classification(raw: Record<string, unknown>, name: string): Record<string, unknown> | null {
  const rows = raw['classifications'];
  if (!Array.isArray(rows)) return null;
  return rows.map(obj).find((row) => row['name'] === name) ?? null;
}

function featureText(feature: Record<string, unknown>): string {
  const values = Array.isArray(feature['featureValues']) ? feature['featureValues'] : [];
  return values
    .map((value) => {
      const row = obj(value);
      const text = str(row['value']);
      const unit = named(row['unit']);
      return text ? (unit && unit !== '100 גרם' && unit !== 'מנה' ? `${text} (${unit})` : text) : null;
    })
    .filter((part): part is string => part !== null)
    .join(', ');
}

function nutrition(raw: Record<string, unknown>): NutritionRow[] {
  const group = classification(raw, 'ערכים תזונתיים');
  const features = group && Array.isArray(group['features']) ? group['features'] : [];
  return features.map(obj).flatMap((feature) => {
    const name = str(feature['name']);
    if (!name) return [];
    const values = Array.isArray(feature['featureValues']) ? feature['featureValues'].map(obj) : [];
    const per = (unitName: string) => str(values.find((value) => named(value['unit']) === unitName)?.['value']);
    return [{ name, unit: named(feature['featureUnit']), per100: per('100 גרם'), perServing: per('מנה') }];
  });
}

/** Last four digits only. A run of 8 or more digits is treated as a card number. */
export function redactCardNumber(value: string): string {
  return value.replace(/\d{8,}/g, (digits) => `•••• ${digits.slice(-4)}`);
}

export function parseProduct(body: unknown, promotionDetail: string | null = null): ProductDetails | null {
  const raw = obj(body);
  const code = str(raw['code']);
  const name = str(raw['name']);
  if (!code || !name) return null;
  const ingredients = classification(raw, 'רכיבים');
  const ingredientFeature = ingredients && Array.isArray(ingredients['features']) ? obj(ingredients['features'][0]) : null;
  const allergens = classification(raw, 'אלרגנים');
  const kosher = classification(raw, 'כשרויות');
  return {
    code,
    sku: str(raw['sku']),
    name,
    brand: str(raw['brandName']) ?? named(raw['brand']),
    summary: str(raw['summary']) ?? str(raw['description']),
    unit: str(raw['unitDescription']),
    priceText: str(obj(raw['price'])['formattedValue']),
    pricePerUnitText: str(obj(raw['pricePerUnit'])['formattedValue']),
    inStock: obj(obj(raw['stock'])['stockLevelStatus'])['code'] !== 'outOfStock',
    sellingMethod: str(obj(raw['sellingMethod'])['code']),
    image: imageOf(raw),
    url: str(raw['url']),
    promotion: str(raw['promotionMsg']),
    promotionCodes: Array.isArray(raw['promotionCodes']) ? raw['promotionCodes'].filter((code): code is string => typeof code === 'string') : [],
    promotionDetail,
    calories: num(raw['calories']),
    nutrition: nutrition(raw),
    ingredients: ingredientFeature ? featureText(ingredientFeature) || null : null,
    allergens: (allergens && Array.isArray(allergens['features']) ? allergens['features'] : []).map((feature) => featureText(obj(feature))).filter((text) => text !== ''),
    kosher: (kosher && Array.isArray(kosher['features']) ? kosher['features'] : []).flatMap((feature) => {
      const row = obj(feature);
      const label = str(row['name']);
      const value = featureText(row);
      return label && value ? [{ name: label, value }] : [];
    }),
    health: (Array.isArray(raw['healthAttributes']) ? raw['healthAttributes'] : []).map((row) => str(obj(row)['code'])).filter((code): code is string => code !== null),
    country: named(raw['country']),
    adultsOnly: raw['adultsOnly'] === true,
  };
}

/** Tooltip endpoint returns a JSON array of HTML fragments. */
export function promotionText(body: unknown): string | null {
  const html = Array.isArray(body) ? body.filter((part): part is string => typeof part === 'string').join(' ') : str(body);
  if (!html) return null;
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text || null;
}

export function parseAddresses(body: unknown): AddressChoice[] {
  const rows = Array.isArray(body) ? body : Array.isArray(obj(body)['addresses']) ? (obj(body)['addresses'] as unknown[]) : [];
  return rows.flatMap((row) => {
    const address = obj(row);
    const id = str(address['id']) ?? str(address['code']);
    if (!id) return [];
    const city = named(address['city']);
    const street = named(address['street']) ?? str(address['line1']);
    const number = str(address['streetNumber']) ?? str(address['houseNumber']);
    const apartment = str(address['apartmentNumber']);
    const floor = address['floor'] === undefined || address['floor'] === null ? null : String(address['floor']);
    const label = [str(address['addressName']), [street, number].filter(Boolean).join(' '), city, apartment ? `דירה ${apartment}` : null, floor ? `קומה ${floor}` : null]
      .filter((part): part is string => !!part)
      .join(', ');
    return [{ id, label: label || id, city, street, number, apartment, floor, isDefault: address['defaultAddress'] === true }];
  });
}

export function parsePaymentMethods(body: unknown): PaymentMethod[] {
  const root = obj(body);
  const rows = Array.isArray(body) ? body : Array.isArray(root['paymentInfos']) ? (root['paymentInfos'] as unknown[]) : [];
  return rows.flatMap((row) => {
    const card = obj(row);
    const id = str(card['id']) ?? str(card['code']);
    if (!id) return [];
    const mode = obj(card['paymentModeData']);
    const type = str(mode['type']) ?? str(card['type']);
    const kind = str(mode['name']) ?? str(card['cardType']) ?? type;
    const month = str(card['expiryMonth']) ?? (num(card['expiryMonth']) !== null ? String(card['expiryMonth']) : null);
    const year = str(card['expiryYear']) ?? (num(card['expiryYear']) !== null ? String(card['expiryYear']) : null);
    const expiry = month && year ? `${month}/${year}` : null;
    const visible = redactCardNumber([kind, str(card['cardNumber']), str(card['number']), expiry].filter(Boolean).join(' '));
    return [{ id, label: visible || id, type, expiry }];
  });
}

export function parseCoupons(body: unknown): Coupon[] {
  const root = obj(body);
  const rows = Array.isArray(body)
    ? body
    : Array.isArray(root['coupons'])
      ? (root['coupons'] as unknown[])
      : Array.isArray(root['myCoupons'])
        ? (root['myCoupons'] as unknown[])
        : [];
  return rows.flatMap((row) => {
    const coupon = obj(row);
    const code = str(coupon['couponCode']) ?? str(coupon['code']) ?? str(coupon['id']);
    if (!code) return [];
    return [{
      code,
      title: str(coupon['name']) ?? str(coupon['title']) ?? str(coupon['description']) ?? str(coupon['promotionMsg']),
      activated: typeof coupon['activated'] === 'boolean' ? coupon['activated'] : typeof coupon['active'] === 'boolean' ? coupon['active'] : null,
    }];
  });
}
