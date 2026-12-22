// Generates the reference pages (chords, scales, chord progressions) in English, German and Spanish, and the
// sitemap entries of every page that exists per language (these pages, the start pages, the accessibility pages).
// Usage: node build-reference.js   (no dependencies)
//
//   /piano-chords/             overview and one page per chord (c-major, c-sharp-minor)
//   /piano-scales/             overview and one page per scale (c-major, c-minor, c-harmonic-minor, c-melodic-minor)
//   /chord-progressions/       one page with the pop and rock progressions
//   /de/klavier-akkorde/       c-dur, cis-moll
//   /de/klavier-tonleitern/    c-dur, c-moll, c-harmonisch-moll, c-melodisch-moll
//   /de/akkordfolgen/
//   /es/acordes-de-piano/      do-mayor, do-sostenido-menor
//   /es/escalas-de-piano/      do-mayor, do-menor, do-menor-armonica, do-menor-melodica
//   /es/progresiones-de-acordes/
//
// Only what is free in the app: major and minor chords, the major and the three minor scales,
// the pop and rock progressions. Everything is computed here and follows the app repo:
// spelling (C♯m and G♯m, but D♭ and A♭; international note names on keys and in chord symbols;
// the Spanish pages name the notes Do, Re, Mi in their texts and keep the letters next to them), the block chord rule of
// ChordFingeringEngine.swift, the scale fingerings of TraditionalScaleFingerings.swift and the
// progressions of ChordProgressionTagAppModel+Progressions.swift (names from Localizable.xcstrings).
// Styles: chords.css (own rules) and site.css (Tailwind; this file is in tailwind.config.js).

const fs = require('fs');
const path = require('path');

const root = __dirname;
const SITE = 'https://pianoo.app';
const APP_ID = '6476414349';
// Date of the last change to the content of these pages, for the sitemap.
const LASTMOD = '2026-12-22';
// Date of the last change to the start pages and the accessibility pages.
const LASTMOD_PAGES = '2026-12-22';

// ---------------------------------------------------------------- music

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' };

const note = (letter, acc) => ({ letter, acc, pc: (NATURAL[LETTERS.indexOf(letter)] + acc + 12) % 12 });
// The note a number of letters and semitones above another one.
const above = (from, letters, semitones) => {
    const letter = LETTERS[(LETTERS.indexOf(from.letter) + letters) % 7];
    const pc = (from.pc + semitones) % 12;
    let acc = pc - NATURAL[LETTERS.indexOf(letter)];
    if (acc > 6) acc -= 12;
    if (acc < -6) acc += 12;
    return { letter, acc, pc };
};
const name = n => n.letter + ACC[n.acc];
// German note names: H for B, B for B♭, -is and -es.
const nameDe = n => {
    if (n.acc === 0) return n.letter === 'B' ? 'H' : n.letter;
    if (n.acc > 0) return (n.letter === 'B' ? 'H' : n.letter) + 'is'.repeat(n.acc);
    return { E: 'Es', A: 'As', B: 'B' }[n.letter] || n.letter + 'es';
};
// Spanish note names: Do, Re, Mi. Short with the sign (Mi♭) for lists of notes, spelled out (Mi bemol) for chord and scale names.
const SOLFEGE = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
const toEs = written => SOLFEGE[written[0]] + written.slice(1);
const nameEs = n => toEs(name(n));
const nameEsLong = n => SOLFEGE[n.letter] + { '-2': ' doble bemol', '-1': ' bemol', '0': '', '1': ' sostenido', '2': ' doble sostenido' }[n.acc];
const slugEs = n => nameEsLong(n).toLowerCase().replace(/ /g, '-');

const QUALITIES = {
    major: { third: 4, roots: [['C', 0], ['D', -1], ['D', 0], ['E', -1], ['E', 0], ['F', 0], ['F', 1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0]] },
    minor: { third: 3, roots: [['C', 0], ['C', 1], ['D', 0], ['E', -1], ['E', 0], ['F', 0], ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['B', -1], ['B', 0]] },
};

const chords = [];
for (const [quality, q] of Object.entries(QUALITIES)) {
    for (const [letter, acc] of q.roots) {
        const r = note(letter, acc);
        const notes = [r, above(r, 2, q.third), above(r, 4, 7)];
        const minor = quality === 'minor';
        const accSlug = { '-1': '-flat', '0': '', '1': '-sharp' }[acc];
        chords.push({
            quality, minor, root: r, notes,
            symbol: name(r) + (minor ? 'm' : ''),
            en: { name: `${name(r)} ${quality}`, slug: `${letter.toLowerCase()}${accSlug}-${quality}` },
            de: {
                name: minor ? `${nameDe(r).toLowerCase()}-Moll` : `${nameDe(r)}-Dur`,
                slug: `${nameDe(r).toLowerCase()}-${minor ? 'moll' : 'dur'}`,
            },
            es: {
                name: `${nameEsLong(r)} ${minor ? 'menor' : 'mayor'}`,
                slug: `${slugEs(r)}-${minor ? 'menor' : 'mayor'}`,
            },
        });
    }
}
const find = (quality, pc) => chords.find(c => c.quality === quality && c.root.pc === pc);

// Block chord fingering for three notes, as in ChordFingeringEngine.oneHand:
// thumb and little finger outside; the finger in between follows from the interval next to the little finger.
const fingering = (semitones, hand) => {
    const steps = [semitones[1] - semitones[0], semitones[2] - semitones[1]];
    const littleSide = hand === 'right' ? steps[1] : steps[0];
    const middle = littleSide <= 2 ? 4 : littleSide <= 4 ? 3 : 2;
    return hand === 'right' ? [1, middle, 5] : [5, middle, 1];
};

// The three positions of a triad: which note is lowest, and where the keys are (semitones from the keyboard's first C).
const positions = chord => [0, 1, 2].map(inv => {
    const order = [0, 1, 2].map(i => chord.notes[(i + inv) % 3]);
    const keys = [];
    order.forEach((n, i) => {
        let key = n.pc;
        while (i > 0 && key <= keys[i - 1]) key += 12;
        keys.push(key);
    });
    return {
        inv, order, keys,
        symbol: inv === 0 ? chord.symbol : `${chord.symbol}/${name(order[0])}`,
        right: fingering(keys, 'right'),
        left: fingering(keys, 'left'),
    };
});

// ---------------------------------------------------------------- texts

