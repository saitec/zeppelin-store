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
| 3D shoe: lights, camera, motion | `src/viewer.js` (`LIGHTS` is at the top) |
| 3D shoe: suede, leather and rubber grain | `src/grain.js` |
| 3D shoe: shape, panels and nap | `src/shoe-mesh.js` |
| Small animations | `src/motion.js` and `src/styles.css` |
| Headline lettering | `src/lettering.json`, made by `tools/lettering.mjs` |

## Add a shoe

1. Cut the shoe out of a side-on photo. Save it as a 2000 x 960 transparent WebP, toe to the right, in `src/shoes/`.
2. Copy an entry in `src/data/shoes.js` and change it. `field` is the page colour and `ink` is the text colour.

The 3D shoe is made from the photo's outline, so no 3D model is needed. It turns about 28 degrees each way, because the photo shows one side only.

## Headline lettering

Headlines are set in Barge Black by Typodermic and stored as drawn outlines. The font file is not in this repo, because its free desktop licence does not cover web embedding. Keep it that way, or buy a web licence.

To add a word, put it in the list in `tools/lettering.mjs`, then run this with your own copy of the font:

    npm run lettering -- /path/to/Barge-Black.otf

A word that has not been drawn yet shows in bold Instrument Sans.

## How the 3D shoe gets its look

Each picture is the average of many. The lens, the softbox and the sky move a little for each one, which gives soft shadows, focus and coloured bounce light together. When the shoe stops moving it refines to 160 samples, then stops drawing. With reduced motion set, it does not drop, hop or sway. Without WebGL, the photo shows instead.

The surface grain, the room reflections and the film curve are adapted from a studio realism kit written after studying the [interactive camera by Fabian Albert](https://demos.eleveight.studio/camera). No files or code from that demo are used.

## Replace the Voyager drawing

Save a cut-out photo over `src/shoes/voyager.webp`, then remove `drawing: true` from its entry.

## Connect checkout

Paste each size's Shopify variant ID into `VARIANTS` in `src/config.js`. Checkout then opens a filled Shopify cart. Until then the Voyager links to thezeppelin.in and the Altitude opens a reservation email.

## Confirm before launch

- Altitude: price, suede upper, sizes UK 6 to 12, and that reserving is free
- Reservation address: operations@thezeppelin.in
- Women's sizes: the size finder covers them, but the shop lists UK 6 to 12 only
- Voyager facts, delivery and returns came from search results for thezeppelin.in, not from the pages themselves
