# 0003 – Schema additions and `GET /me/export`

- **Status:** Accepted, 2026-11-02
- **Changes plan.md:** "Database Tables" gains columns; "Backend API" gains one endpoint.

## Decision
Added columns:
- `sources`: `last_verified`, `doc_type`
- `chunks`: `source_id`, `embed_text`, `section_heading`, `chapter`, `doc_type`, `fts` (generated `tsvector`)
- `chats`: `updated_at`, `iv` (encryption nonce)
- `feedback`: `user_id` (nullable, so `DELETE /me` can find a logged-in user's feedback), `answer_snapshot` (nullable, only with consent; see 0004)

`doc_type` is one of `act`, `rules` or `procedure_guide`. It lets Next Steps draw on official procedure guides without presenting them as law.

New endpoint **`GET /me/export`** (logged-in): returns one JSON file with the account email, saved chats (decrypted) and the user's feedback. The plan's Privacy section promises a data download, and the Profile screen shows it.

## Consequences
- Plain JSON, not the "password-protected ZIP" in the Profile design. That text will be changed.
