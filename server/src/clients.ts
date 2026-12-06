import { GoogleGenAI } from "@google/genai";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getServicesConfig } from "./config";

// The Gemini and Supabase clients, created lazily: only the first time a
// request actually needs them. That way the server starts, and /health
// answers, even before any keys are in server/.env. A missing key shows up as
// a clear error on the first /chat/answer call instead.

export type Clients = { ai: GoogleGenAI; supabase: SupabaseClient };

let clients: Clients | undefined;

export function getClients(): Clients {
  if (!clients) {
    const config = getServicesConfig();
    clients = {
      ai: new GoogleGenAI({ apiKey: config.GEMINI_API_KEY }),
      // The SECRET key: it bypasses Row Level Security, so it must only ever
      // live on the server. persistSession: false because the server is not a
      // logged-in user; it doesn't need to store a session.
      supabase: createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, { auth: { persistSession: false } }),
    };
  }
  return clients;
}
