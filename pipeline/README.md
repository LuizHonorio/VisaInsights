# FY 2022–2026 DOL snapshot
From the VisaInsights root, use Python 3.12 and install pipeline/requirements.txt in an isolated environment. Run python pipeline/collect.py, then stage.py, build.py and check.py in that order (all under pipeline/). Windows curl.exe is required. Raw and staged files are cached by name. For revised releases use a fresh data directory and review sources.json hashes. The collection window and check counts are specific to this snapshot.

Raw files contain extra fields. Keep data out of the website and Git. Stage selects only needed columns. Each case appears once in data/filings.parquet, under the fiscal year of its latest reported decision. Same-date ties favor later source filenames then status. FY23 LCA Q2 includes Q1, so 26 inputs yield 25 surviving source labels. These counts describe latest case outcomes, not initial submissions, jobs, visa approvals or people. Employer keys normalize case and whitespace only. Education is available only on legacy PERM records.

Annualized offers assume 2080 hours, 52 weeks, 26 biweekly periods or 12 months. They are full-time equivalents, not actual earnings. Screening flags lower offers outside $10k to $1M for review, a provisional product rule, not a DOL threshold. Summary medians exclude flagged and unavailable amounts. Counts include all cases. Do not publish without further checks.
## Refresh and release

Keep the existing snapshot until its replacement passes verification. In a separate checkout, update the fiscal-year pattern and expected file count in collect.py. Review old and new form columns in stage.py and update the snapshot assertions in build.py, check.py, web.py and the browser tests. Compare source hashes with the previous manifest. A cached file with the same name may contain an earlier revision.

Run the commands in the [project README](../README.md) from the repository root. Check that both forms of FY 2024 PERM data are present for the current release. The old form includes minimum education. The new form lacks that field, and the FY 2024 new form also lacks the SOC code.

The public export contains employer names, job titles, case IDs, decision dates, worksite city and state, filing category, case status, education where available, fiscal year and screened annualized lower offers. The raw workbooks and intermediate Parquet files stay local. Review the public fields and update the data path in the export, browser, build checks and verifier together when changing snapshots.
