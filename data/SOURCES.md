# Sources

Every official document ingested into Lawable, with its link and the date the law was last verified as current. The machine-readable copy is [sources.json](sources.json).

Official sources only (plan.md, "Data Sources for Version 1"). Each file goes in `raw/<main area>/`. A document can serve several areas; that list lives in `sources.json`.

## Ingested / ready

| Title | Areas | State | Official URL | Text as on | Downloaded | Last verified |
| --- | --- | --- | --- | --- | --- | --- |
| The Code on Wages, 2019 (Act 29 of 2019) | worker, corporate | central | [India Code PDF](https://www.indiacode.nic.in/bitstream/123456789/15793/1/aA2019-29.pdf) | 2025-11-21 | 2026-11-03 | ⏳ Gazette check pending |

**Code on Wages, 2019: notes**
- **File:** a text PDF generated from Word by India Code, 32 pages. SHA-256 `846f2e27…c54cf7f`.
- **Structure:** the table of contents ("Arrangement of Sections") comes first, then the body.
- **Commencement dates** are given in footnotes. Most provisions are reported in force from 21 Nov 2025 (S.O. 5322(E), per secondary sources). An earlier partial commencement was 18 Dec 2020.
- **Repealed acts:** this Code repealed the Payment of Wages Act 1936, Minimum Wages Act 1948, Payment of Bonus Act 1965 and Equal Remuneration Act 1976. **Do not ingest those.**
- **Related, not yet collected:** the Code on Wages (Central) Rules, 2026, and the 2026 bonus notifications.

## Pending

| Title | Areas | Status |
| --- | --- | --- |
| The Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013 (Act 14 of 2013) | women_at_work | ⏳ **Waiting for India Code.** The catalogue page ([handle 2104](https://www.indiacode.nic.in/handle/123456789/2104)) and its PDF returned HTTP 504 repeatedly on 2026-11-03. |

## Checked and rejected

| File | Why rejected |
| --- | --- |
| Ministry of WCD, POSH Act PDF (`wcd.gov.in/documents/uploaded/1710219823.pdf`, 4.45 MB) | A scan of the original 2013 Gazette (13 page images) with machine OCR. The OCR misreads subsection numbers (`(1)` read as `(/)` and `(7)`) and chapter numbers (`CHAPTER I` read as `CHAPTER J`). It also predates any amendments. |
| Ministry of WCD, POSH Rules PDF (`wcd.gov.in/documents/uploaded/1719914401_2NUqe91gql.pdf`) | A scan (3 page images). Look for a text version when the Rules are collected. |
| India Code `bitstream/123456789/15239/1/sexual_harassment_act_2013.pdf` and `15102/1/sexual_harassment_at_workplace_act_sw.pdf` | Scanned Gazette copies; search engines show garbled OCR titles. |
