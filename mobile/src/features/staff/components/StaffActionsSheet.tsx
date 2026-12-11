import { Crown, KeyRound, Mail, ShieldOff, ShieldCheck, Trash2 } from 'lucide-react-native';
import { Alert } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage, toApiError } from '@/api/errors';
import { Button, Sheet } from '@/components/ui';
import { useIsManager } from '@/features/auth/hooks';
import { useSession } from '@/features/auth/store';
import { useIsOnline } from '@/lib/network';

import { useDeleteStaff, useInviteStaff, useReactivateStaff, useResetStaffPin, useSuspendStaff, useTransferManager } from '../hooks';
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
  const transfer = useTransferManager();
  const isManager = useIsManager();
  const myId = useSession((st) => st.user?.id);

  if (!user) return null;

  const pending =
    invite.isPending || suspend.isPending || reactivate.isPending || resetPin.isPending || remove.isPending || transfer.isPending;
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

  /**
   * 7d: hand the manager role to this person (T3). The client collects the PIN, then a
   * fingerprint-signed challenge from this phone's device key (client.ts -> deviceAuth.ts).
   * The server demotes the caller to PHARMACIST and signs BOTH users out, so on success
   * this phone signs out too.
   */
  const confirmTransfer = () =>
    Alert.alert(
      'Make ' + user.name + ' the manager?',
      'You will become a pharmacist and both of you will be signed out. You will confirm with your PIN and your phone\u2019s fingerprint, face or screen lock.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Transfer',
          style: 'destructive',
          onPress: () => {
            if (!myId) return;
            // Close this sheet first so the PIN prompt is not stacked on another modal.
            onClose();
            transfer.mutate(
              { fromUserId: myId, toUserId: user.id },
              {
                onSuccess: () => {
                  void useSession
                    .getState()
                    .signOut('Manager role transferred. Sign in again to continue with your new role.');
                },
                onError: (err) => {
                  const code = toApiError(err).code;
                  if (code === 'STEP_UP_REQUIRED' || code === 'STEP_UP_INVALID') {
                    // Cancelled or failed confirmation; the reason was already shown. Nothing changed.
                    Toast.show({ type: 'info', text1: 'Not confirmed', text2: 'The manager role was not changed.' });
                    return;
                  }
                  onError(err);
                },
              },
            );
          },
        },
      ],
    );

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
          {isManager && myId !== user.id && String(user.role).toUpperCase() !== 'MANAGER' ? (
            <Button
              title="Make manager"
              icon={Crown}
              variant="default"
              fullWidth
              loading={transfer.isPending}
              disabled={!online}
              onPress={confirmTransfer}
            />
          ) : null}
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
