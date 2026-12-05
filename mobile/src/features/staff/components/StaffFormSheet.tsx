import { zodResolver } from '@hookform/resolvers/zod';
import { Info } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage } from '@/api/errors';
import { Badge, Button, ChipGroup, Input, PinInput, Sheet, Text } from '@/components/ui';
import { useIsOnline } from '@/lib/network';
import { ASSIGNABLE_ROLES, roleLabel, type AssignableRole } from '@/lib/roles';
import { colors, radius } from '@/theme';

import { useCreateInvitedStaff, useEditStaff } from '../hooks';
import { inviteStaffFormSchema, staffFormSchema, type InviteStaffFormValues, type StaffFormValues } from '../schemas';
import type { StaffUser } from '../types';
import { StaffCodeSheet } from './StaffCodeSheet';

interface Props {
  visible: boolean;
  /** null = invite a new staff member (P-06b). */
  user: StaffUser | null;
  onClose: () => void;
}

const ROLE_OPTIONS = ASSIGNABLE_ROLES.map((value) => ({ value, label: roleLabel(value) }));

const isAssignable = (role: string): role is AssignableRole => (ASSIGNABLE_ROLES as readonly string[]).includes(role);

export function StaffFormSheet({ visible, user, onClose }: Props) {
  const online = useIsOnline();
  const mode = user ? 'edit' : 'create';
  const schema = useMemo(() => staffFormSchema(mode), [mode]);
  const inviteSchema = useMemo(() => inviteStaffFormSchema(), []);
  const editMutation = useEditStaff();
  const inviteMutation = useCreateInvitedStaff();
  const pending = editMutation.isPending || inviteMutation.isPending;

  // Create mode uses the invite form (no PIN); edit mode keeps the legacy
  // staff form (name, email, optional PIN). 7c will unify the two.
  const editForm = useForm<StaffFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', pin: '', role: 'STAFF' },
  });
  const inviteForm = useForm<InviteStaffFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { name: '', email: '', role: 'STAFF' },
  });

  const [codeSheet, setCodeSheet] = useState<{ code: string; expiresAt: string } | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (user) {
      editForm.reset({ name: user.name, email: user.email, pin: '', role: isAssignable(user.role) ? user.role : 'STAFF' });
    } else {
      inviteForm.reset({ name: '', email: '', role: 'STAFF' });
    }
  }, [visible, user, editForm, inviteForm]);

  const onError = (err: unknown) => Toast.show({ type: 'error', text1: errorMessage(err) || 'Something went wrong' });

  const onSubmitEdit = editForm.handleSubmit((values) => {
    if (!user) return;
    editMutation.mutate(
      { userId: user.id, body: { name: values.name, email: values.email, ...(values.pin ? { pin: values.pin } : {}) } },
      {
        onSuccess: () => {
          Toast.show({ type: 'success', text1: 'Staff member updated' });
          onClose();
        },
        onError,
      },
    );
  });

  const onSubmitInvite = inviteForm.handleSubmit((values) => {
    inviteMutation.mutate(values, {
      onSuccess: (res) => {
        // Keep the sheet open to show the one-time code. Closing it before
        // the code is seen would lose the credential permanently.
        setCodeSheet({ code: res.code, expiresAt: res.expiresAt });
      },
      onError,
    });
  });

  const closeCodeSheet = () => {
    setCodeSheet(null);
    Toast.show({ type: 'success', text1: 'Invite created' });
    onClose();
  };

  if (codeSheet) {
    return (
      <StaffCodeSheet
        visible
        code={codeSheet.code}
        expiresAt={codeSheet.expiresAt}
        title="Invite code"
        onClose={closeCodeSheet}
      />
    );
  }

  return user ? (
    <Sheet visible={visible} onClose={onClose} title="Edit Staff Member" locked={pending}>
      <Controller
        control={editForm.control}
        name="name"
        render={({ field: { value, onChange, onBlur } }) => (
          <Input label="Full Name" required value={value} onChangeText={onChange} onBlur={onBlur} placeholder="e.g. Amina Bello" autoCapitalize="words" error={editForm.formState.errors.name?.message} />
        )}
      />
      <Controller
        control={editForm.control}
        name="email"
        render={({ field: { value, onChange, onBlur } }) => (
          <Input label="Email" required value={value} onChangeText={onChange} onBlur={onBlur} placeholder="staff@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="off" error={editForm.formState.errors.email?.message} />
        )}
      />
      <View style={styles.field}>
        <Text weight="medium" color={colors.gray900}>
          Role
        </Text>
        <Badge variant="secondary" label={roleLabel(user.role)} />
        <View style={styles.note}>
          <Info size={14} color={colors.blue600} />
          <Text size="xs" color={colors.blue800} style={styles.flex}>
            {"Role changes ship in the next update. For now, remove the member and invite them again."}
          </Text>
        </View>
      </View>
      <Controller
        control={editForm.control}
        name="pin"
        render={({ field: { value, onChange } }) => (
          <View style={styles.field}>
            <PinInput label="New 6-Digit PIN (optional)" value={value} onChange={onChange} error={editForm.formState.errors.pin?.message} />
            <Text size="xs" color={colors.gray500} align="center">
              Leave blank to keep the current PIN
            </Text>
          </View>
        )}
      />
      <Button title="Save Changes" loadingTitle="Saving..." variant="gradient" fullWidth loading={pending} disabled={!online} onPress={onSubmitEdit} />
    </Sheet>
  ) : (
    <Sheet visible={visible} onClose={onClose} title="Invite Staff Member" locked={pending}>
      <View style={styles.note}>
        <Info size={14} color={colors.blue600} />
        <Text size="xs" color={colors.blue800} style={styles.flex}>
          The staff member sets their own PIN when they accept. You will see the invite code once, to share with them.
        </Text>
      </View>
      <Controller
        control={inviteForm.control}
        name="name"
        render={({ field: { value, onChange, onBlur } }) => (
          <Input label="Full Name" required value={value} onChangeText={onChange} onBlur={onBlur} placeholder="e.g. Amina Bello" autoCapitalize="words" error={inviteForm.formState.errors.name?.message} />
        )}
      />
      <Controller
        control={inviteForm.control}
        name="email"
        render={({ field: { value, onChange, onBlur } }) => (
          <Input label="Email" required value={value} onChangeText={onChange} onBlur={onBlur} placeholder="staff@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="off" error={inviteForm.formState.errors.email?.message} />
        )}
      />
      <View style={styles.field}>
        <Text weight="medium" color={colors.gray900}>
          Role <Text color={colors.danger}>*</Text>
        </Text>
        <Controller
          control={inviteForm.control}
          name="role"
          render={({ field: { value, onChange } }) => <ChipGroup options={ROLE_OPTIONS} value={value} onChange={onChange} segmented />}
        />
      </View>
      <Button title="Send Invite" loadingTitle="Creating invite..." variant="gradient" fullWidth loading={pending} disabled={!online} onPress={onSubmitInvite} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: { gap: 6 },
  note: { flexDirection: 'row', gap: 6, padding: 8, borderRadius: radius.md, backgroundColor: colors.blue50 },
});