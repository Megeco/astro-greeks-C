# Initial signature comparison — development check

Nine previously examined dates; 36 correlated horizon checkpoints per method. No independent validation or statistical-confidence claim. The selection rule and formula were unchanged after scoring.

| Ranking | Top-1 direction correct | Top-1 mean absolute error | Top-3 median direction correct | Top-3 median mean absolute error |
|---|---:|---:|---:|---:|
| path | 17/36 | 7.11 percentage points | 21/36 | 4.03 percentage points |
| astro | 14/36 | 5.26 percentage points | 13/36 | 5.17 percentage points |
| joint | 18/36 | 5.65 percentage points | 15/36 | 4.83 percentage points |

The joint rank reduced top-1 magnitude error on these examples, but did not consistently improve direction. The score-path top-three median was better than the corresponding joint/signature medians. This is mixed evidence and does not establish a market forecasting advantage. Keep the original score-path baseline available.

All rankings use the same score-qualified candidate pool. The signature-only column is not a whole-history signature search. The initial fingerprint uses active contacts, their interpretation role, daily phase and motion; it is not a fully specified astrological chart interpretation.

See RESEARCH-SIGNATURE-TRIAL-v1.md for the fixed dates and rules; data/signature-trial-selections.json preserves chosen dates and data/signature-trial-results.json includes the full outcome ledger.
