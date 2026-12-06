// The whole answering pipeline for POST /chat/answer (demo slice, decision 0015):
//
//   question ─► retrieve (embed + vector search + relevance gate)
//            ─► nothing relevant? → out-of-scope reply
//            ─► generate (text model, JSON, cites chunk IDs)
//            ─► citation check → retry once with a stricter prompt → strip
//            ─► no valid law left? → out-of-scope reply
//            ─► assemble (act/section/link from our database)
//
// AI calls per question: 1 embedding + 1 text call, or 2 text calls when the
// first draft fails the citation check.
//
// Privacy: nothing here logs the question text; it may hold personal details.

import type { AskRequest, AskResponse, OutOfScope } from "@lawable/shared";

import { getClients, type Clients } from "../clients";
import { ModelOutputError } from "../llm/gemini";
import { assembleAnswer } from "./assemble";
import { describeProblem, findCitationProblems, stripBadCitations } from "./citations";
import { generateAnswer, type ModelAnswer } from "./generate";
import { retrieve } from "./retrieve";

// Shown when we found no law that fits. It deliberately names no law, act or
// helpline: anything we named here would be unchecked.
export const OUT_OF_SCOPE: OutOfScope = {
  kind: "out_of_scope",
  message:
    "Sorry, I couldn't find anything in the laws I currently cover that clearly fits your problem. " +
    "Lawable covers only a few laws so far. You could try describing your problem in other words, " +
    "check that you picked the right area, or speak to a lawyer.",
};

export async function answerQuestion(req: AskRequest, clients: Clients = getClients()): Promise<AskResponse> {
  const chunks = await retrieve(clients, req.question, req.area);
  if (chunks.length === 0) {
    log("out_of_scope: no chunk passed the relevance gate");
    return OUT_OF_SCOPE;
  }
  log(`retrieved ${chunks.length} chunk(s), best similarity ${chunks[0]!.similarity.toFixed(3)}`);

  // First draft. If the model's reply isn't valid JSON in our shape, we treat
  // it like a failed check and go straight to the stricter retry.
  let draft: ModelAnswer | undefined;
  let problems: string[] = [];
  try {
    draft = await generateAnswer(clients.ai, req.question, chunks);
    problems = findCitationProblems(draft, chunks).map(describeProblem);
  } catch (error) {
    if (!(error instanceof ModelOutputError)) throw error;
    problems = ["your reply was not valid JSON in the required shape"];
  }

  // One retry with a stricter instruction (ARCHITECTURE §6.10).
  if (problems.length > 0) {
    log(`citation check failed (${problems.length} problem(s)); regenerating once`);
    draft = await generateAnswer(clients.ai, req.question, chunks, { problems });
    const remaining = findCitationProblems(draft, chunks);
    if (remaining.length > 0) {
      // Still wrong: remove the parts we can't back up. Logged (kinds only) so
      // these cases can be added to the eval set later.
      log(`citation check failed again (${remaining.map((p) => p.kind).join(", ")}); stripping`);
      draft = stripBadCitations(draft, chunks);
    }
  }
  // The model may cite the same chunk twice; keep the first.
  const seen = new Set<string>();
  draft = { ...draft!, laws: draft!.laws.filter((law) => !seen.has(law.chunkId) && seen.add(law.chunkId)) };

  if (draft.laws.length === 0) {
    log("out_of_scope: the model cited no valid law");
    return OUT_OF_SCOPE;
  }
  return assembleAnswer(clients.supabase, draft, chunks);
}

function log(message: string) {
  console.log(`[answer] ${message}`);
}
