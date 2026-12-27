export type Row = {
  id: string;
  company: string;
  title: string;
  location: string;
  state: string;
  category: string;
  year: string;
  status: string;
  education: string;
  wage: number | null;
  date: string;
};
export type Summary = {sparks?:number[][];
  total: number;
  unique: number;
  median: number | null;
  certified: number;
  groups: Record<string, [string, number][]>;
};
export type Index = {
  n: number;
  fields: Record<string, [number, number]>;
  chunks: [number, number, string, string][];
  options: Record<string, string[]>;
  overview: Summary;
  directory: Result;
  records: Result;
};
export type RequestData = {
  company?: string;
  query: string;
  filters: Record<string, string>;
  mode: string;
  sort: number;
  desc: boolean;
  page: number;
};
export type Item = {
  r: Partial<Row> & { company: string };
  cells: (string | number | null)[];
};
export type Result = Partial<Summary> & { total: number; items?: Item[] };
