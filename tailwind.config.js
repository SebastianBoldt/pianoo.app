// Tailwind build for pianoo.app. Colours point at the CSS variables in the pages.
// Build with: npm run build:css
const token = name => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
    // Every file that contains class names, including strings in the translations and scripts
    content: ['./index.html', './terms.html', './accessibility.html', './de/accessibility.html', './es/accessibility.html', './i18n.js', './build-i18n.js', './build-reference.js'],
    theme: {
        extend: {
            fontFamily: {
                sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
                mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
            },
            colors: {
                ink: token('ink'),       // page
                panel: token('panel'),   // raised surfaces
                strong: token('strong'), // headings
                text: token('text'),
                muted: token('muted'),
                dim: token('dim'),
                brand: token('brand'),   // Pianoo indigo: buttons, links, lit keys
                violet: token('violet'), // second colour of the Pianoo gradient
                line: 'var(--line)',
            },
            aspectRatio: {
                '6/5': '6 / 5',
            },
        },
    },
};
