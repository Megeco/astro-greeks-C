# v0.7.2 — Historical daily values and astrology matching notes

## Clarify the historical observations

The supplied screenshots use reference 2026-11-24 and a stored archive through 2026-11-23. Their historical Nifty values (for example 2014-11-13 onward) are already present. The confusing “Actual” columns refer to prices following the reference date, not the matched historical period. Those future observations are correctly unavailable. This update fixes that presentation without fabricating reference prices or changing historical observations.

- Daily tables are open by default, titled “What Nifty actually did after [historical date]”.
- Columns explicitly say Historical date, Historical P/E/V, Historical Nifty close and Historical move.
- The selected 5/10/20-session horizon is stated in the table explanation. These are available closing observations, not calendar days or intraday prices.
- Reference comparison columns are displayed only when reference-period observations exist. They remain distinct from the historical observations.
- The same daily table is included in multi-date comparison dialogs.
- A coverage note explains current/future reference dates, archive gaps and partial observations. It shows the latest stored close. Historical data remains visible regardless of reference coverage.
- Observed reference prices, when available, retain the dotted overlay and percentage-point difference. No interpolation, future values or substituted prices are introduced.

The known public astro-greeks.vercel.app URL returned an older release and an October archive during a separate check. The user's newer screenshot already shows the November archive; the public URL result does not explain that screenshot. Deployment verification instructions distinguish them.

## Visible astrology factors

A note next to the main ranking lists the actual matching inputs: active contacts/events, planet-pair/aspect identity, engine interpretation role and contact strength, orb closeness, applying/near-exact/separating sequence, and Mercury–Pluto retrograde motion across 75 aligned calendar days. Planetary signs, houses and natal charts are not matching inputs.

The detailed panel records `contact-sequence-v1`, engine `37.9.14-consistency-3`, the fixed orb-fit scale (3.5 degrees), near-exact band (0.5 degrees), contact deduplication and mean-rank combination. Existing score, signature and ranking calculations are unchanged. The notes are for reproducible inspection; similarities are not calibrated forecast probabilities.

## Validation and deployment

44 automated tests, TypeScript checking, optimized production build and production HTTP smoke passed. Tests include current/future vs archive-gap coverage, partial observations, completed February 2026 reference observations, post-ranking spacing, price-independent ranking and existing frozen replay controls. Browser-level visual verification was not completed.

The history endpoint is explicitly dynamic and exposes its archive format version for deployment checks. Daily archive data through 2026-11-23 and the existing scheduled archive workflow are retained. Upload the complete source package to the existing GitHub repository and let Vercel build it. No remote write or deployment was performed by the assistant; the integration previously refused writes with HTTP 403.
