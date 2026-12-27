import duckdb
print(duckdb.sql("select source,count(*) from 'data/filings.parquet' group by all order by source").fetchall())
import duckdb
print(duckdb.sql("select source,min(decision),max(decision) from 'data/stage/LCA*2023*.parquet' group by all").fetchall())
print(duckdb.sql("select f.source,count(*),count(*) filter(f.decision_date=a.decision::date) from 'data/stage/LCA*2023_Q1.parquet' a join 'data/filings.parquet' f on a.case_id=f.id group by all").fetchall())
