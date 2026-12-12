# Finance pages
- Budget, Faktisk, Prognose and Likviditet render through `FinanceHeader`, `KpiCards` and `MonthTable` and load data with `useFinanceData`, with the year in the `aar` search param, so the pages stay alike and on the same year.
- All figures come from `src/lib/finance-view.ts` (built on budget-math); actuals are bank transactions with capital excluded, so deposits never count as profit.
- A forecast month counts as actual only once a bank posting exists after its last day, so a half-imported month never looks better than budget.
- Likviditet uses one running balance (`liquidityYears`) for the chart and the year table, starting at the October 2026 takeover.
