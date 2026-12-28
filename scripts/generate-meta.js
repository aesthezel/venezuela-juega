import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import * as dotenv from 'dotenv';
import {
    parseMainRows,
    parseJamGamesRows,
    parseJamSettingsRows,
    generateSlug,
    ensureUniqueSlug
} from '../src/shared/catalogParser.ts';

// Load environment variables from .env.local
dotenv.config({ path: '.env.local' });

const SPREADSHEET_ID = process.env.VITE_SPREADSHEET_ID;
const SHEET_NAME = process.env.VITE_SHEET_NAME;
const JAM_SPREADSHEET_ID = process.env.VITE_GAMEJAMSHEET_ID;
const JAM_GAMES_SHEET = process.env.VITE_GAMEJAMSHEET_NAME_GAMES;
const JAM_SETTINGS_SHEET = process.env.VITE_GAMEJAMSHEET_NAME_SETTINGS || 'JamSettings';

const SPREADSHEET_URL = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${SHEET_NAME}`;
const JAM_GAMES_URL = `https://docs.google.com/spreadsheets/d/${JAM_SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${JAM_GAMES_SHEET}`;
const JAM_SETTINGS_URL = `https://docs.google.com/spreadsheets/d/${JAM_SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${JAM_SETTINGS_SHEET}`;

const SITE_ORIGIN = 'https://venezuelajuega.com';
const FALLBACK_IMAGE = 'https://venezuela-juega.s3.us-east-005.dream.io/brand/VenezuelaJuega_LogoColor.png';

