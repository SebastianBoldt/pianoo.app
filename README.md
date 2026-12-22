# pianoo.app

Static Website for my App Pianoo

https://pianoo.app

## Languages

The site exists in English (`/`), German (`/de/`) and Spanish (`/es/`).

`index.html` is the English page. The German page `de/index.html` and the Spanish page `es/index.html` are generated from it and the texts in `i18n.js` (tables `DE` and `ES`):

    node build-i18n.js

Run it after every change to `index.html` or `i18n.js` and commit all three pages. A further language needs a table in `i18n.js`, an entry in `LANGS` in `build-i18n.js`, a link in the language switch and an `hreflang` line in `index.html`, and its code in the redirect script at the top of `index.html`.

`accessibility.html` (English), `de/accessibility.html` (German) and `es/accessibility.html` (Spanish) are written by hand, like `terms.html`. They describe what the app supports (source: `FEATURES.md` and `Changelog.md` in the app repo) and are the Accessibility URL in App Store Connect. Change all three together. `terms.html` exists in English only; every language links to it.

Spanish is neutral (Spain and Latin America) and addresses the reader as "tú". Notes are named Do, Re, Mi (sostenido, bemol; B is Si, B flat is Si bemol) in titles and texts, with the international chord symbol next to them: "Acorde de Do mayor (C)". Keys on the keyboards and chord symbols stay C, D, E. The Spanish names of the chord progressions are in `build-reference.js` and should match the app's Spanish strings.

## Reference pages

`build-reference.js` writes the reference pages and their entries in `sitemap.xml` (between the `reference:start` and `reference:end` markers):

- chords: `piano-chords/`, `de/klavier-akkorde/` and `es/acordes-de-piano/`, an overview and one page per major and minor chord
- scales: `piano-scales/`, `de/klavier-tonleitern/` and `es/escalas-de-piano/`, an overview and one page per major, natural, harmonic and melodic minor scale
- chord progressions: `chord-progressions/`, `de/akkordfolgen/` and `es/progresiones-de-acordes/`, one page with the pop and rock progressions

It also writes the sitemap entries of the start pages and the accessibility pages in every language (between `pages:start` and `pages:end`; their date is `LASTMOD_PAGES` in the script). Only the entry of `terms.html` is written by hand.

They cover what is free in the app. Notes, inversions, fingerings and progressions are in the script and follow the app repo (the files are named at the top of the script); when the app changes them, change the script. Do not edit the generated pages by hand. Their styles are in `chords.css`. After a change to their content, set `LASTMOD` in the script.

    node build-reference.js

## Build

The pages load one prebuilt stylesheet, `site.css`, instead of Tailwind's browser script. After changing class names in `index.html`, `terms.html`, an accessibility page, `i18n.js` or a build script, rebuild and commit the results:

    npm install
    npm run build

`npm run build` runs `build:reference` (the reference pages), `build:css` (Tailwind into `site.css`, configured in `tailwind.config.js`) and `build:i18n` (`de/index.html` and `es/index.html`). Preview with `npm run dev` on http://localhost:4323.

## Pictures

`img/<name>-en.webp`, `img/<name>-de.webp` and `img/<name>-es.webp` are slices of app screenshots in light mode, `img/<name>-dark-en.webp` and `img/<name>-dark-de.webp` the same slices in dark mode (the theme button swaps them). They are slices of app screenshots (iPhone Pro Max simulator, 1320 px wide, scaled to 800 px). The phone frame around them is CSS (`.phone` in `index.html`); `--w`, `--x` and `--y` on a `.phone` set how far it is zoomed in and where it sits. The app's debug launch arguments open the scenes, see `appstore-connect-resources/screenshots/capture.sh` in the app repo.


Spanish slices do not exist yet, so `es/index.html` shows the English ones. `build-i18n.js` switches a picture to Spanish as soon as both `img/<name>-es.webp` and `img/<name>-dark-es.webp` exist, and lists the ones still missing when it runs.

`pianoo-og.png`, `pianoo-og-de.png` and `pianoo-og-es.png` are the link preview images (1200 x 630), rendered from `og.html` with headless Chrome while the dev server runs:

    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 --virtual-time-budget=6000 --screenshot=pianoo-og.png "http://localhost:4323/og.html"

Use `og.html?lang=de` and `pianoo-og-de.png` for the German image, `og.html?lang=es` and `pianoo-og-es.png` for the Spanish one (it shows the English screenshots until `img/hero-chords-es.webp` and `img/hero-scale-es.webp` exist; then set `shots: 'es'` in `og.html`).
