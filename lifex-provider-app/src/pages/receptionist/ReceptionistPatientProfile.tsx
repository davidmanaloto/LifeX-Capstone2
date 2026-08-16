import { Box, Button, Container, Grid, Group, Paper, Text, TextInput, Title, Badge, Modal, Stack } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMedplum } from '@medplum/react';
import { showNotification } from '@mantine/notifications';
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router';
import type { Patient, Encounter } from '@medplum/fhirtypes';
import { formatHumanName } from '@medplum/core';
import { IconArrowLeft, IconCalendarPlus, IconIdBadge2, IconHistory, IconPrinter } from '@tabler/icons-react';
import { Table, Tooltip, Menu, ActionIcon, Divider } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { QueueingModal } from '../../components/receptionist/QueueingModal';
import { BookAppointmentModal } from '../../components/receptionist/BookAppointmentModal';
const getEncounterTypeLabel = (code: string | undefined) => {
  switch (code) {
    case 'AMB': return 'Ambulatory / Outpatient';
    case 'EMER': return 'Emergency';
    case 'IMP': return 'Inpatient';
    default: return 'Outpatient Department';
  }
};

export function ReceptionistPatientProfile() {
  const { id } = useParams<{ id: string }>();
  const medplum = useMedplum();
  const navigate = useNavigate();
  
  const [patient, setPatient] = useState<Patient | null>(null);
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isQueueModalOpen, { open: openQueueModal, close: closeQueueModal }] = useDisclosure(false);
  const [isBookModalOpen, { open: openBookModal, close: closeBookModal }] = useDisclosure(false);
  const [printingEncounter, setPrintingEncounter] = useState<Encounter | null>(null);
  const [clearing, setClearing] = useState(false);

  const handleClearData = async () => {
    if (!patient || !patient.id || !window.confirm('Are you sure you want to delete ALL appointments and queue records for this patient?')) return;
    setClearing(true);
    try {
      // 1. Get all Encounters
      const encs = await medplum.searchResources('Encounter', { subject: `Patient/${patient.id}`, _count: 100 });
      for (const enc of encs) {
        if (enc.id) {
          try {
            await medplum.deleteResource('Encounter', enc.id);
          } catch (e) {
            // Fallback to updating status if delete is forbidden by access policy
            await medplum.updateResource({ ...enc, status: 'entered-in-error' });
          }
        }
      }
      
      // 2. Get all Appointments (using 'actor' parameter for participant)
      const apts = await medplum.searchResources('Appointment', { actor: `Patient/${patient.id}`, _count: 100 });
      for (const apt of apts) {
        if (apt.id) {
          try {
            await medplum.deleteResource('Appointment', apt.id);
          } catch (e) {
            await medplum.updateResource({ ...apt, status: 'cancelled' });
          }
        }
      }
      
      showNotification({ title: 'Success', message: 'Cleared all appointments and queue records', color: 'green' });
      loadPatient(patient.id);
    } catch (err) {
      console.error(err);
      showNotification({ title: 'Error', message: 'Failed to clear records', color: 'red' });
    } finally {
      setClearing(false);
    }
  };

  const handlePrint = (enc: Encounter) => {
    setPrintingEncounter(enc);
    setTimeout(() => {
      window.print();
      // Small delay before clearing it so the print dialog captures it
      setTimeout(() => setPrintingEncounter(null), 1000);
    }, 100);
  };

  const form = useForm({
    initialValues: {
      phone: '',
      email: '',
      address: '',
      emergencyContact: '',
    },
  });

  useEffect(() => {
    if (id) {
      loadPatient(id);
    }
  }, [id]);

  const loadPatient = async (patientId: string) => {
    try {
      const p = await medplum.readResource('Patient', patientId);
      setPatient(p);
      
      const enc = await medplum.searchResources('Encounter', { 
        subject: `Patient/${patientId}`, 
        _sort: '-_lastUpdated', 
        _count: 20 
      });
      // Filter out records that were 'cleared' (entered-in-error or cancelled)
      setEncounters(enc.filter(e => e.status !== 'entered-in-error' && e.status !== 'cancelled').slice(0, 5));
      
      // Try to read complex address if text isn't set (like from Quick Registration)
      const addressObj = p.address?.[0];
      const addressStr = addressObj?.text || [addressObj?.line?.[0], addressObj?.district, addressObj?.city].filter(Boolean).join(', ') || '';

      // Populate editable fields
      form.setValues({
        phone: p.telecom?.find(t => t.system === 'phone' || t.use === 'mobile')?.value || '',
        email: p.telecom?.find(t => t.system === 'email')?.value || '',
        address: addressStr,
        emergencyContact: p.contact?.[0]?.telecom?.find(t => t.system === 'phone')?.value || '',
      });
    } catch (err) {
      console.error("Failed to load patient", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (values: typeof form.values) => {
    if (!patient) return;
    setSaving(true);
    
    try {
      // Create updated patient object
      const updatedPatient: Patient = {
        ...patient,
        telecom: [
          ...(patient.telecom?.filter(t => t.system !== 'phone' && t.system !== 'email') || []),
          ...(values.phone ? [{ system: 'phone' as const, value: values.phone, use: 'mobile' as const }] : []),
          ...(values.email ? [{ system: 'email' as const, value: values.email }] : [])
        ],
        contact: patient.contact || []
      };
      
      // Update emergency contact if it exists or create one
      if (values.emergencyContact) {
        if (!updatedPatient.contact) updatedPatient.contact = [];
        if (updatedPatient.contact.length === 0) {
          updatedPatient.contact.push({ telecom: [{ system: 'phone', value: values.emergencyContact }] });
        } else {
          updatedPatient.contact[0].telecom = [{ system: 'phone', value: values.emergencyContact }];
        }
      }
      
      if (values.address) {
        updatedPatient.address = [{ text: values.address }];
      }

      await medplum.updateResource(updatedPatient);
      showNotification({ color: 'green', title: 'Saved', message: 'Patient information updated' });
      setIsEditing(false);
    } catch (err) {
      showNotification({ color: 'red', title: 'Error', message: 'Could not save updates' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !patient) return <Box p="xl">Loading...</Box>;

  // Find PhilHealth ID (or whatever local ID)
  const idBadge = patient.identifier?.find(i => i.system?.includes('philhealth'))?.value || 'No ID on file';

  return (
    <Box py="xl">
      <Container size="md">
        <Button variant="subtle" leftSection={<IconArrowLeft size={16} />} onClick={() => navigate('/receptionist/search')} mb="md">
          Back to Search
        </Button>
        
        <Group justify="space-between" align="flex-start" mb="xl">
          <Box>
            <Title order={2}>{formatHumanName(patient.name?.[0] || { text: 'Unknown Patient' })}</Title>
            <Group mt="xs" gap="sm">
              <Badge color="blue" variant="light">DOB: {patient.birthDate || 'Unknown'}</Badge>
              <Badge color="grape" variant="light">Sex: {patient.gender || 'Unknown'}</Badge>
              <Badge color="gray" variant="outline">ID: {idBadge}</Badge>
            </Group>
          </Box>
          <Group>
            <Button size="md" variant="subtle" color="red" loading={clearing} onClick={handleClearData}>
              Clear Records
            </Button>
            <Button size="md" variant="outline" color="blue" leftSection={<IconCalendarPlus size={20} />} onClick={openBookModal}>
              Book Future Appt
            </Button>
            <Button size="md" color="blue" leftSection={<IconCalendarPlus size={20} />} onClick={openQueueModal}>
              Live Check-In
            </Button>
          </Group>
        </Group>

        <Paper radius="md" withBorder p="xl" shadow="sm">
          <Group justify="space-between" mb="md">
            <Title order={4}>Editable Contact Information</Title>
            {!isEditing ? (
              <Button variant="light" size="sm" onClick={() => setIsEditing(true)}>Edit Information</Button>
            ) : (
              <Button variant="subtle" size="sm" color="gray" onClick={() => { setIsEditing(false); form.reset(); }}>Cancel</Button>
            )}
          </Group>
          
          <form onSubmit={form.onSubmit(handleSave)}>
            <Grid gutter="md">
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput 
                  label="Phone Number" 
                  placeholder="+63 900 000 0000" 
                  readOnly={!isEditing}
                  variant={isEditing ? 'default' : 'filled'}
                  {...form.getInputProps('phone')} 
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput 
                  label="Email Address" 
                  placeholder="patient@example.com" 
                  readOnly={!isEditing}
                  variant={isEditing ? 'default' : 'filled'}
                  {...form.getInputProps('email')} 
                />
              </Grid.Col>
              <Grid.Col span={12}>
                <TextInput 
                  label="Home Address" 
                  placeholder="123 Main St, City" 
                  readOnly={!isEditing}
                  variant={isEditing ? 'default' : 'filled'}
                  {...form.getInputProps('address')} 
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput 
                  label="Emergency Contact" 
                  placeholder="09XX XXX XXXX" 
                  readOnly={!isEditing}
                  variant={isEditing ? 'default' : 'filled'}
                  {...form.getInputProps('emergencyContact')} 
                />
              </Grid.Col>
            </Grid>
            
            {isEditing && (
              <Group justify="flex-end" mt="xl">
                <Button type="submit" loading={saving} color="blue">Save Updates</Button>
              </Group>
            )}
          </form>
        </Paper>

        <Grid gutter="xl" mt="xl">
          <Grid.Col span={{ base: 12, md: 4 }}>
            <Paper radius="md" withBorder p="xl" shadow="sm" h="100%">
              <Group mb="md" gap="xs">
                <IconIdBadge2 color="gray" />
                <Title order={4}>Identifiers</Title>
              </Group>
              
              <Stack gap="sm">
                <Box>
                  <Text size="xs" fw={600} c="dimmed" tt="uppercase">PhilHealth</Text>
                  <Text fw={500}>{patient.identifier?.find(i => i.system?.includes('philhealth'))?.value || 'None on file'}</Text>
                </Box>
                <Box>
                  <Text size="xs" fw={600} c="dimmed" tt="uppercase">Senior Citizen ID</Text>
                  <Text fw={500}>{patient.identifier?.find(i => i.system?.includes('osca'))?.value || 'None on file'}</Text>
                </Box>
                <Box>
                  <Text size="xs" fw={600} c="dimmed" tt="uppercase">PWD ID</Text>
                  <Text fw={500}>{patient.identifier?.find(i => i.system?.includes('ncda'))?.value || 'None on file'}</Text>
                </Box>
              </Stack>
            </Paper>
          </Grid.Col>

          <Grid.Col span={{ base: 12, md: 8 }}>
            <Paper radius="md" withBorder p="xl" shadow="sm" h="100%">
              <Group mb="md" gap="xs">
                <IconHistory color="gray" />
                <Title order={4}>Recent Appointments & Queue</Title>
              </Group>
              
              {encounters.length === 0 ? (
                <Text c="dimmed" fs="italic">No recent appointments found.</Text>
              ) : (
                <Table>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Date</Table.Th>
                      <Table.Th>Type</Table.Th>
                      <Table.Th>Department</Table.Th>
                      <Table.Th>Status</Table.Th>
                      <Table.Th>Action</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {encounters.map(enc => (
                      <Table.Tr key={enc.id}>
                        <Table.Td>{new Date(enc.meta?.lastUpdated || '').toLocaleDateString()}</Table.Td>
                        <Table.Td>
                          <Tooltip label={getEncounterTypeLabel(enc.class?.code)} withArrow>
                            <Badge size="sm" color={enc.class?.code === 'EMER' ? 'red' : 'blue'} style={{ cursor: 'help' }}>
                              {enc.class?.code || 'OPD'}
                            </Badge>
                          </Tooltip>
                        </Table.Td>
                        <Table.Td>{enc.serviceType?.coding?.[0]?.display || 'Unassigned'}</Table.Td>
                        <Table.Td>
                          <Badge size="sm" color={enc.status === 'arrived' ? 'yellow' : enc.status === 'finished' ? 'green' : 'gray'} variant="light">
                            {enc.status}
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          <ActionIcon variant="light" color="blue" onClick={() => handlePrint(enc)} title="Print Routing Slip">
                            <IconPrinter size={16} />
                          </ActionIcon>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )}
            </Paper>
          </Grid.Col>
        </Grid>
      </Container>

      <Modal opened={isQueueModalOpen} onClose={closeQueueModal} title={<Text fw={600} size="lg">Issue Queue Ticket</Text>} size="lg">
        {patient && (
          <QueueingModal 
            patient={patient} 
            onCancel={closeQueueModal} 
            onSuccess={() => {
              closeQueueModal();
              loadPatient(id!); // Reload encounters
            }}
          />
        )}
      </Modal>

      {isBookModalOpen && patient && (
        <BookAppointmentModal 
          patient={patient} 
          onCancel={closeBookModal} 
          onSuccess={() => {
            closeBookModal();
            // Optional: You could jump them to the Queue page or just show success toast
          }}
        />
      )}

      {/* Hidden Printable Ticket */}
      {printingEncounter && (
        <Box className="print-ticket" p="xl">
          <Title order={2} ta="center" mb="xs">LifeX Medical Center</Title>
          <Text ta="center" size="sm" c="dimmed" mb="xl">Patient Routing Slip / Queue Ticket</Text>
          
          <Divider my="md" variant="dashed" />
          
          <Group justify="space-between" mb="xs">
            <Text fw={600}>Patient Name:</Text>
            <Text>{formatHumanName(patient.name?.[0] || { text: 'Unknown Patient' })}</Text>
          </Group>
          
          <Group justify="space-between" mb="xs">
            <Text fw={600}>Patient ID:</Text>
            <Text>{patient.id?.split('-')[0].toUpperCase()}</Text>
          </Group>
          
          <Group justify="space-between" mb="xs">
            <Text fw={600}>Date:</Text>
            <Text>{new Date().toLocaleDateString()}</Text>
          </Group>
          
          <Divider my="md" variant="dashed" />
          
          <Group justify="space-between" mb="xs">
            <Text fw={600}>Department:</Text>
            <Text>{printingEncounter.serviceType?.coding?.[0]?.display || 'Unassigned'}</Text>
          </Group>
          
          <Group justify="space-between" mb="xs">
            <Text fw={600}>Priority:</Text>
            <Title order={3}>{printingEncounter.class?.code || 'OPD'}</Title>
          </Group>

          <Box mt="xl" pt="xl" ta="center">
            <Text size="xs" c="dimmed">Please wait for your name to be called by the triage nurse.</Text>
          </Box>
        </Box>
      )}
    </Box>
  );
}