// ─── Lightweight YAML Frontmatter Parser ─────────────────────────────────────
function parseScalar(val) {
    const trimmed = (val || '').trim();
    if (trimmed === '') return '';
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (trimmed === 'null') return null;

    if (!isNaN(Number(trimmed)) && !trimmed.startsWith('0x') && /^-?\d+(\.\d+)?$/.test(trimmed)) {
        return Number(trimmed);
    }

    if (
        (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
        (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
        return trimmed.slice(1, -1);
    }

    return trimmed;
}

function parseYamlFrontmatter(yamlStr) {
    const lines = yamlStr.split(/\r?\n/);
    const result = {};

    let currentKey = '';
    let currentList = null;

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;

        if (trimmed.startsWith('- ')) {
            const itemVal = trimmed.slice(2).trim();
            if (!currentList) {
                currentList = [];
                if (currentKey) result[currentKey] = currentList;
            }
            currentList.push(parseScalar(itemVal));
            continue;
        }

        const colonIdx = trimmed.indexOf(':');
        if (colonIdx > -1) {
            const key = trimmed.slice(0, colonIdx).trim();
            const val = trimmed.slice(colonIdx + 1).trim();

            currentKey = key;
            currentList = null;

            if (val === '') {
                result[key] = null;
            } else {
                result[key] = parseScalar(val);
            }
        }
    }

    return result;
}

function extractFrontmatter(rawContent) {
    const trimmed = (rawContent || '').trim();
    const match = trimmed.match(/^---\s*[\r\n]+([\s\S]*?)[\r\n]+---\s*[\r\n]*([\s\S]*)$/);
    if (!match) return { attributes: {}, body: trimmed };

    const yamlStr = match[1];
    const bodyStr = match[2] || '';
    const attributes = parseYamlFrontmatter(yamlStr);
    return { attributes, body: bodyStr.trim() };
}

// ─── Read published docs from src/features/docs/content/*.md ─────────────────
function loadDocs(contentDir) {
    if (!fs.existsSync(contentDir)) return [];

    return fs.readdirSync(contentDir)
        .filter(file => file.endsWith('.md') && file.toLowerCase() !== 'readme.md' && !file.startsWith('_'))
        .map(file => {
            const filePath = path.join(contentDir, file);
            const stat = fs.statSync(filePath);
            const { attributes } = extractFrontmatter(fs.readFileSync(filePath, 'utf-8'));
            return {
                slug: attributes.slug || file.replace(/\.md$/, ''),
                title: attributes.title || 'Recurso',
                description: attributes.description || '',
                status: attributes.status || 'draft',
                lastmod: (attributes.updatedDate || attributes.publishedDate || stat.mtime.toISOString().split('T')[0]).toString().split('T')[0],
            };
        })
        .filter(doc => doc.status === 'published');
}

// ─── Read all Jam files from src/features/jam/content/*.md ────────────────────
function loadJams(contentDir) {
    if (!fs.existsSync(contentDir)) return [];

    const filenames = fs.readdirSync(contentDir);
    const jams = [];

    for (const file of filenames) {
        if (!file.endsWith('.md') || file === 'README.md') continue;

        const filePath = path.join(contentDir, file);
        const rawContent = fs.readFileSync(filePath, 'utf-8');
        const stat = fs.statSync(filePath);
        const { attributes } = extractFrontmatter(rawContent);

        const defaultSlug = file.replace(/\.md$/, '');
        const slug = attributes.slug || defaultSlug;
        const edition = attributes.edition ? String(attributes.edition) : '';
        const name = attributes.name || 'Game Jam';
        const shortName = attributes.shortName || name;
        const tagline = attributes.tagline || '';
        const status = attributes.status || 'draft';
        const startDate = attributes.startDate ? String(attributes.startDate) : null;
        const endDate = attributes.endDate ? String(attributes.endDate) : null;
        const submissionUrl = attributes.submissionUrl || null;
        const registrationUrl = attributes.registrationUrl || null;
        const registrationLabel = attributes.registrationLabel || 'Inscríbete';
        const registrationOpenDate = attributes.registrationOpenDate ? String(attributes.registrationOpenDate) : null;
        const registrationCloseDate = attributes.registrationCloseDate ? String(attributes.registrationCloseDate) : null;
        const heroImage = attributes.heroImage || null;
        const logo = attributes.logo || null;
        const attendanceMode = attributes.attendanceMode || null;
        const locationVenue = attributes.locationVenue || null;
        const locationAddress = attributes.locationAddress || null;
        const locationCity = attributes.locationCity || null;
        const locationState = attributes.locationState || null;
        const locationCountry = attributes.locationCountry || 'VE';
        const onlineUrl = attributes.onlineUrl || null;
        const organizerName = attributes.organizerName || 'Venezuela Juega';

        jams.push({
            slug,
            edition,
            name,
            shortName,
            tagline,
            status,
            startDate,
            endDate,
            submissionUrl,
            registrationUrl,
            registrationLabel,
            registrationOpenDate,
            registrationCloseDate,
            heroImage,
            logo,
            attendanceMode,
            locationVenue,
            locationAddress,
            locationCity,
            locationState,
            locationCountry,
            onlineUrl,
            organizerName,
            lastmod: stat.mtime.toISOString().split('T')[0],
        });
    }

    return jams;
}

// ─── Build Schema.org Event for a Jam ────────────────────────────────────────
function generateJamEventSchema(jam, canonicalUrl) {
    const imageUrl = jam.heroImage || jam.logo || FALLBACK_IMAGE;
    const description = jam.tagline || `${jam.name} en Venezuela Juega.`;

    const schema = {
        "@context": "https://schema.org",
        "@type": ["Event", "Hackathon"],
        "name": jam.name,
        "description": description,
        "image": [imageUrl],
        "url": canonicalUrl,
        "eventStatus": "https://schema.org/EventScheduled",
        "organizer": {
            "@type": "Organization",
            "name": jam.organizerName || "Venezuela Juega",
            "url": SITE_ORIGIN
        }
    };

    if (jam.startDate) {
        const d = new Date(jam.startDate);
        if (!isNaN(d.getTime())) schema.startDate = d.toISOString();
    }
    if (jam.endDate) {
        const d = new Date(jam.endDate);
        if (!isNaN(d.getTime())) schema.endDate = d.toISOString();
    }

    const mode = (jam.attendanceMode || '').toLowerCase();
    if (mode === 'hybrid') {
        schema.eventAttendanceMode = "https://schema.org/MixedEventAttendanceMode";
    } else if (mode === 'offline') {
        schema.eventAttendanceMode = "https://schema.org/OfflineEventAttendanceMode";
    } else {
        schema.eventAttendanceMode = "https://schema.org/OnlineEventAttendanceMode";
    }

    const locations = [];
    if (mode === 'online' || mode === 'hybrid' || !mode) {
        locations.push({
            "@type": "VirtualLocation",
            "url": jam.onlineUrl || jam.submissionUrl || jam.registrationUrl || canonicalUrl
        });
    }

    if (mode === 'offline' || mode === 'hybrid') {
        locations.push({
            "@type": "Place",
            "name": jam.locationVenue || "Sede Presencial",
            "address": {
                "@type": "PostalAddress",
                "streetAddress": jam.locationAddress || undefined,
                "addressLocality": jam.locationCity || "Valencia",
                "addressRegion": jam.locationState || undefined,
                "addressCountry": jam.locationCountry || "VE"
            }
        });
    }

    schema.location = locations.length === 1 ? locations[0] : locations;

    if (jam.registrationUrl || jam.submissionUrl) {
        const offer = {
            "@type": "Offer",
            "url": jam.registrationUrl || jam.submissionUrl,
            "price": "0",
            "priceCurrency": "USD",
            "availability": "https://schema.org/InStock"
        };
        if (jam.registrationOpenDate) {
            const d = new Date(jam.registrationOpenDate);
            if (!isNaN(d.getTime())) offer.validFrom = d.toISOString();
        }
        schema.offers = offer;
    }

    return schema;
}

// ─── Build Schema.org VideoGame for a Game ──────────────────────────────────
function generateVideoGameSchema(game, canonicalUrl) {
    const imageUrl = game.imageCover || game.imageHero || game.imageUrl || FALLBACK_IMAGE;
    const description = (game.description || `${game.title} — Videojuego venezolano en Venezuela Juega.`).trim();

    const schema = {
        "@context": "https://schema.org",
        "@type": "VideoGame",
        "name": game.title,
        "description": description.length > 300 ? description.substring(0, 297) + '...' : description,
        "image": [imageUrl],
        "url": canonicalUrl,
        "applicationCategory": "Game",
        "inLanguage": "es"
    };

    const genres = game.genre || game.genres;
    if (genres && genres.length > 0) {
        schema.genre = genres;
    }

    const platforms = game.platform || game.platforms;
    if (platforms && platforms.length > 0) {
        schema.gamePlatform = platforms;
        const osList = [];
        for (const p of platforms) {
            const pl = p.toLowerCase();
            if (pl.includes('pc') || pl.includes('windows')) osList.push('Windows');
            if (pl.includes('mac') || pl.includes('osx')) osList.push('macOS');
            if (pl.includes('linux')) osList.push('Linux');
            if (pl.includes('android')) osList.push('Android');
            if (pl.includes('ios')) osList.push('iOS');
            if (pl.includes('switch')) osList.push('Nintendo Switch');
            if (pl.includes('playstation') || pl.includes('ps4') || pl.includes('ps5')) osList.push('PlayStation');
            if (pl.includes('xbox')) osList.push('Xbox');
        }
        if (osList.length > 0) {
            schema.operatingSystem = Array.from(new Set(osList)).join(', ');
        }
    }

    if (game.developers && game.developers.length > 0) {
        schema.author = {
            "@type": "Organization",
            "name": game.developers.join(', ')
        };
    }

    if (game.publishers && game.publishers.length > 0) {
        schema.publisher = {
            "@type": "Organization",
            "name": game.publishers.join(', ')
        };
    }

    if (game.releaseDate && game.releaseDate !== 'No especificada') {
        schema.datePublished = game.releaseDate;
    }

    const offerUrl = game.stores?.[0]?.url || game.storeUrl;
    if (offerUrl) {
        schema.offers = {
            "@type": "Offer",
            "url": offerUrl,
            "availability": "https://schema.org/InStock",
            "price": "0",
            "priceCurrency": "USD"
        };
    }

    return schema;
}


// ─── Process HTML for Games ──────────────────────────────────────────────────
const processGameHtml = (template, game) => {
    let html = template;
    const canonicalUrl = `${SITE_ORIGIN}/game/${game.slug}`;
    const imageUrl = game.imageCover || game.imageHero || game.imageUrl || FALLBACK_IMAGE;
    const description = (game.description || '').substring(0, 155).trim() + '...';
    const title = `${game.title} — Venezuela Juega`;

    html = html.replace(/<title>.*?<\/title>/, `<title>${title}</title>`);
    html = html.replace(/<meta name="description" content=".*?"\s*\/>/, `<meta name="description" content="${description}" />`);
    html = html.replace(/<link rel="canonical" href=".*?"\s*\/>/, `<link rel="canonical" href="${canonicalUrl}" />`);
    html = html.replace(/<meta property="og:url" content=".*?"\s*\/>/, `<meta property="og:url" content="${canonicalUrl}" />`);
    html = html.replace(/<meta property="og:title" content=".*?"\s*\/>/, `<meta property="og:title" content="${title}" />`);
    html = html.replace(/<meta property="og:description" content=".*?"\s*\/>/, `<meta property="og:description" content="${description}" />`);
    html = html.replace(/<meta property="og:image" content=".*?"\s*\/>/, `<meta property="og:image" content="${imageUrl}" />`);
    html = html.replace(/<meta name="twitter:title" content=".*?"\s*\/>/, `<meta name="twitter:title" content="${title}" />`);
    html = html.replace(/<meta name="twitter:description" content=".*?"\s*\/>/, `<meta name="twitter:description" content="${description}" />`);
    html = html.replace(/<meta name="twitter:image" content=".*?"\s*\/>/, `<meta name="twitter:image" content="${imageUrl}" />`);
    html = html.replace(/<meta name="twitter:card" content=".*?"\s*\/>/, `<meta name="twitter:card" content="summary_large_image" />`);

    // Inyectar Schema.org VideoGame JSON-LD
    const gameSchema = generateVideoGameSchema(game, canonicalUrl);
    const schemaScript = `    <script type="application/ld+json" id="game-schema">\n${JSON.stringify(gameSchema, null, 2)}\n    </script>\n</head>`;
    html = html.replace('</head>', schemaScript);

    return html;
};

// ─── Process HTML for Jams ───────────────────────────────────────────────────
const processJamHtml = (template, jam, canonicalUrl) => {
    let html = template;
    const editionStr = jam.edition ? ` (Edición ${jam.edition.toUpperCase()})` : '';
    const title = `${jam.name}${editionStr} | Venezuela Juega`;
    const description = jam.tagline
        ? `${jam.tagline} — ${jam.name} en Venezuela Juega.`
        : `${jam.name}: participa en nuestras jams de desarrollo de videojuegos en Venezuela Juega.`;
    const imageUrl = jam.heroImage || jam.logo || FALLBACK_IMAGE;

    html = html.replace(/<title>.*?<\/title>/, `<title>${title}</title>`);
    html = html.replace(/<meta name="description" content=".*?"\s*\/>/, `<meta name="description" content="${description}" />`);
    html = html.replace(/<link rel="canonical" href=".*?"\s*\/>/, `<link rel="canonical" href="${canonicalUrl}" />`);
    html = html.replace(/<meta property="og:url" content=".*?"\s*\/>/, `<meta property="og:url" content="${canonicalUrl}" />`);
    html = html.replace(/<meta property="og:title" content=".*?"\s*\/>/, `<meta property="og:title" content="${title}" />`);
    html = html.replace(/<meta property="og:description" content=".*?"\s*\/>/, `<meta property="og:description" content="${description}" />`);
    html = html.replace(/<meta property="og:image" content=".*?"\s*\/>/, `<meta property="og:image" content="${imageUrl}" />`);
    html = html.replace(/<meta name="twitter:title" content=".*?"\s*\/>/, `<meta name="twitter:title" content="${title}" />`);
    html = html.replace(/<meta name="twitter:description" content=".*?"\s*\/>/, `<meta name="twitter:description" content="${description}" />`);
    html = html.replace(/<meta name="twitter:image" content=".*?"\s*\/>/, `<meta name="twitter:image" content="${imageUrl}" />`);
    html = html.replace(/<meta name="twitter:card" content=".*?"\s*\/>/, `<meta name="twitter:card" content="summary_large_image" />`);

    // Inyectar Schema.org Event JSON-LD
    const eventSchema = generateJamEventSchema(jam, canonicalUrl);
    const schemaScript = `    <script type="application/ld+json" id="event-schema">\n${JSON.stringify(eventSchema, null, 2)}\n    </script>\n</head>`;
    html = html.replace('</head>', schemaScript);

    return html;
};

// ─── Process HTML for General Catalog Pages ─────────────────────────────────
const processCatalogHtml = (template, { title, description, canonicalUrl, imageUrl }) => {
    let html = template;
    const img = imageUrl || FALLBACK_IMAGE;

    html = html.replace(/<title>.*?<\/title>/, `<title>${title}</title>`);
    html = html.replace(/<meta name="description" content=".*?"\s*\/>/, `<meta name="description" content="${description}" />`);
    html = html.replace(/<link rel="canonical" href=".*?"\s*\/>/, `<link rel="canonical" href="${canonicalUrl}" />`);
    html = html.replace(/<meta property="og:url" content=".*?"\s*\/>/, `<meta property="og:url" content="${canonicalUrl}" />`);
    html = html.replace(/<meta property="og:title" content=".*?"\s*\/>/, `<meta property="og:title" content="${title}" />`);
    html = html.replace(/<meta property="og:description" content=".*?"\s*\/>/, `<meta property="og:description" content="${description}" />`);
    html = html.replace(/<meta property="og:image" content=".*?"\s*\/>/, `<meta property="og:image" content="${img}" />`);
    html = html.replace(/<meta name="twitter:title" content=".*?"\s*\/>/, `<meta name="twitter:title" content="${title}" />`);
    html = html.replace(/<meta name="twitter:description" content=".*?"\s*\/>/, `<meta name="twitter:description" content="${description}" />`);
    html = html.replace(/<meta name="twitter:image" content=".*?"\s*\/>/, `<meta name="twitter:image" content="${img}" />`);
    html = html.replace(/<meta name="twitter:card" content=".*?"\s*\/>/, `<meta name="twitter:card" content="summary_large_image" />`);

    return html;
};

// ─── Generate dynamic sitemap.xml ───────────────────────────────────────────
function buildSitemapXml({ staticRoutes, jams, games, docs = [] }) {
    const today = new Date().toISOString().split('T')[0];

    const urls = [];

    // Static routes
    for (const route of staticRoutes) {
        urls.push(`    <url>
        <loc>${SITE_ORIGIN}${route.path}</loc>
        <changefreq>${route.changefreq}</changefreq>
        <priority>${route.priority}</priority>
        <lastmod>${route.lastmod || today}</lastmod>
    </url>`);
    }

    // Jams
    for (const jam of jams) {
        const jamPriority = jam.status === 'active' || jam.status === 'upcoming' || jam.status === 'open' ? '0.9' : '0.7';
        const changefreq = jam.status === 'active' ? 'daily' : 'weekly';

        urls.push(`    <url>
        <loc>${SITE_ORIGIN}/jam/${jam.slug}</loc>
        <changefreq>${changefreq}</changefreq>
        <priority>${jamPriority}</priority>
        <lastmod>${jam.lastmod || today}</lastmod>
    </url>`);

        if (jam.edition) {
            urls.push(`    <url>
        <loc>${SITE_ORIGIN}/jam/${jam.slug}/${jam.edition}</loc>
        <changefreq>monthly</changefreq>
        <priority>0.8</priority>
        <lastmod>${jam.lastmod || today}</lastmod>
    </url>`);
        }
    }

    // Games
    for (const game of games) {
        urls.push(`    <url>
        <loc>${SITE_ORIGIN}/game/${game.slug}</loc>
        <changefreq>monthly</changefreq>
        <priority>0.7</priority>
        <lastmod>${today}</lastmod>
    </url>`);
    }

    // Docs / recursos para creadores
    for (const doc of docs) {
        urls.push(`    <url>
        <loc>${SITE_ORIGIN}/docs/${doc.slug}</loc>
        <changefreq>monthly</changefreq>
        <priority>0.6</priority>
        <lastmod>${doc.lastmod || today}</lastmod>
    </url>`);
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

// ─── Fetch published Jam summaries from SpacetimeDB HTTP SQL API ──────────────
function unwrapSdbValue(value) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
        if ('some' in value) return unwrapSdbValue(value.some);
        if ('none' in value) return null;
    }
    return value;
}

function parseOptionalJsonObject(raw) {
    if (!raw || typeof raw !== 'string') return undefined;
    try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined;
    } catch {
        return undefined;
    }
}

