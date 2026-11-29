# Auron CFO Data Engine - Data Dictionary

## Normalised Fields & Pipeline Stages
- Core fields: transaction_date, amount, amount_in, amount_out, currency, category, department, branch, reference, description, source_type, import_job_id, row_id, validation_status.
- Pipeline modules: pipelines/ingestion.py, pipelines/validation.py, pipelines/deduplication.py, pipelines/categorisation.py, pipelines/lineage.py, pipelines/db_writer.py, pipelines/service.py.
- Analytics modules: analytics/aggregations.py, analytics/trends.py, analytics/forecast_prep.py, analytics/quality_metrics.py, analytics/intelligence.py.
- Sample & Demo Assets: sample_data/templates/*.csv and sample_data/synthetic_demo/mandatory_december_demo.xlsx.
