import { KeyRound, Mail, ShieldOff, ShieldCheck, Trash2 } from 'lucide-react-native';
import { Alert } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage } from '@/api/errors';
import { Button, Sheet } from '@/components/ui';
import { useIsOnline } from '@/lib/network';

import { useDeleteStaff, useInviteStaff, useReactivateStaff, useResetStaffPin, useSuspendStaff } from '../hooks';
import type { StaffUser } from '../types';

/**
 * P-03 slice 7c: per-user action menu on the staff list.
 *
 * Options depend on user.status:
 *   INVITED   -> Reissue code / Remove
 *   ACTIVE    -> Reset PIN / Suspend / Remove
 *   SUSPENDED -> Reactivate / Remove
 *   REMOVED   -> (filtered out of the list; the menu does not open)
 *
 * "Edit" (name, email, role) lives on the row itself, not in this sheet,
 * because it opens StaffFormSheet, not a destructive-or-code action.
 *
 * The three code-returning actions (reissue/reactivate/reset) close this
 * sheet and hand the code to StaffScreen, which renders StaffCodeSheet.
 */
export function StaffActionsSheet({
  user,
  onClose,
  onCode,
}: {
  user: StaffUser | null;
  onClose: () => void;
  onCode: (title: string, code: string, expiresAt: string) => void;
}) {
  const online = useIsOnline();
  const invite = useInviteStaff();
  const suspend = useSuspendStaff();
  const reactivate = useReactivateStaff();
  const resetPin = useResetStaffPin();
  const remove = useDeleteStaff();

  if (!user) return null;

  const pending = invite.isPending || suspend.isPending || reactivate.isPending || resetPin.isPending || remove.isPending;
  const onError = (err: unknown) => Toast.show({ type: 'error', text1: errorMessage(err) || 'Something went wrong' });

  const doInvite = () =>
    invite.mutate(user.id, {
      onSuccess: (res) => onCode('Invite code', res.code, res.expiresAt),
      onError,
    });

  const doReactivate = () =>
    reactivate.mutate(user.id, {
      onSuccess: (res) => onCode('New PIN code', res.code, res.expiresAt),
      onError,
    });

  const doResetPin = () =>
    resetPin.mutate(user.id, {
      onSuccess: (res) => onCode('New PIN code', res.code, res.expiresAt),
      onError,
    });

  const confirmSuspend = () =>
    Alert.alert('Suspend staff member?', `${user.name} will be signed out immediately and cannot sign in until reactivated.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Suspend',
        style: 'destructive',
        onPress: () =>
          suspend.mutate(user.id, {
            onSuccess: () => {
              Toast.show({ type: 'success', text1: 'Staff member suspended' });
              onClose();
            },
            onError,
          }),
      },
    ]);

  const confirmRemove = () =>
    Alert.alert('Remove staff member?', `${user.name} will no longer be able to sign in. Their sales and audit history are kept.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          remove.mutate(user.id, {
            onSuccess: () => {
              Toast.show({ type: 'success', text1: 'Staff member removed' });
              onClose();
            },
            onError,
          }),
      },
    ]);

  const isActive = user.status === 'ACTIVE' || user.status === undefined;
  const isInvited = user.status === 'INVITED';
  const isSuspended = user.status === 'SUSPENDED';

  return (
    <Sheet visible={!!user} onClose={onClose} title={user.name} locked={pending}>
      {isInvited ? (
        <Button
          title="Reissue invite code"
          icon={Mail}
          variant="default"
          fullWidth
          loading={invite.isPending}
          disabled={!online}
          onPress={doInvite}
        />
      ) : null}
      {isActive ? (
        <>
          <Button
            title="Reset PIN"
            icon={KeyRound}
            variant="default"
            fullWidth
            loading={resetPin.isPending}
            disabled={!online}
            onPress={doResetPin}
          />
          <Button
            title="Suspend"
            icon={ShieldOff}
            variant="destructive"
            fullWidth
            disabled={!online}
            onPress={confirmSuspend}
          />
        </>
      ) : null}
      {isSuspended ? (
        <Button
          title="Reactivate"
          icon={ShieldCheck}
          variant="default"
          fullWidth
          loading={reactivate.isPending}
          disabled={!online}
          onPress={doReactivate}
        />
      ) : null}
      {isActive || isInvited || isSuspended ? (
        <Button
          title="Remove"
          icon={Trash2}
          variant="ghost"
          fullWidth
          disabled={!online}
          onPress={confirmRemove}
        />
      ) : null}
    </Sheet>
  );
}
