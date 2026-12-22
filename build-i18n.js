// Generates de/index.html and es/index.html from index.html and the tables in i18n.js.
// Usage: node build-i18n.js   (no dependencies)
//
// index.html is the English page and the source of truth for markup.
// For every language in LANGS this script fills each data-i18n element and data-i18n-attr attribute
// with the text of that language, and adjusts the head (lang, title, description, canonical, Open Graph,
// structured data), the links to the pages of that language and the language switch.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = __dirname;
const I18N = vm.runInNewContext(fs.readFileSync(path.join(root, 'i18n.js'), 'utf8') + '; I18N', {});
const source = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// Per language: the table in i18n.js, the App Store country, the link preview image and the reference pages.
const LANGS = {
    de: {
        table: 'DE', name: 'German', locale: 'de_DE', store: 'de', og: 'pianoo-og-de.png',
        chords: '/de/klavier-akkorde/', scales: '/de/klavier-tonleitern/', progressions: '/de/akkordfolgen/',
    },
    es: {
        table: 'ES', name: 'Spanish', locale: 'es_ES', store: 'es', og: 'pianoo-og-es.png',
        chords: '/es/acordes-de-piano/', scales: '/es/escalas-de-piano/', progressions: '/es/progresiones-de-acordes/',
    },
};

const attr = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const build = (lang, config) => {
    const table = I18N.tables[config.table];
    let html = source;
    const missing = new Set();
    const text = key => {
        if (key in table) return table[key];
        missing.add(key);
        return null;
    };

    // Element text. data-i18n elements never contain a child with the same tag name.
    html = html.replace(/<(\w+)([^>]*\bdata-i18n="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/g, (all, tag, attrs, key) => {
        const translated = text(key);
        return translated === null ? all : `<${tag}${attrs}>${translated}</${tag}>`;
    });

    // Attributes: data-i18n-attr="alt:key;aria-label:key"
    html = html.replace(/<(\w+)([^>]*\bdata-i18n-attr="([^"]+)"[^>]*)>/g, (all, tag, attrs, spec) => {
        let out = attrs;
        spec.split(';').forEach(pair => {
            const [name, key] = pair.split(':');
            const translated = text(key);
            if (translated !== null) out = out.replace(new RegExp(`(\\s${name}=")[^"]*(")`), `$1${attr(translated)}$2`);
        });
        return `<${tag}${out}>`;
    });

    // Head
    const swap = (from, to) => {
        if (!html.includes(from)) throw new Error('Not found in index.html: ' + from);
        html = html.replace(from, to);
    };
    const content = (selector, value) => {
        const pattern = new RegExp(`(<meta ${selector} content=")[^"]*(")`);
        if (!pattern.test(html)) throw new Error('Meta tag not found: ' + selector);
        html = html.replace(pattern, `$1${attr(value)}$2`);
    };
    swap('<html lang="en"', `<html lang="${lang}"`);
    html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${table['meta.title'].replace(/&/g, '&amp;')}</title>`);
    content('name="description"', table['meta.description']);
    content('property="og:title"', table['meta.title']);
    content('property="og:description"', table['meta.description']);
    content('name="twitter:title"', table['meta.title']);
    content('name="twitter:description"', table['meta.description']);
    content('property="og:locale"', config.locale);
    content('property="og:url"', `https://pianoo.app/${lang}/`);
    swap('<link rel="canonical" href="https://pianoo.app/">', `<link rel="canonical" href="https://pianoo.app/${lang}/">`);

    // App Store page of the language
    html = html.replace(/apps\.apple\.com\/us\/app/g, `apps.apple.com/${config.store}/app`);

    // Structured data: texts and address of the language
    const json = (key, value) => {
        const pattern = new RegExp(`("${key}": )"[^"]*"`);
        if (!pattern.test(html)) throw new Error('Structured data key not found: ' + key);
        html = html.replace(pattern, `$1${JSON.stringify(value)}`);
    };
    json('description', table['meta.description']);
    json('keywords', table['meta.keywords']);
    json('featureList', table['meta.featureList']);
    swap('"description": "Free with optional one-time PRO upgrade"', `"description": ${JSON.stringify(table['meta.offer'])}`);
    swap('"url": "https://pianoo.app/",\n        "installUrl"', `"url": "https://pianoo.app/${lang}/",\n        "installUrl"`);

    // Reference pages of the language
    html = html.replace(/href="\/piano-chords\/"/g, `href="${config.chords}"`);
    html = html.replace(/href="\/piano-scales\/"/g, `href="${config.scales}"`);
    html = html.replace(/href="\/chord-progressions\/"/g, `href="${config.progressions}"`);

    // Accessibility page of the language
    html = html.replace(/href="\/accessibility\.html"/g, `href="/${lang}/accessibility.html"`);

    // Link preview image of the language (og:image, twitter:image, structured data)
    html = html.replace(/pianoo-og\.png/g, config.og);

    // Pictures with the interface in the language. A picture that does not exist in the language
    // (light and dark) stays English.
    const fallbacks = new Set();
    html = html.replace(/\/img\/([\w-]+)-en\.webp/g, (all, name) => {
        const exists = ['', '-dark'].every(theme => fs.existsSync(path.join(root, 'img', `${name}${theme}-${lang}.webp`)));
        if (!exists) fallbacks.add(name);
        return exists ? `/img/${name}-${lang}.webp` : all;
    });

    // Labels that carry no data-i18n-attr in index.html: translated where the table has a text for them
    for (const [key, label] of [['aria.language', 'Language'], ['aria.menu', 'Menu']]) {
        if (key in table) swap(`aria-label="${label}"`, `aria-label="${attr(table[key])}"`);
    }

    // Language switch
    swap('<a href="/" data-lang="en" hreflang="en" aria-current="true">EN</a>', '<a href="/" data-lang="en" hreflang="en">EN</a>');
    const own = `<a href="/${lang}/" data-lang="${lang}" hreflang="${lang}">${lang.toUpperCase()}</a>`;
    swap(own, own.replace('>', ' aria-current="true">'));

    html = html.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- Generated by build-i18n.js from index.html and i18n.js. Do not edit by hand. -->');

    fs.mkdirSync(path.join(root, lang), { recursive: true });
    fs.writeFileSync(path.join(root, lang, 'index.html'), html);
    console.log(`${lang}/index.html written`);
    if (missing.size) console.log(`No ${config.name} text for (left in English):`, [...missing].join(', '));
    if (fallbacks.size) console.log(`No ${config.name} pictures for (English ones used):`, [...fallbacks].join(', '));
};

for (const [lang, config] of Object.entries(LANGS)) build(lang, config);
