import { router } from 'expo-router';

/** Back to the screen before, or to the start when a link opened this one directly. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
