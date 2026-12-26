# Zeppelin store

The website for [Zeppelin](https://thezeppelin.in), sneakers finished by hand in India. It is a real Shopify theme: products, prices, stock and checkout come from Shopify. On top sit a 3D shoe that turns and changes light as you scroll, the shop’s own reviews, a size finder, and a bag that puts the current offer on by itself.

There are three shoes: the **Voyager** in white leather, on sale now for men and women, and the **Altitude** (mustard and rust suede) and **Sage** (two green suedes), which take reservations.

**See it live: [saitec.github.io/zeppelin-store](https://saitec.github.io/zeppelin-store/)**

![The home page, with the white Voyager](docs/screens/home-laptop.jpg)

More in [the tour](docs/tour.md) and [the scorecard](docs/scorecard.md).

## Start in two commands

You need [Node](https://nodejs.org) 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:4173. Save a file and the site builds again; refresh to see it.

No Shopify login needed. You see the theme with a copy of the shop's products.

## Two things come out of one source

| | What it is | Where it goes |
|---|---|---|
| **The theme** | Everything in `theme/`, plus the scripts and styles built from `src/` | Shopify, through the `shopify-theme` branch |
| **The preview** | The same theme turned into plain pages | The live address above, through the `gh-pages` branch |

The preview has a pretend bag, because there is no Shopify behind it. Its sums match the real shop's. **Continue to payment** opens the real shop's payment page with the bag, the code and the address already in it, so don't pay unless you want the shoes. Search engines are asked to ignore the preview.

## What's in each folder

```
theme/        the Shopify theme
  layout/     the frame around every page
  templates/  which sections each page has, and in what order
  sections/   the blocks a page is made of: hero, shoes, scrolling scene, reviews, size finder, care, checkout
  snippets/   small pieces that sections share
  config/     the theme settings, including Shoe 1 to Shoe 4
  locales/    every button and label, in one file
  assets/     fonts, icon and shoe pictures
src/          the scripts and styles, before they are packed
  js/         one file per job: bag, checkout, scrolling scene, photos, 3D
  css/        all the styles
  cutouts/    the shoe pictures at full size
shop/         a copy of the shop's products and rating, and the import file for the Altitude and Sage
  photos/     studio photos for the product pages
tools/        build, checks, screenshots, publishing
docs/         screenshots and the tour
```

## I want to change something

| I want to change | Go to |
|---|---|
| A headline or paragraph | Shopify's theme editor, or `theme/templates/index.json` |
| A button or small label | `theme/locales/en.default.json` |
| A shoe's name, colour, blurb or page colour | Theme settings, Shoe 1 to Shoe 4. In code: `theme/config/settings_data.json` |
| A price, size, photo or description | Shopify, under Products. Never in the code |
| The offer, its code and last day | Theme settings, Offer. Its line in the top bar is in the Announcement section |
| Delivery days, returns, the size chart, the women’s page colour | Theme settings, Delivery, returns and sizes |
| What a scrolling scene shows: 3D or a photo | The Scrolling scene section, in the theme editor |
| The answers in the search panel | `search.help` in `theme/locales/en.default.json` |
| The promises under the hero | The Promises section, in the theme editor |
| Delivery and returns answers | The Questions section, in the theme editor |
| The menu | Shopify, under Content, Menus |
| How something looks | `src/css/zeppelin.css` |
| How the 3D shoe looks | `src/js/viewer.js` for light, `grain.js` for suede and leather, `thread.js` for the lit stitches |
| The logo | `logo.liquid`, `logo-word.liquid`, `favicon.svg`, `logo.png`, all from the shop’s own files |
| The order of the home page | Drag sections in the theme editor |

### Reviews, stars and pairs sold

Nothing here is made up. Keep it that way.

- **The stars and the count** come from your reviews app, through Shopify's standard review fields. Judge.me, which the shop uses, fills them in. If they don't show, open Judge.me's settings and look for the one that syncs ratings to Shopify metafields.
- **The quotes** are all nine Voyager reviews, in the buyers' own words. Add new ones in the **Reviews** section, copied exactly. The bars by the score show only while every review is on the page.
- **Pairs sold** is empty, because the shop doesn't publish that number. Type the real one in **Theme settings**, **Proof**. It then shows under the hero, by the stars and beside the reviews.

The preview has no reviews app, so it reads `shop/reviews.json`.

### The offer

Make the discount in Shopify first, then fill in **Theme settings**, **Offer**. Prices show the discount, the code goes on when someone adds a pair, and the free kit is ticked. After the last day it all disappears by itself. Today that's `NEWYEAR10`, till 7 January 2027.

### The checkout page

Shopify always takes the payment. By default the bag goes straight to it. The preview also shows our own page first, for the address, which then arrives at Shopify filled in. To use it, add a page in Shopify with the template `checkout` and choose it in **Theme settings**, **Checkout**. It's one more step, so compare your orders with and without it.

### The order of the shoes

Shoe 1 opens the home page. That's the Voyager, because it's the one people can buy today. To open with another, swap the shoes in theme settings.

### Adding a shoe

1. Add the product in Shopify as usual.
2. Get a side-on photo with the background removed: 2000 by 960 pixels, toe to the right, saved as PNG or WebP.
3. In the theme editor, open **Theme settings**, then the first empty shoe, **Shoe 4**.
4. Choose the product, type a name and a colour, add the photo, and choose leather or suede.

It now appears in the hero, on the home page and on its own page, in 3D. The 3D shape is made from the photo, so there is nothing to model. Its stitches only light up close if you trace them in `src/js/seams.js`.

### Changing the big letters

The headline font is Barge Black. Its licence doesn't allow the font on a website, so the theme carries drawings of the words it uses. Other words show in bold Instrument Sans. To draw new ones, add them to the list in `tools/lettering.mjs` and run this with your own copy of the font:

```bash
npm run lettering -- /path/to/Barge-Black.otf
```

## Putting the theme on your Shopify shop

This part needs your Shopify login. Nobody sees any change until the last step.

1. In Shopify, open **Online Store**, then **Themes**.
2. Choose **Add theme**, then **Connect from GitHub**.
3. Pick `saitec/zeppelin-store` and the branch `shopify-theme`.
4. Open the new theme with **Customize** and check it. Voyager, its women's version and the cleaning kit fill in by themselves, because the theme looks for the names your shop already uses.
5. Press **Publish**.

Rather not connect GitHub? Run `npm run zip` and upload `dist/zeppelin-theme.zip` under **Add theme**, **Upload zip file**. You then have to upload again after every change.

### The Altitude and the Sage

They are not in the shop yet, so their buttons say "Reserve your size". Reservations go to the shop's contact email.

To give them their own pages, import `shop/coming-soon.csv` under **Products**, **Import**. They arrive as drafts, with no stock and no price, so nobody can buy one by accident. The studio photos come with them. Set both to active when you are ready.

On launch day, set the price and stock and remove the tag. The buttons change to "Add to bag" on their own.

## How it goes live

Every push to `main` does this, in [one workflow](.github/workflows/site.yml):

1. Builds the theme and the preview.
2. Runs Shopify's theme checker, then opens the site in a browser and tries to buy a pair.
3. If all of that passes, publishes both branches.
4. Opens the live address and waits until the new version is there.

If a check fails, the live site stays as it was.

**Changes made in Shopify's theme editor are safe.** Shopify saves them to the `shopify-theme` branch. When this repo publishes, it sees which pages and settings were edited there and leaves those files alone. But once a page has been edited there, changes to its file here no longer reach it. Edit it in one place.

### To undo something

Find the commit on GitHub, press **Revert**, and merge.

## Why it's fast

- The home page needs about 170 KB on a sharp phone screen before anything else happens, and only 8 KB of that is script.
- Shopify sends the finished page: words, prices, sizes and the shoe photo are there before any script runs.
- The 3D arrives after the page is ready and takes over from the photo in the same spot. On data saver, or without 3D support, it is never downloaded.
- The 3D shoe draws smaller while it moves and sharpens when it stops.
- Adding to the bag is one request. Shopify's answer already contains the new bag.

Every Shopify app can add its own script.

## What the checks protect

`npm run check` fails with one plain sentence when:

- any page scrolls sideways on a small phone, has tiny text, or has a button too small to tap
- a link goes nowhere, or a script breaks
- the 3D shoe would move unevenly
- any step from choosing a size to the payment address stops working
- the bag comes to something else than the real shop would charge, or keeps a free kit after its pair has gone
- search doesn't understand a colour, a slip or a question
- the size finder adds the wrong size
- a shoe without reviews claims stars, or a sales figure shows with no number behind it
- the offer stays up after its last day, anywhere
- the page gets too heavy, or jumps while loading
- the stitches don't light up close
- the shoe disappears when 3D or scripts are off
- Shopify's theme checker finds an error

## People and agents

People start with [CONTRIBUTING.md](CONTRIBUTING.md), agents with [AGENTS.md](AGENTS.md). Third-party work is in [THIRD-PARTY.md](THIRD-PARTY.md).

## Once a month

- Update the rating in `shop/reviews.json`, and swap in a newer review.
- Refresh the preview's copy of the products, so prices and sizes match the shop:

  ```bash
  curl -fsSL https://thezeppelin.in/products.json -o shop/products.json
  ```

- Go through an order on your phone, up to the payment page.

## What's still not perfect

- The theme passes Shopify's checker, but still has to be tried inside a real Shopify shop.
- The 3D shoe is made from one side photo. So it turns towards the toe or heel, not right round.
- The studio photos in `shop/photos` were made with an image model from Zeppelin's own pictures. The Altitude and Sage were made from one side view, so check the laces, tongue, toe, heel and lining against a real pair before you sell from them.
- The story pictures, with loose panels and a needle, are too. They don't show the real pattern pieces.
- Real phones: not tested yet.
- The search page and filters only work in Shopify. The search panel works everywhere.
- Cash on delivery isn't offered at the shop's checkout, though the shop's own pages mention it. This site doesn't promise it.
- The Altitude and Sage have no price, launch date or confirmed sizes yet.
- The shop says two things about delivery: 7 days on its product page, 8 to 12 in its shipping policy. This site says most orders arrive within 7 days and a few take up to 12.
