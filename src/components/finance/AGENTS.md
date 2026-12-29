# Finance pages
- Budget, Faktisk, Difference, Prognose and Likviditet render through `FinanceHeader`, `KpiCards` and `MonthTable` and load data with `useFinanceData`, with the year in the `aar` search param, so the pages stay alike and on the same year.
- All figures come from `src/lib/finance-view.ts` (built on budget-math); actuals are bank transactions with capital excluded, so deposits never count as profit.
- A forecast month counts as actual only once a bank posting exists after its last day, so a half-imported month never looks better than budget.
- Difference shows the closed months plus the indeværende month (`difference()` takes `now` and returns `through`, `shownThrough` and `currentMonth`); the open month is marked in `MonthTable` via `openMonth` and compared against the full month's budget.
- Likviditet uses one running balance (`liquidityYears`) for the chart and the year table, starting at the October 2026 takeover.
- Categories come only from `src/lib/finance-categories.ts` (keys, labels, order, which kinds may use them, legacy aliases): Budget, Kontoudtog, Faktisk, Prognose, server validation and the MCP budget tools all read it, so a budget line and a bank posting always meet on one row; planned loan payments land in its `LOAN_CATEGORY`.
- Subcategories live in `public.finance_subcategories` (managed on `/underkategorier`, loaded via `useFinanceData`), attach optionally via `subcategory_id` to budget lines, loans, bank postings and bank rules, and expand under their parent category row in `MonthTable`.
- Budget lists its lines folded under those categories (`LinesTable` groups by `categoryKey`), so Budget reads row for row like Faktisk and Prognose.
