import { Box, Button, Container, Grid, Paper, Text, Title, Table, Badge, ActionIcon, Group, Tooltip, Tabs } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import { useMedplum } from '@medplum/react';
import { IconCheck, IconCalendarEvent, IconUsers, IconCalendarPlus } from '@tabler/icons-react';
import { useState, useEffect } from 'react';
import type { Encounter, Appointment, Patient, Reference } from '@medplum/fhirtypes';
import { QueueingModal } from '../../components/receptionist/QueueingModal';
import { formatHumanName } from '@medplum/core';

const getEncounterTypeLabel = (code: string | undefined) => {
  switch (code) {
    case 'AMB': return 'Ambulatory / Outpatient';
    case 'EMER': return 'Emergency';
    case 'IMP': return 'Inpatient';
    default: return 'Outpatient Department';
  }
};

export function AppointmentQueuePage() {
  const medplum = useMedplum();
  const [queue, setQueue] = useState<Encounter[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [activeTab, setActiveTab] = useState<string | null>('live');
  const [isCheckInModalOpen, setIsCheckInModalOpen] = useState(false);
  const [selectedPatientForCheckIn, setSelectedPatientForCheckIn] = useState<Patient | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  useEffect(() => {
    loadQueue();
    const interval = setInterval(loadQueue, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [selectedDate]);

  const loadQueue = async () => {
    // Live Queue is always right now (arrived status)
    try {
      const encounters = await medplum.searchResources('Encounter', { status: 'arrived', _sort: '-_lastUpdated' });
      setQueue(encounters);
    } catch (err) {
      console.error("Failed to load queue", err);
    }
  };

  const loadAppointments = async () => {
    if (!selectedDate) return;
    
    // Create start and end of the local day to catch any appointment in this day window regardless of UTC shifts
    const safeDate = new Date(selectedDate);
    const startOfDay = new Date(safeDate.getFullYear(), safeDate.getMonth(), safeDate.getDate(), 0, 0, 0, 0);
    const endOfDay = new Date(safeDate.getFullYear(), safeDate.getMonth(), safeDate.getDate(), 23, 59, 59, 999);
    
    try {
      // Use array format to allow multiple 'date' parameters
      const results = await medplum.searchResources('Appointment', [
        ['date', `ge${startOfDay.toISOString()}`],
        ['date', `le${endOfDay.toISOString()}`],
        ['_sort', 'date'],
        ['_include', 'Appointment:patient']
      ] as any);
      setAppointments(results);
    } catch (err) {
      console.error("Failed to load appointments", err);
    }
  };

  const handleCheckInClick = async (appointment: Appointment) => {
    // Find the patient reference in the appointment participants
    const patientRef = appointment.participant?.find(p => p.actor?.reference?.startsWith('Patient/'))?.actor;
    if (patientRef && patientRef.reference) {
      try {
        const patient = await medplum.readReference(patientRef as Reference<Patient>);
        setSelectedAppointment(appointment);
        setSelectedPatientForCheckIn(patient);
        setIsCheckInModalOpen(true);
      } catch(err) {
        console.error("Could not fetch patient for check-in", err);
      }
    }
  };

  return (
    <Box py="xl">
      <Container size="xl">
        <Title order={2} fw={800} mb="xl">Clinic Queue & Appointments</Title>
        <Grid gutter="xl">
          {/* Left Column: Mini Calendar */}
          <Grid.Col span={{ base: 12, md: 4, lg: 3 }}>
            <Paper radius="md" withBorder p="md" shadow="sm">
              <Text fw={600} mb="md">Select Date</Text>
              <DatePicker 
                value={selectedDate} 
                onChange={setSelectedDate} 
                size="sm"
                styles={{ calendarHeader: { maxWidth: '100%' } }}
              />
            </Paper>
          </Grid.Col>

          {/* Right Column: Content Area */}
          <Grid.Col span={{ base: 12, md: 8, lg: 9 }}>
            <Paper radius="md" withBorder p="lg" shadow="sm" h="100%">
              <Tabs value={activeTab} onChange={setActiveTab} color="blue" radius="md">
                <Tabs.List mb="md">
                  <Tabs.Tab value="live" leftSection={<IconUsers size={16} />}>
                    Live Queue ({queue.length})
                  </Tabs.Tab>
                  <Tabs.Tab value="appointments" leftSection={<IconCalendarEvent size={16} />}>
                    Scheduled Appointments
                  </Tabs.Tab>
                </Tabs.List>

                <Tabs.Panel value="live">
                  <Group justify="space-between" mb="md">
                    <Text fw={600} size="lg">Currently Waiting</Text>
                    <Badge color="blue" variant="light">{queue.length} Arrived</Badge>
                  </Group>

                  {queue.length === 0 ? (
                    <Box py="xl" ta="center">
                      <Text c="dimmed">The lobby is empty. No patients currently waiting.</Text>
                    </Box>
                  ) : (
                    <Table>
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>Patient</Table.Th>
                          <Table.Th>Type</Table.Th>
                          <Table.Th>Department / Doctor</Table.Th>
                          <Table.Th>Status</Table.Th>
                          <Table.Th>Action</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {queue.map(encounter => (
                          <Table.Tr key={encounter.id}>
                            <Table.Td>
                              <Text fw={500} size="sm">{encounter.subject?.display || 'Unknown Patient'}</Text>
                              <Text size="xs" c="dimmed">ID: {encounter.subject?.reference?.split('/')[1]}</Text>
                            </Table.Td>
                            <Table.Td>
                              <Tooltip label={getEncounterTypeLabel(encounter.class?.code)} withArrow>
                                <Badge size="sm" color={encounter.class?.code === 'EMER' ? 'red' : 'blue'} style={{ cursor: 'help' }}>
                                  {encounter.class?.code || 'OPD'}
                                </Badge>
                              </Tooltip>
                            </Table.Td>
                            <Table.Td>
                              <Text size="sm">{encounter.serviceType?.coding?.[0]?.display || 'Unassigned Dept'}</Text>
                              <Text size="xs" c="dimmed">{encounter.participant?.[0]?.individual?.display || 'Any Doctor'}</Text>
                            </Table.Td>
                            <Table.Td>
                              <Badge size="sm" color="yellow" variant="dot">Waiting</Badge>
                            </Table.Td>
                            <Table.Td>
                              <ActionIcon color="green" variant="light" title="Check-in Complete">
                                <IconCheck size={16} />
                              </ActionIcon>
                            </Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  )}
                </Tabs.Panel>

                <Tabs.Panel value="appointments">
                  <Group justify="space-between" mb="md">
                    <Text fw={600} size="lg">Appointments for {selectedDate ? new Date(selectedDate).toLocaleDateString() : 'Unknown Date'}</Text>
                    <Badge color="grape" variant="light">{appointments.length} Scheduled</Badge>
                  </Group>

                  {appointments.length === 0 ? (
                    <Box py="xl" ta="center">
                      <Text c="dimmed">No appointments scheduled for this date.</Text>
                    </Box>
                  ) : (
                    <Table>
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>Time</Table.Th>
                          <Table.Th>Patient</Table.Th>
                          <Table.Th>Service / Doctor</Table.Th>
                          <Table.Th>Status</Table.Th>
                          <Table.Th>Action</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {appointments.map(apt => (
                          <Table.Tr key={apt.id}>
                            <Table.Td>
                              <Text fw={500} size="sm">
                                {apt.start ? new Date(apt.start).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Any Time'}
                              </Text>
                            </Table.Td>
                            <Table.Td>
                              <Text fw={500} size="sm">
                                {apt.participant?.find(p => p.actor?.reference?.startsWith('Patient/'))?.actor?.display || 'Unknown'}
                              </Text>
                            </Table.Td>
                            <Table.Td>
                              <Text size="sm">{apt.serviceType?.[0]?.text || apt.serviceCategory?.[0]?.text || 'General'}</Text>
                              <Text size="xs" c="dimmed">
                                {apt.participant?.find(p => p.actor?.reference?.startsWith('Practitioner/'))?.actor?.display || 'Any Doctor'}
                              </Text>
                            </Table.Td>
                            <Table.Td>
                              <Badge size="sm" color={apt.status === 'booked' ? 'green' : 'gray'}>
                                {apt.status || 'Unknown'}
                              </Badge>
                            </Table.Td>
                            <Table.Td>
                              <Button 
                                size="xs" 
                                variant="light" 
                                leftSection={<IconCalendarPlus size={14} />}
                                onClick={() => handleCheckInClick(apt)}
                                disabled={apt.status === 'fulfilled' || apt.status === 'arrived'}
                              >
                                Check In
                              </Button>
                            </Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  )}
                </Tabs.Panel>
              </Tabs>
            </Paper>
          </Grid.Col>
        </Grid>
      </Container>
      
      {/* Dynamic Queueing Modal triggered from Appointments Tab */}
      {isCheckInModalOpen && selectedPatientForCheckIn && (
        <QueueingModal 
          patient={selectedPatientForCheckIn} 
          onCancel={() => {
            setIsCheckInModalOpen(false);
            setSelectedPatientForCheckIn(null);
            setSelectedAppointment(null);
          }}
          onSuccess={async () => {
            // Update the Appointment status to fulfilled since they have arrived
            if (selectedAppointment) {
              try {
                await medplum.updateResource({
                  ...selectedAppointment,
                  status: 'arrived'
                });
              } catch (err) {
                console.error("Failed to update appointment status", err);
              }
            }

            setIsCheckInModalOpen(false);
            setSelectedPatientForCheckIn(null);
            setSelectedAppointment(null);
            // Switch to Live Queue tab to see the newly checked-in patient
            setActiveTab('live');
            loadQueue(); // Refresh the queue immediately
            loadAppointments(); // Refresh the scheduled appointments
          }}
        />
      )}
    </Box>
  );
}
