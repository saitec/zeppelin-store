# For agents

A Shopify theme (Online Store 2.0) and a static preview of it. One source, two outputs.

## Commands

- `npm run dev`: build, serve on 4173, rebuild on save
- `npm run check`: build, Shopify theme check, browser checks. Must pass before you push
- `npm run shots`: retake `docs/screens`. `npm run shots -- all bag,home` for some
- `BASE=/zeppelin-store npm run check`: the same at the address GitHub Pages uses

## Where things are

- `theme/` is the theme. `src/` is packed into `theme/assets` names inside `dist/`, never inside `theme/`
- `snippets/shoe-*.liquid` read the Shoe 1 to 4 settings. Everything about a shoe goes through them
- `shop/photos/` holds the product page photos for the preview and the import file. In Shopify they are product media, so they never go in `theme/assets`
- `src/js/stage.js` decides if and when 3D loads. `viewer.js` is loaded only by it
- `tools/engine.mjs` imitates Shopify's Liquid. `tools/demo.js` imitates the cart. Neither ships in the theme

- `src/js/walk.js` is the scrolling scene. It borrows the one viewer from `stage.js` (`lend`, `giveBack`). Never make a second one. A step with `full` shows a photo over it
- `src/js/checkout.js` is loaded only on the checkout page. Payment itself is always Shopify's

## Never

- Commit the Barge Black font, or load it as a web font. Only drawn words, through `tools/lettering.mjs`
- Edit `theme/snippets/lettering.liquid` or `letters-*.liquid` by hand
- Put a price, stock level or size in code. They come from Shopify
- Invent facts about the shoes: price, dates, materials, reviews, ratings, or how many were sold. Review quotes are copied word for word
- Give the Altitude or Sage the Voyager's stars. `rating.liquid` reads each product's own
- Force-push `main`, or push to `gh-pages` or `shopify-theme` by hand. The workflow owns them, and Shopify writes to `shopify-theme`
- Import `viewer.js` or three.js from `main.js`

## Tricky parts

- A product with the tag `reserve`, a price of 0, or no product at all shows the reserve form in place of buying
- The photo and the 3D shoe must sit in the same place. If you move one in CSS, move the other
- `pace.js` decides how much the 3D shoe draws while it moves, and `npm run check` tests it on six made-up devices. Never raise the work until frames drop: that is the stutter
- The lit stitches are the seams in `src/js/seams.js`, traced from each cut-out, drawn by `thread.js`. A changed cut-out needs new lines
- The logo is drawn from the shop's file. Never redraw it, set it in the headline font or recolour the Z
- Heavy work in `viewer.js` stops for `pause()` between steps. Keep each step under about 50 ms
- The shoe must look the same moving and still. Every frame stands alone and its light never changes: no averaging over time while it moves. The soft shadow comes from `shade.js`, 40 fixed directions in one go. `viewer.live` is set only after a few frames
- Suede barely reflects. If a pale haze slides over it, a lamp card or the page is being reflected. `soleLine` in `shoe-mesh.js` says where rubber stops: measure it again for a shoe with another sole
- `color-scheme: only light` and `darkreader-lock` stop forced dark modes from repainting the page around the shoe
- Shoe 1 is the Voyager, 2 the Altitude, 3 the Sage. Shoe 1 opens the home page and sets its first colour
- Bag buttons need the section id `cart-drawer`. Renaming that file breaks them
- Shopify escapes values passed to `t` unless the key ends in `_html`
- `publish.mjs` keeps theme-editor changes. Its commits must start with `Publish `, because it looks for them
- GitHub Pages lets browsers keep files for ten minutes. The preview's files sit in `assets/<build>/` so an old copy can never meet a new page, and `publish.mjs` keeps the last three builds. Don't link to a file in there without `asset_url`
- The 3D has to earn its place: the photo stays until the viewer has checked that it drew something, and comes back if the graphics card gives up
- The stories (`craft-story.liquid`) say only what Zeppelin has said about each shoe. The Voyager is made by hand in India with Dutch leather; nobody has said that about the Altitude or Sage, so their stories don't either
- The studio photos are made with an image model. Compare a new one with `src/cutouts/` at full size before you use it: panels, stitching, tongue tag, sole. Never call them photographs of the real pair

- The offer lives in theme settings. Wrap what belongs to it in `data-offer`, and its replacement in `data-no-offer`. `offer-on.liquid` decides on the server, `offer-over` on the page if it was kept too long
- `demo.js` works out the offer like the real shop does. If the shop's offer changes, compare the two again
- Shopify wraps every section in a div, so `position: sticky` goes on the wrapper

## Words

Short, plain, true. No em dashes, no hype, no jokes in the story lines, and no small label above a heading. UK sizes, rupees.

## Done means

`npm run check` passes, you looked at the change on a phone and a laptop width, and the docs still say what is true.
