import { describe, expect, it } from 'vitest';

import { parseAddresses, parseCoupons, parsePaymentMethods, parseProduct, promotionText, redactCardNumber } from '../src/shufersal/catalog.js';
import { toCandidate } from '../src/shufersal/types.js';

describe('catalog', () => {
  it('keeps the photo, the deal and the nutrition table, and drops nothing the agent needs to add by code', () => {
    const product = parseProduct({
      code: 'P_1',
      sku: '1',
      name: 'חלב',
      brandName: 'תנובה',
      summary: 'חלב 1 ל',
      unitDescription: '1 ליטר',
      price: { formattedValue: '7.35 ₪' },
      pricePerUnit: { formattedValue: '0.74 ₪' },
      stock: { stockLevelStatus: { code: 'inStock' } },
      sellingMethod: { code: 'BY_UNIT' },
      baseProductImageLarge: 'https://example.test/milk.png',
      url: '/p/P_1',
      promotionMsg: 'השני ב-50%',
      promotionCodes: ['99'],
      calories: 60,
      country: { name: 'ישראל' },
      healthAttributes: [{ code: 'GLUTEN_FREE' }],
      classifications: [
        { name: 'רכיבים', features: [{ name: 'רכיבים', featureValues: [{ value: 'חלב' }] }] },
        { name: 'אלרגנים', features: [{ name: 'אלרגנים', featureValues: [{ value: 'חלב', unit: { name: 'מכיל אלרגן' } }] }] },
        { name: 'כשרויות', features: [{ name: 'חלבי/בשרי/פרווה', featureValues: [{ value: 'חלבי' }] }] },
        {
          name: 'ערכים תזונתיים',
          features: [{
            name: 'אנרגיה',
            featureUnit: { name: 'קל' },
            featureValues: [{ value: '60', unit: { name: '100 גרם' } }, { value: '120', unit: { name: 'מנה' } }],
          }],
        },
      ],
    });
    expect(product).toMatchObject({
      code: 'P_1',
      image: 'https://example.test/milk.png',
      promotion: 'השני ב-50%',
      ingredients: 'חלב',
      allergens: ['חלב (מכיל אלרגן)'],
      calories: 60,
      country: 'ישראל',
    });
    expect(product?.nutrition).toEqual([{ name: 'אנרגיה', unit: 'קל', per100: '60', perServing: '120' }]);
    expect(product?.kosher).toEqual([{ name: 'חלבי/בשרי/פרווה', value: 'חלבי' }]);
  });

  it('strips the promotion tooltip down to text', () => {
    expect(promotionText(['<div>השני ב-50% &amp; עד 27/11/26</div>'])).toBe('השני ב-50% & עד 27/11/26');
  });

  it('labels an address without the phone', () => {
    const [address] = parseAddresses([{
      id: 'addr-1',
      addressName: 'בית',
      city: { name: 'תל אביב' },
      street: { name: 'דיזנגוף' },
      streetNumber: '1',
      apartmentNumber: '4',
      floor: 2,
      phone: '0500000000',
      defaultAddress: true,
    }]);
    expect(address).toEqual({
      id: 'addr-1', label: 'בית, דיזנגוף 1, תל אביב, דירה 4, קומה 2',
      city: 'תל אביב', street: 'דיזנגוף', number: '1', apartment: '4', floor: '2', isDefault: true,
    });
    expect(JSON.stringify(address)).not.toContain('050');
  });

  it('keeps the last four digits of a saved card and nothing before them', () => {
    expect(redactCardNumber('4580123412341234')).toBe('•••• 1234');
    const [card] = parsePaymentMethods([{
      id: 'card-1',
      cardNumber: '4580123412341234',
      expiryMonth: '11',
      expiryYear: '2028',
      paymentModeData: { type: 'CreditCard', name: 'Visa' },
    }]);
    expect(card).toEqual({ id: 'card-1', label: 'Visa •••• 1234 11/2028', type: 'CreditCard', expiry: '11/2028' });
    expect(card?.label).not.toContain('4580');
  });

  it('reads a coupon code out of either list shape', () => {
    expect(parseCoupons({ coupons: [{ couponCode: 'SAVE', name: '10%', activated: false }] })).toEqual([
      { code: 'SAVE', title: '10%', activated: false },
    ]);
  });

  it('puts the deal and the photo on a search row', () => {
    const row = toCandidate({
      code: 'P_9',
      name: 'במבה',
      promotionMsg: '9 יח\' ב-30 ₪',
      promotionCodes: ['1'],
      baseProductImageLarge: 'https://example.test/bamba.png',
      calories: 500,
      stock: { stockLevelStatus: { code: 'inStock' } },
      price: { value: 5, formattedValue: '5.00 ₪' },
    });
    expect(row).toMatchObject({ code: 'P_9', promotion: '9 יח\' ב-30 ₪', image: 'https://example.test/bamba.png', calories: 500 });
  });
});