function microsToIsoDateString(raw) {
    if (!raw) return new Date().toISOString().split('T')[0];
    try {
        const ms = typeof raw === 'bigint'
            ? Number(raw / 1000n)
            : Math.floor(Number(raw) / 1000);
        if (!Number.isFinite(ms) || ms <= 0) return new Date().toISOString().split('T')[0];
        return new Date(ms).toISOString().split('T')[0];
    } catch {
        return new Date().toISOString().split('T')[0];
    }
}

async function fetchJamsFromSpacetimeDB() {
    const rawUri = (process.env.VITE_SPACETIMEDB_URI || '').trim();
    const moduleName = (process.env.VITE_SPACETIMEDB_MODULE_NAME || 'venezuela-juega').trim();
    if (!rawUri || !moduleName) return [];

    const httpBase = rawUri
        .replace(/^wss:\/\//i, 'https://')
        .replace(/^ws:\/\//i, 'http://')
        .replace(/\/+$/, '');
    const url = `${httpBase}/v1/database/${encodeURIComponent(moduleName)}/sql`;

    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: 'SELECT * FROM public_jam_event_summaries',
            signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) {
            console.warn(`⚠️ SpacetimeDB SQL returned HTTP ${res.status} for public_jam_event_summaries.`);
            return [];
        }

        const payload = await res.json();
        const resultSet = Array.isArray(payload) ? payload[0] : payload;
        const elements = resultSet?.schema?.elements || [];
        const rows = resultSet?.rows || [];
        if (!Array.isArray(elements) || !Array.isArray(rows) || rows.length === 0) {
            return [];
        }

        const colNames = elements.map((el) => {
            if (typeof el?.name === 'string') return el.name;
            if (el?.name && typeof el.name === 'object' && 'some' in el.name) {
                return String(el.name.some);
            }
            return '';
        });

        const mapped = [];
        for (const row of rows) {
            if (!Array.isArray(row)) continue;
            const rec = {};
            for (let i = 0; i < colNames.length; i++) {
                if (colNames[i]) rec[colNames[i]] = unwrapSdbValue(row[i]);
            }
            const slug = rec.slug ? String(rec.slug).trim() : '';
            if (!slug) continue;

            mapped.push({
                slug,
                edition: rec.edition ? String(rec.edition) : '',
                name: rec.name || 'Game Jam',
                shortName: rec.short_name || rec.name || 'Game Jam',
                tagline: rec.tagline || '',
                status: rec.event_status || 'upcoming',
                startDate: rec.start_date_iso || null,
                endDate: rec.end_date_iso || null,
                submissionUrl: rec.submission_url || null,
                registrationUrl: rec.registration_url || null,
                registrationLabel: rec.registration_label || 'Inscríbete',
                registrationOpenDate: rec.registration_open_iso || null,
                registrationCloseDate: rec.registration_close_iso || null,
                platform: rec.platform || 'itch.io',
                heroGradient: rec.hero_gradient || null,
                heroImage: rec.hero_image || null,
                logo: rec.logo_url || null,
                accentColor: rec.accent_color || null,
                accentTextColor: rec.accent_text_color || null,
                isCharity: Boolean(rec.is_charity),
                donationUrl: rec.donation_url || null,
                donationGoal: rec.donation_goal || null,
                attendanceMode: rec.attendance_mode || null,
                locationVenue: rec.location_venue || null,
                locationAddress: rec.location_address || null,
                locationCity: rec.location_city || null,
                locationState: rec.location_state || null,
                locationCountry: rec.location_country || 'VE',
                onlineUrl: rec.online_url || null,
                organizerName: rec.organizer_name || 'Venezuela Juega',
                jamUid: rec.jam_org_uid || null,
                gamesTitle: rec.games_title || null,
                gamesSubtitle: rec.games_subtitle || null,
                stats: parseOptionalJsonObject(rec.stats_json) || null,
                isFeatured: Boolean(rec.is_featured),
                sortPriority: Number.isFinite(Number(rec.sort_priority)) ? Number(rec.sort_priority) : 0,
                lastmod: microsToIsoDateString(rec.updated_at || rec.published_at),
            });
        }

        return mapped;
    } catch (err) {
        console.warn(`⚠️ Failed to fetch jams from SpacetimeDB SQL (${url}):`, err.message);
        return [];
    }
}

