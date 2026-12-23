# v0.7.0 — Astro signatures and an automatically stored Nifty archive

## Daily data

The source package includes verified published Nifty closes through 23 November 2026. Initial backfill retrieved 33 official NSE daily CSV reports, added/filled 23 close observations and extended the calendar score archive to 11,285 dates. There were zero conflicts with previously saved non-null closes. Calendar gaps remain null; no interpolated prices are created.

A GitHub Actions workflow runs daily at 07:17 IST and can also be run manually. It stores reports through the previous IST date, retries a 14-day overlap and catches up from the latest saved close after interruptions. Data is committed to the repository, not written into Vercel's temporary filesystem. The app reads newer archived data from the same public repository with a five-minute cache and falls back visibly to the bundled deployment copy if the remote archive is unavailable. Data updates do not depend on a Vercel redeploy for each bot commit.

Source: published daily CSV files, not webpage/option-chain scraping:
`https://nsearchives.nseindia.com/content/indices/ind_close_all_DDMMYYYY.csv`

Missing reports may be holidays, publication delays or retrieval failures. The app shows the last stored close and archive check. Source failures preserve the existing archive; conflicting published closes are recorded and do not silently overwrite saved history. A workflow failure is visible in GitHub Actions.

## Signature comparison

The score-path baseline is retained. A separate research panel compares the same score-qualified historical candidate pool three ways: path-only, astro-only and joint. It does not claim a whole-history signature-only search outside that pool.

Signature inputs use the existing engine's active events and pressure/expansion/volatility/reset/transition roles, native Swiss positions and next-day Swiss orb movement. The read-only input adapter adds no score or event-rule changes. The fingerprint retains canonical planet-pair/aspect identities, contact strength, orb, daily phase and planetary retrograde motion. Exact duplicate contributions retain the strongest strength. The near-exact band is 0.5 degrees; it is not an exact timestamp.

The fixed first research measure is:

`astro fit = weighted contact overlap × mean(orb fit, phase fit, motion fit)`

Weights come from existing event strength. Orb fit uses a 3.5-degree difference scale; phase fit compares the same aligned calendar dates; motion fit compares Mercury through Pluto. Dates are not stretched. Contact overlap uses weighted intersection over union. Shared contacts show their first strongest sampled day on each path; absent contacts are listed separately.

Joint ordering is the mean of the ordinal path and astro ranks. These are explicit initial engineering choices, not fitted/validated forecasting rules. Similarity points are not market probabilities. Full historical 75-calendar-day signature windows must end before the reference date. No market prices, returns or later outcomes enter signature ranking.

The UI keeps the three-best path highlights and inline/multi-date comparisons. The new signature panel lets you inspect its three best matches and open the same historical row. The original transit interpretation remains visible; no new automatic trade instructions are introduced.

## Initial development comparison

The nine-date check is documented in SIGNATURE-TRIAL-RESULTS.md. Results were mixed; no rank weights were changed after seeing returns. The score-only baseline remains available.

## Validation

- TypeScript check and optimized production build passed.
- 41 automated tests passed, including identity/phase/sequence differentiation, deduplication, future-date rejection, price-independent ranking, IST cutoff, missing report gaps, idempotent append and failure preservation.
- Production HTTP smoke passed, including signature matching and existing options replay controls.
- Original macro scores in all 11,285 stored rows equal the signature adapter's P/E/V output.
- Interactive Chromium launch was blocked by this workspace’s socket permissions; browser-level visual verification was not completed. Production HTTP and automated checks passed.
- Native position metadata and source remain separate from price-answer history.

Repository base: `a2a31a0af3a90f5498ba680acb3d03f9843ba817`. Direct GitHub branch creation was refused with HTTP 403 “Resource not accessible by integration”; no remote commit, PR, deployed update or live scheduled job was created by the assistant. Uploading this package to main is the activation step.