const T = {
    en: {
        lang: 'en', label: 'English', locale: 'en_US', home: '/', hub: '/piano-chords/', store: 'us', og: 'pianoo-og.png',
        hubTitle: 'Piano Chords: All Major and Minor Chords with Fingering',
        hubDesc: 'Piano chords in all 12 keys: every major and minor chord on the keyboard, with its notes, inversions and fingering for both hands.',
        hubLabel: 'Chord reference · Pianoo', hubH1: 'Piano chords',
        hubLead: 'Every major and minor chord in all 12 keys. Each page shows the chord on the keyboard, its notes, both inversions and the fingering for the right and the left hand.',
        majorH2: 'Major chords', minorH2: 'Minor chords',
        buildH2: 'How major and minor chords are built',
        buildP: [
            'A major chord has three notes: the root, the major third four semitones above it and the perfect fifth seven semitones above it. C major is C, E and G.',
            'A minor chord lowers the third by one semitone: root, minor third (three semitones) and perfect fifth (seven semitones). C minor is C, E♭ and G.',
            'Played with a note other than the root at the bottom, the chord is in an inversion. It is then written as a slash chord: C/E is C major with E as its lowest note.',
        ],
        chordLabel: c => cap(c.en.name), scaleLabel: s => cap(s.en.name),
        chordName: (r, minor) => `${name(r)} ${minor ? 'minor' : 'major'}`,
        chordTitle: c => `${name(c.root)} ${cap(c.quality)} Piano Chord: Notes, Inversions, Fingering`,
        chordDesc: (c, n) => `The ${c.en.name} chord on the piano: ${list(n, 'and')}. With keyboard diagram, both inversions and the fingering for the right and left hand.`,
        chordH1: c => `${cap(c.en.name)} chord on the piano`,
        chordLead: (c, n) => `The ${c.en.name} chord (chord symbol ${c.symbol}) is made of the notes ${list(n, 'and')}. Here it is on the keyboard, with its inversions and the fingering for both hands.`,
        notesH2: 'Notes', invH2: 'Inversions and fingering',
        degree: c => ['Root', c.minor ? 'Minor third' : 'Major third', 'Perfect fifth'],
        semis: n => n === 0 ? '' : `${n} semitones above the root`,
        posName: ['Root position', 'First inversion', 'Second inversion'],
        posText: (p, n) => `${list(n, 'and')}, from the lowest note up.`,
        right: 'Right hand', left: 'Left hand',
        fingerNote: 'Fingers are numbered from the thumb (1) to the little finger (5).',
        kbLabel: n => `Piano keyboard with the keys ${list(n, 'and')} lit`,
        relatedH2: 'Related chords',
        parallel: c => `Same root, ${c.minor ? 'major' : 'minor'}:`,
        relative: c => c.minor ? 'Relative major:' : 'Relative minor:',
        sameKeys: (written, c) => `${written} (the same keys as ${c.en.name})`,
        allChords: 'All piano chords',
        ctaH2: c => `Hear and play ${c.en.name} in Pianoo`,
        ctaP: 'This page shows the basics. Pianoo is the whole library on your iPhone, iPad and Mac: every chord, scale and chord progression, to see, hear and play.',
        ctaNote: 'Free to download. Major and minor chords, the major and minor scales and the pop and rock progressions are free; Pianoo PRO is an optional one-time purchase.',
        barText: 'Hear and play every chord, scale and progression.', barMore: 'What the app adds',
        ctaMoreH3: 'What the app adds to these pages',
        ctaMore: [
            'Piano sound: hear every chord, scale and progression, with loop and tempo',
            'A playable keyboard and the notes on the staff, in treble, bass or alto clef',
            'Chord finder and scale finder: tap keys or play a MIDI keyboard, and Pianoo names what you play',
            '178 chord types, 110 scales and 55 chord progressions, in every key',
            'Favourites and collections for a song or a lesson, synced with iCloud',
            'Your own chord progressions, and MIDI export for your DAW',
        ],
        scales: '/piano-scales/', progs: '/chord-progressions/', fScales: 'Piano scales', fProgs: 'Chord progressions',
        scHubTitle: 'Piano Scales: Major and Minor Scales with Fingering',
        scHubDesc: 'Piano scales in all 12 keys: major, natural minor, harmonic minor and melodic minor on the keyboard, with notes and fingering for both hands.',
        scHubH1: 'Piano scales',
        scHubLead: 'The major scale and the three minor scales in all 12 keys. Each page shows the scale on the keyboard, its notes and the fingering for the right and the left hand.',
        scType: { major: 'Major scales', minor: 'Minor scales (natural minor)', harmonic: 'Harmonic minor scales', melodic: 'Melodic minor scales' },
        scName: (r, type) => `${name(r)} ${{ major: 'major', minor: 'minor', harmonic: 'harmonic minor', melodic: 'melodic minor' }[type]}`,
        scSlug: (r, type) => `${r.letter.toLowerCase()}${{ '-1': '-flat', '0': '', '1': '-sharp' }[r.acc]}-${{ major: 'major', minor: 'minor', harmonic: 'harmonic-minor', melodic: 'melodic-minor' }[type]}`,
        scTitle: s => `${s.en.name.replace(/\b[a-z]/g, x => x.toUpperCase())} Scale on Piano: Notes and Fingering`,
        scDesc: (s, n) => `The ${s.en.name} scale on the piano: ${n.join(', ')}. With keyboard diagram and the fingering for the right and left hand.`,
        scH1: s => `${cap(s.en.name)} scale on the piano`,
        scLead: (s, n) => `The ${s.en.name} scale has the notes ${list(n.slice(0, 7), 'and')}. Here it is on the keyboard, one octave upwards, with the fingering for both hands.`,
        scAlso: { minor: 'This is the natural minor scale, also called the Aeolian mode.', melodic: 'This is the ascending form. Descending, the melodic minor scale is usually played as the natural minor scale.' },
        stepsH2: 'Steps', stepsP: 'From one note to the next:', step: { 1: 'half step', 2: 'whole step', 3: 'three half steps' },
        fingerH2: 'Fingering',
        fingerP: 'One octave upwards, lowest note first. Fingers are numbered from the thumb (1) to the little finger (5).',
        kbFingers: (hand, d) => `Piano keyboard with the fingering for the ${hand.toLowerCase()}: ${d.join(' ')}`,
        scChordsH2: 'Main chords of this scale', scChordsP: 'The triads on the first, fourth and fifth note of the scale:',
        scRelatedH2: 'Related scales',
        scParallel: 'Same root:', scRelative: s => s.type === 'major' ? 'Relative minor:' : 'Relative major:',
        allScales: 'All piano scales',
        ctaScale: s => `Hear and play ${s.en.name} in Pianoo`,
        ctaScHubH2: 'All 110 scales in one app',
        pgTitle: 'Chord Progressions for Piano: Pop and Rock in Every Key',
        pgDesc: 'Common pop and rock chord progressions for piano, with Roman numerals and the chords in all 12 keys. From I–V–vi–IV to the minor loops.',
        pgH1: 'Chord progressions for piano',
        pgLead: 'The pop and rock chord progressions from Pianoo, with their Roman numerals and their chords in every key. Major progressions are shown in C major, minor progressions in A minor.',
        pgHowH2: 'How to read them',
        pgHowP: [
            'A Roman numeral stands for the chord on that note of the scale. Capital numerals are major chords, small ones minor chords: in C major, I is C, IV is F, V is G and vi is A minor.',
            'A ♭ in front lowers the note by a half step. ♭VII in C major is B♭; in A minor, ♭VI is F and ♭VII is G.',
        ],
        pgCat: { pop: 'Pop', rock: 'Rock' }, pgMajor: 'in major', pgMinor: 'in minor',
        pgKeys: 'In all 12 keys', pgKey: 'Key', pgChords: 'Chords',
        keyName: (r, minor) => `${name(r)} ${minor ? 'minor' : 'major'}`,
        ctaPgH2: '55 chord progressions in one app',
        ctaHubH2: 'All chords, scales and progressions in one app',
        cta: 'Download on the App Store',
        crumbHome: 'Pianoo', crumbHub: 'Piano chords',
        footerP: 'Your chord, scale and progression library for iPhone, iPad and Mac.',
        fFeatures: 'Features', fChords: 'Piano chords', fA11y: 'Accessibility', fLegal: 'Legal', fImprint: 'Imprint', fTerms: 'Terms',
        a11y: '/accessibility.html',
    },
    de: {
        lang: 'de', label: 'Deutsch', locale: 'de_DE', home: '/de/', hub: '/de/klavier-akkorde/', store: 'de', og: 'pianoo-og-de.png',
        hubTitle: 'Klavier-Akkorde: alle Dur- und Moll-Akkorde mit Fingersatz',
        hubDesc: 'Klavier-Akkorde in allen 12 Tonarten: jeder Dur- und Moll-Akkord auf der Klaviatur, mit Tönen, Umkehrungen und Fingersatz für beide Hände.',
        hubLabel: 'Akkorde nachschlagen · Pianoo', hubH1: 'Klavier-Akkorde',
        hubLead: 'Jeder Dur- und Moll-Akkord in allen 12 Tonarten. Jede Seite zeigt den Akkord auf der Klaviatur, seine Töne, beide Umkehrungen und den Fingersatz für die rechte und die linke Hand.',
        majorH2: 'Dur-Akkorde', minorH2: 'Moll-Akkorde',
        buildH2: 'So sind Dur- und Moll-Akkorde aufgebaut',
        buildP: [
            'Ein Dur-Akkord hat drei Töne: den Grundton, die große Terz vier Halbtöne darüber und die reine Quinte sieben Halbtöne darüber. C-Dur besteht aus C, E und G.',
            'Beim Moll-Akkord liegt die Terz einen Halbton tiefer: Grundton, kleine Terz (drei Halbtöne) und reine Quinte (sieben Halbtöne). c-Moll besteht aus C, E♭ und G.',
            'Liegt ein anderer Ton als der Grundton unten, steht der Akkord in einer Umkehrung. Man schreibt ihn dann als Slash-Akkord: C/E ist C-Dur mit E als tiefstem Ton.',
            'Die Seiten schreiben die Töne wie die App in internationaler Schreibweise: B für das deutsche H, B♭ für das deutsche B. Die deutschen Namen stehen jeweils dabei.',
        ],
        chordLabel: c => c.de.name, scaleLabel: s => s.de.name,
        chordName: (r, minor) => minor ? `${nameDe(r).toLowerCase()}-Moll` : `${nameDe(r)}-Dur`,
        chordTitle: c => `${c.de.name} Akkord Klavier${sym(c)}: Töne, Umkehrungen, Fingersatz`,
        chordDesc: (c, n) => `Der ${c.de.name}-Akkord auf dem Klavier: ${list(n, 'und')}. Mit Tastenbild, beiden Umkehrungen und dem Fingersatz für rechte und linke Hand.`,
        chordH1: c => `${c.de.name}-Akkord auf dem Klavier`,
        chordLead: (c, n) => `Der ${c.de.name}-Akkord (Akkordsymbol ${c.symbol}) besteht aus den Tönen ${list(n, 'und')}. Hier steht er auf der Klaviatur, mit seinen Umkehrungen und dem Fingersatz für beide Hände.`,
        notesH2: 'Töne', invH2: 'Umkehrungen und Fingersatz',
        degree: c => ['Grundton', c.minor ? 'Kleine Terz' : 'Große Terz', 'Reine Quinte'],
        semis: n => n === 0 ? '' : `${n} Halbtöne über dem Grundton`,
        posName: ['Grundstellung', 'Erste Umkehrung', 'Zweite Umkehrung'],
        posText: (p, n) => `${list(n, 'und')}, vom tiefsten Ton aufwärts.`,
        right: 'Rechte Hand', left: 'Linke Hand',
        fingerNote: 'Die Finger zählen vom Daumen (1) bis zum kleinen Finger (5).',
        kbLabel: n => `Klaviatur mit den markierten Tasten ${list(n, 'und')}`,
        localName: nameDe, localNames: n => `In deutscher Schreibweise: ${list(n, 'und')}.`,
        relatedH2: 'Verwandte Akkorde',
        parallel: c => `Gleicher Grundton, ${c.minor ? 'Dur' : 'Moll'}:`,
        relative: c => c.minor ? 'Parallele Dur-Tonart:' : 'Parallele Moll-Tonart:',
        sameKeys: (written, c) => `${written} (dieselben Tasten wie ${c.de.name})`,
        allChords: 'Alle Klavier-Akkorde',
        ctaH2: c => `${c.de.name} in Pianoo hören und spielen`,
        ctaP: 'Diese Seite zeigt die Grundlagen. Pianoo ist die ganze Bibliothek auf iPhone, iPad und Mac: jeder Akkord, jede Tonleiter und jede Akkordfolge zum Ansehen, Anhören und Spielen.',
        ctaNote: 'Kostenlos laden. Dur- und Moll-Akkorde, die Dur- und Moll-Tonleitern und die Pop- und Rock-Akkordfolgen sind kostenlos; Pianoo PRO ist ein optionaler, einmaliger Kauf.',
        barText: 'Jeden Akkord, jede Tonleiter und jede Akkordfolge hören und spielen.', barMore: 'Was die App mehr kann',
        ctaMoreH3: 'Was die App über diese Seiten hinaus kann',
        ctaMore: [
            'Klavierklang: jeden Akkord, jede Tonleiter und jede Akkordfolge anhören, mit Loop und Tempo',
            'Eine spielbare Klaviatur und die Noten in der Notenzeile, im Violin-, Bass- oder Altschlüssel',
            'Akkord-Finder und Tonleiter-Finder: Tasten antippen oder auf dem MIDI-Keyboard spielen, und Pianoo nennt, was du spielst',
            '178 Akkordtypen, 110 Tonleitern und 55 Akkordfolgen, in jeder Tonart',
            'Favoriten und Sammlungen für einen Song oder die Unterrichtsstunde, mit iCloud-Sync',
            'Eigene Akkordfolgen und MIDI-Export für deine DAW',
        ],
        scales: '/de/klavier-tonleitern/', progs: '/de/akkordfolgen/', fScales: 'Klavier-Tonleitern', fProgs: 'Akkordfolgen',
        scHubTitle: 'Klavier-Tonleitern: Dur und Moll mit Fingersatz',
        scHubDesc: 'Tonleitern am Klavier in allen 12 Tonarten: Dur, natürlich Moll, harmonisch Moll und melodisch Moll auf der Klaviatur, mit Tönen und Fingersatz für beide Hände.',
        scHubH1: 'Klavier-Tonleitern',
        scHubLead: 'Die Dur-Tonleiter und die drei Moll-Tonleitern in allen 12 Tonarten. Jede Seite zeigt die Tonleiter auf der Klaviatur, ihre Töne und den Fingersatz für die rechte und die linke Hand.',
        scType: { major: 'Dur-Tonleitern', minor: 'Moll-Tonleitern (natürlich Moll)', harmonic: 'Harmonisch Moll', melodic: 'Melodisch Moll' },
        scName: (r, type) => type === 'major' ? `${nameDe(r)}-Dur` : `${nameDe(r).toLowerCase()}-Moll${{ minor: '', harmonic: ' harmonisch', melodic: ' melodisch' }[type]}`,
        scSlug: (r, type) => `${nameDe(r).toLowerCase()}-${{ major: 'dur', minor: 'moll', harmonic: 'harmonisch-moll', melodic: 'melodisch-moll' }[type]}`,
        scTitle: s => `Tonleiter ${s.de.name} am Klavier: Töne und Fingersatz`,
        scDesc: (s, n) => `Die Tonleiter ${s.de.name} auf dem Klavier: ${n.join(', ')}. Mit Tastenbild und dem Fingersatz für rechte und linke Hand.`,
        scH1: s => `Tonleiter ${s.de.name} auf dem Klavier`,
        scLead: (s, n) => `Die Tonleiter ${s.de.name} hat die Töne ${list(n.slice(0, 7), 'und')}. Hier steht sie auf der Klaviatur, eine Oktave aufwärts, mit dem Fingersatz für beide Hände.`,
        scAlso: { minor: 'Das ist die natürliche Moll-Tonleiter, auch äolische Tonleiter genannt.', melodic: 'Das ist die aufsteigende Form. Abwärts spielt man melodisch Moll meist wie natürlich Moll.' },
        stepsH2: 'Tonschritte', stepsP: 'Von einem Ton zum nächsten:', step: { 1: 'Halbton', 2: 'Ganzton', 3: 'drei Halbtöne' },
        fingerH2: 'Fingersatz',
        fingerP: 'Eine Oktave aufwärts, der tiefste Ton zuerst. Die Finger zählen vom Daumen (1) bis zum kleinen Finger (5).',
        kbFingers: (hand, d) => `Klaviatur mit dem Fingersatz für die ${hand === 'Rechte Hand' ? 'rechte' : 'linke'} Hand: ${d.join(' ')}`,
        scChordsH2: 'Hauptdreiklänge der Tonleiter', scChordsP: 'Die Dreiklänge auf dem ersten, vierten und fünften Ton der Tonleiter:',
        scRelatedH2: 'Verwandte Tonleitern',
        scParallel: 'Gleicher Grundton:', scRelative: s => s.type === 'major' ? 'Parallele Moll-Tonart:' : 'Parallele Dur-Tonart:',
        allScales: 'Alle Klavier-Tonleitern',
        ctaScale: s => `${s.de.name} in Pianoo hören und spielen`,
        ctaScHubH2: 'Alle 110 Tonleitern in einer App',
        pgTitle: 'Akkordfolgen fürs Klavier: Pop und Rock in jeder Tonart',
        pgDesc: 'Gängige Akkordfolgen aus Pop und Rock fürs Klavier, mit Stufen in römischen Ziffern und den Akkorden in allen 12 Tonarten. Von I–V–vi–IV bis zu den Moll-Schleifen.',
        pgH1: 'Akkordfolgen fürs Klavier',
        pgLead: 'Die Akkordfolgen aus Pop und Rock in Pianoo, mit ihren Stufen und ihren Akkorden in jeder Tonart. Dur-Folgen stehen hier in C-Dur, Moll-Folgen in a-Moll.',
        pgHowH2: 'So liest du sie',
        pgHowP: [
            'Eine römische Ziffer steht für den Akkord auf diesem Ton der Tonleiter. Große Ziffern sind Dur-Akkorde, kleine Moll-Akkorde: In C-Dur ist I der Akkord C, IV ist F, V ist G und vi ist a-Moll (Am).',
            'Ein ♭ davor senkt den Ton um einen Halbton. ♭VII ist in C-Dur B♭ (deutsch B); in a-Moll ist ♭VI der Akkord F und ♭VII der Akkord G.',
        ],
        pgCat: { pop: 'Pop', rock: 'Rock' }, pgMajor: 'in Dur', pgMinor: 'in Moll',
        pgKeys: 'In allen 12 Tonarten', pgKey: 'Tonart', pgChords: 'Akkorde',
        keyName: (r, minor) => minor ? `${nameDe(r).toLowerCase()}-Moll` : `${nameDe(r)}-Dur`,
        ctaPgH2: '55 Akkordfolgen in einer App',
        ctaHubH2: 'Alle Akkorde, Tonleitern und Akkordfolgen in einer App',
        cta: 'Im App Store laden',
        crumbHome: 'Pianoo', crumbHub: 'Klavier-Akkorde',
        footerP: 'Deine Bibliothek für Akkorde, Tonleitern und Akkordfolgen auf iPhone, iPad und Mac.',
        fFeatures: 'Funktionen', fChords: 'Klavier-Akkorde', fA11y: 'Bedienungshilfen', fLegal: 'Rechtliches', fImprint: 'Impressum', fTerms: 'Nutzungsbedingungen',
        a11y: '/de/accessibility.html',
    },
    es: {
        lang: 'es', label: 'Español', locale: 'es_ES', home: '/es/', hub: '/es/acordes-de-piano/', store: 'es', og: 'pianoo-og-es.png',
        hubTitle: 'Acordes de piano: todos los acordes mayores y menores con digitación',
        hubDesc: 'Acordes de piano en las 12 tonalidades: cada acorde mayor y menor en el teclado, con sus notas, inversiones y digitación para ambas manos.',
        hubLabel: 'Guía de acordes · Pianoo', hubH1: 'Acordes de piano',
        hubLead: 'Todos los acordes mayores y menores en las 12 tonalidades. Cada página muestra el acorde en el teclado, sus notas, sus dos inversiones y la digitación para la mano derecha y la izquierda.',
        majorH2: 'Acordes mayores', minorH2: 'Acordes menores',
        buildH2: 'Cómo se forman los acordes mayores y menores',
        buildP: [
            'Un acorde mayor tiene tres notas: la fundamental, la tercera mayor (cuatro semitonos por encima) y la quinta justa (siete semitonos por encima). Do mayor (C) es Do, Mi y Sol.',
            'En un acorde menor, la tercera baja un semitono: fundamental, tercera menor (tres semitonos) y quinta justa (siete semitonos). Do menor (Cm) es Do, Mi♭ y Sol.',
            'Si la nota más grave no es la fundamental, el acorde está en inversión. Entonces se escribe con una barra: C/E es Do mayor con Mi en el bajo.',
            'Los teclados y los símbolos de acorde de estas páginas usan el cifrado internacional: C es Do, D es Re, E es Mi, F es Fa, G es Sol, A es La y B es Si. Los nombres Do, Re, Mi aparecen siempre al lado.',
        ],
        chordLabel: c => `${c.es.name} (${c.symbol})`, scaleLabel: s => s.es.name,
        chordName: (r, minor) => `${nameEsLong(r)} ${minor ? 'menor' : 'mayor'}`,
        chordTitle: c => `Acorde de ${c.es.name} (${c.symbol}) en piano: notas, inversiones y digitación`,
        chordDesc: (c, n) => `El acorde de ${c.es.name} (${c.symbol}) en el piano: ${list(n.map(toEs), 'y')}. Con diagrama del teclado, sus dos inversiones y la digitación para la mano derecha y la izquierda.`,
        chordH1: c => `Acorde de ${c.es.name} (${c.symbol}) en el piano`,
        chordLead: (c, n) => `El acorde de ${c.es.name} (símbolo ${c.symbol}) está formado por las notas ${list(n.map(toEs), 'y')}. Aquí lo tienes en el teclado, con sus inversiones y la digitación para ambas manos.`,
        notesH2: 'Notas', invH2: 'Inversiones y digitación',
        degree: c => ['Fundamental', c.minor ? 'Tercera menor' : 'Tercera mayor', 'Quinta justa'],
        semis: n => n === 0 ? '' : `${n} semitonos por encima de la fundamental`,
        posName: ['Estado fundamental', 'Primera inversión', 'Segunda inversión'],
        posText: (p, n) => `${list(n.map(toEs), 'y')}, de la nota más grave a la más aguda.`,
        right: 'Mano derecha', left: 'Mano izquierda',
        fingerNote: 'Los dedos se numeran del pulgar (1) al meñique (5).',
        kbLabel: n => `Teclado de piano con las teclas ${list(n.map(toEs), 'y')} resaltadas`,
        localName: nameEs, localNames: n => `En notación latina: ${list(n, 'y')}.`,
        relatedH2: 'Acordes relacionados',
        parallel: c => `Misma fundamental, ${c.minor ? 'mayor' : 'menor'}:`,
        relative: c => c.minor ? 'Relativo mayor:' : 'Relativo menor:',
        sameKeys: (written, c) => `${written} (las mismas teclas que ${c.es.name})`,
        allChords: 'Todos los acordes de piano',
        ctaH2: c => `Escucha y toca ${c.es.name} en Pianoo`,
        ctaP: 'Esta página muestra lo básico. Pianoo es la biblioteca completa en tu iPhone, iPad y Mac: todos los acordes, escalas y progresiones de acordes, para verlos, escucharlos y tocarlos.',
        ctaNote: 'Descarga gratuita. Los acordes mayores y menores, las escalas mayores y menores y las progresiones de pop y rock son gratis; Pianoo PRO es una compra única opcional.',
        barText: 'Escucha y toca todos los acordes, escalas y progresiones.', barMore: 'Qué más ofrece la app',
        ctaMoreH3: 'Lo que la app añade a estas páginas',
        ctaMore: [
            'Sonido de piano: escucha cada acorde, escala y progresión, con bucle y tempo',
            'Un teclado que puedes tocar y las notas en el pentagrama, en clave de sol, de fa o de do',
            'Buscador de acordes y buscador de escalas: toca las teclas en pantalla o en un teclado MIDI y Pianoo te dice qué estás tocando',
            '178 tipos de acordes, 110 escalas y 55 progresiones de acordes, en todas las tonalidades',
            'Favoritos y colecciones para una canción o una clase, sincronizados con iCloud',
            'Tus propias progresiones de acordes y exportación MIDI para tu DAW',
        ],
        scales: '/es/escalas-de-piano/', progs: '/es/progresiones-de-acordes/', fScales: 'Escalas de piano', fProgs: 'Progresiones de acordes',
        scHubTitle: 'Escalas de piano: escalas mayores y menores con digitación',
        scHubDesc: 'Escalas de piano en las 12 tonalidades: mayor, menor natural, menor armónica y menor melódica en el teclado, con notas y digitación para ambas manos.',
        scHubH1: 'Escalas de piano',
        scHubLead: 'La escala mayor y las tres escalas menores en las 12 tonalidades. Cada página muestra la escala en el teclado, sus notas y la digitación para la mano derecha y la izquierda.',
        scType: { major: 'Escalas mayores', minor: 'Escalas menores (menor natural)', harmonic: 'Escalas menores armónicas', melodic: 'Escalas menores melódicas' },
        scName: (r, type) => `${nameEsLong(r)} ${{ major: 'mayor', minor: 'menor', harmonic: 'menor armónica', melodic: 'menor melódica' }[type]}`,
        scSlug: (r, type) => `${slugEs(r)}-${{ major: 'mayor', minor: 'menor', harmonic: 'menor-armonica', melodic: 'menor-melodica' }[type]}`,
        scTitle: s => `Escala de ${s.es.name} (${scSym(s)}) en piano: notas y digitación`,
        scDesc: (s, n) => `La escala de ${s.es.name} (${scSym(s)}) en el piano: ${n.map(toEs).join(', ')}. Con diagrama del teclado y la digitación para la mano derecha y la izquierda.`,
        scH1: s => `Escala de ${s.es.name} (${scSym(s)}) en el piano`,
        scLead: (s, n) => `La escala de ${s.es.name} tiene las notas ${list(n.slice(0, 7).map(toEs), 'y')}. Aquí la tienes en el teclado, una octava ascendente, con la digitación para ambas manos.`,
        scAlso: { minor: 'Es la escala menor natural, también llamada modo eólico.', melodic: 'Esta es la forma ascendente. Al descender, la escala menor melódica suele tocarse como la menor natural.' },
        stepsH2: 'Tonos y semitonos', stepsP: 'De una nota a la siguiente:', step: { 1: 'semitono', 2: 'tono', 3: 'tono y medio' },
        fingerH2: 'Digitación',
        fingerP: 'Una octava ascendente, empezando por la nota más grave. Los dedos se numeran del pulgar (1) al meñique (5).',
        kbFingers: (hand, d) => `Teclado de piano con la digitación para la ${hand.toLowerCase()}: ${d.join(' ')}`,
        scChordsH2: 'Acordes principales de la escala', scChordsP: 'Las tríadas sobre la primera, la cuarta y la quinta nota de la escala:',
        scRelatedH2: 'Escalas relacionadas',
        scParallel: 'Misma tónica:', scRelative: s => s.type === 'major' ? 'Relativa menor:' : 'Relativa mayor:',
        allScales: 'Todas las escalas de piano',
        ctaScale: s => `Escucha y toca ${s.es.name} en Pianoo`,
        ctaScHubH2: 'Las 110 escalas en una sola app',
        pgTitle: 'Progresiones de acordes para piano: pop y rock en todas las tonalidades',
        pgDesc: 'Progresiones de acordes habituales del pop y el rock para piano, con números romanos y los acordes en las 12 tonalidades. Desde I–V–vi–IV hasta los bucles en menor.',
        pgH1: 'Progresiones de acordes para piano',
        pgLead: 'Las progresiones de acordes de pop y rock de Pianoo, con sus números romanos y sus acordes en todas las tonalidades. Las progresiones mayores se muestran en Do mayor; las menores, en La menor.',
        pgHowH2: 'Cómo se leen',
        pgHowP: [
            'Un número romano representa el acorde que se forma sobre esa nota de la escala. En mayúsculas son acordes mayores y en minúsculas, menores: en Do mayor, I es C (Do), IV es F (Fa), V es G (Sol) y vi es Am (La menor).',
            'Un ♭ delante baja la nota un semitono. En Do mayor, ♭VII es B♭ (Si bemol); en La menor, ♭VI es F (Fa) y ♭VII es G (Sol).',
        ],
        pgCat: { pop: 'Pop', rock: 'Rock' }, pgMajor: 'en mayor', pgMinor: 'en menor',
        pgKeys: 'En las 12 tonalidades', pgKey: 'Tonalidad', pgChords: 'Acordes',
        keyName: (r, minor) => `${nameEsLong(r)} ${minor ? 'menor' : 'mayor'}`,
        ctaPgH2: '55 progresiones de acordes en una sola app',
        ctaHubH2: 'Todos los acordes, escalas y progresiones en una sola app',
        cta: 'Descargar en el App Store',
        crumbHome: 'Pianoo', crumbHub: 'Acordes de piano', crumbLabel: 'Ruta de navegación',
        footerP: 'Tu biblioteca de acordes, escalas y progresiones para iPhone, iPad y Mac.',
        fFeatures: 'Funciones', fChords: 'Acordes de piano', fA11y: 'Accesibilidad', fLegal: 'Legal', fImprint: 'Aviso legal', fTerms: 'Términos de uso',
        a11y: '/es/accessibility.html',
    },
};

