const TAX_RATE = 0.08;
const APP_NAME = "Demo";

export function PriceTag({ price }) {
  const finalPrice = price * (1 + TAX_RATE);
  return <span>{APP_NAME}: {finalPrice}</span>;
}
