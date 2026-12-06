import {
  ApiErrorSchema,
  AskRequestSchema,
  AskResponseSchema,
  type AskRequest,
  type AskResponse,
} from '@lawable/shared';

import { API_URL } from '@/api/config';

// ─────────────────────────────────────────────────────────────────────────────
// MOCK MODE
// While the server's /chat/answer route is being built, the app can run on
// fake answers so the screens can be designed and tested on the phone.
//   true  → no network call; returns sample data after a short pause.
//   false → calls the real server at EXPO_PUBLIC_API_URL.
// Switch this to false once `npm run server` serves POST /chat/answer.
//
// In mock mode you can try each screen state by what you type:
//   - a question containing "out of scope" → the out-of-scope message
//   - a question containing "error"        → the error state (with Retry)
//   - anything else                        → a sample answer
// ─────────────────────────────────────────────────────────────────────────────
export const MOCK_MODE = false;

// Answers can take several seconds (embedding + search + the text model), so
// we wait a while before giving up. 45 s is generous; a normal answer should
// arrive well before that.
const REQUEST_TIMEOUT_MS = 45_000;

// An error whose message is safe to show to the user as-is.
export class AskError extends Error {}

// Sends the question and area to the server and returns either an Answer or
// an OutOfScope message. Throws AskError with a friendly message on failure.
export async function askLawable(req: AskRequest): Promise<AskResponse> {
  // Check the request with the same schema the server uses, so we fail early
  // with the same message (e.g. "too short") instead of making a wasted call.
  const checked = AskRequestSchema.safeParse(req);
  if (!checked.success) {
    throw new AskError(checked.error.issues[0]?.message ?? 'Please check your question.');
  }

  if (MOCK_MODE) return mockAnswer(checked.data);

  if (!API_URL) {
    throw new AskError('The app does not know the server address (EXPO_PUBLIC_API_URL is not set in app/.env).');
  }

  // AbortController lets us cancel the request if it takes too long.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_URL}/chat/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(checked.data),
      signal: controller.signal,
    });
  } catch (error) {
    // fetch() only throws when no response came back at all: no network,
    // wrong address, server not running, or our timeout fired.
    const timedOut = (error as Error).name === 'AbortError';
    throw new AskError(
      timedOut
        ? 'The server took too long to answer. Please try again.'
        : "Couldn't reach the Lawable server. Check that it is running and that your phone is on the same network.",
    );
  } finally {
    clearTimeout(timer);
  }

  // Read the body once. It should be JSON in every case (success or error).
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AskError(`The server sent an unreadable reply (HTTP ${response.status}).`);
  }

  // Non-2xx: the contract says the body is { error: string }.
  if (!response.ok) {
    const apiError = ApiErrorSchema.safeParse(body);
    throw new AskError(apiError.success ? apiError.data.error : `Something went wrong (HTTP ${response.status}).`);
  }

  // 2xx: check the shape before the screens trust it. If the server and app
  // disagree about the contract, we show an error instead of crashing.
  const parsed = AskResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new AskError('The server sent an answer in an unexpected format.');
  }
  return parsed.data;
}

// ─── Mock data ───────────────────────────────────────────────────────────────
// Deliberately, obviously fake. No real act names, section numbers, links or
// legal facts: this text must never be mistaken for law.

const MOCK_DELAY_MS = 1800;

async function mockAnswer(req: AskRequest): Promise<AskResponse> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
  const q = req.question.toLowerCase();

  if (q.includes('error')) {
    throw new AskError('Sample error (mock mode). This is what a server problem looks like.');
  }

  if (q.includes('out of scope')) {
    return AskResponseSchema.parse({
      kind: 'out_of_scope',
      message:
        "Sample message (mock mode): Lawable couldn't find anything in its law library that matches this question. The real message will come from the server.",
    });
  }

  // Parsed through the real schema, so the mock can't drift from the contract.
  return AskResponseSchema.parse({
    kind: 'answer',
    situation:
      'Sample data (mock mode). This paragraph is where Lawable will restate your situation in plain words, based only on the law it found. Nothing here is real legal information.',
    laws: [
      {
        chunkId: 'mock-1',
        actName: 'Example Act (sample data)',
        section: 'X',
        sectionHeading: 'Sample heading',
        sourceUrl: 'https://example.com',
        plainSummary: 'Sample summary. The real answer will explain this part of the law in simple words.',
      },
      {
        chunkId: 'mock-2',
        actName: 'Another Example Act (sample data)',
        section: 'Y',
        sectionHeading: 'Another sample heading',
        sourceUrl: 'https://example.com',
        plainSummary: 'Second sample summary, to show how several laws are listed.',
      },
    ],
    nextSteps: [
      {
        title: 'Sample first step',
        detail: 'A sample step. Real steps will come from the law Lawable found.',
        whoToApproach: 'Sample office (mock)',
        documents: ['Sample document A', 'Sample document B'],
      },
      {
        title: 'Sample second step',
        detail: 'Another sample step, without the optional details.',
      },
    ],
    lawyer: {
      whenToGetOne: 'Sample text (mock mode): this is where Lawable will say when it makes sense to talk to a lawyer.',
    },
    lawAsOn: null,
  });
}
