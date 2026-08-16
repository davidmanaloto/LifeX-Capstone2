import { Box, Button, Checkbox, Group, Paper, Select, Stack, TextInput, Text, Grid, Title, Divider } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMedplum } from '@medplum/react';
import { showNotification } from '@mantine/notifications';
import { useState } from 'react';
import type { Patient } from '@medplum/fhirtypes';

export function FullRegistrationForm() {
  const medplum = useMedplum();
  const [loading, setLoading] = useState(false);

  const form = useForm({
    initialValues: {
      // Section A
      lastName: '',
      firstName: '',
      middleName: '',
      suffix: '',
      motherMaidenName: '',
      birthDate: '',
      gender: '',
      civilStatus: '',
      nationality: '',
      religion: '',
      mobile: '',
      email: '',
      // Section B
      street: '',
      barangay: '',
      city: '',
      province: '',
      zipCode: '',
      region: '',
      // Section C
      philHealthPin: '',
      philHealthCategory: '',
      philHealthStatus: '',
      principalName: '',
      principalPin: '',
      philSysId: '',
      seniorId: '',
      pwdId: '',
      hmoName: '',
      hmoPolicy: '',
      // Section D
      contactName: '',
      contactRelationship: '',
      contactMobile: '',
      sameAddress: false,
      contactAddress: '',
      // Section E
      patientClass: '',
      encounterType: '',
      chiefComplaint: '',
      department: '',
      // Section F
      consent: false,
    },
    validate: {
      lastName: (val) => (val ? null : 'Last name is required'),
      firstName: (val) => (val ? null : 'First name is required'),
      birthDate: (val) => (val ? null : 'Date of birth is required'),
      gender: (val) => (val ? null : 'Gender is required'),
      philHealthPin: (val) => (val ? null : 'PhilHealth PIN is required'),
      consent: (val) => (val ? null : 'You must agree to the data privacy policy'),
    },
  });

  const handleSubmit = async (values: typeof form.values) => {
    setLoading(true);
    try {
      
      const identifiers = [];
      if (values.philHealthPin) identifiers.push({ system: 'https://www.philhealth.gov.ph', value: values.philHealthPin });
      if (values.philSysId) identifiers.push({ system: 'https://philsys.gov.ph', value: values.philSysId });
      if (values.seniorId) identifiers.push({ system: 'https://osca.gov.ph', value: values.seniorId });
      if (values.pwdId) identifiers.push({ system: 'https://ncda.gov.ph', value: values.pwdId });

      // 1. Create Patient
      const patient: Patient = await medplum.createResource({
        resourceType: 'Patient',
        identifier: identifiers,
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
        maritalStatus: values.civilStatus ? { text: values.civilStatus } : undefined,
        telecom: [
          ...(values.mobile ? [{ system: 'phone' as const, value: values.mobile, use: 'mobile' as const }] : []),
          ...(values.email ? [{ system: 'email' as const, value: values.email }] : [])
        ],
        address: [
          {
            use: 'home',
            line: [values.street],
            district: values.barangay,
            city: values.city,
            state: values.province,
            postalCode: values.zipCode,
            country: 'PH',
          },
        ],
        contact: values.contactName ? [
          {
            relationship: [{ text: values.contactRelationship }],
            name: { text: values.contactName },
            telecom: [{ system: 'phone', value: values.contactMobile, use: 'mobile' }],
            address: values.sameAddress ? undefined : { text: values.contactAddress }
          }
        ] : undefined,
        active: true,
      });

      // 2. Create Encounter
      await medplum.createResource({
        resourceType: 'Encounter',
        status: 'planned',
        class: {
          system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
          code: values.encounterType === 'ER' ? 'EMER' : values.encounterType === 'IPD' ? 'IMP' : 'AMB',
          display: values.encounterType,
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
        <Stack gap="xl">
          
          <Box>
            <Title order={4} mb="md">Section A: Extended Personal Demographics</Title>
            <Grid>
              <Grid.Col span={{ base: 12, md: 3 }}>
                <TextInput label="Last Name" withAsterisk {...form.getInputProps('lastName')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 3 }}>
                <TextInput label="First Name" withAsterisk {...form.getInputProps('firstName')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 3 }}>
                <TextInput label="Middle Name" {...form.getInputProps('middleName')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 3 }}>
                <TextInput label="Suffix" placeholder="Jr., III" {...form.getInputProps('suffix')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="Mother's Maiden Name" placeholder="Last, First, Middle" {...form.getInputProps('motherMaidenName')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 3 }}>
                <TextInput label="Date of Birth" type="date" withAsterisk {...form.getInputProps('birthDate')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 3 }}>
                <Select
                  label="Sex at Birth"
                  withAsterisk
                  data={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]}
                  {...form.getInputProps('gender')}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 4 }}>
                <Select
                  label="Civil Status"
                  data={['Single', 'Married', 'Widowed', 'Separated', 'Annulled']}
                  {...form.getInputProps('civilStatus')}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 4 }}>
                <Select
                  label="Nationality"
                  data={['Filipino', 'Dual Citizen', 'Foreigner']}
                  {...form.getInputProps('nationality')}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 4 }}>
                <Select
                  label="Religion"
                  data={['Catholic', 'Iglesia ni Cristo', 'Islam', 'Protestant', 'Other']}
                  {...form.getInputProps('religion')}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="Mobile Number" placeholder="09XX XXX XXXX" {...form.getInputProps('mobile')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="Email Address (Optional)" placeholder="patient@example.com" description="Required for Patient Portal access" {...form.getInputProps('email')} />
              </Grid.Col>
            </Grid>
          </Box>

          <Divider />

          <Box>
            <Title order={4} mb="md">Section B: Philippine Standard Address</Title>
            <Grid>
              <Grid.Col span={{ base: 12, md: 12 }}>
                <TextInput label="Street Address" placeholder="House No. / Street / Building" {...form.getInputProps('street')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 4 }}>
                <TextInput label="Barangay" {...form.getInputProps('barangay')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 4 }}>
                <TextInput label="City / Municipality" {...form.getInputProps('city')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 4 }}>
                <TextInput label="Province" {...form.getInputProps('province')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="Zip Code" {...form.getInputProps('zipCode')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="Region" {...form.getInputProps('region')} />
              </Grid.Col>
            </Grid>
          </Box>

          <Divider />

          <Box>
            <Title order={4} mb="md">Section C: Identifiers & Healthcare Coverage</Title>
            <Grid>
              <Grid.Col span={{ base: 12, md: 12 }}>
                <TextInput label="PhilHealth PIN" withAsterisk placeholder="12-Digit Identification Number" {...form.getInputProps('philHealthPin')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <Select
                  label="PhilHealth Category"
                  data={['Direct Contributor', 'Indirect Contributor']}
                  {...form.getInputProps('philHealthCategory')}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <Select
                  label="PhilHealth Member Status"
                  data={['Principal Member', 'Qualified Dependent']}
                  {...form.getInputProps('philHealthStatus')}
                />
              </Grid.Col>

              {form.values.philHealthStatus === 'Qualified Dependent' && (
                <>
                  <Grid.Col span={{ base: 12, md: 6 }}>
                    <TextInput label="Principal Member Name" {...form.getInputProps('principalName')} />
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, md: 6 }}>
                    <TextInput label="Principal Member PIN" {...form.getInputProps('principalPin')} />
                  </Grid.Col>
                </>
              )}

              <Grid.Col span={{ base: 12, md: 4 }}>
                <TextInput label="PhilSys National ID (PSN)" placeholder="16-Digit" {...form.getInputProps('philSysId')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 4 }}>
                <TextInput label="Senior Citizen ID No." {...form.getInputProps('seniorId')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 4 }}>
                <TextInput label="PWD ID No." {...form.getInputProps('pwdId')} />
              </Grid.Col>

              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="HMO / Private Insurance Provider" {...form.getInputProps('hmoName')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="HMO Policy / Card Number" {...form.getInputProps('hmoPolicy')} />
              </Grid.Col>
            </Grid>
          </Box>

          <Divider />

          <Box>
            <Title order={4} mb="md">Section D: Emergency Contact / Next of Kin</Title>
            <Grid>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="Full Legal Name" {...form.getInputProps('contactName')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <Select
                  label="Relationship"
                  data={['Spouse', 'Parent', 'Child', 'Sibling', 'Legal Guardian']}
                  {...form.getInputProps('contactRelationship')}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="Mobile Number" placeholder="09XX XXX XXXX" {...form.getInputProps('contactMobile')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 12 }}>
                <Checkbox label="Same as Patient Address" {...form.getInputProps('sameAddress', { type: 'checkbox' })} mb="sm" />
                {!form.values.sameAddress && (
                  <TextInput label="Complete Residential Address" {...form.getInputProps('contactAddress')} />
                )}
              </Grid.Col>
            </Grid>
          </Box>

          <Divider />

          <Box>
            <Title order={4} mb="md">Section E: Visit & Clinical Classification</Title>
            <Grid>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <Select
                  label="Patient Classification"
                  data={['Pay (Private)', 'Service (Charity / Indigent)']}
                  {...form.getInputProps('patientClass')}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <Select
                  label="Encounter Type"
                  data={['OPD', 'ER', 'IPD']}
                  {...form.getInputProps('encounterType')}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 12 }}>
                <TextInput label="Chief Complaint" placeholder="Detailed Statement / Reason for Visit" {...form.getInputProps('chiefComplaint')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 12 }}>
                <Select
                  label="Assigned Department / Doctor"
                  data={['Internal Medicine', 'Pediatrics', 'OB-GYN', 'General Surgery', 'ER', 'Dr. Santos']}
                  {...form.getInputProps('department')}
                />
              </Grid.Col>
            </Grid>
          </Box>

          <Divider />

          <Box>
            <Title order={4} mb="md">Section F: Mandatory Data Privacy Consent</Title>
            <Checkbox
              label="Data Privacy Consent (RA 10173): Explicit permission authorizing the hospital to store medical data and share necessary records for billing and care coordination."
              {...form.getInputProps('consent', { type: 'checkbox' })}
            />
          </Box>

          <Group justify="flex-end" mt="xl">
            <Button variant="default" onClick={() => form.reset()}>Cancel</Button>
            <Button variant="outline" color="blue">Print Patient Data Sheet</Button>
            <Button type="submit" loading={loading}>Save Full Profile & Queue Patient</Button>
          </Group>

        </Stack>
      </form>
    </Paper>
  );
}
