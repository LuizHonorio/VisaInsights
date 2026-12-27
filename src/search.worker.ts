import { employerKey } from "./employer";
import type { Index, RequestData, Result, Row, Item } from "./data";
let meta: Index;
type Column = Uint32Array | Uint16Array | Uint8Array;
const cols: Record<string, Column> = {},
  labels: Record<string, string[]> = {};
const loaded = new Set<number>();
async function decompress(file: string) {
  const response = await fetch("/fy26-v2/" + file + ".bin");
  if (!response.ok || !response.body) throw Error(file);
  return new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  );
}
async function chunk([start, end]: Index["chunks"][number]) {
  if (loaded.has(start)) return;
  const buffer = await (await decompress(String(start))).arrayBuffer();
  let pos = 0;
  for (const [key, [width]] of Object.entries(meta.fields)) {
    const Type =
      width === 4 ? Uint32Array : width === 2 ? Uint16Array : Uint8Array;
    const n = (end - start) * width;
    cols[key] ??= new Type(meta.n);
    cols[key].set(
      pos % width === 0
        ? new Type(buffer, pos, end - start)
        : new Type(buffer.slice(pos, pos + n)),
      start,
    );
    pos += n;
  }
  if (pos !== buffer.byteLength) throw Error("Invalid partition");
  loaded.add(start);
}
async function prepare(q: RequestData) {
  const chunks = meta.chunks.filter(
    ([, , lo, hi]) => !q.company || (q.company >= lo && q.company <= hi),
  );
  const keys = [
    "company",
    "status",
    "category",
    "year",
    "education",
    "state",
    "date",
    "location",
  ];
  if (q.mode !== "directory" || q.filters.title) keys.push("title");
  await Promise.all(
    keys.map(async (k) => {
      labels[k] ??= await (await decompress(k)).json();
    }),
  );
  for (let i = 0; i < chunks.length; i += 4)
    await Promise.all(chunks.slice(i, i + 4).map(chunk));
  return chunks;
}
function median(values: Uint32Array) {
  if (!values.length) return null;
  values.sort();
  return (values[values.length >> 1] + values[(values.length - 1) >> 1]) / 200;
}
function wages(ids: Uint32Array) {
  const a = new Uint32Array(ids.length);
  let n = 0;
  for (const i of ids) if (cols.wage[i]) a[n++] = cols.wage[i];
  return median(a.subarray(0, n));
}
function summary(ids: Uint32Array): Result {
  const groups: Record<string, [string, number][]> = {};
  let unique = 0,
    certified = 0;
  for (const key of [
    "company",
    "year",
    "location",
    "title",
    "status",
    "category",
  ]) {
    const counts = new Uint32Array(labels[key].length),
      col = cols[key];
    for (const i of ids) counts[col[i]]++;
    const top: number[] = [];
    for (let i = 0; i < counts.length; i++)
      if (counts[i]) {
        if (key === "company") unique++;
        if (top.length < 5 || counts[i] > counts[top[4]]) {
          top.push(i);
          top.sort((a, b) => counts[b] - counts[a]);
          top.length = Math.min(5, top.length);
        }
      }
    if (key === "status")
      certified = counts[labels.status.indexOf("Certified")] || 0;
    groups[key] = top.map((i) => [labels[key][i], counts[i]]);
  }
  return { total: ids.length, groups, unique, certified, median: wages(ids) };
}
function directory(ids: Uint32Array) {
  const items: Item[] = [];
  const h = labels.category.indexOf("H-1B"),
    p = labels.category.indexOf("PERM");
  for (let a = 0; a < ids.length;) {
    const code = cols.company[ids[a]],
      company = labels.company[code];
    let b = a,
      h1 = 0,
      perm = 0;
    while (b < ids.length && cols.company[ids[b]] === code) {
      const v = cols.category[ids[b++]];
      if (v === h) h1++;
      if (v === p) perm++;
    }
    items.push({
      r: { company },
      cells: [
        company,
        b - a,
        wages(ids.subarray(a, b)),
        h1,
        perm,
        labels.year[cols.year[ids[b - 1]]],
      ],
    });
    a = b;
  }
  return items;
}
function matches(q: RequestData, chunks: Index["chunks"]) {
  const company = q.company ? labels.company.indexOf(q.company) : -1;
  const query = q.query.trim().toUpperCase();
  const companyQuery = employerKey(query);
  const mask = (key: string) =>
    query
      ? Uint8Array.from(labels[key], (s) =>
          Number(s.includes(key === "company" ? companyQuery : query)),
        )
      : null;
  const co = mask("company"),
    title =
      q.mode === "directory" || q.mode === "summary" ? null : mask("title");
  const role = q.filters.title?.trim().toUpperCase();
  const titles = role
    ? Uint8Array.from(labels.title, (s) => Number(s.includes(role)))
    : null;
  const max = Number(q.filters.max || 0) * 100;
  const city = q.filters.location?.trim().toUpperCase();
  const places = city
    ? Uint8Array.from(labels.location, (s) =>
        Number(s.slice(0, s.lastIndexOf(", ")).includes(city)),
      )
    : null;
  const tests = Object.entries(q.filters)
    .filter(
      ([k, v]) =>
        v && !["wage", "max", "title"].includes(k) && k !== "location",
    )
    .map(([k, v]) => ({ col: cols[k], value: labels[k].indexOf(v) }));
  const min = Number(q.filters.wage || 0) * 100;
  const ids = new Uint32Array(chunks.reduce((n, [a, b]) => n + b - a, 0));
  let n = 0;
  for (const [a, b] of chunks) {
    loop: for (let i = a; i < b; i++) {
      if (q.company && cols.company[i] !== company) continue;
      if (co && !co[cols.company[i]] && !title?.[cols.title[i]]) continue;
      if (titles && !titles[cols.title[i]]) continue;
      if (max && (!cols.wage[i] || cols.wage[i] > max)) continue;
      if (places && !places[cols.location[i]]) continue;
      if (cols.wage[i] < min) continue;
      for (const t of tests) if (t.col[i] !== t.value) continue loop;
      ids[n++] = i;
    }
  }
  return ids.subarray(0, n);
}
let previous = "",
  ids = new Uint32Array(0) as Uint32Array,
  items: Item[] = [];
