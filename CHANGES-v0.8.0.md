# v0.8.0: 10-session range, with astrology as a tracked experiment

- **Main screen:** the range Nifty should close inside 10 sessions after the latest stored close, 8 times in 10 and 5 times in 10. It forecasts the size of the move, not its direction.
- **Method (`range-v1`):** a regression of the next 10 sessions' volatility on volatility over the last 5, 20 and 60 sessions and India VIX. The range comes from how past moves compared with their forecasts. Weights are refitted at the first session of each month, using only outcomes already complete.
- **Second forecast:** the same model plus Pressure, Expansion and Volatility, scored on the same days.
- **Replay, 2 January 2012 to 8 November 2026 (3,682 days):**

| Forecast | Inside 8 in 10 range | Range score (lower is better) | Average width |
|---|---:|---:|---:|
| Range forecast | 79.5% | 10.83 | 7.5% |
| Same forecast plus astrology | 78.9% | 10.86 | 7.4% |
| Same range every day | 94.4% | 13.11 | 11.7% |

- **Rule for letting astrology in, fixed before any new results:** at least 25 separate 10-session blocks of new forecasts, with a better average range score by more than two standard errors. Passing shows a message; it does not change the main range by itself.
- **New forecasts:** the daily job saves both forecasts to `data/forecast-ledger.json` within 5 days of the close and never changes them. Days it misses are not filled in later.
- **India VIX:** `data/india-vix.json`, daily closes from Yahoo Finance, updated by the same job. A late close is carried for up to 3 sessions. The ledger waits up to 4 days for the real one. With none, the range uses past volatility alone and says so.
- **Astrology page:** the previous home page is now at `/astrology`. The "Rose X%" figure is replaced by the closest three matches beside the usual odds. The all-episode figure is kept in a fold.
- **Unchanged:** the P/E/V engine and matching rules, so the experiment can be compared with earlier results. The known overlaps in the scores (Volatility largely repeats Pressure; some Rahu contacts count twice) are still there.

Limits: based on closes, not option profits. Nifty can leave the range before the tenth session. In fast markets such as 2020 the ranges are much wider and misses are larger.
