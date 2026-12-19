# pianoo.app

Static Website for my App Pianoo

https://pianoo.app

## Languages

`index.html` is the English page. The German page `de/index.html` is generated from it and the German texts in `i18n.js`:

    node build-de.js

Run it after every change to `index.html` or `i18n.js` and commit both pages.

`accessibility.html` (English) and `de/accessibility.html` (German) are written by hand, like `terms.html`. They describe what the app supports (source: `FEATURES.md` and `Changelog.md` in the app repo) and are the Accessibility URL in App Store Connect. Change both together.

## Reference pages

`build-reference.js` writes the reference pages and their entries in `sitemap.xml` (between the `reference:start` and `reference:end` markers):

- chords: `piano-chords/` and `de/klavier-akkorde/`, an overview and one page per major and minor chord
- scales: `piano-scales/` and `de/klavier-tonleitern/`, an overview and one page per major, natural, harmonic and melodic minor scale
- chord progressions: `chord-progressions/` and `de/akkordfolgen/`, one page with the pop and rock progressions

They cover what is free in the app. Notes, inversions, fingerings and progressions are in the script and follow the app repo (the files are named at the top of the script); when the app changes them, change the script. Do not edit the generated pages by hand. Their styles are in `chords.css`. After a change to their content, set `LASTMOD` in the script.

    node build-reference.js

## Build

The pages load one prebuilt stylesheet, `site.css`, instead of Tailwind's browser script. After changing class names in `index.html`, `terms.html` or `i18n.js`, rebuild and commit the results:

    npm install
    npm run build

`npm run build` runs `build:reference` (the reference pages), `build:css` (Tailwind into `site.css`, configured in `tailwind.config.js`) and `build:de` (`de/index.html`). Preview with `npm run dev` on http://localhost:4323.

## Pictures

`img/<name>-en.webp` and `img/<name>-de.webp` are slices of app screenshots in light mode, `img/<name>-dark-en.webp` and `img/<name>-dark-de.webp` the same slices in dark mode (the theme button swaps them). They are slices of app screenshots (iPhone Pro Max simulator, 1320 px wide, scaled to 800 px). The phone frame around them is CSS (`.phone` in `index.html`); `--w`, `--x` and `--y` on a `.phone` set how far it is zoomed in and where it sits. The app's debug launch arguments open the scenes, see `appstore-connect-resources/screenshots/capture.sh` in the app repo.

`pianoo-og.png` and `pianoo-og-de.png` are the link preview images (1200 x 630), rendered from `og.html` with headless Chrome while the dev server runs:

    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 --virtual-time-budget=6000 --screenshot=pianoo-og.png "http://localhost:4323/og.html"

Use `og.html?lang=de` and `pianoo-og-de.png` for the German image.
