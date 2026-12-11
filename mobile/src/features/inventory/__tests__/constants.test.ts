import { regulatoryLabel, stockBadge, stockState } from '../constants';

// The logic project runs in plain Node, where the RN-backed theme cannot load.
jest.mock('@/theme', () => ({ colors: new Proxy({}, { get: (_t, k) => String(k) }) }));


const row = { isStocked: false, stock: null as number | null, pharmacyId: null as number | null };

describe('stockState', () => {
  it('treats an item with no inventory row as not added', () => {
    expect(stockState(row)).toBe('not_added');
    expect(stockBadge(row).label).toBe('Not Added');
  });

  // The API sends stock 0 as null and isStocked=false; only pharmacyId shows a row exists.
  it('treats a zero-stock row as out of stock', () => {
    expect(stockState({ ...row, pharmacyId: 7 })).toBe('out');
    expect(stockBadge({ ...row, pharmacyId: 7 }).label).toBe('Out of Stock');
  });

  it('separates low from in stock at the threshold of 10', () => {
    expect(stockState({ isStocked: true, stock: 9, pharmacyId: 7 })).toBe('low');
    expect(stockState({ isStocked: true, stock: 10, pharmacyId: 7 })).toBe('in_stock');
  });
});

describe('regulatoryLabel', () => {
  it('maps known classes', () => {
    expect(regulatoryLabel({ regulatoryClass: 'OTC', prescriptionRequired: true })).toBe('OTC');
    expect(regulatoryLabel({ regulatoryClass: 'PRESCRIPTION_ONLY', prescriptionRequired: true })).toBe('Prescription');
    expect(regulatoryLabel({ regulatoryClass: 'SCHEDULE_II', prescriptionRequired: true })).toBe('Prescription · Schedule II');
  });

  it('falls back to prescriptionRequired when the class is null', () => {
    expect(regulatoryLabel({ regulatoryClass: null, prescriptionRequired: true })).toBe('Prescription');
    expect(regulatoryLabel({ regulatoryClass: null, prescriptionRequired: false })).toBe('OTC');
  });
});
