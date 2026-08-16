import { Box, Button, Container, Group, Paper, Stack, Text, TextInput, Title, Grid, Badge } from '@mantine/core';
import { useMedplum } from '@medplum/react';
import { IconSearch, IconUserPlus, IconMapPin, IconPhone, IconIdBadge2 } from '@tabler/icons-react';
import { useState, useEffect } from 'react';
import { useDebouncedValue } from '@mantine/hooks';
import type { Patient } from '@medplum/fhirtypes';
import { useNavigate } from 'react-router';
import { formatHumanName } from '@medplum/core';

export function ReceptionistPatientSearchPage() {
  const calculateAge = (dobString: string | undefined) => {
    if (!dobString) return '?';
    const dob = new Date(dobString);
    const ageDifMs = Date.now() - dob.getTime();
    const ageDate = new Date(ageDifMs); 
    return Math.abs(ageDate.getUTCFullYear() - 1970);
  };
  const medplum = useMedplum();
  const navigate = useNavigate();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery] = useDebouncedValue(searchQuery, 300);
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (debouncedQuery.trim().length >= 2) {
      handleSearch(debouncedQuery);
    } else if (debouncedQuery.trim().length === 0) {
      setSearchResults([]);
    }
  }, [debouncedQuery]);

  const handleSearch = async (queryToSearch: string = searchQuery) => {
    if (!queryToSearch.trim()) {
      setSearchResults([]);
      return;
    }
    setIsSearching(true);
    try {
      const results = await medplum.searchResources('Patient', { name: queryToSearch });
      setSearchResults(results);
    } catch (err) {
      console.error("Failed to search patients", err);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <Box py="xl">
      <Container size="md">
        <Stack gap="xl">
          <Box>
            <Title order={2} fw={800}>Patient Search</Title>
            <Text size="lg" mt="xs" c="dimmed">
              Search for existing patients before registering a new one.
            </Text>
          </Box>

          <Paper radius="md" withBorder p="lg" shadow="sm">
            <Group align="flex-end" mb="md">
              <TextInput 
                label="Search by Name, PhilHealth ID, or Phone"
                placeholder="e.g. Dela Cruz, Juan"
                style={{ flex: 1 }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.currentTarget.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
              <Button onClick={handleSearch} loading={isSearching} leftSection={<IconSearch size={16} />}>Search</Button>
            </Group>

            {searchResults.length > 0 && (
              <Stack gap="sm" mt="lg">
                <Text fw={600} size="sm" c="dimmed">Search Results</Text>
                {searchResults.map(p => (
                  <Paper 
                    key={p.id} 
                    withBorder 
                    p="sm" 
                    style={{ cursor: 'pointer', transition: 'all 0.2s' }} 
                    onClick={() => navigate(`/receptionist/patient/${p.id}`)}
                    className="hover-card"
                  >
                    <Grid align="center" gutter="md">
                      <Grid.Col span={{ base: 12, md: 4 }}>
                        <Text fw={600} size="md">{formatHumanName(p.name?.[0] || { text: 'Unknown Patient' })}</Text>
                        <Text size="xs" c="dimmed">
                          DOB: {p.birthDate || 'Unknown'} {p.birthDate && `(${calculateAge(p.birthDate)} yrs)`} • Sex: {p.gender || 'Unknown'}
                        </Text>
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, md: 5 }}>
                        <Stack gap={4}>
                          <Group gap="xs" wrap="nowrap">
                            <IconMapPin size={14} color="gray" />
                            <Text size="xs" truncate>{p.address?.[0]?.text || p.address?.[0]?.city || 'No address on file'}</Text>
                          </Group>
                          <Group gap="xs" wrap="nowrap">
                            <IconPhone size={14} color="gray" />
                            <Text size="xs">{p.telecom?.find(t => t.system === 'phone' || t.use === 'mobile')?.value || 'No phone on file'}</Text>
                          </Group>
                        </Stack>
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, md: 3 }}>
                        <Group justify="flex-end">
                          <Button variant="light" size="sm">View Profile</Button>
                        </Group>
                      </Grid.Col>
                    </Grid>
                  </Paper>
                ))}
              </Stack>
            )}

            <Box mt="xl">
              <Text fw={600} size="sm" c="dimmed" mb="xs">Patient not found?</Text>
              <Button 
                variant="outline" 
                fullWidth 
                leftSection={<IconUserPlus size={16} />}
                onClick={() => navigate('/receptionist/registration')}
              >
                Register New Patient
              </Button>
            </Box>
          </Paper>
        </Stack>
      </Container>
    </Box>
  );
}
