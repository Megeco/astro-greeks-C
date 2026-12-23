# v0.7.3 — Fix oversized Vercel comparison responses

## Cause and correction

For reference 2026-11-25, All score levels and a 10-session outcome horizon, the full historical comparison contains 7,636 eligible complete windows. The previous response serialized contact explanations for every window, producing 6,340,358 bytes before route metadata. This exceeds Vercel's documented 4.5 MB function response limit and is consistent with the reported browser “Failed to fetch” error. Earlier local HTTP checks did not enforce that platform limit.

The main response now returns every eligible date, all full-precision similarity metrics and all global path/astro/joint ranks, with empty contact-explanation lists and `detailsIncluded: false`. The existing calculations are unchanged; neither candidates nor score precision are reduced. The displayed top three fetch their contact explanations separately using `details: true`, restricted to at most four dates per request. Those explanation-only requests do not replace the main global ranks. Failure to load explanations leaves the main ranking available.

Both ranking and explanation requests have retry controls. Non-JSON service errors and network failures receive readable messages. There is no silent score-only fallback. The prior daily historical tables, reference overlay, visible method notes and daily archive workflow remain present.

## Validation

- 45 automated tests passed. A new regression proves compact transport preserves every date, full-precision similarity metric and global rank, removing explanatory arrays only.
- Optimized production build, including TypeScript checking, passed.
- Production HTTP tests replayed reference 2026-11-25 against the complete archive: 7,636 windows, main response **2,340,599 bytes**, top-three explanation response **3,480 bytes**. The uncompressed main response is asserted below a 3.5 MB safety budget, and the explanation response below 30 KB. Excessive detail requests return HTTP 400.
- The 2026-02-24 selection regression and all previous cutoff/frozen replay checks passed. On-demand detail fits and score-path gaps equal their main-response counterparts exactly.
- Reference 2026-11-25 combined top-three dates remain 2018-04-23, 2014-11-14 and 1999-09-03 with the included archive. These are outcome-independent selections; the change is transport only.
- Browser visual verification and live Vercel deployment were not performed. Upload this full source package to the existing repository to deploy v0.7.3. No paid plan upgrade or new environment setting is needed for this correction.

Vercel source: https://vercel.com/docs/errors/function_response_payload_too_large

The archive remains stored through 2026-11-23. Direct repository writes were previously refused by the integration (HTTP 403); no remote commit or deployment is claimed.
