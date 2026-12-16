import { createMDX } from 'fumadocs-mdx/next';
import { notionRedirects } from './lib/notion-redirects.mjs';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  productionBrowserSourceMaps: Boolean(process.env.POSTHOG_CLI_API_KEY),
  async redirects() {
    const internalRedirects = [
      { source: '/help-center/connect-tools/snowflake-keypair-migration', destination: '/troubleshooting/connection-failures/snowflake-password-to-key-pair', permanent: true },
      { source: '/help-center/connect-tools/snowflake-password-to-key-pair', destination: '/troubleshooting/connection-failures/snowflake-password-to-key-pair', permanent: true },
      { source: '/welcome/pricing', destination: '/welcome/enterprise-pricing', permanent: true },
      { source: '/upgrade', destination: '/welcome/upgrade', permanent: true },
      { source: '/help-center/tips-advanced-use', destination: '/help-center/build-something-new', permanent: true },
      { source: '/help-center/tips-advanced-use/build-something-new', destination: '/help-center/build-something-new', permanent: true },
      { source: '/help-center/tips-advanced-use/alerts-automation', destination: '/help-center/modules/alerts/agentic-alerts/power-bi', permanent: true },
      { source: '/help-center/modules/alerts/create', destination: '/help-center/modules/alerts/daily-alerts/create', permanent: true },
      { source: '/help-center/modules/alerts/manage-alerts', destination: '/help-center/modules/alerts/daily-alerts/manage-alerts', permanent: true },
      { source: '/help-center/modules/alerts/recipient-groups', destination: '/help-center/modules/alerts/daily-alerts/recipient-groups', permanent: true },
      { source: '/help-center/modules/alerts/triggers', destination: '/help-center/modules/alerts/daily-alerts/triggers', permanent: true },
      { source: '/help-center/modules/alerts/custom-triggers', destination: '/help-center/modules/alerts/daily-alerts/custom-triggers', permanent: true },
      { source: '/help-center/modules/alerts/faq-troubleshooting', destination: '/help-center/modules/alerts/daily-alerts/faq-troubleshooting', permanent: true },
      { source: '/troubleshooting/i-cannot-see-data-in-manufacturing-views,-but-i-see-it-in-sourcing', destination: '/troubleshooting/data-discrepancies/manufacturing-vs-sourcing-views', permanent: true },
      { source: '/troubleshooting/data-discrepancies/i-cannot-see-data-in-manufacturing-views,-but-i-see-it-in-sourcing', destination: '/troubleshooting/data-discrepancies/manufacturing-vs-sourcing-views', permanent: true },
      { source: '/troubleshooting/i-don%27t-see-data-after-connecting-my-dsp-account', destination: '/troubleshooting/connection-failures/no-data-after-dsp-connect', permanent: true },
      { source: '/troubleshooting/connection-failures/i-don%27t-see-data-after-connecting-my-dsp-account', destination: '/troubleshooting/connection-failures/no-data-after-dsp-connect', permanent: true },
      { source: '/troubleshooting/i-don%27t-see-traffic-data-for-my-asin', destination: '/troubleshooting/data-not-refreshing/no-traffic-data-for-asin', permanent: true },
      { source: '/troubleshooting/data-not-refreshing/i-don%27t-see-traffic-data-for-my-asin', destination: '/troubleshooting/data-not-refreshing/no-traffic-data-for-asin', permanent: true },
      { source: '/troubleshooting/ads-data-appearing-under-the-wrong-account-type', destination: '/troubleshooting/data-discrepancies/ads-data-appearing-under-the-wrong-account-type', permanent: true },
      { source: '/troubleshooting/i-want-to-restrict-datahawk-access-to-specific-dsp-profiles', destination: '/troubleshooting/access-permissions/i-want-to-restrict-datahawk-access-to-specific-dsp-profiles', permanent: true },
      { source: '/troubleshooting/accessing-our-snowflake-database-from-behind-a-firewall', destination: '/troubleshooting/connection-failures/accessing-our-snowflake-database-from-behind-a-firewall', permanent: true },
      { source: '/troubleshooting/my-advertising-data-is-not-populating', destination: '/troubleshooting/data-not-refreshing/my-advertising-data-is-not-populating', permanent: true },
      { source: '/help-center/powerbi-dashboards', destination: '/help-center/dashboard-templates/power-bi', permanent: true },
      { source: '/help-center/powerbi-dashboards/:path*', destination: '/help-center/dashboard-templates/power-bi/:path*', permanent: true },
      { source: '/help-center/looker-studio', destination: '/help-center/dashboard-templates/looker-studio', permanent: true },
      { source: '/help-center/looker-studio/:path*', destination: '/help-center/dashboard-templates/looker-studio/:path*', permanent: true },
      { source: '/help-center/knowledge-hub', destination: '/help-center/data-metrics-guides', permanent: true },
      { source: '/help-center/knowledge-hub/glossary', destination: '/help-center/glossary', permanent: true },
      { source: '/help-center/knowledge-hub/data-fundamentals', destination: '/help-center/data-metrics-guides', permanent: true },
      { source: '/help-center/knowledge-hub/metrics-methodology', destination: '/help-center/data-metrics-guides', permanent: true },
      { source: '/help-center/knowledge-hub/dataset-reference', destination: '/help-center/data-reference', permanent: true },
      { source: '/help-center/knowledge-hub/daily-exchange-rate-dataset', destination: '/help-center/data-reference/daily-exchange-rate-dataset', permanent: true },
      { source: '/help-center/knowledge-hub/datasets-models-2', destination: '/help-center/data-reference', permanent: true },
      { source: '/help-center/knowledge-hub/datasets-models', destination: '/help-center/data-reference/find-tables-and-columns', permanent: true },
      { source: '/help-center/knowledge-hub/amz-ads-models', destination: '/help-center/data-reference/amazon-advertising-data', permanent: true },
      { source: '/help-center/knowledge-hub/amz-brand-analytics-data', destination: '/help-center/data-reference/amz-brand-analytics-data', permanent: true },
      { source: '/help-center/knowledge-hub/amz-datahawk-reports', destination: '/help-center/data-reference/amz-datahawk-reports', permanent: true },
      { source: '/help-center/knowledge-hub/amz-inventory-data', destination: '/help-center/data-reference/amz-inventory-data', permanent: true },
      { source: '/help-center/knowledge-hub/amz-removal-data', destination: '/help-center/data-reference/amz-removal-data', permanent: true },
      { source: '/help-center/knowledge-hub/amz-replenishment', destination: '/help-center/data-metrics-guides/inventory/subscribe-save-performance-forecast', permanent: true },
      { source: '/help-center/knowledge-hub/amz-returns-data', destination: '/help-center/data-reference/amz-returns-data', permanent: true },
      { source: '/help-center/knowledge-hub/amz-seller-profit-data', destination: '/help-center/data-reference/amz-seller-profit-data', permanent: true },
      { source: '/help-center/knowledge-hub/wmt-advertising-data', destination: '/help-center/data-reference/wmt-advertising-data', permanent: true },
      { source: '/help-center/knowledge-hub/convert-currencies', destination: '/help-center/data-reference/convert-currencies', permanent: true },
      { source: '/help-center/knowledge-hub/data-fundamentals/:path*', destination: '/help-center/data-metrics-guides/:path*', permanent: true },
      { source: '/help-center/knowledge-hub/metrics-methodology/:path*', destination: '/help-center/data-metrics-guides/:path*', permanent: true },
      { source: '/help-center/knowledge-hub/dataset-reference/:path*', destination: '/help-center/data-reference/:path*', permanent: true },
      { source: '/help-center/knowledge-hub/keyword-search-volume', destination: '/help-center/data-metrics-guides/search/keyword-research', permanent: true },
      { source: '/help-center/knowledge-hub/:path*', destination: '/help-center/data-metrics-guides/:path*', permanent: true },
      { source: '/help-center/data-metrics-guides/how-datahawk-sources-data', destination: '/help-center/data-metrics-guides/foundation/how-datahawk-sources-data', permanent: true },
      { source: '/help-center/data-metrics-guides/key-concepts', destination: '/help-center/data-metrics-guides/foundation/key-concepts', permanent: true },
      { source: '/help-center/data-metrics-guides/keyword-research', destination: '/help-center/data-metrics-guides/search/keyword-research', permanent: true },
      { source: '/help-center/data-metrics-guides/brand-analytics-sqp', destination: '/help-center/data-metrics-guides/search/brand-analytics-sqp', permanent: true },
      { source: '/help-center/data-metrics-guides/listing-quality-analysis', destination: '/help-center/data-metrics-guides/content/listing-quality-analysis', permanent: true },
      { source: '/help-center/data-metrics-guides/amz-product-pricing-offers-intelligence', destination: '/help-center/data-metrics-guides/content/amz-product-pricing-offers-intelligence', permanent: true },
      { source: '/help-center/data-metrics-guides/amz-sales-estimates', destination: '/help-center/data-metrics-guides/competition/amz-sales-estimates', permanent: true },
      { source: '/help-center/data-metrics-guides/auto-competitors-detection', destination: '/help-center/data-metrics-guides/competition/auto-competitors-detection', permanent: true },
      { source: '/help-center/data-metrics-guides/advertising-performance', destination: '/help-center/data-metrics-guides/advertising/advertising-performance', permanent: true },
      { source: '/help-center/data-metrics-guides/walmart-advertising', destination: '/help-center/data-metrics-guides/advertising/walmart-advertising', permanent: true },
      { source: '/help-center/data-metrics-guides/profitability-analysis', destination: '/help-center/data-metrics-guides/finance/profitability-analysis', permanent: true },
      { source: '/help-center/data-metrics-guides/understanding-amazon-returns', destination: '/help-center/data-metrics-guides/finance/understanding-amazon-returns', permanent: true },
      { source: '/help-center/data-metrics-guides/inventory-and-replenishment', destination: '/help-center/data-metrics-guides/inventory/inventory-and-replenishment', permanent: true },
      { source: '/help-center/data-metrics-guides/subscribe-save-performance-forecast', destination: '/help-center/data-metrics-guides/inventory/subscribe-save-performance-forecast', permanent: true },
      { source: '/help-center/data-metrics-guides/profit-and-loss', destination: '/help-center/data-metrics-guides/finance/profitability-analysis', permanent: true },
      { source: '/help-center/data-metrics-guides/amz-seller-profit-read-reports', destination: '/help-center/data-metrics-guides/finance/profitability-analysis', permanent: true },
      { source: '/help-center/data-metrics-guides/amz-vendor-account-sourcing-manufacturing', destination: '/help-center/data-metrics-guides/foundation/key-concepts#amazon-vendor-views-sourcing-vs-manufacturing', permanent: true },
      { source: '/help-center/data-metrics-guides/keyword-search-volume', destination: '/help-center/data-metrics-guides/search/keyword-research', permanent: true },
      { source: '/help-center/modules/insights', destination: '/changelog/2026-06-30-insights-module-retired', permanent: true },
      { source: '/help-center/modules/datahawkmcp/ready-prompts', destination: '/help-center/modules/datahawkmcp/use-cases', permanent: true },
      { source: '/help-center/modules/datahawkmcp/going-further', destination: '/help-center/modules/datahawkmcp/write-prompts', permanent: true },
      { source: '/help-center/modules/datahawkmcp/amazon-reports', destination: '/help-center/modules/datahawkmcp/available-data#find-your-amazon-report', permanent: true },
      { source: '/help-center/modules/insights/:path*', destination: '/changelog/2026-06-30-insights-module-retired', permanent: true },
      // Incident entry renamed so the filename date matches its `date` frontmatter (resolution date).
      { source: '/incidents/2026-08-19-best-seller-rank-estimates-gap', destination: '/incidents/2026-08-24-best-seller-rank-estimates-gap', permanent: true },
    ];

    const notionRedirectEntries = notionRedirects.map(({ from, to }) => ({
      source: from,
      destination: to,
      permanent: true,
    }));

    return [...internalRedirects, ...notionRedirectEntries];
  },
};

export default withMDX(config);