const cap = s => s[0].toUpperCase() + s.slice(1);
const list = (items, and) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;
// German titles carry the chord symbol when the German name differs from it (Des-Dur is D♭, H-Dur is B).
const sym = c => nameDe(c.root) === name(c.root) ? '' : ` (${c.symbol})`;
// The key of a scale as a chord symbol, next to its Spanish name: La menor armónica (Am).
const scSym = s => name(s.root) + (s.type === 'major' ? '' : 'm');
// The address of one page in every language, and the hreflang alternates that follow from it.
const paths = at => Object.fromEntries(Object.values(T).map(t => [t.lang, at(t)]));
const alternates = paths => [...Object.keys(paths).map(lang => [lang, paths[lang]]), ['x-default', paths.en]];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const url = (t, c) => c ? `${t.hub}${c[t.lang].slug}/` : t.hub;

// ---------------------------------------------------------------- markup

// Two octaves from C. `keys` are semitones from the first C, `labels` the text on each of them.
const keyboard = (keys, labels, label, small) => {
    const text = new Map(keys.map((k, i) => [k, labels ? labels[i] : '']));
    let out = '';
    for (let w = 0; w < 14; w++) {
        const key = Math.floor(w / 7) * 12 + NATURAL[w % 7];
        out += text.has(key) ? `<i class="w on"><b>${text.get(key)}</b></i>` : '<i class="w"></i>';
    }
    for (let o = 0; o < 2; o++) {
        for (const [after, pc] of [[0, 1], [1, 3], [3, 6], [4, 8], [5, 10]]) {
            const key = o * 12 + pc;
            const left = ((o * 7 + after + 1) / 14 * 100).toFixed(4);
            out += text.has(key)
                ? `<i class="b on" style="left: ${left}%"><b>${text.get(key)}</b></i>`
                : `<i class="b" style="left: ${left}%"></i>`;
        }
    }
    return `<div class="keys${small ? ' keys-sm' : ''}" role="img" aria-label="${esc(label)}">${out}</div>`;
};

