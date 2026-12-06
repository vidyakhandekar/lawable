import { z } from "zod";

// GET /health — lets the app (and you, with curl) confirm the server is reachable.
export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.literal("lawable-server"),
  time: z.iso.datetime(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
