import mustard from '../shoes/mustard.webp';
import forest from '../shoes/forest.webp';
import voyager from '../shoes/voyager.webp';

// Add a shoe: drop a side-on cut-out (2000x960, transparent, toe to the right)
// in src/shoes, then add an entry. The home page, product page, 3D view and bag
// all read from this list.
const SIZES = [6, 7, 8, 9, 10, 11, 12];

const altitudeSpecs = [
  ['Upper', 'Two tones of suede, cut in curved panels'], // TO CONFIRM: material
  ['Stitching', 'Contrast thread along every panel edge'],
  ['Tongue', 'Tan leather tag, stamped with the Z'],
  ['Laces', 'Flat, off-white'],
  ['Outsole', 'Gum, with a ribbed edge'],
];

export const SHOES = [
  {
    slug: 'altitude-mustard', line: 'Altitude', colour: 'Mustard + Rust', image: mustard,
    price: null, sizes: SIZES, field: '#f0c65a', ink: '#5c1c0a',
    blurb: 'Two warm suedes that chase each other from heel to toe, on a gum sole.',
    alt: 'Altitude sneaker in mustard and rust suede with a gum sole, side view',
    specs: altitudeSpecs,
  },
  {
    slug: 'altitude-forest', line: 'Altitude', colour: 'Forest Green + Olive', image: forest,
    price: null, sizes: SIZES, field: '#b3c290', ink: '#14241a',
    blurb: 'Dark forest, soft olive and pale stitching that draws every curve.',
    alt: 'Altitude sneaker in forest green and olive suede with a gum sole, side view',
    specs: altitudeSpecs,
  },
  {
    slug: 'voyager', line: 'Voyager', colour: 'White', image: voyager,
    price: 5500, sizes: SIZES, field: '#93bad6', ink: '#0e2638',
    blurb: 'White full-grain leather on a natural rubber sole. It goes with everything you own.',
    alt: 'Drawing of the white leather Voyager sneaker, side view',
    drawing: true, // Swap src/shoes/voyager.webp for the real photo, then delete this line.
    buyUrl: 'https://thezeppelin.in/products/voyager',
    specs: [
      ['Upper', 'Full-grain leather from the Netherlands'],
      ['Lining', 'Soft Indian leather'],
      ['Tannery', 'LWG Gold certified, upper and lining'],
      ['Footbed', 'Custom EVA'],
      ['Outsole', 'Natural rubber'],
      ['Heel', 'Thermoplastic support, ZEPPELIN wordmark'],
      ['Laces', 'Flat cotton, through blind eyelets'],
    ],
  },
];
export const bySlug = (s) => SHOES.find((x) => x.slug === s);