const head = (t, { title, desc, paths, crumbs }) => {
    const self = paths[t.lang];
    const ld = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map(([n, p], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + p })),
    };
    return `<!DOCTYPE html>
<!-- Generated by build-reference.js. Do not edit by hand. -->
<html lang="${t.lang}" class="scroll-smooth">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="apple-itunes-app" content="app-id=${APP_ID}">
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}">
    <meta name="robots" content="index, follow">
    <meta name="theme-color" content="#FFFFFF">
    <link rel="canonical" href="${SITE}${self}">
${alternates(paths).map(([lang, p]) => `    <link rel="alternate" hreflang="${lang}" href="${SITE}${p}">`).join('\n')}
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Pianoo">
    <meta property="og:locale" content="${t.locale}">
    <meta property="og:url" content="${SITE}${self}">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:image" content="${SITE}/${t.og}">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" type="image/png" href="/favicon/favicon-96x96.png" sizes="96x96" />
    <link rel="icon" type="image/svg+xml" href="/favicon/favicon.svg" />
    <link rel="shortcut icon" href="/favicon/favicon.ico" />
    <link rel="apple-touch-icon" sizes="180x180" href="/favicon/apple-touch-icon.png" />
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/site.css">
    <link rel="stylesheet" href="/chords.css">
    <script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body class="bg-ink text-text font-sans antialiased selection:bg-brand selection:text-white overflow-x-hidden">
<main>
    <nav class="fixed w-full z-50 top-0 nav-solid">
        <div class="max-w-6xl mx-auto px-6 h-16 flex justify-between items-center gap-4">
            <a href="${t.home}" class="text-lg font-semibold tracking-tight text-strong flex items-center gap-2.5">
                <img src="/AppIcon-160.png" width="160" height="160" alt="Pianoo" class="w-7 h-7 rounded-md object-cover">
                <span>Pianoo</span>
            </a>
            <div class="flex items-center gap-3 sm:gap-4 lg:gap-6 text-sm text-muted">
                <a href="${t.hub}" class="hidden md:inline hover:text-strong transition-colors">${t.fChords}</a>
                <a href="${t.scales}" class="hidden md:inline hover:text-strong transition-colors">${t.fScales}</a>
                <a href="${t.progs}" class="hidden md:inline hover:text-strong transition-colors">${t.fProgs}</a>
${Object.values(T).filter(o => o !== t).map(o => `                <a href="${paths[o.lang]}" hreflang="${o.lang}" lang="${o.lang}" class="hover:text-strong transition-colors"><span class="sm:hidden">${o.lang.toUpperCase()}</span><span class="hidden sm:inline">${o.label}</span></a>`).join('\n')}
                <a href="https://apps.apple.com/${t.store}/app/pianoo-chords-scales/id${APP_ID}" class="btn px-4 py-2 text-sm whitespace-nowrap">App Store</a>
            </div>
        </div>
    </nav>
`;
};

