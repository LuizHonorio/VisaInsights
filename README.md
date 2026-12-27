# VisaInsights

[Explore the live site](https://visainsights.pages.dev/) · [Dashboard](https://visainsights.pages.dev/#Dashboard) · [Company directory](https://visainsights.pages.dev/#Companies) · [Methodology](pipeline/README.md)

VisaInsights helps international students and recent graduates research U.S. employers. Search by role or company, compare offered wages, and see how filing activity changed across five fiscal years.

![VisaInsights homepage showing the employer search and five-year filing trends](docs/images/home.png)

## Try a search

Suppose you are a data analyst considering a move to Texas. Open the [company directory](https://visainsights.pages.dev/#Companies), enter **Data Analyst** under Job title, and select **TX**. Sort by total filings to find employers to research. Open a profile to explore its broader history, then check individual records for worksite, offered wage and case status.

The directory shows the matching subset. A company profile opens with the employer’s full five-year history. A filing documents past activity. It cannot establish whether a company has an opening, will offer sponsorship, or obtained a visa for a worker.

## What the data covers

| FY 2022–2026       |         Count |
| ------------------ | ------------: |
| H-1B               |     2,736,848 |
| PERM               |       653,070 |
| E-3                |        51,229 |
| H-1B1              |        18,328 |
| **Distinct cases** | **3,459,475** |

The pipeline reads 26 [U.S. Department of Labor disclosure workbooks](https://www.dol.gov/agencies/eta/foreign-labor/performance). It keeps the latest reported decision for each case. The 216,824 employer names reflect normalization of capitalization, spacing and punctuation around legal suffixes. Multiple names may represent the same legal employer.

The dashboard reports the median annualized **lower offer**. The [data notes](pipeline/README.md) explain conversion factors, wage screening, case status and missing education fields. The [source manifest](pipeline/sources.json) records URLs, file sizes and SHA-256 hashes.

![Dashboard with filing trends, visa categories, employers and worksite cities](docs/images/dashboard.png)

[Company directory](docs/images/directory.png) · [Historical records](docs/images/records.png) · [Desktop company profile](docs/images/company.png) · [Mobile company profile](docs/images/mobile.png)

### Reading the dashboard

- **Certified share** divides cases currently labeled Certified by all matching cases. Expired and withdrawn certifications are separate statuses. This percentage is not a visa approval rate.
- **Minimum education** is available only on older PERM forms. FY 2024 has partial coverage. The field is absent in FY 2025 and FY 2026, so filtering by a degree leaves those years out.
- **Employer grouping** combines punctuation variants such as AMAZON WEB SERVICES, INC. and AMAZON WEB SERVICES INC. It preserves distinct names such as AMAZON.COM SERVICES LLC and AMAZON DATA SERVICES INC.

## How the site works

The data changes much less often than people search it. VisaInsights does the expensive preparation before deployment and serves static files on Cloudflare Pages.

| Stage                | Implementation                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Collect              | [Python downloader](pipeline/collect.py) discovers the fixed release set and records source hashes.                        |
| Standardize          | [Polars and fastexcel](pipeline/stage.py) map different Excel layouts to shared columns.                                   |
| Resolve cases        | [DuckDB](pipeline/build.py) selects one decision per case and writes Parquet.                                              |
| Prepare browser data | [Web export](pipeline/web.py) sorts by employer, encodes repeated strings as integers and writes 28 compressed partitions. |
| Search               | A [TypeScript Web Worker](src/search.worker.ts) filters and sorts typed arrays while React keeps the interface responsive. |

The first ten pages of both tables and annual summaries are precomputed. Company profiles load only overlapping record partitions plus shared dictionaries. Broad filters can still transfer tens of megabytes and use substantial memory. The site requires no account or hosted query database. Browser assets are publicly retrievable.

## Run locally

The tested environment uses Windows PowerShell, Python 3.12, curl.exe, Node.js 24 and pnpm 11. From the repository root, install dependencies and build the data first. A fresh checkout downloads about 2.29 GB of workbooks and needs additional space for intermediate files.

```powershell
pnpm install --frozen-lockfile
py -3.12 -m venv .venv
$python = ".\.venv\Scripts\python.exe"
& $python -m pip install -r pipeline/requirements.txt
& $python pipeline/collect.py
& $python pipeline/stage.py
& $python pipeline/build.py
& $python pipeline/check.py
& $python pipeline/web.py
pnpm dev
```

Open the local URL printed by Vite. The app loads data over HTTP. Opening index.html directly will not work. For a changed release set, review the [refresh procedure](pipeline/README.md) before rebuilding.

## Verify and deploy

```powershell
pnpm build
& $python pipeline/verify_web.py
pnpm test
node corrections.mjs
pnpm exec playwright-core install firefox webkit
node smoke.mjs firefox
node smoke.mjs webkit
```

The default tests require Microsoft Edge. They cover search, sorting, pagination, filtering, retry behavior, responsive layouts and automated accessibility checks. The Python verifier compares packaged IDs, wages, key fields and annual summaries against the source Parquet. Automated checks do not establish full accessibility conformance.

Publish only the generated **dist/** folder. The raw data, virtual environment and generated web datasets are excluded from Git. A source-only checkout needs the export step before a production build. Use a new versioned data path when changing snapshots to avoid mixing cached assets.

To refresh the screenshots from production, run `node docs/screenshots.mjs`. To regenerate the WebP illustrations from the source PNGs, run `pnpm images`.