function loadPreviousJamSnapshot(snapshotPath) {
    if (!fs.existsSync(snapshotPath)) return [];
    try {
        const parsed = JSON.parse(fs.readFileSync(snapshotPath, 'utf-8'));
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

// ─── Main Execution ─────────────────────────────────────────────────────────
async function main() {
    console.log('🚀 Starting Metadata & SEO Pre-rendering (Games + Game Jams + Sitemap)...');

    const distPath = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distPath, 'index.html');

    if (!fs.existsSync(indexPath)) {
        console.error('Error: dist/index.html not found. Make sure to run vite build first.');
        process.exit(1);
    }

    const indexHtml = fs.readFileSync(indexPath, 'utf-8');

    // 1. Process Game Jams: SpacetimeDB -> previous jam-events.json snapshot -> Markdown fallback
    const jamContentDir = path.resolve(process.cwd(), 'src/features/jam/content');
    const publicDataDir = path.resolve(process.cwd(), 'public/data');
    const distDataDir = path.join(distPath, 'data');
    fs.mkdirSync(publicDataDir, { recursive: true });
    fs.mkdirSync(distDataDir, { recursive: true });

    const jamSnapshotPath = path.join(publicDataDir, 'jam-events.json');
    let jams = await fetchJamsFromSpacetimeDB();
    let jamSource = 'SpacetimeDB';

    if (jams.length === 0) {
        jams = loadPreviousJamSnapshot(jamSnapshotPath);
        jamSource = 'public/data/jam-events.json';
    }
    if (jams.length === 0) {
        jams = loadJams(jamContentDir);
        jamSource = jamContentDir;
    }
    jams = jams.filter((j) => j.status !== 'draft');
    console.log(`📦 Loaded ${jams.length} published Game Jams from ${jamSource}`);

    const docsContentDir = path.resolve(process.cwd(), 'src/features/docs/content');
    const docs = loadDocs(docsContentDir);
    console.log(`📚 Loaded ${docs.length} published docs from ${docsContentDir}`);

    // Save snapshots for instant client hydration and fallback manifest sync
    fs.writeFileSync(jamSnapshotPath, JSON.stringify(jams, null, 2));
    fs.writeFileSync(path.join(distDataDir, 'jam-events.json'), JSON.stringify(jams, null, 2));
    const manifestPath = path.join(jamContentDir, 'manifest.json');
    fs.writeFileSync(manifestPath, JSON.stringify(jams, null, 2));

    let createdJamPages = 0;

    // Render Jams catalog page /jams
    const jamsCatalogDir = path.join(distPath, 'jams');
    fs.mkdirSync(jamsCatalogDir, { recursive: true });
    const jamsCatalogHtml = processCatalogHtml(indexHtml, {
        title: 'Game Jams — Venezuela Juega',
        description: 'Explora y participa en las Game Jams de la comunidad de videojuegos en Venezuela: crea prototipos en 48 horas, conecta con desarrolladores y compite.',
        canonicalUrl: `${SITE_ORIGIN}/jams`,
        imageUrl: FALLBACK_IMAGE
    });
    fs.writeFileSync(path.join(jamsCatalogDir, 'index.html'), jamsCatalogHtml);
    createdJamPages++;

    // Render each individual Jam page
    for (const jam of jams) {
        const canonicalUrl = `${SITE_ORIGIN}/jam/${jam.slug}`;
        const jamHtml = processJamHtml(indexHtml, jam, canonicalUrl);

        // /jam/:slug/index.html
        const jamDir = path.join(distPath, 'jam', jam.slug);
        fs.mkdirSync(jamDir, { recursive: true });
        fs.writeFileSync(path.join(jamDir, 'index.html'), jamHtml);
        createdJamPages++;

        // /jam/:slug/:edition/index.html (if edition exists)
        if (jam.edition) {
            const editionCanonicalUrl = `${SITE_ORIGIN}/jam/${jam.slug}/${jam.edition}`;
            const editionHtml = processJamHtml(indexHtml, jam, editionCanonicalUrl);
            const editionDir = path.join(distPath, 'jam', jam.slug, jam.edition);
            fs.mkdirSync(editionDir, { recursive: true });
            fs.writeFileSync(path.join(editionDir, 'index.html'), editionHtml);
            createdJamPages++;
        }
    }

    console.log(`✅ Successfully generated ${createdJamPages} pre-rendered Jam HTML pages with Event Schema.`);

    // 2. Process Games & Jams from Google Sheets using shared catalogParser
    console.log(`Fetching main games from Google Sheets...`);
    let mainGames = [];
    try {
        const mainCsvRes = await fetch(SPREADSHEET_URL);
        const mainCsv = await mainCsvRes.text();
        const mainResults = Papa.parse(mainCsv, { header: false, skipEmptyLines: true });
        mainGames = parseMainRows(mainResults.data);
    } catch (err) {
        console.warn('⚠️ Warning: Failed to fetch main games from Google Sheets:', err.message);
    }

    console.log(`Fetching Jam games from Google Sheets...`);
    let jamGames = [];
    try {
        const jamCsvRes = await fetch(JAM_GAMES_URL);
        const jamCsv = await jamCsvRes.text();
        const jamResults = Papa.parse(jamCsv, { header: false, skipEmptyLines: true });
        jamGames = parseJamGamesRows(jamResults.data);
    } catch (err) {
        console.warn('⚠️ Warning: Failed to fetch jam games from Google Sheets:', err.message);
    }

    console.log(`Fetching Jam settings from Google Sheets...`);
    let jamSettings = [];
    try {
        const settingsCsvRes = await fetch(JAM_SETTINGS_URL);
        const settingsCsv = await settingsCsvRes.text();
        const settingsResults = Papa.parse(settingsCsv, { header: true, skipEmptyLines: true });
        jamSettings = parseJamSettingsRows(settingsResults.data);
    } catch (err) {
        console.warn('⚠️ Warning: Failed to fetch jam settings from Google Sheets:', err.message);
    }

    // Save JSON snapshots for fast static cold starts (Phase 1)
    const generatedAtMs = Date.now();
    const catalogMeta = {
        generatedAtMs,
        gamesCount: mainGames.length,
        jamGamesCount: jamGames.length,
        jamSettingsCount: jamSettings.length,
    };

    fs.writeFileSync(path.join(publicDataDir, 'games.json'), JSON.stringify(mainGames, null, 2));
    fs.writeFileSync(path.join(publicDataDir, 'jams.json'), JSON.stringify({
        jamGames,
        jamSettings,
        version: generatedAtMs,
    }, null, 2));
    fs.writeFileSync(path.join(publicDataDir, 'meta.json'), JSON.stringify(catalogMeta, null, 2));

    fs.writeFileSync(path.join(distDataDir, 'games.json'), JSON.stringify(mainGames, null, 2));
    fs.writeFileSync(path.join(distDataDir, 'jams.json'), JSON.stringify({
        jamGames,
        jamSettings,
        version: generatedAtMs,
    }, null, 2));
    fs.writeFileSync(path.join(distDataDir, 'meta.json'), JSON.stringify(catalogMeta, null, 2));

    console.log(`💾 Saved catalog snapshots to public/data and dist/data (${mainGames.length} main games, ${jamGames.length} jam games, ${jamSettings.length} jam venues).`);

    const games = [...mainGames, ...jamGames];
    console.log(`Found ${games.length} total games. Generating HTML files...`);

    let createdGameCount = 0;
    games.forEach(game => {
        const gameHtml = processGameHtml(indexHtml, game);
        const gameDir = path.join(distPath, 'game', game.slug);

        fs.mkdirSync(gameDir, { recursive: true });
        fs.writeFileSync(path.join(gameDir, 'index.html'), gameHtml);
        createdGameCount++;
    });

    console.log(`✅ Successfully generated ${createdGameCount} pre-rendered game pages.`);

    // 3. Generate dynamic sitemap.xml
    console.log('🗺️ Generating dynamic sitemap.xml...');
    const staticRoutes = [
        { path: '/', changefreq: 'daily', priority: '1.0' },
        { path: '/games', changefreq: 'daily', priority: '0.95' },
        { path: '/jams', changefreq: 'weekly', priority: '0.9' },
        { path: '/docs', changefreq: 'weekly', priority: '0.8' },
        { path: '/calendar', changefreq: 'weekly', priority: '0.8' },
        { path: '/charts', changefreq: 'weekly', priority: '0.7' },
        { path: '/about', changefreq: 'monthly', priority: '0.6' },
        { path: '/add-game', changefreq: 'monthly', priority: '0.5' },
        { path: '/credits', changefreq: 'monthly', priority: '0.4' },
    ];

    const sitemapContent = buildSitemapXml({ staticRoutes, jams, games, docs });
    const distSitemapPath = path.join(distPath, 'sitemap.xml');
    const publicSitemapPath = path.resolve(process.cwd(), 'public/sitemap.xml');

    fs.writeFileSync(distSitemapPath, sitemapContent);
    fs.writeFileSync(publicSitemapPath, sitemapContent);
    console.log(`✅ Sitemap successfully written to ${distSitemapPath} and ${publicSitemapPath} (${staticRoutes.length + (jams.length * 2) + games.length + docs.length} URLs registered).`);
}

main().catch(console.error);