const header = (label, h1, lead, crumbs, crumbLabel = 'Breadcrumb') => `
    <header class="relative pt-28 pb-12 border-b border-line">
        <div class="motif absolute inset-0 pointer-events-none" aria-hidden="true"></div>
        <div class="relative max-w-6xl mx-auto px-6">
            <nav aria-label="${crumbLabel}" class="lbl mb-4">${crumbs.slice(0, -1).map(([n, p]) => `<a href="${p}" class="hover:text-strong">${n}</a> <span aria-hidden="true">/</span> `).join('')}<span>${label}</span></nav>
            <h1 class="text-4xl md:text-5xl font-semibold tracking-tight text-strong max-w-3xl">${h1}</h1>
            <p class="text-lg text-muted mt-5 max-w-2xl leading-relaxed">${lead}</p>
        </div>
    </header>
`;

const cta = (t, h2) => `
        <section id="app" class="app-box mt-16 scroll-mt-24">
            <div class="flex items-center gap-5">
                <img src="/AppIcon-160.png" width="160" height="160" alt="" class="w-16 h-16 rounded-2xl shrink-0">
                <div>
                    <h2 class="text-xl md:text-2xl font-semibold tracking-tight text-strong mb-1">${h2}</h2>
                    <p class="text-muted text-sm leading-relaxed max-w-2xl">${t.ctaP}</p>
                </div>
            </div>
            <h3 class="lbl mt-8 mb-4">${t.ctaMoreH3}</h3>
            <ul class="app-more">
${t.ctaMore.map(x => `                <li>${x}</li>`).join('\n')}
            </ul>
            <div class="flex flex-col sm:flex-row sm:items-center gap-4 mt-8">
                <a href="https://apps.apple.com/${t.store}/app/pianoo-chords-scales/id${APP_ID}" class="btn px-6 py-3.5 whitespace-nowrap">${t.cta}</a>
                <p class="text-dim text-xs max-w-md">${t.ctaNote}</p>
            </div>
        </section>
`;

