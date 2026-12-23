# Install v0.8.0

1. Extract the ZIP and upload the **contents** of `Astro-Greeks` to the root of the GitHub repository, replacing existing files. Include the hidden `.github` folder. `app/page.tsx` must be replaced, and `app/astrology`, `app/api/forecast` and the new files in `lib` and `data` added.
2. Commit to `main`. Vercel deploys it. No new settings or keys are needed.
3. The upload starts **Actions > Archive daily Nifty and astro signatures**. If it does not, choose **Run workflow**. The bundled closes stop at 23 November 2026, and this job fetches the rest. Until it finishes, the home page says the range is out of date.
4. The home page should show **v0.8.0** and a recent date.

For later versions, **do not overwrite `data/forecast-ledger.json`**. It holds the forecasts recorded so far and cannot be rebuilt.

The notes below are from v0.7.3. Where they differ, the steps above apply. The history panel they describe is now at `/astrology`.

---

# Install v0.7.3 on the existing Vercel app

1. Extract the ZIP. Open the `Astro-Greeks` folder.
2. In https://github.com/Megeco/Astro-Greeks upload the **contents** of that folder at the repository root, replacing existing files. Include `.github/workflows/daily-nifty.yml`. The root must contain `package.json`, `app`, `lib`, `data`, `scripts` and `.github`, not an extra enclosing Astro-Greeks directory.
3. Commit to `main`. Your connected Vercel project deploys the app update. Keep the Next.js preset, root directory the repository root and `npm run build`. Use Node 24.x for parity with the tested runtime.
4. Open GitHub **Actions → Archive daily Nifty and astro signatures**. The workflow should run on this source push; use **Run workflow** if needed. If Actions asks to enable workflows, enable the included workflow. Its schedule is active only on the default/main branch. The job requests `contents: write`; repository/organisation policies must allow it to commit data updates.

The homepage shows v0.7.3. The history panel automatically ranks by **Combined · score path + astrology**, and includes a dotted actual-reference Nifty overlay and archive-check metadata. The package is already backfilled through 23 November 2026; automatic continuation requires the workflow to be present and enabled on main.

## How updates work

Every morning at 07:17 IST, the job downloads published daily NSE index CSV reports through yesterday, calculates the matching macro/signature calendar rows with the same Swiss-backed engine and commits the archive files. Weekends or unavailable reports remain gaps. It retries recent dates and catches up after missed runs. GitHub may delay scheduled jobs; the last stored close and archive check are visible in the app.

The app reads the saved repository archive with a five-minute cache, so later data commits do not require repeated CSV uploads or a new Vercel deployment to become visible. Reloading the app fetches the available archived history. A saved bundled fallback is clearly labelled when the automatic archive cannot be reached. No additional database or paid data account is required.

The default archive URL points to Megeco/Astro-Greeks/main/data. If deploying from a different repository, set `RESEARCH_ARCHIVE_BASE_URL` to its raw GitHub data directory. For local/offline tests set `RESEARCH_ARCHIVE_REMOTE=0`.

## Controls and limitations

- Published **daily closes**, not intraday quotes.
- Current IST date excluded from historical research.
- Existing non-null closes are preserved if a source report conflicts; conflicts are shown for review.
- All score levels are searched by default. Optional anchor-score filtering applies equally to all ranking modes. Score-only, astro-only and combined modes drive the main list; spacing follows ranking.
- Research similarities and engineering rank combinations are not calibrated price forecasts.
- Existing options/replay behaviour remains available at `/options` and `/research`.

The assistant's GitHub integration refused writes with HTTP 403, so this package has not been deployed or activated remotely. Uploading it with your own account completes installation.

References:
- https://www.niftyindices.com/reports/daily-reports
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule

## Verify this update

The homepage must show **v0.7.3**. After deployment, `/api/macro-history` must include `historyApiVersion: "daily-archive-v1"`, archive-source metadata and a latest stored close of at least **2026-11-23** for the included data. The previously supplied public URL was still serving v0.6.2 and data through 2026-10-21 when checked; the screenshot may be from a different/newer deployment URL. Replace the full source tree (especially `app/api/macro-history/route.ts` and `data/macro-history.json`), not only frontend components. Confirm the custom production URL points to the new successful deployment.

For a completed comparison, try reference **2026-02-24**: its actual daily closes are in this archive. For a reference of today or later, the actual columns remain empty by design; the screen now explains why.

## Verify the comparison-size fix

After deploying v0.7.3, choose reference **2026-11-25**, All score levels and a 10-session outcome horizon. The main ranking should load before contact explanations. The ranking request returns `detailsIncluded: false`; a separate request with `details: true` loads explanations for at most four dates. A contact-detail request failure must not remove the main matches. Both stages have retry controls.

No paid Vercel upgrade or environment-variable change is required for this correction.
