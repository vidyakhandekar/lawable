import express, { type ErrorRequestHandler } from "express";
import { AskRequestSchema, type ApiError, type AskResponse, type HealthResponse } from "@lawable/shared";

import { answerQuestion } from "./answer";
import { isGeminiBusyError } from "./llm/gemini";

export function createApp() {
  const app = express();
  // 50kb is far more than a 2,000-character question needs, and small enough
  // that nobody can tie up the server by sending a huge body.
  app.use(express.json({ limit: "50kb" }));

  // Request log: method, path, status and time taken. Never the body: it holds
  // the user's question, which may contain personal details.
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => console.log(`${req.method} ${req.path} → ${res.statusCode} (${Date.now() - start} ms)`));
    next();
  });

  app.get("/health", (_req, res) => {
    const body: HealthResponse = {
      status: "ok",
      service: "lawable-server",
      time: new Date().toISOString(),
    };
    res.json(body);
  });

  // POST /chat/answer: { question, area } → Answer | OutOfScope (shared/src/chat.ts).
  app.post("/chat/answer", async (req, res) => {
    // 1. Check the body against the shared contract before doing any work.
    const parsed = AskRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      const error: ApiError = { error: parsed.error.issues[0]?.message ?? "Invalid request" };
      res.status(400).json(error);
      return;
    }

    try {
      const body: AskResponse = await answerQuestion(parsed.data);
      console.log(`[answer] area=${parsed.data.area} → ${body.kind}`);
      res.json(body);
    } catch (err) {
      // Log what went wrong for us, but only the error's name and message: no
      // stack with request data, and never the question text.
      console.error(`[answer] failed: ${errorSummary(err)}`);
      if (isGeminiBusyError(err)) {
        const error: ApiError = { error: "Lawable is busy right now. Please try again in a minute." };
        res.status(503).json(error);
        return;
      }
      const error: ApiError = { error: "Something went wrong while preparing your answer. Please try again." };
      res.status(500).json(error);
    }
  });

  // Errors before our route runs, e.g. a body that isn't valid JSON, or one
  // over the size limit. Express's default handler would reply with an HTML
  // page and print the stack, and a JSON parse error message can contain a
  // piece of the body. So we answer with a short ApiError and log nothing of
  // the body.
  const handleErrors: ErrorRequestHandler = (err, _req, res, _next) => {
    const status = typeof err?.status === "number" && err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(`[server] unexpected error: ${errorSummary(err)}`);
    const error: ApiError = { error: status === 413 ? "Your message is too long." : status === 500 ? "Something went wrong." : "Invalid request." };
    res.status(status).json(error);
  };
  app.use(handleErrors);

  return app;
}

function errorSummary(err: unknown): string {
  return err instanceof Error ? `${err.name}: ${err.message}` : "non-Error thrown";
}
