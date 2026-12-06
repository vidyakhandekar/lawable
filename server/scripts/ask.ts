// npm run ask -- "my employer has not paid my salary for two months" --area worker
// Runs the same pipeline as POST /chat/answer, from the terminal, and prints
// the full JSON response.
//
// Cost per run: 1 embedding request + 1 text-model request (2 if the citation
// check asks for a rewrite). Text-model free tier: 500 requests/day.
// Use test questions only, never real personal details (decision 0015).

import { parseArgs } from "node:util";
import { AreaSchema, AskRequestSchema } from "@lawable/shared";

import { answerQuestion } from "../src/answer";

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: { area: { type: "string" } },
});

const area = AreaSchema.safeParse(options.area);
const request = AskRequestSchema.safeParse({ question: positionals.join(" "), area: options.area });
if (!area.success || !request.success) {
  console.error('Usage: npm run ask -- "your problem in plain words" --area worker');
  console.error(`  --area is one of: ${AreaSchema.options.join(", ")}`);
  if (area.success && !request.success) console.error(`  ${request.error.issues[0]?.message}`);
  process.exit(1);
}

const response = await answerQuestion(request.data);
console.log(JSON.stringify(response, null, 2));