const footer = t => `
    <footer class="border-t border-line pt-14 pb-8 mt-20">
        <div class="max-w-6xl mx-auto px-6">
            <div class="grid md:grid-cols-4 gap-10 mb-14">
                <div class="md:col-span-2">
                    <a href="${t.home}" class="text-lg font-semibold tracking-tight text-strong flex items-center gap-2.5 mb-3">
                        <img src="/AppIcon-160.png" width="160" height="160" alt="Pianoo" class="w-7 h-7 rounded-md object-cover">
                        <span>Pianoo</span>
                    </a>
                    <p class="text-muted max-w-sm text-sm leading-relaxed">${t.footerP}</p>
                </div>
                <div>
                    <h2 class="lbl mb-4">App</h2>
                    <ul class="space-y-2.5 text-muted text-sm">
                        <li><a href="${t.home}#features" class="hover:text-strong transition-colors">${t.fFeatures}</a></li>
                        <li><a href="${t.hub}" class="hover:text-strong transition-colors">${t.fChords}</a></li>
                        <li><a href="${t.scales}" class="hover:text-strong transition-colors">${t.fScales}</a></li>
                        <li><a href="${t.progs}" class="hover:text-strong transition-colors">${t.fProgs}</a></li>
                        <li><a href="${t.a11y}" class="hover:text-strong transition-colors">${t.fA11y}</a></li>
                    </ul>
                </div>
                <div>
                    <h2 class="lbl mb-4">${t.fLegal}</h2>
                    <ul class="space-y-2.5 text-muted text-sm">
                        <li><a href="/terms.html#imprint" class="hover:text-strong transition-colors">${t.fImprint}</a></li>
                        <li><a href="/terms.html#terms" class="hover:text-strong transition-colors">${t.fTerms}</a></li>
                    </ul>
                </div>
            </div>
            <div class="border-t border-line pt-6 flex flex-col md:flex-row justify-between items-center gap-3 font-mono text-[11px] text-dim">
                <p>© 2026 Sebastian Boldt</p>
                <div class="flex items-center gap-6">
                    <a href="https://www.instagram.com/pianoo.app/" class="hover:text-strong transition-colors">Instagram</a>
                    <a href="https://sebastianboldt.io" class="hover:text-strong transition-colors">sebastianboldt.io</a>
                </div>
            </div>
        </div>
    </footer>
</main>
<!-- App bar, always in view -->
<aside class="app-bar" aria-label="Pianoo">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-3 sm:gap-4">
        <img src="/AppIcon-160.png" width="160" height="160" alt="" class="w-10 h-10 rounded-xl shrink-0">
        <p class="flex-1 min-w-0 text-sm leading-snug">
            <span class="font-semibold text-strong">Pianoo</span>
            <span class="hidden sm:inline text-muted"> · ${t.barText}</span>
            <a href="#app" class="block text-xs text-brand underline underline-offset-2">${t.barMore}</a>
        </p>
        <a href="https://apps.apple.com/${t.store}/app/pianoo-chords-scales/id${APP_ID}" class="btn px-4 py-2.5 text-sm whitespace-nowrap">${t.cta}</a>
    </div>
</aside>
</body>
</html>
`;

const h2 = text => `<h2 class="text-2xl md:text-3xl font-semibold tracking-tight text-strong mb-6">${text}</h2>`;

// ---------------------------------------------------------------- pages

const hubPage = t => {
    const crumbs = [[t.crumbHome, t.home], [t.crumbHub, t.hub]];
    const card = c => {
        const p = positions(c)[0];
        const names = c.notes.map(name);
        return `
                <li><a href="${url(t, c)}" class="chord-card">
                    <span class="flex items-baseline justify-between gap-3 mb-3">
                        <span class="font-semibold text-strong">${t.chordLabel(c)}</span>
                        <span class="font-mono text-xs text-dim">${names.join(' · ')}</span>
                    </span>
                    ${keyboard(p.keys, null, t.kbLabel(names), true)}
                </a></li>`;
    };
    const grid = quality => `<ul class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${chords.filter(c => c.quality === quality).map(card).join('')}
            </ul>`;
    return head(t, { title: t.hubTitle, desc: t.hubDesc, paths: paths(o => o.hub), crumbs })
        + header(t.hubH1, t.hubH1, t.hubLead, crumbs, t.crumbLabel) + `
    <div class="max-w-6xl mx-auto px-6 pt-14">
        <section>
            ${h2(t.majorH2)}
            ${grid('major')}
        </section>
        <section class="mt-16">
            ${h2(t.minorH2)}
            ${grid('minor')}
        </section>
        <section class="mt-16 prose-block">
            ${h2(t.buildH2)}
${t.buildP.map(p => `            <p>${p}</p>`).join('\n')}
        </section>
${cta(t, t.ctaHubH2)}
    </div>
` + footer(t);
};

const chordPage = (t, c) => {
    const crumbs = [[t.crumbHome, t.home], [t.crumbHub, t.hub], [t.chordLabel(c), url(t, c)]];
    const names = c.notes.map(name);
    const pos = positions(c);
    const degrees = t.degree(c);
    const semis = [0, QUALITIES[c.quality].third, 7];
    const local = t.localName && c.notes.some(n => t.localName(n) !== name(n))
        ? `\n            <p class="text-sm text-muted mt-4">${t.localNames(c.notes.map(t.localName))}</p>` : '';

    const position = p => {
        const n = p.order.map(name);
        return `
            <div class="pos">
                <h3 class="text-lg font-semibold text-strong">${t.posName[p.inv]} <span class="font-mono text-sm text-brand ml-1">${p.symbol}</span></h3>
                <p class="text-sm text-muted mt-1 mb-4">${t.posText(p, n)}</p>
                ${keyboard(p.keys, n, t.kbLabel(n))}
                <dl class="fingers">
                    <div><dt>${t.right}</dt><dd>${p.right.join(' – ')}</dd></div>
                    <div><dt>${t.left}</dt><dd>${p.left.join(' – ')}</dd></div>
                </dl>
            </div>`;
    };

    // Related chords: the other quality on the same root, and the relative key.
    const parallel = find(c.minor ? 'major' : 'minor', c.root.pc);
    const relRoot = c.minor ? above(c.root, 2, 3) : above(c.root, 5, 9);
    const relative = find(c.minor ? 'major' : 'minor', relRoot.pc);
    const written = (rootNote, x) => name(rootNote) === name(x.root)
        ? t.chordLabel(x)
        : t.sameKeys(t.chordName(rootNote, x.minor), x);

    return head(t, {
        title: t.chordTitle(c), desc: t.chordDesc(c, names),
        paths: paths(o => url(o, c)), crumbs,
    }) + header(crumbs[2][0], t.chordH1(c), t.chordLead(c, names), crumbs, t.crumbLabel) + `
    <div class="max-w-6xl mx-auto px-6 pt-14">
        <div class="max-w-3xl">
        <section>
            ${h2(t.notesH2)}
            ${keyboard(pos[0].keys, names, t.kbLabel(names))}
            <table class="notes">
                <tbody>
${c.notes.map((n, i) => `                    <tr><th scope="row">${name(n)}</th><td>${degrees[i]}</td><td>${t.semis(semis[i])}</td></tr>`).join('\n')}
                </tbody>
            </table>${local}
        </section>
        <section class="mt-16">
            ${h2(t.invH2)}
            <p class="text-sm text-muted -mt-2 mb-8">${t.fingerNote}</p>${pos.map(position).join('')}
        </section>
        <section class="mt-16">
            ${h2(t.relatedH2)}
            <ul class="space-y-2 text-text">
                <li>${t.parallel(c)} <a class="link" href="${url(t, parallel)}">${written(c.root, parallel)}</a></li>
                <li>${t.relative(c)} <a class="link" href="${url(t, relative)}">${written(relRoot, relative)}</a></li>
                <li>${t.fScales}: <a class="link" href="${scaleUrl(t, findScale(c.quality, c.root.pc))}">${scLabel(t, findScale(c.quality, c.root.pc))}</a></li>
                <li><a class="link" href="${t.hub}">${t.allChords}</a></li>
            </ul>
        </section>
        </div>
${cta(t, t.ctaH2(c))}
    </div>
` + footer(t);
};

// ---------------------------------------------------------------- scales

// Semitones above the root, and the fingerings one octave upwards including the upper root,
// right and left hand, rows in chromatic order from C (TraditionalScaleFingerings.swift).
const SCALES = {
    major: {
        steps: [0, 2, 4, 5, 7, 9, 11], roots: QUALITIES.major.roots,
        fingers: [['12312345', '54321321'], ['23123412', '32143213'], ['12312345', '54321321'], ['31234123', '32143213'], ['12312345', '54321321'], ['12341234', '54321321'], ['23412312', '43213214'], ['12312345', '54321321'], ['34123123', '32143213'], ['12312345', '54321321'], ['41231234', '32143213'], ['12312345', '43214321']],
    },
    minor: {
        steps: [0, 2, 3, 5, 7, 8, 10], roots: QUALITIES.minor.roots,
        fingers: [['12312345', '54321321'], ['34123123', '32143213'], ['12312345', '54321321'], ['31234123', '21432132'], ['12312345', '54321321'], ['12341234', '54321321'], ['34123123', '43213214'], ['12312345', '54321321'], ['34123123', '32132143'], ['12312345', '54321321'], ['41231234', '21321432'], ['12312345', '43214321']],
    },
    harmonic: {
        steps: [0, 2, 3, 5, 7, 8, 11], roots: QUALITIES.minor.roots,
        fingers: [['12312345', '54321321'], ['34123123', '32143213'], ['12312345', '54321321'], ['31234123', '21432132'], ['12312345', '54321321'], ['12341234', '54321321'], ['34123123', '43213214'], ['12312345', '54321321'], ['34123123', '32143213'], ['12312345', '54321321'], ['41231234', '21321432'], ['12312345', '43214321']],
    },
    melodic: {
        steps: [0, 2, 3, 5, 7, 9, 11], roots: QUALITIES.minor.roots,
        fingers: [['12312345', '54321321'], ['23123412', '32143213'], ['12312345', '54321321'], ['31234123', '21432132'], ['12312345', '54321321'], ['12341234', '54321321'], ['23123412', '43213214'], ['12312345', '54321321'], ['34123123', '32143213'], ['12312345', '54321321'], ['41231234', '21432132'], ['12312345', '43214321']],
    },
};

