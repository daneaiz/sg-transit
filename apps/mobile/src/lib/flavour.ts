import Constants from 'expo-constants';

/**
 * Whether this is the light app: the same buses and trips, without XP, stickers or anything yellow. Set in app.config.js as the
 * app is built, so the game can never turn into it.
 */
export const lightApp: boolean = Constants.expoConfig?.extra?.light === true;
