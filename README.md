# Zeppelin store

A shop front for three sneakers: Altitude in Mustard + Rust, Altitude in Forest Green + Olive, and the white Voyager.

## Run it

    npm install
    npm run dev            # work on it
    npm run build          # makes dist/, ready for any static host
    npm run build:single   # makes one HTML file in dist-single/

## Where things are

| To change | Open |
| --- | --- |
| Shoes, prices, colours, copy, sizes | `src/data/shoes.js` |
| Email, delivery, returns, Shopify IDs | `src/config.js` |
| Home page | `src/views/home.js` |
| Product page | `src/views/shoe.js` |
| 3D shoe and the three lights | `src/viewer.js` |

## Add a shoe

1. Cut the shoe out of a side-on photo. Save it as a 2000 x 960 transparent WebP, toe to the right, in `src/shoes/`.
2. Copy an entry in `src/data/shoes.js` and change it. `field` is the page colour and `ink` is the text colour.

The 3D shoe is made from the photo's outline, so no 3D model is needed. It turns about 28 degrees each way, because the photo shows one side only.

## Replace the Voyager drawing

Save a cut-out photo over `src/shoes/voyager.webp`, then remove `drawing: true` from its entry.

## Connect checkout

Paste each size's Shopify variant ID into `VARIANTS` in `src/config.js`. Checkout then opens a filled Shopify cart. Until then the Voyager links to thezeppelin.in and the Altitude opens a reservation email.

## Confirm before launch

- Altitude: price, suede upper, sizes UK 6 to 12, and that reserving is free
- Reservation address: operations@thezeppelin.in
- Women's sizes: the size finder covers them, but the shop lists UK 6 to 12 only
- Voyager facts, delivery and returns came from search results for thezeppelin.in, not from the pages themselves
