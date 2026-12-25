// Shop-wide facts. Everything here comes from thezeppelin.in unless marked TO CONFIRM.
export const SHOP = {
  tagline: ['Rooted in India.', 'Designed for the world.'],
  email: 'operations@thezeppelin.in',
  site: 'https://thezeppelin.in',
  delivery: '8 to 12 days',
  returnsDays: 7,
  kitPrice: 649,
};

// When the shoes exist in Shopify, paste each size's variant ID here, e.g.
// voyager: { 7: '4567890', 8: '4567891' }. Checkout then opens a ready-filled cart.
export const VARIANTS = { voyager: {}, 'altitude-mustard': {}, 'altitude-forest': {} };

export const rupees = (n) => '₹' + n.toLocaleString('en-IN');
