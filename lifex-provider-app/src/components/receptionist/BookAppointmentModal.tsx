import { Box, Button, Group, Select, Stack, TextInput, Text, Paper, Modal } from '@mantine/core';
import { DatePickerInput, TimeInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { useMedplum } from '@medplum/react';
import { showNotification } from '@mantine/notifications';
import { useState, useEffect } from 'react';
import type { Patient, PractitionerRole, Appointment } from '@medplum/fhirtypes';
import { formatHumanName, createReference } from '@medplum/core';
import { IconCalendar, IconClock } from '@tabler/icons-react';

interface BookAppointmentModalProps {
  patient: Patient;
  onCancel: () => void;
  onSuccess: () => void;
}

export function BookAppointmentModal({ patient, onCancel, onSuccess }: BookAppointmentModalProps) {
  const medplum = useMedplum();
  const [loading, setLoading] = useState(false);
  const [practitionerRoles, setPractitionerRoles] = useState<PractitionerRole[]>([]);
  const [departments, setDepartments] = useState<{value: string, label: string}[]>([]);
  const [doctors, setDoctors] = useState<{value: string, label: string}[]>([]);

  const form = useForm({
    initialValues: {
      date: null as Date | null,
      time: '',
      department: '',
      doctor: '',
      reason: '',
    },
    validate: {
      date: (val) => (val ? null : 'Date is required'),
      time: (val) => (val ? null : 'Time is required'),
      department: (val) => (val ? null : 'Department is required'),
    },
  });

  // Fetch PractitionerRoles to build the dynamic dropdowns
  useEffect(() => {
    const fetchRoles = async () => {
      try {
        const roles = await medplum.searchResources('PractitionerRole', { _count: 100 });
        setPractitionerRoles(roles);

        const uniqueSpecs = new Set<string>();
        roles.forEach(role => {
          role.specialty?.forEach(spec => {
            spec.coding?.forEach(coding => {
              if (coding.display) uniqueSpecs.add(coding.display);
            });
          });
        });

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

  // Update Doctor list when Department changes
  useEffect(() => {
    if (form.values.department) {
      const filteredRoles = practitionerRoles.filter(role => 
        role.specialty?.some(spec => 
          spec.coding?.some(c => c.display === form.values.department)
        )
      );

      const doctorOptions = filteredRoles
        .filter(role => role.practitioner?.display)
        .map(role => ({
          value: role.practitioner?.reference as string,
          label: role.practitioner?.display as string
        }));
      
      setDoctors(doctorOptions);
      form.setFieldValue('doctor', '');
    }
  }, [form.values.department, practitionerRoles]);

  const handleSubmit = async (values: typeof form.values) => {
    setLoading(true);
    try {
      if (!values.date || !values.time) return;

      // Combine Date and Time into an ISO string
      const [hours, minutes] = values.time.split(':');
      const startDateTime = new Date(values.date);
      startDateTime.setHours(parseInt(hours, 10));
      startDateTime.setMinutes(parseInt(minutes, 10));
      startDateTime.setSeconds(0);
      
      const endDateTime = new Date(startDateTime);
      endDateTime.setMinutes(startDateTime.getMinutes() + 30); // Default 30 min duration

      const appointmentData: Appointment = {
        resourceType: 'Appointment',
        status: 'booked',
        start: startDateTime.toISOString(),
        end: endDateTime.toISOString(),
        description: values.reason || 'General checkup',
        serviceType: [{
          coding: [{ code: 'general', display: values.department }],
          text: values.department
        }],
        participant: [
          {
            actor: createReference(patient),
            status: 'accepted'
          }
        ]
      };

      if (values.doctor) {
        appointmentData.participant?.push({
          actor: { reference: values.doctor, display: doctors.find(d => d.value === values.doctor)?.label },
          status: 'accepted'
        });
      }

      await medplum.createResource(appointmentData);

      showNotification({
        title: 'Success',
        message: 'Appointment booked successfully',
        color: 'green',
      });
      onSuccess();
    } catch (err) {
      console.error(err);
      showNotification({
        title: 'Error',
        message: 'Failed to book appointment',
        color: 'red',
      });
    } finally {
      setLoading(false);
    }
  };

  const patientName = formatHumanName(patient.name?.[0] || { given: ['Unknown'], family: 'Patient' });

  return (
    <Modal opened={true} onClose={onCancel} title={<Text fw={700} size="lg">Book Future Appointment</Text>} size="md">
      <Paper p="sm">
        <Box mb="lg">
          <Text size="sm" c="dimmed">Patient</Text>
          <Text fw={600} size="md">{patientName}</Text>
        </Box>

        <form onSubmit={form.onSubmit(handleSubmit)}>
          <Stack gap="md">
            <Group grow>
              <DatePickerInput
                label="Date"
                placeholder="Pick date"
                required
                leftSection={<IconCalendar size={16} />}
                minDate={new Date()}
                {...form.getInputProps('date')}
              />
              <TimeInput
                label="Time"
                required
                leftSection={<IconClock size={16} />}
                {...form.getInputProps('time')}
              />
            </Group>

            <Select
              label="Department / Specialty"
              placeholder="Select department"
              data={departments}
              required
              {...form.getInputProps('department')}
            />

            <Select
              label="Assigned Doctor (Optional)"
              placeholder={doctors.length > 0 ? "Select a doctor" : "Any available doctor"}
              data={doctors}
              disabled={!form.values.department}
              {...form.getInputProps('doctor')}
            />

            <TextInput
              label="Reason for Visit"
              placeholder="e.g. Follow-up, Consultation"
              {...form.getInputProps('reason')}
            />

            <Group justify="flex-end" mt="xl">
              <Button variant="subtle" onClick={onCancel}>Cancel</Button>
              <Button type="submit" loading={loading} color="blue">Book Appointment</Button>
            </Group>
          </Stack>
        </form>
      </Paper>
    </Modal>
  );
}
