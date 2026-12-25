"use client";
import { useEffect } from "react";
import {
  parseReportPdfAppearance,
  REPORT_PDF_APPEARANCES,
  REPORT_PDF_APPEARANCE_STORAGE_KEY,
} from "@/lib/reports/pdf-appearance";

export function PdfAppearancePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  useEffect(() => {
    try {
      onChange(
        parseReportPdfAppearance(
          window.localStorage.getItem(REPORT_PDF_APPEARANCE_STORAGE_KEY),
        ),
      );
    } catch {
      /* Browser storage is optional. */
    }
  }, [onChange]);
  return (
    <label>
      PDF görünümü
      <select
        className="field"
        value={value}
        onChange={(event) => {
          const selected = parseReportPdfAppearance(event.currentTarget.value);
          onChange(selected);
          try {
            window.localStorage.setItem(
              REPORT_PDF_APPEARANCE_STORAGE_KEY,
              selected,
            );
          } catch {
            /* Use the in-memory setting. */
          }
        }}
      >
        {REPORT_PDF_APPEARANCES.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
