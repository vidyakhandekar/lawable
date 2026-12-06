# 0008 – No LangChain.js in v1

- **Status:** Accepted, 2026-11-02

## Context
The plan lists LangChain.js as optional, "only where it simplifies".

## Decision
v1 uses the Gemini SDK, the Groq SDK and supabase-js directly. The pipeline is about six small functions: screen, understand, build query, retrieve, generate, check citations.

## Why
- Every step stays visible and debuggable.
- You can explain each one in an interview without "the framework does it".
- Our hybrid search lives in one SQL function, which LangChain wouldn't simplify.

## Revisit when
We add a re-ranker or agentic web search (Future Scope). Those have more moving parts and may benefit from a framework.
