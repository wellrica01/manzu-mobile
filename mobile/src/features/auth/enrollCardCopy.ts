import type { DeviceKeySupport } from './deviceKey';

export interface EnrollCardInput {
  support: DeviceKeySupport;
  /** A manager has denied this phone. */
  denied: boolean;
  /** This phone has a key and the server agrees. */
  keyReady: boolean;
}

export interface EnrollCardCopy {
  title: string;
  /** What setup does, in one or two plain sentences. */
  intro: string;
  /** Extra paragraph under the intro (privacy, or what to do next). */
  detail?: string;
  /** Status line under the text. `good` is a confirmation, `bad` needs the person to act. */
  status?: { text: string; tone: 'good' | 'bad' };
  buttonTitle: string;
  buttonDisabled: boolean;
  /** Offer a shortcut to the phone's Settings (to turn on a screen lock). */
  showSettings: boolean;
}

/**
 * All wording for the "Secure this phone" card, as data so it can be tested. Setup does NOT enrol a
 * fingerprint: it locks a key to whatever the phone already uses to unlock (fingerprint or face if the
 * person has them, otherwise the screen lock). The card says exactly that.
 */
export function enrollCardCopy({ support, denied, keyReady }: EnrollCardInput): EnrollCardCopy {
  const title = 'Secure this phone';
  const buttonTitle = keyReady ? 'Set up again' : 'Set up this phone';

  if (support === 'no_hardware') {
    return {
      title,
      intro: 'This phone can\u2019t be used for secure sign-in.',
      detail: 'You can still sign in with your PIN. Bank changes and manager transfers need a phone that\u2019s set up, so use another phone for those.',
      buttonTitle,
      buttonDisabled: true,
      showSettings: false,
    };
  }

  if (support === 'no_lock') {
    return {
      title,
      intro: 'This phone doesn\u2019t have a screen lock yet, so it can\u2019t be set up.',
      detail: 'Open your phone\u2019s Settings and turn on a screen lock (a PIN, pattern, fingerprint or face). Then come back here.',
      status: keyReady ? { text: 'This phone was set up, but its screen lock is now off. Turn it back on so sign-in keeps working.', tone: 'bad' } : undefined,
      buttonTitle,
      buttonDisabled: true,
      showSettings: true,
    };
  }

  return {
    title,
    intro: 'Set up this phone so only you can sign in and approve important actions from it. We\u2019ll ask for your fingerprint or face, or your phone\u2019s screen lock if you don\u2019t use those, along with your PIN.',
    detail: 'Your fingerprint or face stays on your phone; we never see or store it. Bank changes and manager transfers need a phone that\u2019s set up.',
    status: denied
      ? { text: 'A manager has blocked this phone. Ask them to approve it, then set it up again.', tone: 'bad' }
      : keyReady
        ? { text: 'This phone is set up.', tone: 'good' }
        : undefined,
    buttonTitle,
    buttonDisabled: denied,
    showSettings: false,
  };
}
