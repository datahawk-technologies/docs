#!/usr/bin/env node
/**
 * DataHawk docs: table catalog generator
 *
 * Builds one MDX page per table under
 *   content/help-center/data-reference/tables/<schema>/<table>.mdx
 * from the schema export (data/schema/datasets-schema.csv), merged with
 * optional hand-written notes (data/table-notes/<schema>/<table>.md).
 *
 * Usage:
 *   node scripts/generate-table-pages.mjs           # use the committed CSV
 *   node scripts/generate-table-pages.mjs --fetch   # download the latest CSV from the Google Sheet first
 *
 * Never edit the generated pages by hand: edit the Google Sheet (column and
 * table descriptions) or the notes file (grain, caveats, examples), then rerun.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSV_PATH = path.join(ROOT, 'data/schema/datasets-schema.csv');
const NOTES_DIR = path.join(ROOT, 'data/table-notes');
const OUT_DIR = path.join(ROOT, 'content/help-center/data-reference/tables');
const URL_BASE = '/help-center/data-reference/tables';

const SHEET_ID = '1gYGqKQP9Z71nz1lOb4y0wJ15i27NvsUzdliIJeIx0HY';
const SHEET_GID = '175439716';
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit#gid=${SHEET_GID}`;
const SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${SHEET_GID}`;

const SCHEMA_LABELS = {
  ADVERTISING: 'Advertising',
  FINANCE: 'Finance',
  MARKET: 'Market',
  PRODUCT: 'Product',
  RAW_INVENTORY: 'Raw inventory',
  REFERENTIAL: 'Referential',
  REPORTS: 'Reports',
  SELLING_PARTNER: 'Selling Partner',
  SEO: 'SEO',
  USAGE: 'Usage',
};

const SCHEMA_INTROS = {
  ADVERTISING: 'Amazon and Walmart ad performance: accounts, campaigns, keywords, products, placements, and DSP.',
  FINANCE: 'Seller orders, fees, settlements, COGS, and profit.',
  MARKET: 'Category-level ranks and sales estimates.',
  PRODUCT: 'Tracked product data: catalog details, offers, badges, listing quality, competitors, and sales estimates.',
  RAW_INVENTORY: 'Raw FBA inventory snapshots, ledgers, and restock recommendations.',
  REFERENTIAL: 'Reference lists: marketplaces, accounts, tracked entities, tags, dates, and currency rates.',
  REPORTS: 'Curated, ready-to-use tables that already join several sources.',
  SELLING_PARTNER: 'Seller Central and Vendor Central reports: inventory, returns, fees, Brand Analytics, traffic, and Vendor data.',
  SEO: 'Keyword search volume and organic or sponsored ranks.',
  USAGE: 'Your Snowflake credit consumption and query history.',
};

const TECHNICAL_COLUMNS = new Set(['EXTRACT_TIME', 'UPDATED_AT', 'SYNC_TIME', 'LOADED_AT', 'INGESTED_AT', 'ROW_KEY']);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const kebab = (s) => s.toLowerCase().replace(/_+/g, '-').replace(/^-|-$/g, '');

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

// American spelling: reuse the list the content checker enforces.
const BRITISH = (() => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/check-content-rules.mjs'), 'utf8');
  const block = src.match(/const BRITISH_WORDS = \[([\s\S]*?)\n\];/);
  return block ? [...block[1].matchAll(/\['([a-z]+)', '([a-z]+)'\]/g)].map((m) => [m[1], m[2]]) : [];
})();

// Old docs.datahawk.co links: point them at the matching page on this site.
const CONTENT_PAGES = (() => {
  const map = new Map();
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) { if (!f.startsWith(OUT_DIR)) walk(f); }
      else if (e.name.endsWith('.mdx') && e.name !== 'index.mdx') {
        const slug = e.name.replace(/\.mdx$/, '');
        if (!map.has(slug)) map.set(slug, `/${path.relative(path.join(ROOT, 'content'), f).replace(/\.mdx$/, '').split(path.sep).join('/')}`);
      }
    }
  })(path.join(ROOT, 'content'));
  return map;
})();

function fixLegacyLinks(s) {
  return s
    .replace(/\[([^\]]+)\]\((https?:\/\/docs\.datahawk\.co[^)\s]*)\)/g, (_, text, url) => {
      const slug = url.replace(/[?#].*$/, '').replace(/\/$/, '').split('/').pop();
      const local = CONTENT_PAGES.get(slug);
      return local ? `[${text}](${local})` : text;
    })
    .replace(/https?:\/\/docs\.datahawk\.co[^\s)]*/g, (url) => {
      const slug = url.replace(/[?#].*$/, '').replace(/\/$/, '').split('/').pop();
      const local = CONTENT_PAGES.get(slug);
      return local ? `[this guide](${local})` : 'our documentation';
    });
}

