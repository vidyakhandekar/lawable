# 0007 – What the Help tab contains

- **Status:** Accepted, 2026-11-02

## Context
Every Stitch screen has a Help tab in the bottom bar, but no design shows what it opens.

## Decision
The `help` screen is static (no API) and has four parts:
1. **Emergency:** opens the Emergency Help screen (112, 181, 15100).
2. **Free legal aid contacts:**
   - NALSA 15100;
   - the Maharashtra and Telangana State Legal Services Authorities, with contact details **verified from their official sites**, not taken from the mock designs.
3. **Send feedback:** general feedback, not tied to a chat.
4. **About & disclaimer:**
   - what Lawable is;
   - v1 scope (four areas; land law for MH and TS only);
   - "legal information, not legal advice";
   - what "Based on law as of [date]" means.

## Consequences
- One extra screen to design in the existing style.
