import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage } from '@/api/errors';
import { Button, Input, Sheet, Text } from '@/components/ui';
import { useIsOnline } from '@/lib/network';
import { colors } from '@/theme';

import { useReportActivityEvent } from '../hooks';
import type { ActivityEvent } from '../types';

/**
 * P-03 slice 9b: "report a problem" sheet for a single event.
 *
 * POST /pharmacy/activity/events/report. The server writes a security.reported
 * AuditEvent with the note (truncated to 200 chars) and the original event id.
 * self.report capability is required; the parent screen already gates the tap.
 */
export function ReportEventSheet({
  event,
  onClose,
  onReported,
}: {
  event: ActivityEvent | null;
  onClose: () => void;
  onReported: () => void;
}) {
  const online = useIsOnline();
  const mutation = useReportActivityEvent();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!event) return null;

  const submit = () => {
    setError(null);
    mutation.mutate(
      { targetEventId: event.id, note: note.trim() || undefined },
      {
        onSuccess: () => {
          setNote('');
          onReported();
        },
        onError: (err) => {
          setError(errorMessage(err));
          Toast.show({ type: 'error', text1: errorMessage(err) || 'Could not report event' });
        },
      },
    );
  };

  return (
    <Sheet visible onClose={onClose} title="Report a problem" locked={mutation.isPending}>
      <View style={styles.event}>
        <Text size="xs" color={colors.gray500}>
          {new Date(event.occurredAt).toLocaleString()}
        </Text>
        <Text weight="medium" color={colors.gray900}>
          {event.summary}
        </Text>
        <Text size="xs" color={colors.gray500}>
          {event.actor.label}
        </Text>
      </View>
      <Input
        label="What looks wrong? (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="e.g. I did not make this sale"
        multiline
        editable={!mutation.isPending}
      />
      {error ? (
        <Text size="xs" color={colors.red600}>
          {error}
        </Text>
      ) : null}
      <Button
        title="Report to manager"
        loadingTitle="Sending..."
        variant="gradient"
        fullWidth
        loading={mutation.isPending}
        disabled={!online}
        onPress={submit}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  event: { gap: 4, padding: 12, borderRadius: 8, backgroundColor: colors.gray50 },
});