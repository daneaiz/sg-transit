import { theme, type Palette } from '@transport/shared';
import { useMode } from './useSettings';

export const usePalette = (): Palette => (useMode() === 'dark' ? theme.dark : theme.light);
