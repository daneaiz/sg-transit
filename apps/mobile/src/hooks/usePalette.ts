import { useColorScheme } from 'react-native';
import { theme, type Palette } from '@transport/shared';

export const usePalette = (): Palette => (useColorScheme() === 'dark' ? theme.dark : theme.light);
