# Zeppelin store

The website for [Zeppelin](https://thezeppelin.in), sneakers finished by hand in India. It is a real Shopify theme: products, prices, stock, the bag and checkout all come from Shopify. On top of that sit a 3D shoe you can turn, the shop’s own reviews, and a size finder that tells you which size to order.

There are three shoes: the **Voyager** in white leather, on sale now, and the **Altitude** (mustard and rust suede) and **Sage** (two green suedes), which take reservations.

**See it live: [saitec.github.io/zeppelin-store](https://saitec.github.io/zeppelin-store/)**

![The home page, with the white Voyager](docs/screens/home-laptop.jpg)

There are many more pictures in [the tour](docs/tour.md).

## Start in two commands

You need [Node](https://nodejs.org) 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:4173. Save a file and the site builds again; refresh to see it.

You don't need a Shopify login for any of this. The site you see is the theme's own files, drawn with a copy of the shop's products.

## Two things come out of one source

| | What it is | Where it goes |
|---|---|---|
| **The theme** | Everything in `theme/`, plus the scripts and styles built from `src/` | Shopify, through the `shopify-theme` branch |
| **The preview** | The same theme turned into plain pages | The live address above, through the `gh-pages` branch |

The preview has a pretend bag, because there is no Shopify behind it. When you press Check out, it takes you to the real shop's cart with the same sizes in it. The preview asks search engines to ignore it, so it never competes with the real shop.

## What's in each folder

```
theme/        the Shopify theme
  layout/     the frame around every page
  templates/  which sections each page has, and in what order
  sections/   the blocks a page is made of: hero, promises, shoes, reviews, our story, size finder, how it's made
  snippets/   small pieces that sections share
  config/     the theme settings, including Shoe 1 to Shoe 4
  locales/    every button and label, in one file
  assets/     fonts, icon and shoe pictures
src/          the scripts and styles, before they are packed
  js/         one file per job: bag, stage, viewer, size finder figures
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
| The offer in the top bar, or its last day | The Announcement section, in the theme editor |
| The promises under the hero | The Promises section, in the theme editor |
| Delivery and returns answers | The Questions section, in the theme editor |
| The menu | Shopify, under Content, Menus |
| How something looks | `src/css/zeppelin.css` |
| How the 3D shoe looks | `src/js/viewer.js` for light, `src/js/grain.js` for suede and leather |
| The order of the home page | Drag sections in the theme editor |

### Reviews, stars and pairs sold

Nothing here is made up, and it should stay that way.

- **The stars and the count** come from your reviews app, through Shopify's standard review fields. Judge.me, which the shop uses, fills them in. If they don't show, open Judge.me's settings and look for the one that syncs ratings to Shopify metafields. The stars show only on the shoe that earned them.
- **The quotes** are six of the nine real Voyager reviews, in the buyers' own words. Add or change them in the **Reviews** section. Copy them exactly.
- **Pairs sold** is empty, because the shop doesn't publish that number. Type the real one in **Theme settings**, **Proof**. It then shows under the hero, by the stars and beside the reviews.

The preview has no reviews app, so it reads `shop/reviews.json`.

### The order of the shoes

Shoe 1 opens the home page. That's the Voyager, because it's the one people can buy today. To open with another, swap the shoes in theme settings.

### Adding a shoe

1. Add the product in Shopify as usual.
2. Get a side-on photo with the background removed: 2000 by 960 pixels, toe to the right, saved as PNG or WebP.
3. In the theme editor, open **Theme settings**, then the first empty shoe, **Shoe 4**.
4. Choose the product, type a name and a colour, add the photo, and choose leather or suede.

It now appears in the hero, on the home page and on its own page, in 3D. The 3D shape is made from the photo, so there is nothing to model.

### Changing the big letters

The headline font is Barge Black. Its licence allows drawn lettering but not putting the font on a website, so the theme carries drawings of the words it uses. If you type a word that hasn't been drawn, it shows in bold Instrument Sans, which still looks fine. To draw new words, add them to the list in `tools/lettering.mjs` and run this with your own copy of the font:

```bash
npm run lettering -- /path/to/Barge-Black.otf
```

## Putting the theme on your Shopify shop

This part needs your Shopify login. Nobody sees any change until the last step.

1. In Shopify, open **Online Store**, then **Themes**.
2. Choose **Add theme**, then **Connect from GitHub**.
3. Pick `saitec/zeppelin-store` and the branch `shopify-theme`.
4. Open the new theme with **Customize** and check it. Voyager, its women's version and the cleaning kit fill in by themselves, because the theme looks for the names your shop already uses.
5. When you are happy, press **Publish**.

If you would rather not connect GitHub, run `npm run zip` and upload `dist/zeppelin-theme.zip` under **Add theme**, **Upload zip file**. You then have to upload again after every change.

### The Altitude and the Sage

They are not in the shop yet, so their buttons say "Reserve your size". Reservations go to the shop's contact email, through Shopify's own contact form.

To give them their own pages, import `shop/coming-soon.csv` under **Products**, **Import**. They arrive as drafts, with no stock and no price, so nobody can buy one by accident. The studio photos come with them. Set both to active when you are ready. They keep saying "Price at launch" while they carry the tag `reserve`.

On launch day, set the price and stock and remove the tag. The buttons change to "Add to bag" on their own.

## How it goes live

Every push to `main` does this, in [one workflow](.github/workflows/site.yml):

1. Builds the theme and the preview.
2. Runs Shopify's theme checker, then opens the site in a browser and tries to buy a pair.
3. If all of that passes, publishes both branches.
4. Opens the live address and waits until the new version is there.

If a check fails, nothing is published and the live site stays as it was.

**Changes made in Shopify's theme editor are safe.** Shopify saves them to the `shopify-theme` branch. When this repo publishes, it sees which pages and settings were edited there and leaves those files alone. The other side of that: once a page has been edited in Shopify, changes to that page's file here no longer reach it. Edit it in one place.

### To undo something

Find the commit on GitHub, press **Revert**, and merge. The old version is back in a few minutes. In Shopify you can also press **Publish** on any earlier theme.

## Why it's fast

- The home page needs about 140 KB on a sharp phone screen before anything else happens, and only about 4 KB of that is script.
- Shopify sends the finished page: words, prices, sizes and the shoe photo are there before any script runs.
- The 3D arrives after the page is ready and takes over from the photo in the same spot. On data saver, or without 3D support, it is never downloaded.
- While you turn the 3D shoe it draws smaller and holds one steady level, chosen for the device. When you let go it sharpens, and it waits while you scroll. The rule is in `src/js/pace.js`.
- The big letters are drawings with known sizes, so nothing jumps.
- Adding to the bag is one request. Shopify's answer already contains the new bag.
- There is no jQuery, no app script and no framework.

Every app you install in Shopify can add its own script. If the shop gets slow one day, look there first.

## What the checks protect

`npm run check` fails with one plain sentence when:

- any page scrolls sideways on a small phone, has tiny text, or has a button too small to tap
- a link goes nowhere, or a script breaks
- the 3D shoe would move unevenly
- choosing a size, adding to the bag, changing the quantity or checking out stops working
- the bag total is wrong
- the size finder adds the wrong size
- a shoe without reviews claims stars, or a sales figure shows with no number behind it
- the offer stays up after its last day
- the page gets too heavy, or jumps while loading
- the shoe disappears when 3D or scripts are off
- Shopify's theme checker finds an error

## People and agents

People start with [CONTRIBUTING.md](CONTRIBUTING.md). It includes how to change words in the browser, without installing anything. Coding agents read [AGENTS.md](AGENTS.md). Third-party work is listed in [THIRD-PARTY.md](THIRD-PARTY.md).

## Once a month

- Update the rating in `shop/reviews.json`, and swap in a newer review.
- Refresh the preview's copy of the products, so prices and sizes match the shop:

  ```bash
  curl -fsSL https://thezeppelin.in/products.json -o shop/products.json
  ```

- Run `npm run shots` if the look has changed, and look at the pictures.
- Order a pair yourself on your phone, up to the payment page.

## What's still not perfect

- The theme passes Shopify's checker and every page has been tried with a copy of the shop's data, but it still has to be tried inside a real Shopify shop.
- The 3D shoe is made from one side photo. Turn it all the way round and you see the same side mirrored.
- The studio photos in `shop/photos` were made with an image model from Zeppelin's own pictures. They are not photographs. The Altitude and Sage were made from one side view, so check the laces, tongue, toe, heel and lining against a real pair before you sell from them.
- The pictures in the stories on the product pages are made with an image model too. The loose panels and the needle are there to tell the story. They don't show the real pattern pieces or a real workbench.
- Speed on real phones hasn't been measured. The numbers above come from a test browser.
- Search and filters only work in Shopify, not in the preview.
- The theme has no customer account pages. Shopify's newer accounts live on Shopify's own pages, so it doesn't need them. A shop still on the old accounts would have to switch.
- The Altitude and Sage have no price, launch date or confirmed sizes yet.
- The shop says two things about delivery: 7 days on its product page, 8 to 12 in its shipping policy. This site says most orders arrive within 7 days and a few take up to 12.
