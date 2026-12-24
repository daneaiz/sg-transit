import Constants, { ExecutionEnvironment } from 'expo-constants';

/** Expo Go has no MapLibre native code, and importing MapLibre there crashes at load: load maps only when false. */
export const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