function americanize(s) {
  for (const [gb, us] of BRITISH) {
    s = s.replace(new RegExp(`\\b${gb}\\b`, 'gi'), (m) => (m[0] === m[0].toUpperCase() ? us[0].toUpperCase() + us.slice(1) : us));
  }
  return s;
}

/** Normalize sheet text so it passes the repo's content rules. */
function clean(s) {
  return americanize(fixLegacyLinks(s || ''))
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/—/g, ', ')
    .replace(/–/g, '-')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]️?/gu, '')
    .replace(/\r/g, '')
    .trim();
}

/** Escape MDX-special characters outside inline code spans. */
function escapeMdx(s) {
  return s
    .split(/(`[^`\n]*`)/g)
    .map((part, i) => (i % 2 ? part : part.replace(/[{}]/g, (c) => `\\${c}`).replace(/</g, '&lt;')))
    .join('');
}

/** Markdown block for the page intro: headings become bold lines. */
function toIntro(md) {
  return escapeMdx(
    md
      .split('\n')
      .map((l) => l.replace(/^\s*#{1,6}\s+(.*)$/, '**$1**'))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n'),
  );
}

/** Single-line markdown for a table cell. */
function toCell(md) {
  return escapeMdx(
    md
      .replace(/^\s*#{1,6}\s+/gm, '')
      .replace(/\s*\n\s*/g, ' ')
      .replace(/\|/g, '\\|'),
  );
}

/** Plain text for frontmatter and summaries. */
function toPlain(md) {
  return md
    .replace(/^\s*#{1,6}\s+.*$/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstSentence(text, max = 150) {
  const m = text.match(/^(.+?[.!?])(\s|$)/);
  let s = (m ? m[1] : text).trim();
  if (s.length > max) s = `${s.slice(0, max - 3).replace(/\s+\S*$/, '')}...`;
  return s;
}

const yamlString = (s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

function readNotes(schema, table) {
  const file = path.join(NOTES_DIR, kebab(schema), `${kebab(table)}.md`);
  if (!fs.existsSync(file)) return { fm: { dashboards: [] }, use: '', body: '' };
  const raw = fs.readFileSync(file, 'utf8').replace(/\r/g, '');
  const fm = { dashboards: [] };
  let body = raw;
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (m) {
    body = raw.slice(m[0].length);
    for (const line of m[1].split('\n')) {
      const kv = line.match(/^([A-Za-z]+):\s*(.*)$/);
      if (!kv) continue;
      if (kv[1] === 'dashboard') fm.dashboards.push(kv[2].split('|').map((x) => x.trim()));
      else fm[kv[1]] = kv[2].trim();
    }
  }
  // "## Use this table" becomes a callout under "At a glance"; the rest goes after the columns.
  const sections = body.split(/^(?=## )/m);
  let use = '';
  const rest = [];
  for (const sec of sections) {
    if (/^## Use this table\s*\n/.test(sec)) use = sec.replace(/^## Use this table\s*\n/, '').trim();
    else rest.push(sec);
  }
  body = rest.join('');
  return { fm, use, body: body.trim() };
}

// ---------------------------------------------------------------------------
// Inferred defaults (overridable from the notes file)
// ---------------------------------------------------------------------------

const link = (title, href) => `[${title}](${href})`;

function sourceAndNeeds(schema, t) {
  const setup = '/help-center/data-setup';
  if (schema === 'ADVERTISING') {
    return t.startsWith('WMT_')
      ? ['Walmart Connect API', link('Walmart Connect account', `${setup}/connect-account`)]
      : ['Amazon Advertising API', link('Amazon Advertising account', `${setup}/ads-account`)];
  }
  if (t.startsWith('WMT_MARKETPLACE')) return ['Walmart Marketplace API', link('Walmart Marketplace account', `${setup}/marketplace-account`)];
  if (t.startsWith('FINANCE_COGS')) return ['Your COGS upload', link('COGS upload', `${setup}/cogs-amz-upload`)];
  if (schema === 'FINANCE' || schema === 'RAW_INVENTORY') return ['Amazon Selling Partner API', link('Seller Central account', `${setup}/seller-account`)];
  if (schema === 'SELLING_PARTNER') {
    if (t.startsWith('VENDOR_')) return ['Amazon Selling Partner API', link('Vendor Central account', `${setup}/vendor-account`)];
    if (t.startsWith('BA_')) return ['Amazon Brand Analytics (Selling Partner API)', `A connected ${link('Seller', `${setup}/seller-account`)} or ${link('Vendor', `${setup}/vendor-account`)} account`];
    return ['Amazon Selling Partner API', link('Seller Central account', `${setup}/seller-account`)];
  }
  if (schema === 'MARKET' || t.startsWith('REPORT_MARKET')) return ['DataHawk collection and modeling', link('Category tracking', `${setup}/categories-tracking`)];
  if (schema === 'SEO' || /^REPORT_(SEO|KEYWORD|PRODUCT_KEYWORD)/.test(t)) return ['DataHawk collection and modeling', link('Keyword tracking', `${setup}/keywords-tracking`)];
  if (t === 'REPORT_AMZN_SALES_AND_TRAFFIC') return ['Amazon Selling Partner API', link('Seller Central account', `${setup}/seller-account`)];
  if (schema === 'PRODUCT' || schema === 'REPORTS') return ['DataHawk collection and modeling', link('Product tracking', `${setup}/products-tracking`)];
  if (schema === 'USAGE') return ['Snowflake account usage', link('Snowflake access', '/help-center/connect-tools/snowflake')];
  return ['DataHawk', 'Nothing extra'];
}

function guideFor(schema, t) {
  const ref = (slug, title) => ({ title, href: `/help-center/data-reference/${slug}` });
  if (schema === 'ADVERTISING') return t.startsWith('WMT_') ? ref('wmt-advertising-data', 'Walmart Advertising Data') : ref('amazon-advertising-data', 'Amazon Advertising Data');
  if (t.startsWith('WMT_MARKETPLACE')) return null;
  if (schema === 'FINANCE') return ref('amz-seller-profit-data', 'Amazon Seller Profit Data');
  if (schema === 'MARKET' || /^PRODUCT_SALES_(ESTIMATES|RANK)/.test(t) || t.startsWith('REPORT_MARKET')) return ref('sales-estimates-data', 'Sales Estimates Data');
  if (t.startsWith('SELLER_INVENTORY_FBA_SUMMARIES')) return ref('fba-seller-inventory-fba-summaries', 'FBA Inventory Summaries');
  if (t.startsWith('SELLER_INVENTORY_FBA_PLANNING')) return ref('fba-seller-inventory-fba-planning', 'FBA Inventory Planning');
  if (t.startsWith('SELLER_INVENTORY_LEDGER_SUMMARY')) return ref('seller-inventory-ledger-summary', 'Inventory Ledger Summary');
  if (t.startsWith('SELLER_INVENTORY_ALL_LISTINGS')) return ref('fbm-seller-inventory-all-listings', 'FBM All Listings');
  if (t === 'SELLER_INVENTORY') return ref('fba-fbm-seller-inventory', 'FBA and FBM Seller Inventory');
  if (schema === 'RAW_INVENTORY' || t.startsWith('SELLER_INVENTORY')) return ref('amz-inventory-data', 'Amazon Inventory Data');
  if (t.startsWith('FBA_REMOVAL')) return ref('amz-removal-data', 'Amazon Removal Data');
  if (/^FBA_(RESPLENISHMENT|SNS)/.test(t)) return ref('amz-replenishment', 'Amazon Replenishment Data');
  if (/RETURNS/.test(t)) return ref('amz-returns-data', 'Amazon Returns Data');
  if (t.startsWith('BA_')) return ref('amz-brand-analytics-data', 'Amazon Brand Analytics Data');
  if (t === 'VENDOR_FORECASTING_SRC') return ref('amz-vendor-forecasting', 'Amazon Vendor Forecasting');
  if (/^VENDOR_.*_(MANUFACTURING|SOURCING)_SRC$/.test(t)) return { title: 'Manufacturing vs sourcing views', href: '/troubleshooting/data-discrepancies/manufacturing-vs-sourcing-views' };
  if (schema === 'SEO' || /^REPORT_(SEO|KEYWORD|PRODUCT_KEYWORD)/.test(t)) return ref('seo-keyword-data', 'SEO & Keyword Data');
  if (schema === 'REPORTS') return ref('amz-datahawk-reports', 'Amazon DataHawk Reports');
  if (schema === 'PRODUCT') return ref('product-data-reference', 'Product Data Reference');
  if (t === 'REFERENTIAL_CURRENCY_RATE') return ref('daily-exchange-rate-dataset', 'Daily Exchange Rate Dataset');
  if (schema === 'USAGE') return ref('snowflake-credit-monitoring', 'Snowflake Credit Monitoring');
  return null;
}

/** True when an internal /help-center or /troubleshooting link points to an existing page. */
function pageExists(href) {
  if (!href || !href.startsWith('/')) return true;
  const rel = href.split('#')[0].replace(/^\//, '');
  return fs.existsSync(path.join(ROOT, 'content', `${rel}.mdx`)) || fs.existsSync(path.join(ROOT, 'content', rel, 'index.mdx'));
}

function columnGroup(name, keyCols = []) {
  if (keyCols.includes(name)) return 'keys';
  if (name.startsWith('_') || TECHNICAL_COLUMNS.has(name) || /_SYNC_TIME$/.test(name)) return 'technical';
  if (/(_KEY|_ID|^ASIN|^PARENT_ASIN|^SKU|^FNSKU|^MSKU)$/.test(name) || /^(DATE|OBSERVATION_DATE|SNAPSHOT_DATE|REPORTING_DATE|MARKETPLACE|ASIN|SKU)/.test(name) || /_DATE$|^DATE_/.test(name)) return 'keys';
  return 'fields';
}

// ---------------------------------------------------------------------------
// Load
// ---------------------------------------------------------------------------

async function main() {
  if (process.argv.includes('--fetch')) {
    const res = await fetch(SHEET_CSV_URL);
    if (!res.ok) throw new Error(`Could not download the sheet (${res.status}). Is it shared as "Anyone with the link"?`);
    const text = await res.text();
    if (!text.startsWith('SCHEMA,')) throw new Error('Downloaded file is not the expected CSV (first column should be SCHEMA).');
    fs.mkdirSync(path.dirname(CSV_PATH), { recursive: true });
    fs.writeFileSync(CSV_PATH, text);
    console.log(`Downloaded latest schema to ${path.relative(ROOT, CSV_PATH)}`);
  }

  const [header, ...rows] = parseCsv(fs.readFileSync(CSV_PATH, 'utf8'));
  const idx = (name) => header.findIndex((h) => h.trim().toUpperCase() === name);
  const C = { schema: idx('SCHEMA'), table: idx('TABLE'), column: idx('COLUMN'), tdesc: idx('TABLE DESCRIPTION'), cdesc: idx('COLUMN DESCRIPTION'), maturity: idx('MATURITY') };
  if (Object.values(C).some((i) => i < 0)) throw new Error(`Unexpected CSV header: ${header.join(', ')}`);

  /** @type {Map<string, {schema:string, table:string, description:string, maturity:string, columns: Map<string,string>}>} */
  const tables = new Map();
  for (const r of rows) {
    const schema = (r[C.schema] || '').trim();
    const table = (r[C.table] || '').trim();
    const column = (r[C.column] || '').trim();
    if (!schema || !table || !column) continue;
    const key = `${schema}.${table}`;
    if (!tables.has(key)) tables.set(key, { schema, table, description: '', maturity: '', columns: new Map() });
    const t = tables.get(key);
    const tdesc = clean(r[C.tdesc]);
    if (tdesc.length > t.description.length) t.description = tdesc;
    const maturity = (r[C.maturity] || '').trim().toLowerCase();
    if (maturity) t.maturity = maturity;
    const cdesc = clean(r[C.cdesc]);
    if (!t.columns.has(column) || (!t.columns.get(column) && cdesc)) t.columns.set(column, cdesc);
  }

  const urlOf = (schema, table) => `${URL_BASE}/${kebab(schema)}/${kebab(table)}`;
  const tableLink = (full) => {
    const [s, t] = full.split('.');
    return tables.has(full) ? `[\`${t}\`](${urlOf(s, t)})` : `\`${full}\``;
  };

  // -------------------------------------------------------------------------
  // Write pages
  // -------------------------------------------------------------------------

  // Overwrite in place, then remove only pages for tables that no longer exist.
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const written = new Set();
  const write = (file, content) => {
    written.add(path.resolve(file));
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) fs.writeFileSync(file, content);
  };

  const bySchema = new Map();
  for (const t of tables.values()) {
    if (!bySchema.has(t.schema)) bySchema.set(t.schema, []);
    bySchema.get(t.schema).push(t);
  }
  const schemas = [...bySchema.keys()].sort();
  for (const s of schemas) bySchema.get(s).sort((a, b) => a.table.localeCompare(b.table));

  const report = { noTableDesc: [], noGrain: 0, missingCols: 0, totalCols: 0 };

  for (const schema of schemas) {
    const list = bySchema.get(schema);
    const dir = path.join(OUT_DIR, kebab(schema));
    fs.mkdirSync(dir, { recursive: true });
    write(
      path.join(dir, 'meta.json'),
      `${JSON.stringify({ title: SCHEMA_LABELS[schema] || schema, pages: list.map((t) => kebab(t.table)) }, null, 2)}\n`,
    );

    for (const t of list) {
      const notes = readNotes(schema, t.table);
      const full = `${schema}.${t.table}`;
      const plain = toPlain(t.description);
      const summary = notes.fm.summary || (plain ? firstSentence(plain) : `Columns and definitions for the ${t.table} table.`);
      const status = notes.fm.status || t.maturity || 'live';
      const [source, needs] = sourceAndNeeds(schema, t.table);
      const keyCols = (notes.fm.uniqueKey || '').split(',').map((x) => x.trim()).filter(Boolean);
      const guide = notes.fm.guide ? { title: notes.fm.guideTitle || 'Dataset guide', href: notes.fm.guide } : guideFor(schema, t.table);

      if (!t.description) report.noTableDesc.push(full);
      if (!notes.fm.grain) report.noGrain++;

      const out = [];
      out.push('---');
      out.push(`title: ${t.table}`);
      // The repo's checker flags a description that repeats the intro verbatim.
      const introFirst = toPlain(t.description.split(/\n\s*\n/)[0] || '');
      const desc = introFirst === summary ? `${SCHEMA_LABELS[schema] || schema} table. ${summary}` : summary;
      out.push(`description: ${yamlString(desc.length > 160 ? `${desc.slice(0, 157).replace(/\s+\S*$/, '')}...` : desc)}`);
      out.push('---');
      out.push('');
      out.push('{/* GENERATED by scripts/generate-table-pages.mjs. Do not edit: change the Google Sheet or data/table-notes/, then rerun the script. */}');
      out.push('');
      out.push(t.description ? toIntro(t.description) : `This table is part of the \`${schema}\` schema. Its description hasn't been written yet: the columns below are the best guide for now.`);
      out.push('');

      if (status === 'deprecated') {
        const repl = notes.fm.replacedBy ? ` Use ${tableLink(notes.fm.replacedBy)} instead.` : '';
        out.push('<Callout type="warn">');
        out.push(`  **Deprecated.** Don't build new queries or dashboards on this table.${repl}`);
        out.push('</Callout>');
        out.push('');
      } else if (status === 'experimental') {
        out.push('<Callout type="warn">');
        out.push('  **Experimental.** Columns and values may still change. Avoid it in production dashboards for now.');
        out.push('</Callout>');
        out.push('');
      }

      out.push('## At a glance');
      out.push('');
      out.push('| | |');
      out.push('|---|---|');
      out.push(`| **Full name** | \`${full}\` |`);
      out.push(`| **One row is** | ${notes.fm.grain ? escapeMdx(notes.fm.grain) : '*Not documented yet*'} |`);
      if (keyCols.length) out.push(`| **Unique key** | ${keyCols.map((k) => `\`${k}\``).join(', ')} |`);
      out.push(`| **Status** | ${status[0].toUpperCase()}${status.slice(1)} |`);
      out.push(`| **Source** | ${escapeMdx(notes.fm.source || source)} |`);
      out.push(`| **Requires** | ${notes.fm.needs ? escapeMdx(notes.fm.needs) : needs} |`);
      out.push(`| **Refresh** | ${notes.fm.refresh ? escapeMdx(notes.fm.refresh) : 'See [Source Systems & Freshness](/help-center/data-reference/source-systems-freshness)'} |`);
      if (notes.fm.history) out.push(`| **History** | ${escapeMdx(notes.fm.history)} |`);
      out.push(`| **Columns** | ${t.columns.size} |`);
      out.push('');

      if (notes.use) {
        out.push('<Callout type="info">');
        out.push(notes.use.split('\n').map((l) => (l ? `  ${l}` : '')).join('\n'));
        out.push('</Callout>');
        out.push('');
      }

      const groups = { keys: [], fields: [], technical: [] };
      for (const [name, desc] of t.columns) {
        groups[columnGroup(name, keyCols)].push([name, desc]);
        report.totalCols++;
        if (!desc) report.missingCols++;
      }
      const renderGroup = (title, items) => {
        if (!items.length) return;
        out.push(`### ${title}`);
        out.push('');
        out.push('| Column | Description |');
        out.push('|---|---|');
        for (const [name, desc] of items) {
          const key = keyCols.includes(name) ? ' (key)' : '';
          out.push(`| \`${name}\`${key} | ${desc ? toCell(desc) : '*No description yet.*'} |`);
        }
        out.push('');
      };
      out.push('## Columns');
      out.push('');
      renderGroup('Keys and dates', groups.keys);
      renderGroup(groups.keys.length ? 'Fields' : 'All fields', groups.fields);
      renderGroup('Technical fields', groups.technical);

      if (notes.body) {
        out.push(notes.body);
        out.push('');
      }

      // Related
      const cards = [];
      if (guide && pageExists(guide.href)) cards.push({ title: guide.title, href: guide.href, description: 'When to use this table and how it fits with the others.' });
      for (const [title, href, description] of notes.fm.dashboards) cards.push({ title, href, description: description || 'Power BI dashboard built on this table.' });
      const prefix = t.table.split('_').slice(0, 2).join('_');
      const family = list.filter((o) => o !== t && o.table.startsWith(prefix)).slice(0, 8);

      if (cards.length || family.length) {
        out.push('## Related');
        out.push('');
        if (cards.length) {
          out.push('<div className="card-grid">');
          for (const c of cards) {
            out.push('  <Card');
            out.push(`    title=${JSON.stringify(c.title)}`);
            out.push(`    href=${JSON.stringify(c.href)}`);
            out.push(`    description=${JSON.stringify(c.description)}`);
            out.push('  />');
          }
          out.push('</div>');
          out.push('');
        }
        if (family.length) {
          out.push(`**Same family:** ${family.map((o) => `[\`${o.table}\`](${urlOf(schema, o.table)})`).join(' · ')}`);
          out.push('');
        }
      }

      out.push(`Column definitions come from the [schema reference](${SHEET_URL}). Spot an error? [Tell us](mailto:support@datahawk.co).`);
      out.push('');

      write(path.join(dir, `${kebab(t.table)}.mdx`), out.join('\n'));
    }
  }

  // -------------------------------------------------------------------------
  // Catalog index + meta
  // -------------------------------------------------------------------------

  write(
    path.join(OUT_DIR, 'meta.json'),
    `${JSON.stringify({ title: 'Table catalog', pages: ['index', ...schemas.map(kebab)] }, null, 2)}\n`,
  );

  const idxOut = [
    '---',
    'title: Introduction',
    `description: ${yamlString(`Every DataHawk table on one page, grouped by schema, with a link to its columns and definitions.`)}`,
    'full: true',
    '---',
    '',
    '{/* GENERATED by scripts/generate-table-pages.mjs. Do not edit by hand. */}',
    '',
    `The catalog lists all ${tables.size} tables you can query in <Term>Snowflake</Term> or <Term>BigQuery</Term>. Each table page shows what one row represents, where the data comes from, and every column with its definition. Not sure which table you need? Start with the guide for your topic in the sidebar, then come back here for column details.`,
    '',
    '<Callout type="info">',
    "  Use your browser's search (`Ctrl + F` or `⌘ + F`) on this page to find a table by name, or the site search to find a column.",
    '</Callout>',
    '',
  ];
  for (const schema of schemas) {
    idxOut.push(`## ${SCHEMA_LABELS[schema] || schema}`);
    idxOut.push('');
    idxOut.push(`${SCHEMA_INTROS[schema] || ''} Schema: \`${schema}\`.`);
    idxOut.push('');
    idxOut.push('| Table | What it holds | Status |');
    idxOut.push('|---|---|---|');
    for (const t of bySchema.get(schema)) {
      const plain = toPlain(t.description);
      const status = t.maturity ? t.maturity[0].toUpperCase() + t.maturity.slice(1) : 'Live';
      idxOut.push(`| [\`${t.table}\`](${urlOf(schema, t.table)}) | ${plain ? toCell(firstSentence(plain, 140)) : '*No description yet.*'} | ${status} |`);
    }
    idxOut.push('');
  }
  write(path.join(OUT_DIR, 'index.mdx'), idxOut.join('\n'));

  const stale = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (!written.has(path.resolve(f))) stale.push(f);
    }
  })(OUT_DIR);
  for (const f of stale) {
    try { fs.unlinkSync(f); console.log(`Removed stale page ${path.relative(ROOT, f)}`); }
    catch { console.warn(`Could not remove stale page ${path.relative(ROOT, f)}: delete it by hand.`); }
  }

  // -------------------------------------------------------------------------
  // Coverage report (for maintainers, not published)
  // -------------------------------------------------------------------------

  console.log(`Generated ${tables.size} table pages in ${schemas.length} schemas.`);
  console.log(`Columns without a description: ${report.missingCols} of ${report.totalCols}.`);
  console.log(`Tables without a description: ${report.noTableDesc.length}.`);
  console.log(`Tables without a documented grain (add "grain:" in data/table-notes/): ${report.noGrain}.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
