import { PAYMENT_METHODS, paymentMethodMeta } from '../paymentMethods';

// Plain-Node project: stub the RN-backed theme and the icon library.
jest.mock('@/theme', () => ({ colors: new Proxy({}, { get: (_t, k) => String(k) }) }));
jest.mock('lucide-react-native', () => ({ ArrowLeftRight: 'ArrowLeftRight', Banknote: 'Banknote', CreditCard: 'CreditCard' }));


describe('paymentMethods', () => {
  it('offers Cash, Card and Transfer in that order', () => {
    expect(PAYMENT_METHODS.map((m) => m.method)).toEqual(['CASH', 'CARD', 'TRANSFER']);
  });

  it('looks up by stored value, case-insensitively', () => {
    expect(paymentMethodMeta('TRANSFER')?.label).toBe('Transfer');
    expect(paymentMethodMeta('cash')?.label).toBe('Cash');
  });

  it('returns undefined for unknown or missing values so callers show the raw text', () => {
    expect(paymentMethodMeta('POS')).toBeUndefined();
    expect(paymentMethodMeta(null)).toBeUndefined();
  });
});
