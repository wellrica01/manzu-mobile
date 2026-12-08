import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Keyboard,
  Platform,
  TextInput,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type View,
} from 'react-native';

/**
 * Android 15 forces edge-to-edge, so the window no longer shrinks when the keyboard opens and
 * fields lower on the screen end up hidden behind it. These helpers work from the keyboard's
 * real position, so they do the right thing whether or not the window resizes:
 *   - `inset` is how much of the container the keyboard actually covers (0 when the window
 *     already resized), used as bottom padding so everything can scroll into view;
 *   - the focused field is scrolled above the keyboard when it opens.
 * iOS keeps its existing KeyboardAvoidingView behaviour.
 */

/** How far a field's bottom edge sits above the keyboard once revealed (leaves room for suggestions). */
const REVEAL_MARGIN = 96;

/** Pixels of the container (bottom edge at `containerBottom`) covered by a keyboard whose top is `keyboardTop`. */
export function overlapWithKeyboard(containerBottom: number, keyboardTop: number): number {
  return Math.max(0, Math.round(containerBottom - keyboardTop));
}

/** How far to scroll so a field ending at `inputBottom` clears the keyboard plus a margin; 0 if it already does. */
export function scrollDeltaToReveal(inputBottom: number, keyboardTop: number, margin = REVEAL_MARGIN): number {
  return Math.max(0, Math.round(inputBottom + margin - keyboardTop));
}

export function useKeyboardInset() {
  const containerRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const [inset, setInset] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      const keyboardTop = e.endCoordinates.screenY;
      if (!Number.isFinite(keyboardTop)) return;
      containerRef.current?.measureInWindow((_x, y, _w, h) => {
        setInset(overlapWithKeyboard(y + h, keyboardTop));
        // Let the new padding lay out, then bring the focused field above the keyboard.
        setTimeout(() => {
          TextInput.State.currentlyFocusedInput()?.measureInWindow((_ix, iy, _iw, ih) => {
            const delta = scrollDeltaToReveal(iy + ih, keyboardTop);
            if (delta > 0) scrollRef.current?.scrollTo({ y: scrollY.current + delta, animated: true });
          });
        }, 60);
      });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
  }, []);

  return { containerRef, scrollRef, onScroll, inset };
}
