import { Box, Container, SegmentedControl, Text, Title, Paper } from '@mantine/core';
import { useState } from 'react';
import { QuickRegistrationForm } from '../../components/receptionist/QuickRegistrationForm';
import { FullRegistrationForm } from '../../components/receptionist/FullRegistrationForm';

export function RegistrationPage() {
  const [mode, setMode] = useState('quick');

  return (
    <Box py="xl">
      <Container size="md">
        <Box mb="xl">
          <Title order={2} fw={800}>Patient Registration</Title>
          <Text size="lg" mt="xs" c="dimmed">
            Register new patients for outpatient consultations, emergency visits, or inpatient admissions.
          </Text>
        </Box>

        <Paper radius="md" withBorder p="lg" shadow="sm" mb="xl">
          <Text fw={600} mb="sm">Registration Mode</Text>
          <SegmentedControl
            value={mode}
            onChange={setMode}
            data={[
              { label: 'Quick OPD Registration', value: 'quick' },
              { label: 'Full PACD Registration', value: 'full' },
            ]}
            fullWidth
            size="md"
          />
        </Paper>

        {mode === 'quick' ? <QuickRegistrationForm /> : <FullRegistrationForm />}

      </Container>
    </Box>
  );
}
