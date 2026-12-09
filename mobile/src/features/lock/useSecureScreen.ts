import { usePreventScreenCapture } from 'expo-screen-capture';

/**
 * P-14: blocks screenshots and screen recording (and hides the recents thumbnail) while this screen is
 * mounted. Call it at the top of any screen that shows revenue, staff, bank details or customer contact.
 */
export function useSecureScreen(): void {
  usePreventScreenCapture('secure-screen');
}
