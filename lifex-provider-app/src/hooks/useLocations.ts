import { useCallback, useEffect, useState } from 'react';
import { useMedplum } from '@medplum/react';
import type { Location } from '@medplum/fhirtypes';

interface UseLocationsResult {
  locations: Location[];
  loading: boolean;
  error: Error | undefined;
  reload: () => Promise<void>;
}

// Server page size per request. Kept well under typical server maximums;
// we page through with _offset rather than relying on a single large _count.
const PAGE_SIZE = 100;

// Hard ceiling on total locations fetched, purely as a safety valve against
// runaway pagination. Far higher than any realistic building/ward/room/bed count.
const MAX_TOTAL = 5000;

export function useLocations(): UseLocationsResult {
  const medplum = useMedplum();
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | undefined>(undefined);

  const reload = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(undefined);
    try {
      const all: Location[] = [];
      let offset = 0;

      // Page through all results instead of capping at a single page. The
      // old implementation used a fixed _count: 100 with no follow-up
      // request, silently truncating the list for any hospital with more
      // than 100 locations (buildings/wings/wards/rooms/beds add up fast).
      for (;;) {
        const page = await medplum.searchResources('Location', {
          _count: PAGE_SIZE,
          _offset: offset,
        });
        all.push(...page);

        if (page.length < PAGE_SIZE || all.length >= MAX_TOTAL) {
          break;
        }
        offset += PAGE_SIZE;
      }

      setLocations(all);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      setLocations([]);
    } finally {
      setLoading(false);
    }
  }, [medplum]);

  useEffect(() => {
    reload().catch((err) => {
      console.error('Failed to load locations', err);
      setLoading(false);
    });
  }, [reload]);

  return { locations, loading, error, reload };
}