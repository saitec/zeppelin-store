# Changing things

## Change words without installing anything

1. Open the file on GitHub. Headlines are in `theme/templates/index.json`, buttons in `theme/locales/en.default.json`.
2. Press the pencil, change the words between the quote marks, and leave the quote marks alone.
3. Press **Commit changes** and choose **Create a new branch**.
4. Wait for the green tick on the pull request, then merge. It's live in a few minutes.

Once the theme is connected to Shopify, the theme editor there is easier for page text.

## The proper way

```bash
npm install
```

```bash
npm run dev
```

Make a branch, change one thing, look at it on a narrow window as well as a wide one, then:

```bash
npm run check
```

The first time, the check may ask for a browser: `npx playwright install chromium`. Push the branch and open a pull request.

## Common jobs

**Add a section to a page.** Make `theme/sections/my-section.liquid` with a `{% schema %}` at the bottom, and add it to a template in `theme/templates/`. Copy `promises.liquid`; it's the simplest.

**Add a review.** In `theme/templates/index.json`, copy a block in the `reviews` section and paste the buyer's words exactly. Never write one yourself. Do the same in `product.json` and `product.voyager.json`.

**Run an offer.** Make it in Shopify, then set code, percent, last day and gift under **Theme settings**, **Offer**. Change the line in the top bar too. It all takes itself down after that day.

**Change the scrolling scene.** Each step has a title, a line of text, a part of the shoe to look at and a light. The views are in `PARTS` in `src/js/viewer.js`. A step can fill the scene with a photo instead: choose one and tick **Fill the scene with the photo**. A real close-up shows more than the 3D shoe can, so use 3D for turning and light, and photos for detail. **Stitches, lit up** goes in close with the light down, so the thread glows.

**Add a button label.** Put the words in `theme/locales/en.default.json`, then use `{{ 'group.name' | t }}`.

**Make the preview match the shop.** Run the `curl` line at the end of the README, then commit `shop/products.json`.

**Change a shoe picture.** Replace the file in `src/cutouts/` and make the sizes in `theme/assets/` again (240, 700, 1050, 1400 and 2000 pixels wide). Or upload it in theme settings, where Shopify makes the sizes.

**Change the story of how a shoe is made.** In Shopify, open the product page in the theme editor and click **How it's made**. Each block is one line, one picture and a sentence or two. In the code it's in `theme/templates/product.json` (Altitude and Sage) and `product.voyager.json`, with the pictures in `theme/assets/craft-*` (700 and 1400 wide, 5:4). Keep one idea per block. Only say what's true about the shoe, and leave out anything you'd have to look up. A new headline word needs `npm run lettering`.

**Change a product page photo.** In Shopify, add it to the product under **Media**. The page shows them in that order, two across. For the preview, replace the files in `shop/photos/` (600, 1100 and 1800 pixels wide, 4:5), and set the order in `tools/store.mjs`.

## Reviewing

Look at the page, not just the code. Check it on a phone. Read new words aloud. If a price, date or material was added, ask where it came from.

## You see this, do that

| You see | Do this |
|---|---|
| "home page now needs ... KB" | Something heavy was added. Load it later, or make it smaller |
| "scrolls sideways" | Something is wider than the phone. Usually a fixed width |
| "No words for ..." | The label is missing from `theme/locales/en.default.json` |
| "Unknown filter" | The theme uses a filter `tools/engine.mjs` doesn't know. If Shopify has it, add it there |
| My change isn't in Shopify | That page was edited in Shopify's editor, which wins. Change it there |
| The live site is old | Look at the Actions tab. A red cross means a check failed and nothing was published |
