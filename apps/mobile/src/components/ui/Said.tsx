import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Reads the words of a new page aloud, for a screen reader. */
export function Said({ words }: { words: string | null }) {
  useEffect(() => {
    if (words) AccessibilityInfo.announceForAccessibility(words.replace('\n', ' '));
  }, [words]);
  return null;
}
