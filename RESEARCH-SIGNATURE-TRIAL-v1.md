# Signature trial v1 — fixed before outcome comparison

Development dates previously supplied by the user: 2017-06-05, 2022-05-30, 2023-10-28, 2024-04-24, 2015-02-28, 2020-09-25, 2020-01-01, 2014-11-28, 2026-06-28. These are exposed examples, not a blind holdout.

Keep contact-sequence-v1 and its joint rank mean unchanged. Use the same score-qualified historical pool in all methods: RMS score tolerance 5; historical return horizon 20 sessions for eligibility/spacing; earliest 1996-01-01; historical outcomes and complete 75-calendar-day signature windows must finish before reference date. Store chosen dates before scoring current-period Nifty outcomes.

Compare the top-ranked analogue under path-only, signature-only and joint ranking. Primary descriptive metrics are the mean absolute percentage-point error and matching direction at 5, 10, 15 and 20 available stock-market sessions. Secondary: use the median historical return of each method's three best matches. For weekend/holiday reference dates, use the first available close on/after reference; keep this anchor explicit. Exclude target outcomes not yet complete rather than invent them. Prices never enter the rank function. No parameter/tolerance/method changes after seeing outcomes. Nine prior examples cannot validate a trading system.
