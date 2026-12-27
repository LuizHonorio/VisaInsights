from pathlib import Path
import fastexcel,polars as pl,hashlib
root=Path(__file__).resolve().parents[1]/'data'
(root/'stage').mkdir(exist_ok=True)
import sys
for f in sorted((root/'raw').glob('*.xlsx'),reverse='--reverse' in sys.argv):
 out=root/'stage'/(f.stem+'.parquet')
 if out.exists():continue
 lca=f.name.startswith('LCA')
 new='New_Form' in f.name or (not lca and f.stem[-7:-3]>='2025')
 cols='CASE_NUMBER CASE_STATUS RECEIVED_DATE DECISION_DATE JOB_TITLE '.split()
 cols+=('EMP_BUSINESS_NAME PRIMARY_WORKSITE_CITY PRIMARY_WORKSITE_STATE JOB_OPP_WAGE_FROM JOB_OPP_WAGE_TO JOB_OPP_WAGE_PER PWD_SOC_CODE' if new else 'EMPLOYER_NAME WORKSITE_CITY WORKSITE_STATE '+('WAGE_RATE_OF_PAY_FROM WAGE_RATE_OF_PAY_TO WAGE_UNIT_OF_PAY SOC_CODE VISA_CLASS' if lca else 'WAGE_OFFER_FROM WAGE_OFFER_TO WAGE_OFFER_UNIT_OF_PAY PW_SOC_CODE MINIMUM_EDUCATION')).split()
 keys='case_id status received decision title company city state wage_from wage_to unit soc'.split()+([] if new else ['visa' if lca else 'education'])
 if 'New_Form' in f.name:cols.pop();keys.pop()
 sheet=fastexcel.read_excel(f).load_sheet(0,use_columns=cols,dtypes='string')
 df=sheet.to_polars().rename(dict(zip(cols,keys)))
 df=df.with_columns(pl.lit(f.name).alias('source'),pl.lit(int(f.stem[-7:-3])).alias('fy'))
 print(f.name,df.height,df['decision'][0],df['unit'].unique().to_list(),flush=True)
 df.write_parquet(out.with_suffix('.tmp'))
 out.with_suffix('.tmp').replace(out)
 del df,sheet
