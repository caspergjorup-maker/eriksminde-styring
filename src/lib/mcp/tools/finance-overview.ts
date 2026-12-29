import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { FINANCE_VIEWS, financeReport } from "@/lib/finance-report";
import { pickYear } from "@/lib/finance-view";
import { loadFinanceData } from "./finance-shared";

export default defineTool({
  name: "finance_overview",
  title: "Økonomioverblik",
  description:
    "Hent årets økonomital præcis som appens sider viser dem: budget (pr. kategori og måned, låneydelser under finansiering-laan), faktisk (kategoriserede bankposteringer mod årets budget, kapitalposter for sig), difference (faktisk mod budget for lukkede måneder plus indeværende, positiv = bedre end budget), prognose (faktiske tal for lukkede måneder, budget for resten) og likviditet (løbende saldo fra det gemte startbeløb, alle budgetår). Indeholder også seneste saldo fra kontoudtoget og antal ukategoriserede posteringer, som ikke tæller med i tallene. Udgifter er positive tal. Enkelte posteringer læses med read_farm_data på bank_transactions.",
  inputSchema: {
    year: z.number().int().min(1900).max(3000).optional().describe("Budgetår; standard er indeværende år, ellers det første budgetår."),
    views: z
      .array(z.enum(FINANCE_VIEWS))
      .min(1)
      .optional()
      .describe("Hvilke oversigter der returneres; standard er alle fem."),
    include_subcategories: z
      .boolean()
      .optional()
      .describe("Tag underkategorier med under hver kategori; standard er sand."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ year, views, include_subcategories }, ctx) => {
    const data = await loadFinanceData(ctx);
    const years = data.budgets.map((b) => b.year);
    if (!years.length) throw new ToolError("Der findes ingen budgetår, eller du har ikke adgang til økonomitallene.");
    if (year !== undefined && !years.includes(year))
      throw new ToolError(`Der findes intet budget for ${year}. Budgetår: ${[...years].sort((a, b) => a - b).join(", ")}.`);
    const now = new Date();
    const picked = pickYear(years, year, now.getUTCFullYear());
    if (picked === null) throw new ToolError("Der findes ingen budgetår.");
    const report = financeReport({
      ...data,
      year: picked,
      now,
      ...(views ? { views } : {}),
      ...(include_subcategories === undefined ? {} : { includeSubcategories: include_subcategories }),
    });
    // Kompakt JSON: tolv tal pr. række fylder ellers en linje hver.
    return { content: [{ type: "text" as const, text: JSON.stringify(report) }] };
  },
});
