import { Box, Button, Checkbox, Group, Paper, Select, Stack, TextInput, Text, Grid } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMedplum } from '@medplum/react';
import { showNotification } from '@mantine/notifications';
import { useState } from 'react';
import type { Patient } from '@medplum/fhirtypes';

export function QuickRegistrationForm() {
  const medplum = useMedplum();
  const [loading, setLoading] = useState(false);

  const form = useForm({
    initialValues: {
      lastName: '',
      firstName: '',
      middleName: '',
      suffix: '',
      birthDate: '',
      gender: '',
      mobile: '',
      email: '',
      barangay: '',
      city: '',
      encounterType: 'OPD',
      chiefComplaint: '',
      department: '',
      consent: false,
    },
    validate: {
      lastName: (val) => (val ? null : 'Last name is required'),
      firstName: (val) => (val ? null : 'First name is required'),
      birthDate: (val) => (val ? null : 'Date of birth is required'),
      gender: (val) => (val ? null : 'Gender is required'),
      consent: (val) => (val ? null : 'You must agree to the data privacy policy'),
    },
  });

  const handleSubmit = async (values: typeof form.values) => {
    setLoading(true);
    try {
      // 1. Create Patient
      const patient: Patient = await medplum.createResource({
        resourceType: 'Patient',
        name: [
          {
            use: 'official',
            family: values.lastName,
            given: [values.firstName, values.middleName].filter(Boolean),
            suffix: values.suffix ? [values.suffix] : undefined,
          },
        ],
        birthDate: values.birthDate,
        gender: values.gender as 'male' | 'female' | 'other' | 'unknown',
        telecom: [
          {
            system: 'phone',
            value: values.mobile,
            use: 'mobile',
          },
          ...(values.email ? [{ system: 'email' as const, value: values.email }] : [])
        ],
        address: [
          {
            use: 'home',
            district: values.barangay,
            city: values.city,
            country: 'PH',
          },
        ],
        active: true,
      });

      // 2. Create Encounter (Queue)
      await medplum.createResource({
        resourceType: 'Encounter',
        status: 'planned',
        class: {
          system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
          code: 'AMB', // ambulatory/outpatient
          display: 'ambulatory',
        },
        subject: { reference: `Patient/${patient.id}` },
        reasonCode: [
          {
            text: values.chiefComplaint,
          }
        ]
      });

      showNotification({
        color: 'green',
        title: 'Success',
        message: 'Patient registered and queued successfully.',
      });
      
      form.reset();
    } catch (err) {
      showNotification({
        color: 'red',
        title: 'Error',
        message: 'Could not register patient.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Paper radius="md" withBorder p="lg" shadow="sm">
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack gap="md">
          <Text fw={600} size="lg">Core Patient Demographics</Text>
          <Grid>
            <Grid.Col span={{ base: 12, md: 4 }}>
              <TextInput label="Last Name" withAsterisk {...form.getInputProps('lastName')} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 4 }}>
              <TextInput label="First Name" withAsterisk {...form.getInputProps('firstName')} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 2 }}>
              <TextInput label="Middle Name" {...form.getInputProps('middleName')} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 2 }}>
              <TextInput label="Suffix" placeholder="Jr., III" {...form.getInputProps('suffix')} />
            </Grid.Col>

            <Grid.Col span={{ base: 12, md: 4 }}>
              <TextInput label="Date of Birth" type="date" withAsterisk {...form.getInputProps('birthDate')} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 4 }}>
              <Select
                label="Sex at Birth"
                withAsterisk
                data={[
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                ]}
                {...form.getInputProps('gender')}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 4 }}>
              <TextInput label="Contact Number" placeholder="09XX XXX XXXX" {...form.getInputProps('mobile')} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 12 }}>
              <TextInput label="Email Address (Optional)" placeholder="patient@example.com" description="Required for Patient Portal access" {...form.getInputProps('email')} />
            </Grid.Col>
          </Grid>

          <Text fw={600} size="lg" mt="md">Basic Address</Text>
          <Grid>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <TextInput label="Barangay" {...form.getInputProps('barangay')} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <TextInput label="City / Municipality" placeholder="e.g. Dagupan City" {...form.getInputProps('city')} />
            </Grid.Col>
          </Grid>

          <Text fw={600} size="lg" mt="md">Visit Details</Text>
          <Grid>
            <Grid.Col span={{ base: 12, md: 4 }}>
              <Select
                label="Encounter Type"
                data={[
                  { value: 'OPD', label: 'Outpatient (OPD)' },
                ]}
                {...form.getInputProps('encounterType')}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 4 }}>
              <TextInput label="Chief Complaint" placeholder="Brief reason for consult" {...form.getInputProps('chiefComplaint')} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 4 }}>
              <Select
                label="Assigned Department / Doctor"
                placeholder="Select Department / Physician"
                data={['Internal Medicine', 'Pediatrics', 'Dr. Santos', 'Dr. Reyes']}
                {...form.getInputProps('department')}
              />
            </Grid.Col>
          </Grid>

          <Text fw={600} size="lg" mt="md">Mandatory Compliance</Text>
          <Checkbox
            label="Data Privacy Consent (RA 10173): Explicit authorization to store and process basic medical records for consultation."
            {...form.getInputProps('consent', { type: 'checkbox' })}
          />

          <Group justify="flex-end" mt="xl">
            <Button variant="default" onClick={() => form.reset()}>Cancel</Button>
            <Button type="submit" loading={loading}>Save & Queue Patient</Button>
          </Group>
        </Stack>
      </form>
    </Paper>
  );
}
