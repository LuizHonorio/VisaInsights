import { employerKey } from "./employer";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import type { Index, Row, Result, Summary, Item } from "./data";
import { useEffect } from "react";
const worker = new Worker(new URL("./search.worker.ts", import.meta.url), {
  type: "module",
});
let sequence = 0;
const assets = new Map<string, Promise<unknown>>();
function asset<T>(name: string): Promise<T> {
  if (!assets.has(name)) {
    const request = fetch("/fy26-v2/" + name + ".json")
      .then((res) => {
        if (!res.ok) throw Error(name);
        return res.json();
      })
      .catch((error) => {
        assets.delete(name);
        throw error;
      });
    assets.set(name, request);
  }
  return assets.get(name) as Promise<T>;
}
function decode(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
import "@fontsource-variable/inter";
import "./style.css";
const pages = ["Home", "Dashboard", "Companies", "Historical Records", "About"];
import {
  Metrics,
  Trend,
  Bars,
  Donut,
  profile,
  money,
  count,
  Mark,
} from "./charts";
import {
  Search,
  SlidersHorizontal,
  FileText,
  Info,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  X,
} from "lucide-react";
function Table({
  data,
  total,
  directory,
  page,
  setPage,
  sort,
  setSort,
  desc,
  setDesc,
}: {
  data: Item[];
  total: number;
  directory: boolean;
  page: number;
  setPage: (n: number) => void;
  sort: number;
  setSort: (n: number) => void;
  desc: boolean;
  setDesc: (v: boolean) => void;
}) {
  const [detail, show] = useState<Item["r"]>();
  const headers = directory
    ? [
        "Employer",
        "Total filings",
        "Median annual offer",
        "H-1B",
        "PERM",
        "Latest FY",
      ]
    : [
        "Employer",
        "Job title",
        "Category",
        "Worksite",
        "Annual offer",
        "Status",
        "Decision date",
      ];
  return (
    <section className="tablePanel">
      <h2>
        {directory ? "Employer directory" : "Filing records"}{" "}
        <small>
          {count(page * 8 + 1)}–{count(page * 8 + data.length)} of{" "}
          {count(total)} {directory ? "employers" : "records"}
        </small>
      </h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {headers.map((h, i) => (
                <th
                  key={h}
                  aria-sort={
                    sort === i ? (desc ? "descending" : "ascending") : undefined
                  }
                >
                  <button
                    onClick={() => {
                      setPage(0);
                      setSort(i);
                      setDesc(i === sort ? !desc : false);
                    }}
                  >
                    {h} {sort === i ? (desc ? "↓" : "↑") : "↕"}
                  </button>
                </th>
              ))}
              <th>
                <span className="sr">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map(({ r, cells }) => (
              <tr
                key={r.id || r.company}
                onClick={() =>
                  directory ? (location.hash = profile(r.company)) : show(r)
                }
              >
                {cells.map((v, i) => (
                  <td key={i} data-label={headers[i]}>
                    {i === 0 ? (
                      <a
                        className="employer"
                        onClick={(e) => e.stopPropagation()}
                        href={profile(r.company)}
                      >
                        <Mark name={r.company} />
                        <span>{v}</span>
                      </a>
                    ) : headers[i].includes("offer") ? (
                      v === null ? (
                        "—"
                      ) : (
                        money(Number(v))
                      )
                    ) : headers[i] === "Status" ? (
                      <small className={String(v).replaceAll(" ", "")}>
                        {v}
                      </small>
                    ) : headers[i] === "Decision date" ? (
                      new Date(String(v) + "T12:00:00").toLocaleDateString(
                        "en-US",
                        { month: "short", day: "numeric", year: "numeric" },
                      )
                    ) : typeof v === "number" ? (
                      v.toLocaleString("en-US")
                    ) : (
                      v
                    )}
                  </td>
                ))}
                <td>
                  {directory ? (
                    <a aria-label="View profile" href={profile(r.company)}>
                      ›
                    </a>
                  ) : (
                    <button onClick={() => show(r)}>Details</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer>
        <span>
          Page {count(page + 1)} / {count(Math.ceil(total / 8))}
        </span>
        <button
          aria-label="Previous"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft />
        </button>
        {Array.from(
          new Set([
            0,
            page - 1,
            page,
            page + 1,
            page + 2,
            Math.ceil(total / 8) - 1,
          ]),
        )
          .filter((n) => n >= 0 && n * 8 < total)
          .sort((a, b) => a - b)
          .map((n, i, all) => (
            <React.Fragment key={n}>
              {i > 0 && n - all[i - 1] > 1 ? "…" : null}
              <button
                aria-current={n === page ? "page" : undefined}
                onClick={() => setPage(n)}
              >
                {count(n + 1)}
              </button>
            </React.Fragment>
          ))}
        <button
          disabled={(page + 1) * 8 >= total}
          aria-label="Next"
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight />
        </button>
      </footer>
      {detail && (
        <dialog
          aria-label="Filing details"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onClose={() => show(undefined)}
        >
          <button
            aria-label="Close"
            style={{ float: "right" }}
            onClick={() => show(undefined)}
          >
            <X aria-label="Close" />
          </button>
          <h2>Filing details</h2>
          <a href={profile(detail.company)}>{detail.company}</a>
          {Object.entries(detail)
            .filter(
              ([k, v]) =>
                k !== "company" && k !== "state" && (v || k === "wage"),
            )
            .map(([k, v]) => (
              <p key={k}>
                <b>
                  {(
                    {
                      id: "Case number",
                      date: "Decision date",
                      year: "Fiscal year",
                      location: "Worksite",
                      wage: "Annualized lower offer",
                      title: "Job title",
                    } as Record<string, string>
                  )[k] || k}
                </b>
                {k === "wage" ? (v ? money(Number(v)) : "Unavailable") : v}
              </p>
            ))}
        </dialog>
      )}
    </section>
  );
}

function App({ route }: { route: string }) {
  const [requested, name] = route.split("/").map(decode);
  const page = pages.includes(requested) ? requested : "Home";
  const company = page === "Companies" && name ? employerKey(name) : undefined;
  const [query, search] = useState(decode(location.hash.split("?")[1] || ""));
  const [filters, set] = useState<Record<string, string>>({});
  const [tab, select] = useState("Overview");
  const home = page === "Home",
    about = page === "About",
    dashboard = page === "Dashboard",
    directory = page === "Companies" && !company;
  const [index, init] = useState<Index>(),
    [result, update] = useState<Result>(),
    [error, fail] = useState(false);
  useEffect(() => {
    document.title = (company || page) + " | VisaInsights";
  }, [company, page]);
  const mode = directory
    ? "directory"
    : page === "Historical Records" || tab === "Historical records"
      ? "records"
      : "summary";
  const [number, setPage] = useState(0),
    [sort, setSort] = useState(directory ? 1 : 6),
    [desc, setDesc] = useState(true);
  const key = JSON.stringify([query, filters, mode]);
  const [prior, remember] = useState(key);
  if (key !== prior) {
    update(undefined);
    remember(key);
    setPage(0);
  }
  useEffect(() => {
    asset<Index>("index")
      .then(init)
      .catch(() => fail(true));
  }, []);
  React.useLayoutEffect(() => {
    if (!index || about) return;
    fail(false);
    const token = ++sequence;
    if (
      (mode === "summary" ||
        (number === 0 && desc && sort === (directory ? 1 : 6))) &&
      !company &&
      !query &&
      !Object.values(filters).some(Boolean)
    ) {
      update(mode === "summary" ? index.overview : index[mode]);
      return;
    }
    update(undefined);
    if (
      !company &&
      !query &&
      mode !== "summary" &&
      number < 10 &&
      desc &&
      sort === (directory ? 1 : 6) &&
      !Object.values(filters).some(Boolean)
    ) {
      asset<Item[]>(mode)
        .then((items) => {
          if (token === sequence)
            update({
              total: index[mode].total,
              items: items.slice(number * 8, number * 8 + 8),
            });
        })
        .catch(() => {
          if (token === sequence) fail(true);
        });
      return;
    }
    if (
      !company &&
      !query &&
      mode === "summary" &&
      filters.year &&
      Object.values(filters).filter(Boolean).length === 1
    ) {
      asset<Summary>(filters.year)
        .then((value) => {
          if (token === sequence) update(value);
        })
        .catch(() => {
          if (token === sequence) fail(true);
        });
      return;
    }
    worker.onmessage = ({ data }) => {
      if (data.token === token) data.error ? fail(true) : update(data.result);
    };
    worker.onerror = () => fail(true);
    const timer = setTimeout(
      () =>
        worker.postMessage({
          token,
          index,
          q: { company, query, filters, mode, page: number, sort, desc },
        }),
      query || filters.location || filters.title ? 240 : 0,
    );
    return () => {
      clearTimeout(timer);
      worker.onmessage = null;
    };
  }, [index, company, query, filters, mode, number, sort, desc]);
  const rows = result as Summary;

  const change = (k: string, v: string) =>
    set((prev) => ({
      ...prev,
      [k]: v,
      ...(k === "state" ? { location: "" } : {}),
      ...(k === "education" && v ? { category: "PERM" } : {}),
      ...(k === "category" && v !== "PERM" ? { education: "" } : {}),
    }));
  const reset = () => {
    set({});
    search("");
  };
  const year = (
    <select
      className="year"
      aria-label="Fiscal year"
      value={filters.year || ""}
      onChange={(e) => change("year", e.target.value)}
    >
      <option value="">FY 2022 – 2026</option>
      {index?.options.year.map((y) => (
        <option key={y} value={y}>
          FY {y}
        </option>
      ))}
    </select>
  );
  const field = (k: string, label: string, placeholder: string) => (
    <label>
      {label}
      {k === "location" || k === "title" ? (
        <input
          type="search"
          value={filters[k] || ""}
          placeholder={placeholder}
          onChange={(e) => change(k, e.target.value)}
        />
      ) : (
        <select
          value={filters[k] || ""}
          onChange={(e) => change(k, e.target.value)}
        >
          <option value="">{placeholder}</option>
          {index?.options[k]
            .filter(Boolean)
            .sort((a, b) =>
              k === "state"
                ? Number(a === "Unknown") - Number(b === "Unknown")
                : 0,
            )
            .map((v) => (
              <option key={v}>{v}</option>
            ))}
        </select>
      )}
    </label>
  );
  const low = Number(filters.wage || 0),
    high = Number(filters.max || 300000);
  const range = (
    <div className="range">
      Annual wage range
      <div
        style={{
          background:
            "linear-gradient(to right,#d2e1f2 " +
            low / 3000 +
            "%,#086ed1 " +
            low / 3000 +
            "% " +
            high / 3000 +
            "%,#d2e1f2 " +
            high / 3000 +
            "%)",
        }}
      >
        <input
          type="range"
          aria-label="Minimum annual offer"
          min="0"
          max="300000"
          step="5000"
          value={low}
          onChange={(e) =>
            change("wage", String(Math.min(+e.target.value, high - 5000)))
          }
        />
        <input
          type="range"
          aria-label="Maximum annual offer"
          min="0"
          max="300000"
          step="5000"
          value={high}
          onChange={(e) =>
            change(
              "max",
              +e.target.value === 300000
                ? ""
                : String(Math.max(+e.target.value, low + 5000)),
            )
          }
        />
      </div>
      <span>{money(low)}</span>
      <span>{high === 300000 ? "$300k+" : money(high)}</span>
    </div>
  );
  const pickCity = (v: string) => {
    const n = v.lastIndexOf(", ");
    set({ ...filters, state: v.slice(n + 2), location: v.slice(0, n) });
  };
  const hasFilters =
    !!query || Object.entries(filters).some(([k, v]) => k !== "year" && v);
  return (
    <>
      <header>
        <nav>
          <a className="brand" href="#Home">
            <svg aria-hidden="true" width="1.1em" viewBox="0 0 44 40">
              <path fill="#52aff5" d="M0 28h9v11H5zM11 20h9v19h-9z" />
              <path fill="#0676ce" d="M22 10h9v29h-9zM33 0h10v35l-4 4h-6z" />
              <path fill="#004f9e" d="M5 39L43 6v9L16 39z" />
            </svg>
            Visa<span>Insights</span>
          </a>
          {pages.map((p) => (
            <a
              key={p}
              aria-current={page === p ? "page" : undefined}
              className={page === p ? "active" : ""}
              href={"#" + p}
            >
              {p}
            </a>
          ))}
        </nav>
      </header>
      {(home || about) && (
        <div
          role="region"
          aria-label="Introduction"
          className={"hero " + (about ? "about" : "")}
        >
          <div className="intro">
            <h1>
              {about ? (
                "About VisaInsights"
              ) : (
                <>
                  Explore U.S. sponsorship
                  <br /> history by employer.
                </>
              )}
            </h1>
            <p>
              {about
                ? "A free research tool for international students and recent graduates exploring U.S. sponsorship history."
                : "Research five years of filings, occupations and offered wages."}
            </p>
            {home && (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    location.hash =
                      "Historical Records?" +
                      encodeURIComponent(
                        new FormData(e.currentTarget).get("q") as string,
                      );
                  }}
                >
                  <Search />
                  <input
                    name="q"
                    placeholder="Search a company or job title"
                    aria-label="Search records"
                  />
                  <button>Search</button>
                </form>
                <div className="try">
                  Try{" "}
                  {["Data Analyst", "Microsoft", "Accountant"].map((v) => (
                    <a
                      key={v}
                      href={"#Historical Records?" + encodeURIComponent(v)}
                    >
                      {v}
                    </a>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      <main>
        {about ? (
          <div className="grid story">
            <section>
              <h2>Why I built VisaInsights</h2>
              <p>
                I wanted to help students facing the same challenge I faced when
                researching employers. VisaInsights brings past filings, wages
                and work locations together in one place.
              </p>
              <h2>Where the data comes from</h2>
              <p>
                <a href="https://www.dol.gov/agencies/eta/foreign-labor/performance">
                  U.S. Department of Labor <ArrowUpRight size={18} />
                </a>{" "}
              </p>
              <div className="source">
                <FileText />
                <div>
                  <b>LCA disclosure data</b>H-1B, H-1B1 and E-3 filings
                </div>
              </div>
              <div className="source">
                <FileText />
                <div>
                  <b>PERM disclosure data</b>Permanent labor certification
                  applications
                </div>
              </div>
            </section>
            <div>
              <section className="notice">
                <h2>
                  <Info /> What a filing means
                </h2>
                <p>
                  A historical filing does not guarantee visa approval, a
                  current opening or future sponsorship.
                </p>
              </section>
              <section>
                <h2>Methodology</h2>
                {[
                  [
                    "Which years are included?",
                    "FY 2022–2026. Each case is counted once under its latest reported decision. A federal fiscal year runs from October through September.",
                  ],
                  [
                    "How are employers grouped?",
                    "Names are matched after standardizing capitalization, spacing and punctuation around legal endings such as Inc. and L.L.C. We retain the legal ending and internal punctuation such as the dot in AMAZON.COM. Subsidiaries and spelling variations can appear separately.",
                  ],
                  [
                    "How are wages calculated?",
                    "We use the lower offered wage, annualized using 2,080 hours, 52 weeks, 26 biweekly periods or 12 months. Missing estimates and those outside $10,000–$1 million are shown as a dash and excluded from medians. These estimates are not actual earnings.",
                  ],
                  [
                    "How is certification calculated?",
                    "Only the exact Certified status counts toward this share of all matching filings. Expired and withdrawn certifications remain separate. This is not a visa approval rate.",
                  ],
                ].map(([q, a]) => (
                  <details key={q}>
                    <summary>{q}</summary>
                    <p>{a}</p>
                  </details>
                ))}
              </section>
            </div>
          </div>
        ) : (
          <>
            {company && (
              <div className="crumb">
                <a href="#Companies">Companies</a> / {company}
              </div>
            )}
            <div className="heading">
              <h1>
                {company && <Mark name={company} />}
                {company ||
                  (home
                    ? "Sponsorship at a glance"
                    : dashboard
                      ? "Sponsorship dashboard"
                      : page)}{" "}
              </h1>
              {year}
            </div>
            {directory && (
              <p className="subtitle">
                Explore employers by historical sponsorship activity.
              </p>
            )}
            {page === "Historical Records" && (
              <p className="subtitle">
                Search individual U.S. Department of Labor filings.
              </p>
            )}
            {company && (
              <div className="tabs">
                {[
                  "Overview",
                  "Job titles",
                  "Locations",
                  "Historical records",
                ].map((t) => (
                  <button
                    aria-pressed={tab === t}
                    className={tab === t ? "active" : ""}
                    key={t}
                    onClick={() => select(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
            <div className={dashboard ? "layout" : ""}>
              {(!company || tab === "Historical records" || hasFilters) &&
                !home && (
                  <section
                    className={
                      "filters " +
                      (directory
                        ? "directory "
                        : dashboard
                          ? "side "
                          : "records ")
                    }
                  >
                    <div className="filterHead">
                      <h2>
                        <SlidersHorizontal /> Filters
                      </h2>
                      <button onClick={reset}>Reset</button>
                    </div>
                    <label className="lookup">
                      {dashboard ? "Employer" : ""}
                      <div>
                        <Search size={18} />
                        <input
                          type="search"
                          aria-label={
                            dashboard || directory
                              ? "Employer"
                              : "Employer or job title"
                          }
                          placeholder={
                            dashboard || directory
                              ? "Search employers"
                              : "Employer or job title"
                          }
                          value={query}
                          onChange={(e) => search(e.target.value)}
                        />
                      </div>
                    </label>
                    {(dashboard || company) &&
                      field("title", "Job title", "Search titles")}
                    {field("category", "Filing category", "All categories")}
                    {field("state", "State", "All states")}
                    {directory && field("title", "Job title", "Search titles")}
                    {!directory && field("location", "City", "City contains…")}
                    {!directory &&
                      field("status", "Case status", "All statuses")}
                    {!directory && range}
                    {!directory && (
                      <div className="education">
                        {field(
                          "education",
                          "Minimum education",
                          "All education levels",
                        )}
                        <p>
                          Choosing a level limits results to older PERM forms.
                          FY 2024 has partial coverage. FY 2025–2026 lack this
                          field.
                        </p>
                      </div>
                    )}
                    {!dashboard && (
                      <button onClick={reset}>Reset filters</button>
                    )}
                  </section>
                )}
              <div style={{ minWidth: 0 }}>
                {error ? (
                  <section>
                    Data could not load. Check your connection.{" "}
                    <button onClick={() => location.reload()}>Retry</button>
                  </section>
                ) : !result ||
                  (mode === "summary" ? !result.groups : !result.items) ? (
                  <section role="status">Loading historical data…</section>
                ) : !result.total ? (
                  <section>
                    {filters.education && Number(filters.year) > 2024 ? (
                      <>
                        Education data is unavailable for FY {filters.year}.{" "}
                        <button onClick={() => change("year", "")}>
                          Show available years
                        </button>{" "}
                        or{" "}
                        <button onClick={() => change("education", "")}>
                          clear education
                        </button>
                        .
                      </>
                    ) : (
                      "No matching filings. Try resetting your filters."
                    )}
                  </section>
                ) : mode !== "summary" ? (
                  <Table
                    data={result.items!}
                    total={result.total}
                    directory={directory}
                    page={number}
                    setPage={setPage}
                    sort={sort}
                    setSort={setSort}
                    desc={desc}
                    setDesc={setDesc}
                  />
                ) : tab !== "Overview" ? (
                  <Bars
                    rows={rows}
                    field={tab === "Locations" ? "location" : "title"}
                    label={"Top " + tab.toLowerCase()}
                    onPick={(v) => {
                      if (tab === "Locations") pickCity(v);
                      else change("title", v);
                      select("Historical records");
                    }}
                  />
                ) : (
                  <>
                    <Metrics company={company} rows={rows} full={dashboard} />
                    <div className="grid">
                      {home && (
                        <Bars
                          rows={rows}
                          field="company"
                          label="Top employers"
                        />
                      )}
                      <Trend rows={rows} education={!!filters.education} />
                      {!home && (
                        <>
                          <Donut
                            rows={rows}
                            company={company}
                            pick={(v) => change("category", v)}
                          />
                          {company ? (
                            <Bars
                              rows={rows}
                              field="title"
                              label="Top job titles"
                              onPick={(v) => change("title", v)}
                            />
                          ) : (
                            <Bars
                              rows={rows}
                              field="company"
                              label="Top employers"
                            />
                          )}
                          {company ? (
                            <Bars
                              rows={rows}
                              field="location"
                              label="Top worksite locations"
                              onPick={pickCity}
                            />
                          ) : (
                            <Bars
                              rows={rows}
                              field="title"
                              label="Top job titles"
                              onPick={(v) => change("title", v)}
                            />
                          )}
                          {dashboard && (
                            <>
                              <Bars
                                rows={rows}
                                field="location"
                                label="Top cities"
                                onPick={pickCity}
                              />
                              <Bars
                                rows={rows}
                                field="status"
                                label="Case outcomes"
                                onPick={(v) => change("status", v)}
                              />
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </main>
      <div className="credit" role="contentinfo">
        <a href="#About">U.S. Department of Labor · FY 2022–2026</a> · Latest
        decision per case · <a href="#About">Methodology</a>
      </div>
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
function render() {
  root.render(
    <App
      key={location.hash}
      route={location.hash.slice(1).split("?")[0] || "Home"}
    />,
  );
  window.scrollTo(0, 0);
}
window.onhashchange = render;
render();
