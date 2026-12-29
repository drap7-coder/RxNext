"""Bronze claim ingestion contract. Replace read_source with the tenant datasource adapter."""
REQUIRED = {"source_record_id", "claim_id", "member_id", "ndc", "service_date", "plan_paid", "member_paid"}

def ingest(rows):
    seen = set()
    for row in rows:
        missing = REQUIRED - row.keys()
        if missing:
            raise ValueError(f"claim missing fields: {sorted(missing)}")
        key = row["source_record_id"]
        if not key or key in seen:
            raise ValueError("missing or duplicate source record")
        seen.add(key)
        yield {**row, "_source_system": row.get("_source_system", "pbm"), "_immutable": True}
