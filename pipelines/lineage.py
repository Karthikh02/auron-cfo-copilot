import uuid
from datetime import datetime, timezone
from typing import Dict, Any


def create_import_job(organisation_id: str, file_name: str, source_type: str) -> Dict[str, Any]:
    """Generates unique tracking IDs for an uploaded file batch."""
    return {
        "organisation_id": organisation_id,
        "import_job_id": f"JOB-{uuid.uuid4().hex[:10].upper()}",
        "source_file_id": f"FILE-{uuid.uuid4().hex[:10].upper()}",
        "source_file_name": file_name,
        "source_type": source_type,
        "imported_at": datetime.now(timezone.utc).isoformat(),
    }


def attach_row_lineage(row_dict: Dict[str, Any], job_meta: Dict[str, Any], row_number: int) -> Dict[str, Any]:
    """Attaches source file, job ID, and 1-based Excel/CSV row index to each record."""
    return {
        **job_meta,
        "source_row_number": row_number,
        **row_dict,
    }