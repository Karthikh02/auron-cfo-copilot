import csv
import io
from decimal import Decimal
from django.http import HttpResponse
from django.utils import timezone


def _pdf_escape(text):
    return str(text).replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_simple_pdf(title, metadata_lines, headers, rows):
    """Generates a valid single/multi-page PDF document using pure Python."""
    lines = [title, ""]
    lines.extend(metadata_lines)
    lines.append("")
    lines.append(" | ".join(headers))
    lines.append("-" * 95)
    for row in rows:
        lines.append(" | ".join(str(cell)[:22] for cell in row))

    lines_per_page = 46
    pages = [lines[i:i + lines_per_page] for i in range(0, len(lines), lines_per_page)] or [["Empty report"]]

    objects = []
    # 1: Catalog, 2: Pages, 3: Font
    objects.append("<< /Type /Catalog /Pages 2 0 R >>")
    page_obj_nums = []
    content_obj_nums = []
    next_id = 4

    for _ in pages:
        page_obj_nums.append(next_id)
        content_obj_nums.append(next_id + 1)
        next_id += 2

    kids = " ".join(f"{n} 0 R" for n in page_obj_nums)
    objects.append(f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>")
    objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>")

    for page_lines, p_num, c_num in zip(pages, page_obj_nums, content_obj_nums):
        stream_cmds = ["BT", "/F1 9 Tf", "40 770 Td", "14 TL"]
        for idx, line in enumerate(page_lines):
            escaped = _pdf_escape(line)
            if idx == 0:
                stream_cmds.append(f"({escaped}) Tj")
            else:
                stream_cmds.append(f"T* ({escaped}) Tj")
        stream_cmds.append("ET")
        stream_data = "\n".join(stream_cmds).encode("latin-1", errors="replace")

        objects.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 3 0 R >> >> /Contents {c_num} 0 R >>"
        )
        objects.append(
            f"<< /Length {len(stream_data)} >>\nstream\n{stream_data.decode('latin-1')}\nendstream"
        )

    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{idx} 0 obj\n{obj}\nendobj\n".encode("latin-1"))

    xref_offset = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("latin-1"))

    out.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
        f"startxref\n{xref_offset}\n%%EOF".encode("latin-1")
    )
    return bytes(out)


def render_finance_report(org, kind, period, fmt, qs):
    records = list(qs)
    total_amount = sum((Decimal(str(r.amount or 0)) for r in records), Decimal("0.00"))
    total_paid = sum((Decimal(str(r.paid_amount or 0)) for r in records), Decimal("0.00"))
    total_outstanding = sum((Decimal(str(r.outstanding or 0)) for r in records), Decimal("0.00"))
    generated_at = timezone.now().strftime("%Y-%m-%d %H:%M UTC")
    currency = getattr(org, "base_currency", "INR") or "INR"
    period_label = period or "All periods"

    headers = [
        "Type", "Name", "Reference", "Date", "Due date",
        "Period", "Department", "Amount", "Paid amount", "Outstanding", "Status",
    ]
    rows = [
        [
            r.record_type, r.name, r.reference, str(r.document_date or ""),
            str(r.due_date or ""), r.period, r.department,
            str(r.amount), str(r.paid_amount), str(r.outstanding), r.status,
        ]
        for r in records
    ]

    if fmt == "xlsx":
        import openpyxl

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Finance Report"
        ws.append([f"Auron CFO Copilot - {kind.upper()} Report"])
        ws.append(["Organisation", org.name, "Currency", currency])
        ws.append(["Period", period_label, "Generated", generated_at])
        ws.append(["Source", "Actual / Imported Finance Records", "Total Amount", float(total_amount)])
        ws.append([])
        ws.append(headers)
        for row in rows:
            ws.append(row)
        ws.append([])
        ws.append(["TOTAL", "", "", "", "", "", "", float(total_amount), float(total_paid), float(total_outstanding), ""])

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        response = HttpResponse(
            buf.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = f'attachment; filename="auron-{kind}-report.xlsx"'
        return response

    if fmt == "pdf":
        meta = [
            f"Organisation: {org.name} | Currency: {currency}",
            f"Period: {period_label} | Generated: {generated_at}",
            f"Data Source: Actual / Imported Finance Records | Total Amount: {currency} {total_amount}",
            f"Total Paid: {currency} {total_paid} | Total Outstanding: {currency} {total_outstanding}",
        ]
        pdf_bytes = build_simple_pdf(
            f"Auron CFO Copilot - {kind.upper()} Report",
            meta,
            ["Type", "Name", "Ref", "Period", "Amount", "Outstanding", "Status"],
            [
                [r.record_type, r.name, r.reference or "-", r.period or "-", r.amount, r.outstanding, r.status]
                for r in records
            ],
        )
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="auron-{kind}-report.pdf"'
        return response

    response = HttpResponse(content_type="text/csv")
    response["Content-Disposition"] = f'attachment; filename="auron-{kind}-report.csv"'
    writer = csv.writer(response)
    writer.writerow(["Organisation", org.name, "Period", period_label, "Currency", currency, "Generated", generated_at])
    writer.writerow(headers)
    for row in rows:
        writer.writerow(row)
    writer.writerow(["TOTAL", "", "", "", "", "", "", str(total_amount), str(total_paid), str(total_outstanding), ""])
    return response
