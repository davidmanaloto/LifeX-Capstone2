// SPDX-License-Identifier: Apache-2.0
//
// Printable visit summary — the "physical" export counterpart to
// encounterExport.ts's JSON/CSV downloads. Uses the browser's native
// print-to-PDF rather than adding a PDF-generation dependency, since the
// app has no existing PDF library and this is demo/capstone scope.
//
// Like the digital export, this explicitly states which sections were not
// included (billing, lab orders, general orders) instead of silently
// omitting them — a printed medical document that looks complete but is
// quietly missing sections is a worse failure mode than one that says so.

import type { JSX } from 'react';
import { Button, Group, Stack, Table, Text, Title, Divider } from '@mantine/core';
import { IconPrinter } from '@tabler/icons-react';
import type { EncounterExportData } from '../../utils/encounterExport';
import { EXCLUDED_SECTIONS } from '../../utils/encounterExport';

interface EncounterSummaryPrintViewProps {
  data: EncounterExportData;
}

const PRINT_STYLES = `
  @media print {
    .no-print { display: none !important; }
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
`;

export function EncounterSummaryPrintView({ data }: EncounterSummaryPrintViewProps): JSX.Element {
  return (
    <Stack gap="md">
      <style>{PRINT_STYLES}</style>

      <Group justify="flex-end" className="no-print">
        <Button leftSection={<IconPrinter size={16} />} onClick={() => window.print()}>
          Print / Save as PDF
        </Button>
      </Group>

      <div>
        <Title order={2}>Visit Summary</Title>
        <Text size="sm" c="dimmed">
          Generated {new Date().toLocaleString()}
        </Text>
      </div>

      <Divider />

      <Stack gap={4}>
        <Text size="sm">
          <strong>Patient:</strong> {data.patientName}
          {data.patientId ? ` (ID: ${data.patientId})` : ''}
        </Text>
        <Text size="sm">
          <strong>Attending Practitioner:</strong> {data.practitionerName}
        </Text>
        {data.organizationName && (
          <Text size="sm">
            <strong>Facility:</strong> {data.organizationName}
            {data.locationName ? ` — ${data.locationName}` : ''}
          </Text>
        )}
        <Text size="sm">
          <strong>Visit Date:</strong> {new Date(data.visitDate).toLocaleString()}
        </Text>
      </Stack>

      <Divider />

      <div>
        <Title order={4} mb="xs">
          Diagnoses
        </Title>
        {data.diagnoses.length === 0 ? (
          <Text size="sm" c="dimmed">
            No diagnoses recorded for this visit.
          </Text>
        ) : (
          <Table withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>ICD-10 Code</Table.Th>
                <Table.Th>Diagnosis</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.diagnoses.map((dx) => (
                <Table.Tr key={dx.code}>
                  <Table.Td>{dx.code}</Table.Td>
                  <Table.Td>{dx.display}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </div>

      <div>
        <Title order={4} mb="xs">
          Medications Prescribed
        </Title>
        {data.medications.length === 0 ? (
          <Text size="sm" c="dimmed">
            No medications prescribed for this visit.
          </Text>
        ) : (
          <Table withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Generic Name</Table.Th>
                <Table.Th>Form / Strength</Table.Th>
                <Table.Th>Instructions</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.medications.map((med) => (
                <Table.Tr key={med.code}>
                  <Table.Td>{med.display}</Table.Td>
                  <Table.Td>{med.form ?? '—'}</Table.Td>
                  <Table.Td>{med.instructions ?? '—'}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </div>

      {data.notes && (
        <div>
          <Title order={4} mb="xs">
            Notes
          </Title>
          <Text size="sm">{data.notes}</Text>
        </div>
      )}

      <Divider />

      <Text size="xs" c="dimmed">
        This summary does not include: {EXCLUDED_SECTIONS.join('; ')}. These are outside this system's current
        scope and are not reflected above.
      </Text>
    </Stack>
  );
}