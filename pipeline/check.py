import duckdb
db=duckdb.connect()
db.execute("create view records as select * from 'data/filings.parquet'")
assert db.execute("select count(*)=count(distinct id) and count(distinct source)=25 from records").fetchone()[0]
assert db.execute("select count(*) from records where year(decision_date+interval 3 months)!=fy").fetchone()[0]==0
assert db.execute("select count(*) from (select case_id,max(decision::date) d from read_parquet('data/stage/*.parquet',union_by_name=true) group by case_id) full join records on id=case_id where decision_date is distinct from d").fetchone()[0]==0
print(db.execute("select wage_quality,count(*) from records group by all").fetchall())


assert db.execute("select count(distinct source) from read_parquet('data/stage/*.parquet',union_by_name=true)").fetchone()[0]==26
assert db.execute("select count(*) from 'data/stage/LCA*2023_Q1.parquet' a join records r on a.case_id=r.id where r.source<>a.source and r.decision_date>=a.decision::date").fetchone()[0]==98735
print('All case, date and coverage checks passed')
