// SPDX-License-Identifier: Apache-2.0
//
// Digital export (JSON + CSV) for a clinical visit/encounter summary —
// diagnoses and medications only. Billing (PhilHealth/RVS), lab ordering,
// and general orders (ServiceRequest) are out of scope for this app, so
// every export explicitly states that rather than silently omitting it —
// an export that looks complete but is quietly missing sections is worse
// than one that's upfront about its own scope.

export const EXCLUDED_SECTIONS = [
  'Billing / PhilHealth claim coding (RVS)',
  'Laboratory orders and results',
  'General orders (ServiceRequest)',
] as const;

export interface ExportDiagnosis {
  code: string;
  display: string;
  system: string; // e.g. ICD10_SYSTEM
}

export interface ExportMedication {
  code: string;
  display: string;
  system: string; // e.g. ATC_SYSTEM
  form?: string;
  instructions?: string;
}

export interface EncounterExportData {
  patientName: string;
  patientId?: string;
  practitionerName: string;
  organizationName?: string;
  locationName?: string;
  visitDate: string; // ISO 8601
  diagnoses: ExportDiagnosis[];
  medications: ExportMedication[];
  notes?: string;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function safeFileNamePart(value: string): string {
  return value.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '') || 'unknown';
}

/**
 * Exports the encounter as a structured JSON document. Includes an explicit
 * `excludedSections` field so any downstream system consuming this file
 * knows those sections were never populated, rather than assuming an empty
 * array means "confirmed none."
 */
export function downloadEncounterJson(data: EncounterExportData): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    excludedSections: EXCLUDED_SECTIONS,
    encounter: data,
  };
  const filename = `visit-summary_${safeFileNamePart(data.patientName)}_${safeFileNamePart(data.visitDate)}.json`;
  triggerDownload(filename, JSON.stringify(payload, null, 2), 'application/json');
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Exports the encounter as CSV — one row per diagnosis, then one row per
 * medication, each tagged with a `recordType` column so the two are easy to
 * filter apart after import into a spreadsheet. A trailing comment row
 * documents excluded sections, since CSV has no metadata field to carry
 * that the way the JSON export's `excludedSections` key does.
 */
export function downloadEncounterCsv(data: EncounterExportData): void {
  const headers = [
    'recordType',
    'patientName',
    'patientId',
    'practitionerName',
    'organizationName',
    'locationName',
    'visitDate',
    'code',
    'system',
    'display',
    'formOrInstructions',
  ];

  const rows: string[][] = [];

  for (const dx of data.diagnoses) {
    rows.push([
      'diagnosis',
      data.patientName,
      data.patientId ?? '',
      data.practitionerName,
      data.organizationName ?? '',
      data.locationName ?? '',
      data.visitDate,
      dx.code,
      dx.system,
      dx.display,
      '',
    ]);
  }

  for (const med of data.medications) {
    rows.push([
      'medication',
      data.patientName,
      data.patientId ?? '',
      data.practitionerName,
      data.organizationName ?? '',
      data.locationName ?? '',
      data.visitDate,
      med.code,
      med.system,
      med.display,
      [med.form, med.instructions].filter(Boolean).join(' — '),
    ]);
  }

  const lines = [headers.join(','), ...rows.map((r) => r.map(csvEscape).join(','))];
  lines.push('');
  lines.push(`# Excluded from this export: ${EXCLUDED_SECTIONS.join('; ')}`);

  const filename = `visit-summary_${safeFileNamePart(data.patientName)}_${safeFileNamePart(data.visitDate)}.csv`;
  triggerDownload(filename, lines.join('\n'), 'text/csv');
}