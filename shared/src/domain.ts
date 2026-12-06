import { z } from "zod";

// Fixed IDs used everywhere: folders, database rows, API bodies (ARCHITECTURE.md §5).
// Adding a legal area or state means adding an ID here plus data, not new pipeline code.

export const AreaSchema = z.enum(["worker", "land", "women_at_work", "corporate"]);
export type Area = z.infer<typeof AreaSchema>;

// "central" = laws that apply across India. Land law in v1 covers MH and TS only.
export const StateSchema = z.enum(["central", "MH", "TS"]);
export type State = z.infer<typeof StateSchema>;