const idCache = new Map<number, string[]>();
async function loadIds(a: number) {
  const list = idCache.get(a) ?? (await (await decompress("ids" + a)).json());
  if (idCache.size >= 2 && !idCache.has(a))
    idCache.delete(idCache.keys().next().value!);
  idCache.set(a, list);
  return list;
}
async function run(q: RequestData): Promise<Result> {
  const { page, ...params } = q,
    key = JSON.stringify(params),
    offset = page * 8;
  if (key !== previous) {
    previous = "";
    const chunks = await prepare(q);
    ids = matches(q, chunks);
    items = [];
    if (q.mode === "summary") return summary(ids);
    const direction = q.desc ? -1 : 1;
    if (q.mode === "directory") {
      items = directory(ids);
      items.sort((a, b) => {
        const v = a.cells[q.sort],
          w = b.cells[q.sort];
        return v === w
          ? 0
          : v === null
            ? 1
            : w === null
              ? -1
              : direction * (v > w ? 1 : -1);
      });
    } else {
      const col =
        cols[
          [
            "company",
            "title",
            "category",
            "location",
            "wage",
            "status",
            "date",
          ][q.sort]
        ];
      // Stable counting sort for low-cardinality dictionary codes, including dates.
      if (col.BYTES_PER_ELEMENT <= 2 && ids.length > 10000) {
        const counts = new Uint32Array(
          col.BYTES_PER_ELEMENT === 1 ? 256 : 65536,
        );
        for (const id of ids) counts[col[id]]++;
        let cursor = 0;
        for (let j = 0; j < counts.length; j++) {
          const i = q.desc ? counts.length - 1 - j : j;
          const n = counts[i];
          counts[i] = cursor;
          cursor += n;
        }
        const sorted = new Uint32Array(ids.length);
        for (const id of ids) sorted[counts[col[id]]++] = id;
        ids = sorted;
      } else if (q.sort === 4) {
        ids.sort((a, b) =>
          !col[a] || !col[b]
            ? Number(!col[a]) - Number(!col[b])
            : direction * (col[a] - col[b]),
        );
      } else ids.sort((a, b) => direction * (col[a] - col[b]));
    }
    previous = key;
  }
  if (q.mode === "directory")
    return { total: items.length, items: items.slice(offset, offset + 8) };
  const pageIds = Array.from(ids.slice(offset, offset + 8));
  const names = new Map<number, string[]>();
  await Promise.all(
    meta.chunks
      .filter(([a, b]) => pageIds.some((i) => i >= a && i < b))
      .map(async ([a]) => names.set(a, await loadIds(a))),
  );
  return {
    total: ids.length,
    items: pageIds.map((i) => {
      const start = meta.chunks.find(([a, b]) => i >= a && i < b)![0];
      const r = {
        id: names.get(start)![i - start],
        wage: cols.wage[i] ? cols.wage[i] / 100 : null,
      } as Row;
      for (const k of Object.keys(labels))
        Object.assign(r, { [k]: labels[k][cols[k][i]] });
      return {
        r,
        cells: [
          r.company,
          r.title,
          r.category,
          r.location,
          r.wage,
          r.status,
          r.date,
        ],
      };
    }),
  };
}
let active = false,
  pending: MessageEvent | undefined;
self.onmessage = async (e) => {
  pending = e;
  if (active) return;
  active = true;
  while (pending) {
    const { token, q, index } = pending.data;
    pending = undefined;
    meta = index;
    try {
      self.postMessage({ token, result: await run(q) });
    } catch (err) {
      self.postMessage({ token, error: String(err) });
    }
  }
  active = false;
};
