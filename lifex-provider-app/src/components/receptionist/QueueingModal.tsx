import { Box, Button, Group, Select, Stack, TextInput, Text, Paper, Badge } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMedplum } from '@medplum/react';
import { showNotification } from '@mantine/notifications';
import { useState, useEffect } from 'react';
import type { Patient, PractitionerRole } from '@medplum/fhirtypes';
import { formatHumanName } from '@medplum/core';

interface QueueingModalProps {
  patient: Patient;
  onCancel: () => void;
  onSuccess: () => void;
}

export function QueueingModal({ patient, onCancel, onSuccess }: QueueingModalProps) {
  const medplum = useMedplum();
  const [loading, setLoading] = useState(false);
  const [practitionerRoles, setPractitionerRoles] = useState<PractitionerRole[]>([]);
  const [departments, setDepartments] = useState<{value: string, label: string}[]>([]);
  const [doctors, setDoctors] = useState<{value: string, label: string}[]>([]);

  const form = useForm({
    initialValues: {
      encounterType: 'OPD',
      chiefComplaint: '',
      department: '',
      doctor: '',
    },
    validate: {
      department: (val) => (val ? null : 'Department is required'),
    },
  });

  // 1. Fetch PractitionerRoles to build the dynamic dropdowns
  useEffect(() => {
    const fetchRoles = async () => {
      try {
        // Fetch all practitioner roles in the project
        const roles = await medplum.searchResources('PractitionerRole', { _count: 100 });
        setPractitionerRoles(roles);

        // Extract unique specialties to build the Department list
        const uniqueSpecs = new Set<string>();
        roles.forEach(role => {
          role.specialty?.forEach(spec => {
            spec.coding?.forEach(coding => {
              if (coding.display) uniqueSpecs.add(coding.display);
            });
          });
        });

        // Add some defaults if the DB is empty or for generic routing
        if (!uniqueSpecs.has('General Medicine')) uniqueSpecs.add('General Medicine');
        if (!uniqueSpecs.has('Pediatrics')) uniqueSpecs.add('Pediatrics');
        if (!uniqueSpecs.has('Internal Medicine')) uniqueSpecs.add('Internal Medicine');
        if (!uniqueSpecs.has('Emergency Medicine')) uniqueSpecs.add('Emergency Medicine');

        setDepartments(Array.from(uniqueSpecs).map(dept => ({ value: dept, label: dept })));
      } catch (err) {
        console.error('Failed to fetch practitioner roles', err);
      }
    };
    fetchRoles();
  }, [medplum]);

  // 2. Filter Doctors when Department changes
  useEffect(() => {
    if (!form.values.department) {
      setDoctors([]);
      return;
    }

    const filteredRoles = practitionerRoles.filter(role => {
      // Check if the role has the selected specialty
      return role.specialty?.some(spec => 
        spec.coding?.some(coding => coding.display === form.values.department)
      );
    });

    const doctorOptions = filteredRoles.map(role => ({
      value: role.practitioner?.reference || '',
      label: role.practitioner?.display || 'Unknown Doctor'
    })).filter(doc => doc.value !== '');

    setDoctors([
      { value: 'any', label: 'Next Available / On-Duty Physician' },
      ...doctorOptions
    ]);
  }, [form.values.department, practitionerRoles]);

  const handleSubmit = async (values: typeof form.values) => {
    setLoading(true);
    try {
      // Create the Encounter (Queue Ticket)
      await medplum.createResource({
        resourceType: 'Encounter',
        status: 'arrived', // "Arrived" means they are in the waiting room
        class: {
          system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
          code: values.encounterType === 'ER' ? 'EMER' : values.encounterType === 'IPD' ? 'IMP' : 'AMB',
          display: values.encounterType,
        },
        subject: { reference: `Patient/${patient.id}`, display: formatHumanName(patient.name?.[0] || { text: 'Unknown Patient' }) },
        serviceType: {
          coding: [
            {
              system: 'http://snomed.info/sct',
              display: values.department
            }
          ]
        },
        participant: values.doctor && values.doctor !== 'any' ? [
          {
            individual: {
              reference: values.doctor,
              display: doctors.find(d => d.value === values.doctor)?.label
            }
          }
        ] : undefined,
        reasonCode: values.chiefComplaint ? [
          { text: values.chiefComplaint }
        ] : undefined
      });

      showNotification({
        color: 'green',
        title: 'Success',
        message: 'Patient added to the queue.',
      });
      
      onSuccess();
    } catch (err) {
      showNotification({
        color: 'red',
        title: 'Error',
        message: 'Could not create visit.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <Paper withBorder p="md" bg="gray.0" mb="lg">
        <Text size="sm" c="dimmed">Selected Patient</Text>
        <Text fw={700} size="lg">{formatHumanName(patient.name?.[0] || { text: 'Unknown Patient' })}</Text>
        <Group mt="xs" gap="xs">
          <Badge color="blue" variant="light">DOB: {patient.birthDate || 'N/A'}</Badge>
          <Badge color="grape" variant="light">{patient.gender || 'Unknown'}</Badge>
        </Group>
      </Paper>

      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack gap="md">
          <Select
            label="Encounter Type"
            data={[
              { value: 'OPD', label: 'Outpatient (OPD)' },
              { value: 'ER', label: 'Emergency (ER)' },
              { value: 'IPD', label: 'Inpatient Admission (IPD)' },
            ]}
            {...form.getInputProps('encounterType')}
          />
          
          <Select
            label="Clinical Department"
            placeholder="Select Department"
            withAsterisk
            data={departments}
            searchable
            {...form.getInputProps('department')}
          />

          <Select
            label="Attending Doctor"
            placeholder={form.values.department ? "Select Doctor (Optional)" : "Select a Department first"}
            data={doctors}
            disabled={!form.values.department}
            {...form.getInputProps('doctor')}
          />

          <TextInput 
            label="Chief Complaint" 
            placeholder="Brief reason for visit (e.g., High fever, follow-up)" 
            {...form.getInputProps('chiefComplaint')} 
          />

          <Group justify="flex-end" mt="xl">
            <Button variant="default" onClick={onCancel}>Cancel</Button>
            <Button type="submit" loading={loading} color="blue">Issue Queue Ticket</Button>
          </Group>
        </Stack>
      </form>
    </Box>
  );
}
