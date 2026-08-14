export interface PosCatalogItem {
  id: string;
  price: number;
}

export interface PosLineInput {
  kind: 'service' | 'product';
  id: string;
  quantity: number;
}

export function buildSaleItems(serviceId: string, productQuantities: Record<string, number>) {
  const items: PosLineInput[] = [];
  if (serviceId) items.push({ kind: 'service', id: serviceId, quantity: 1 });
  for (const [id, quantity] of Object.entries(productQuantities)) {
    if (Number.isInteger(quantity) && quantity > 0) {
      items.push({ kind: 'product', id, quantity });
    }
  }
  return items;
}

export function calculateSalePreview({
  appointmentPrice = 0,
  serviceId,
  services,
  products,
  productQuantities,
  discount = 0,
}: {
  appointmentPrice?: number;
  serviceId: string;
  services: PosCatalogItem[];
  products: PosCatalogItem[];
  productQuantities: Record<string, number>;
  discount?: number;
}) {
  const service = services.find((item) => item.id === serviceId);
  const productsTotal = products.reduce(
    (sum, product) => sum + product.price * Math.max(0, productQuantities[product.id] ?? 0),
    0,
  );
  const subtotal = appointmentPrice + (service?.price ?? 0) + productsTotal;
  const safeDiscount = Math.min(Math.max(discount, 0), subtotal);
  return { subtotal, discount: safeDiscount, total: subtotal - safeDiscount };
}
