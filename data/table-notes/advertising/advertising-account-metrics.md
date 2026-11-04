---
grain: 1 ad account × 1 marketplace × 1 ad type × 1 day
uniqueKey: ACCOUNT_KEY, MARKETPLACE_KEY, SPONSORED_TYPE, DATE_DAY
refresh: Daily. The last 24 to 48 hours can still change while Amazon finishes processing.
history: Up to 60 days before you connect your account, then daily
dashboard: Advertising Dashboard | /help-center/dashboard-templates/power-bi/advertising-dashboard | The Account Overview and Account History pages use this table.
---

## Use this table

**Use this table** for account-level trends, monthly spend reports, and comparing ad types.

**Use another table** when you need campaign detail ([`ADVERTISING_CAMPAIGN_METRICS`](/help-center/data-reference/tables/advertising/advertising-campaign-metrics)) or product detail ([`ADVERTISING_PRODUCT_METRICS`](/help-center/data-reference/tables/advertising/advertising-product-metrics)).

## Watch out

- **Attribution window.** `SALES`, `ORDERS`, and `UNITS_SOLD` count purchases within 7 days of a click for Sponsored Products and 14 days for other ad types, the same way the Amazon Ads console counts them.
- **`SALES` here isn't total sales.** It only covers ad-driven sales. For all sales, use the [Finance tables](/help-center/data-reference/amz-seller-profit-data).
- **No ACoS or ROAS column.** Calculate them from `COSTS` and `SALES`. Sum both first, then divide.
- **Currency.** Amounts are in the marketplace's local currency. Convert before you add marketplaces together. See [Convert currencies](/help-center/data-reference/convert-currencies).

## Example query

Spend, ad sales, and ACoS per ad type for last month:

```sql
SELECT
  SPONSORED_TYPE,
  SUM(COSTS)                          AS spend,
  SUM(SALES)                          AS ad_sales,
  SUM(COSTS) / NULLIF(SUM(SALES), 0)  AS acos
FROM ADVERTISING.ADVERTISING_ACCOUNT_METRICS
WHERE MARKETPLACE_KEY = 'Amazon-US'
  AND DATE_DAY >= DATE_TRUNC('month', DATEADD(month, -1, CURRENT_DATE))
  AND DATE_DAY <  DATE_TRUNC('month', CURRENT_DATE)
GROUP BY SPONSORED_TYPE
ORDER BY spend DESC;
```
