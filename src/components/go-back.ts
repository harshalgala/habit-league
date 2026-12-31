import { router } from 'expo-router';

/** On the web a screen can be the first one opened, with nothing to go back to. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
