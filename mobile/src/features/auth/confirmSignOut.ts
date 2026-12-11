import { Alert } from 'react-native';

/**
 * Asks before signing out, so a stray tap cannot end the session. In counter mode the same action is
 * "Switch user" (back to the user list), so the wording follows the mode.
 */
export function confirmSignOut({ counterMode, onConfirm }: { counterMode: boolean; onConfirm: () => void }): void {
  const action = counterMode ? 'Switch user' : 'Log out';
  Alert.alert(`${action}?`, counterMode ? 'You will go back to the user list.' : 'You will need your PIN to sign in again.', [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}