const scales = [];
for (const [type, def] of Object.entries(SCALES)) {
    for (const [letter, acc] of def.roots) {
        const r = note(letter, acc);
        const notes = def.steps.map((semis, i) => above(r, i, semis));
        const sc = {
            type, root: r, notes, steps: def.steps,
            keys: [...def.steps, 12].map(x => r.pc + x),
            right: [...def.fingers[r.pc][0]], left: [...def.fingers[r.pc][1]],
        };
        for (const t of Object.values(T)) sc[t.lang] = { name: t.scName(r, type), slug: t.scSlug(r, type) };
        scales.push(sc);
    }
}
const findScale = (type, pc) => scales.find(x => x.type === type && x.root.pc === pc);
const scaleUrl = (t, sc) => sc ? `${t.scales}${sc[t.lang].slug}/` : t.scales;
const scLabel = (t, sc) => t.scaleLabel(sc);

const scaleHub = t => {
    const crumbs = [[t.crumbHome, t.home], [t.scHubH1, t.scales]];
    const card = sc => {
        const names = [...sc.notes.map(name), name(sc.root)];
        return `
                <li><a href="${scaleUrl(t, sc)}" class="chord-card">
                    <span class="block font-semibold text-strong">${scLabel(t, sc)}</span>
                    <span class="block font-mono text-xs text-dim mt-1 mb-3">${sc.notes.map(name).join(' · ')}</span>
                    ${keyboard(sc.keys, null, t.kbLabel(names), true)}
                </a></li>`;
    };
    const section = (type, i) => `
        <section${i ? ' class="mt-16"' : ''}>
            ${h2(t.scType[type])}
            <ul class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${scales.filter(x => x.type === type).map(card).join('')}
            </ul>
        </section>`;
    return head(t, { title: t.scHubTitle, desc: t.scHubDesc, paths: paths(o => o.scales), crumbs })
        + header(t.scHubH1, t.scHubH1, t.scHubLead, crumbs, t.crumbLabel) + `
    <div class="max-w-6xl mx-auto px-6 pt-14">${Object.keys(SCALES).map(section).join('')}
${cta(t, t.ctaScHubH2)}
    </div>
` + footer(t);
};

const scalePage = (t, sc) => {
    const crumbs = [[t.crumbHome, t.home], [t.scHubH1, t.scales], [scLabel(t, sc), scaleUrl(t, sc)]];
    const names = [...sc.notes.map(name), name(sc.root)];
    const local = t.localName && sc.notes.some(n => t.localName(n) !== name(n))
        ? `\n            <p class="text-sm text-muted mt-4">${t.localNames(sc.notes.map(t.localName))}</p>` : '';
    const also = t.scAlso[sc.type] ? `\n            <p class="text-sm text-muted mt-4">${t.scAlso[sc.type]}</p>` : '';
    const stepList = [...sc.steps, 12].slice(1).map((x, i) => t.step[x - sc.steps[i]]);

    const hand = (label, digits) => `
            <div class="pos">
                <h3 class="text-lg font-semibold text-strong mb-4">${label} <span class="font-mono text-sm text-brand ml-1">${digits.join(' ')}</span></h3>
                ${keyboard(sc.keys, digits, t.kbFingers(label, digits))}
            </div>`;

    // Triads on the first, fourth and fifth note, built from the notes of the scale.
    const triad = degree => {
        const at = i => sc.steps[(degree + i) % 7] + (degree + i >= 7 ? 12 : 0);
        const minor = at(2) - at(0) === 3;
        const c = find(minor ? 'minor' : 'major', sc.notes[degree].pc);
        const numeral = ['I', '', '', 'IV', 'V'][degree];
        return `<li><span class="font-mono text-sm text-dim inline-block w-8">${minor ? numeral.toLowerCase() : numeral}</span> <a class="link" href="${url(t, c)}">${name(sc.notes[degree])}${minor ? 'm' : ''}</a></li>`;
    };

    const others = Object.keys(SCALES).filter(type => type !== sc.type).map(type => findScale(type, sc.root.pc));
    const relType = sc.type === 'major' ? 'minor' : 'major';
    const relative = findScale(relType, (sc.root.pc + (sc.type === 'major' ? 9 : 3)) % 12);

    return head(t, { title: t.scTitle(sc), desc: t.scDesc(sc, names), paths: paths(o => scaleUrl(o, sc)), crumbs })
        + header(crumbs[2][0], t.scH1(sc), t.scLead(sc, names), crumbs, t.crumbLabel) + `
    <div class="max-w-6xl mx-auto px-6 pt-14">
        <div class="max-w-3xl">
        <section>
            ${h2(t.notesH2)}
            ${keyboard(sc.keys, names, t.kbLabel(names))}
            <p class="font-mono text-strong mt-5">${names.join(' – ')}</p>${local}${also}
        </section>
        <section class="mt-16">
            ${h2(t.stepsH2)}
            <p class="text-text">${t.stepsP} ${stepList.join(' – ')}.</p>
        </section>
        <section class="mt-16">
            ${h2(t.fingerH2)}
            <p class="text-sm text-muted -mt-2 mb-8">${t.fingerP}</p>${hand(t.right, sc.right)}${hand(t.left, sc.left)}
        </section>
        <section class="mt-16">
            ${h2(t.scChordsH2)}
            <p class="text-sm text-muted -mt-2 mb-4">${t.scChordsP}</p>
            <ul class="space-y-2 text-text">
                ${[0, 3, 4].map(triad).join('\n                ')}
            </ul>
        </section>
        <section class="mt-16">
            ${h2(t.scRelatedH2)}
            <ul class="space-y-2 text-text">
                <li>${t.scParallel} ${others.map(x => `<a class="link" href="${scaleUrl(t, x)}">${scLabel(t, x)}</a>`).join(', ')}</li>
                <li>${t.scRelative(sc)} <a class="link" href="${scaleUrl(t, relative)}">${scLabel(t, relative)}</a></li>
                <li><a class="link" href="${t.scales}">${t.allScales}</a></li>
            </ul>
        </section>
        </div>
${cta(t, t.ctaScale(sc))}
    </div>
` + footer(t);
};

// ---------------------------------------------------------------- progressions

