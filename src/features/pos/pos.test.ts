import { describe, expect, it } from 'vitest';
import { buildSaleItems, calculateSalePreview } from './pos';

describe('POS', () => {
  it('construye únicamente líneas seleccionadas sin incluir precios del navegador', () => {
    expect(buildSaleItems('service-1', { 'product-1': 2, 'product-2': 0 })).toEqual([
      { kind: 'service', id: 'service-1', quantity: 1 },
      { kind: 'product', id: 'product-1', quantity: 2 },
    ]);
  });

  it('calcula una vista previa de cita, servicio adicional y productos', () => {
    expect(
      calculateSalePreview({
        appointmentPrice: 30_000,
        serviceId: 'service-2',
        services: [{ id: 'service-2', price: 15_000 }],
        products: [{ id: 'product-1', price: 20_000 }],
        productQuantities: { 'product-1': 2 },
        discount: 5_000,
      }),
    ).toEqual({ subtotal: 85_000, discount: 5_000, total: 80_000 });
  });

  it('limita descuentos inválidos sin producir totales negativos', () => {
    expect(
      calculateSalePreview({
        serviceId: '',
        services: [],
        products: [{ id: 'product-1', price: 10_000 }],
        productQuantities: { 'product-1': 1 },
        discount: 50_000,
      }),
    ).toEqual({ subtotal: 10_000, discount: 10_000, total: 0 });
  });
});
