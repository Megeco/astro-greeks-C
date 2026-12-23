# v0.7.1 — Combined main ranking and actual-reference Nifty overlay

## Corrected selection

The v0.7.0 signature comparison was a separate, manually run panel. It did not drive the main top-three highlights, table or default selected historical date. Also, candidate spacing was applied using anchor-score distance before path/signature ranking. Both are corrected.

The main selection automatically ranks all eligible historical candidates by combined score-path and astrology ranks, then applies episode spacing. The main top three, table order, selected episode, comparison dialog badges and CSV export all follow the same selected ranking mode. The user can compare combined, astro-only and score-path-only modes within the same candidate pool. Loading/errors do not silently substitute the old score-only results.

The default anchor-score filter is now “All score levels” (100 RMS points, covering the native 0–100 scores), rather than the old five-point gate. Narrow anchor-score filters remain optional. Complete 75-calendar-day historical score/signature windows must end before the reference date; the outcome horizon must also finish before it. Spacing remains based on the selected 5/10/20-session horizon and is applied after ranking; 75-day windows can therefore overlap.

No changes were made to macro scoring, signature identity, contact fit or joint rank weights. Joint rank is still the mean of score-path and astro ordinal ranks, with deterministic date tie-breaking. Fits are similarities, not calibrated market probabilities. Planetary sign context remains in the transit panel; the matching signature currently uses active interpreted contacts, orb, phase sequence and retrograde motion.

## Actual Nifty overlay

Historical-comparison charts now show a solid historical Nifty return line and a dark dotted actual-reference Nifty return line. Each is normalized to its own first available close and uses the same symmetric percentage axis. Session index means available closing observations, not calendar days or a reconstructed exchange calendar. A non-trading reference date shifts the actual anchor to the next available close and displays that date.

The actual line stops at the last available closing observation, excludes the current IST day, and neither fills future values nor extrapolates them. The cursor shows actual and historical changes plus actual-minus-historical deviation in percentage points. Expanded daily values include actual dates, closes, returns and deviations. The same overlay appears in multi-date comparisons. It is assessment information only; actual reference prices never enter match ranking.

## Validation

- 43 automated tests passed, including post-ranking spacing, mode-dependent date selection, no fallback while unavailable, price-independent selection, rebasing, weekend anchors and partial actual data.
- TypeScript check, optimized production build and production HTTP smoke passed.
- Full-pool production regression for reference 2026-02-24 compared 7,451 complete historical windows in approximately 3.8 seconds locally. With default settings and a 10-session outcome horizon, combined top-three dates were 2012-11-15, 1998-02-25 and 2008-02-12. Score-path-only dates in the same pool were 2022-05-09, 2002-06-07 and 2005-04-21. This verifies different selection, not superior predictive performance.
- Existing options replay, cutoff isolation, frozen-record checks and daily archive tests passed.
- Interactive browser visual verification was not completed in this workspace.

The daily archive workflow and data through 2026-11-23 are retained. This is a source package for the existing GitHub/Vercel deployment. GitHub integration previously returned HTTP 403 on branch creation; no new remote commit or deployment was made here. Uploading the source package to the existing main branch is required to put this correction live. Historical v0.7.0 notes and trial results are retained as records of that earlier release, rather than rewritten as if this correction had already existed.