// The pop and rock progressions of the app, in its order. A step is a degree of the major scale,
// "b" lowers it a half step, a small letter "m" makes the chord minor.
const DEGREES = { I: [0, 0], II: [1, 2], III: [2, 4], IV: [3, 5], V: [4, 7], VI: [5, 9], VII: [6, 11] };
const P = (en, de, es, steps) => ({ en, de, es, steps: steps.split(' '), minor: steps.startsWith('Im') });
const PROGRESSIONS = {
    pop: [
        P('Axis Progression', 'Vier-Akkord-Folge', 'Progresión de cuatro acordes', 'I V VIm IV'),
        P('Sentimental Progression', 'Sentimental', 'Progresión sentimental', 'VIm IV I V'),
        P('50s Progression', '50er-Kadenz', 'Progresión de los 50', 'I VIm IV V'),
        P('Pop Lift Progression', 'Pop-Lift-Folge', 'Progresión pop ascendente', 'I IV VIm V'),
        P('Pop Cadence', 'Pop-Kadenz', 'Cadencia pop', 'I V IV V'),
        P('Primary Cadence', 'Hauptkadenz', 'Cadencia principal', 'I IV V I'),
        P('Authentic–Plagal Hybrid Cadence', 'Authentisch-plagale Mischkadenz', 'Cadencia híbrida auténtica-plagal', 'I V IV I'),
        P('Axis Resolution', 'Axis-Folge mit Auflösung', 'Progresión Axis con resolución', 'I V VIm IV I'),
        P('Ballad Progression', 'Ballade', 'Progresión de balada', 'I IIIm VIm V'),
        P('Ballad Lift Progression', 'Balladen-Aufschwung', 'Progresión de balada ascendente', 'I IIIm IV V'),
        P('Reverse Pop Progression', 'Umgekehrte Pop-Folge', 'Progresión pop invertida', 'VIm V IV I'),
        P('EDM Hook Loop', 'EDM Hook Loop', 'Bucle EDM', 'IV I V VIm'),
        P('Reverse Resolution', 'Umgekehrte Auflösung', 'Resolución invertida', 'VIm V I IV'),
        P('50s Turnaround', '50s Turnaround', 'Turnaround de los 50', 'I VIm IIm V'),
        P('Minor Axis Progression', 'Moll-Axis-Folge', 'Progresión Axis menor', 'Im bVI bIII bVII'),
        P('Dark Aeolian Progression (Variant)', 'Dunkle äolische Folge (Variante)', 'Progresión eólica oscura (variante)', 'Im bVII bIII bVI'),
        P('Aeolian Dominant Progression', 'Äolisch mit Dominante', 'Progresión eólica con dominante', 'Im bVI bVII Vm'),
        P('Descending Aeolian Progression', 'Absteigende äolische Kadenz', 'Progresión eólica descendente', 'Im bVII Vm bVI'),
        P('Aeolian Pop Loop', 'Äolische Pop-Schleife', 'Bucle pop eólico', 'Im bVII bVI bVII'),
        P('Aeolian Cycle', 'Äolischer Zyklus', 'Ciclo eólico', 'Im bVI bVII Im'),
        P('Minor Ballad Progression', 'Moll-Balladen-Folge', 'Progresión de balada menor', 'Im Vm bVI IVm'),
        P('Harmonic Minor Ballad Progression', 'Balladen-Folge in harmonisch Moll', 'Progresión de balada en menor armónica', 'Im V bVI IVm'),
        P('Cinematic Minor Progression', 'Filmische Moll-Folge', 'Progresión menor cinematográfica', 'Im IVm bVII bIII'),
        P('Heroic Minor Progression', 'Heroische Moll-Folge', 'Progresión menor heroica', 'Im bIII bVII bVI'),
        P('Aeolian Lift Progression', 'Äolische Lift-Folge', 'Progresión eólica ascendente', 'Im bVI IVm bVII'),
        P('Pure Aeolian Loop', 'Äolischer Loop', 'Bucle eólico puro', 'Im IVm Vm IVm'),
    ],
    rock: [
        P('Mixolydian Rock Progression', 'Mixolydische Rock-Folge', 'Progresión de rock mixolidia', 'I bVII IV'),
        P('Three-Chord Progression', 'Drei-Akkord-Folge', 'Progresión de tres acordes', 'I IV V'),
        P('Classic Rock Progression', 'Klassische Rock-Folge', 'Progresión de rock clásico', 'I V IV'),
        P('Plagal Turnaround', 'Plagaler Turnaround', 'Turnaround plagal', 'IV I V'),
        P('Mixolydian Cadence', 'Mixolydische Kadenz', 'Cadencia mixolidia', 'bVII IV I'),
        P('Modal Rock Progression', 'Modale Rock-Folge', 'Progresión de rock modal', 'I bIII IV'),
        P('Aeolian Rock Loop', 'Äolische Rock-Schleife', 'Bucle rock eólico', 'Im bVII bVI bVII'),
        P('Epic Aeolian Progression', 'Epische äolische Folge', 'Progresión eólica épica', 'Im bVI bIII bVII'),
        P('Dark Aeolian Progression (Variant)', 'Dunkle äolische Folge (Variante)', 'Progresión eólica oscura (variante)', 'Im bVII bIII bVI'),
        P('Aeolian Descent Progression', 'Äolisch absteigend', 'Descenso eólico', 'Im Vm bVI IVm'),
        P('Cinematic Minor Progression', 'Filmische Moll-Folge', 'Progresión menor cinematográfica', 'Im IVm bVII bIII'),
        P('Descending Aeolian Progression', 'Absteigende äolische Kadenz', 'Progresión eólica descendente', 'Im bVII Vm bVI'),
    ],
};

// A step in a key: its Roman numeral and the chord, spelled for the key without awkward accidentals.
const step = (code, keyRoot) => {
    const flat = code.startsWith('b');
    const minor = code.endsWith('m');
    const degree = code.replace(/^b|m$/g, '');
    const [letters, semis] = DEGREES[degree];
    let r = above(keyRoot, letters, (semis - (flat ? 1 : 0) + 12) % 12);
    const chord = find(minor ? 'minor' : 'major', r.pc);
    if (Math.abs(r.acc) > 1 || ['C♭', 'F♭', 'E♯', 'B♯'].includes(name(r))) r = chord.root;
    return { numeral: (flat ? '♭' : '') + (minor ? degree.toLowerCase() : degree), symbol: name(r) + (minor ? 'm' : ''), chord };
};

const progressionsPage = t => {
    const crumbs = [[t.crumbHome, t.home], [t.pgH1, t.progs]];
    const keyRoots = minor => QUALITIES[minor ? 'minor' : 'major'].roots.map(([l, a]) => note(l, a));
    const card = p => {
        const example = note(p.minor ? 'A' : 'C', 0);
        const steps = p.steps.map(code => step(code, example));
        const rows = keyRoots(p.minor).map(r => `<tr><th scope="row">${t.keyName(r, p.minor)}</th><td>${p.steps.map(code => step(code, r).symbol).join(' – ')}</td></tr>`).join('\n                            ');
        return `
                <li class="prog">
                    <h3 class="font-semibold text-strong">${p[t.lang]}</h3>
                    <p class="font-mono text-sm text-brand mt-1">${steps.map(x => x.numeral).join(' – ')}</p>
                    <p class="prog-chords">${steps.map(x => `<a href="${url(t, x.chord)}">${x.symbol}</a>`).join('')}<span class="font-mono text-xs text-dim">${t.keyName(example, p.minor)}</span></p>
                    <details>
                        <summary>${t.pgKeys}</summary>
                        <table class="notes">
                            <thead><tr><th scope="col">${t.pgKey}</th><th scope="col">${t.pgChords}</th></tr></thead>
                            <tbody>
                            ${rows}
                            </tbody>
                        </table>
                    </details>
                </li>`;
    };
    const section = (cat, i) => `
        <section${i ? ' class="mt-16"' : ''}>
            ${h2(t.pgCat[cat])}
            <ul class="grid md:grid-cols-2 gap-4">${PROGRESSIONS[cat].map(card).join('')}
            </ul>
        </section>`;
    return head(t, { title: t.pgTitle, desc: t.pgDesc, paths: paths(o => o.progs), crumbs })
        + header(t.pgH1, t.pgH1, t.pgLead, crumbs, t.crumbLabel) + `
    <div class="max-w-6xl mx-auto px-6 pt-14">
        <section class="prose-block mb-16">
            ${h2(t.pgHowH2)}
${t.pgHowP.map(x => `            <p>${x}</p>`).join('\n')}
        </section>${Object.keys(PROGRESSIONS).map(section).join('')}
${cta(t, t.ctaPgH2)}
    </div>
` + footer(t);
};

// ---------------------------------------------------------------- write

const write = (urlPath, html) => {
    const dir = path.join(root, urlPath);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
};

const entries = [];
const entry = (into, paths, lastmod, more = '') => {
    for (const loc of Object.values(paths)) {
        into.push(`    <url>
        <loc>${SITE}${loc}</loc>
${alternates(paths).map(([lang, p]) => `        <xhtml:link rel="alternate" hreflang="${lang}" href="${SITE}${p}"/>`).join('\n')}
        <lastmod>${lastmod}</lastmod>${more}
    </url>`);
    }
};

for (const t of Object.values(T)) {
    write(t.hub, hubPage(t));
    for (const c of chords) write(url(t, c), chordPage(t, c));
    write(t.scales, scaleHub(t));
    for (const sc of scales) write(scaleUrl(t, sc), scalePage(t, sc));
    write(t.progs, progressionsPage(t));
}
entry(entries, paths(t => t.hub), LASTMOD);
for (const c of chords) entry(entries, paths(t => url(t, c)), LASTMOD);
entry(entries, paths(t => t.scales), LASTMOD);
for (const sc of scales) entry(entries, paths(t => scaleUrl(t, sc)), LASTMOD);
entry(entries, paths(t => t.progs), LASTMOD);

// The pages that are not written here (start page from index.html and i18n.js, accessibility pages by hand)
// get their sitemap entries here too, so that every language is listed the same way.
const pages = [];
const more = (changefreq, priority) => `\n        <changefreq>${changefreq}</changefreq>\n        <priority>${priority}</priority>`;
entry(pages, paths(t => t.home), LASTMOD_PAGES, more('monthly', '1.0'));
entry(pages, paths(t => t.a11y), LASTMOD_PAGES, more('yearly', '0.5'));

// Sitemap: the blocks between their two markers belong to this script.
const sitemapPath = path.join(root, 'sitemap.xml');
let sitemap = fs.readFileSync(sitemapPath, 'utf8');
const section = (name, list) => {
    const START = `    <!-- ${name}:start (written by build-reference.js) -->`;
    const END = `    <!-- ${name}:end -->`;
    const block = `${START}\n${list.join('\n')}\n${END}\n`;
    if (sitemap.includes(START)) {
        sitemap = sitemap.slice(0, sitemap.indexOf(START)) + block + sitemap.slice(sitemap.indexOf(END) + END.length + 1);
    } else {
        sitemap = sitemap.replace('</urlset>', block + '</urlset>');
    }
};
section('pages', pages);
section('reference', entries);
fs.writeFileSync(sitemapPath, sitemap);

console.log(`${entries.length} reference pages written, with their sitemap entries`);
