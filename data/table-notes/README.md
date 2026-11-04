# Table notes

Hand-written additions to the generated table pages in
`content/help-center/data-reference/tables/`. One file per table:
`data/table-notes/<schema>/<table>.md`, both in lowercase kebab-case
(for example `advertising/advertising-account-metrics.md`).

Everything is optional. A table with no notes file still gets a page.

## Frontmatter (all keys optional)

| Key | Shows as | Example |
|---|---|---|
| `summary` | Search snippet (replaces the first sentence of the sheet description) | `Daily ad totals per account.` |
| `grain` | "One row is" | `1 SKU × 1 marketplace × 1 day` |
| `uniqueKey` | "Unique key", and marks those columns "(key)" | `ACCOUNT_KEY, DATE_DAY` |
| `status` | Overrides the sheet's Maturity (`live`, `deprecated`, `experimental`) | `deprecated` |
| `replacedBy` | Link in the deprecation callout | `ADVERTISING.WMT_AD_ITEM` |
| `source` / `needs` | Overrides the inferred source and required account | `Amazon Advertising API` |
| `refresh` / `history` | Refresh and history rows | `Daily` |
| `guide` / `guideTitle` | Overrides the inferred dataset guide card | `/help-center/data-reference/amz-inventory-data` |
| `dashboard` | One card per line: `Title \| /href \| description` | see advertising example |

## Body

- `## Use this table` renders as a callout right under "At a glance".
- Any other `## ...` section (for example `## Watch out`, `## Example query`)
  renders after the column list.

Then run `npm run docs:tables` and review the diff.

Column and table descriptions are NOT edited here: fix them in the
Google Sheet so the MCP and the docs stay in sync.
