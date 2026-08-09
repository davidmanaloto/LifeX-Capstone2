import { useCallback, useEffect, useState } from 'react';
import { useMedplum } from '@medplum/react';
import type { Appointment } from '@medplum/fhirtypes';

interface UseAppointmentsResult {
  appointments: Appointment[];
  loading: boolean;
  error: Error | undefined;
  reload: () => Promise<void>;
}

// Server page size per request. Kept well under typical server maximums;
// we page through with _offset rather than relying on a single large _count.
const PAGE_SIZE = 100;

// Hard ceiling on total appointments fetched, purely as a safety valve against
// runaway pagination (e.g. a misbehaving server that never returns < PAGE_SIZE).
// This is much higher than any realistic "appointments in view" count.
const MAX_TOTAL = 5000;

export function useAppointments(): UseAppointmentsResult {
  const medplum = useMedplum();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | undefined>(undefined);

  const reload = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(undefined);
    try {
      const all: Appointment[] = [];
      let offset = 0;

      // Page through all results instead of capping at a single page.
      // The old implementation used a fixed _count: 100 with no follow-up
      // request, silently truncating the list for any hospital with more
      // than 100 appointments in the default search window.
      for (;;) {
        const page = await medplum.searchResources('Appointment', {
          _count: PAGE_SIZE,
          _offset: offset,
          _sort: '-date',
        });
        all.push(...page);

        if (page.length < PAGE_SIZE || all.length >= MAX_TOTAL) {
          break;
        }
        offset += PAGE_SIZE;
      }

      setAppointments(all);
    } catch (err) {
      // Surface the failure instead of leaving `appointments` as an empty
      // array, which the page can't distinguish from "genuinely no results."
      setError(err instanceof Error ? err : new Error(String(err)));
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [medplum]);

  useEffect(() => {
    reload().catch((err) => {
      // reload() already handles its own errors internally; this catch is
      // just a safety net in case something throws outside that try/catch.
      console.error('Failed to load appointments', err);
      setLoading(false);
    });
  }, [reload]);

  return { appointments, loading, error, reload };
}