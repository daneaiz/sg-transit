import { Stack } from 'expo-router';
import { AppFrame } from '../components/AppFrame';

// The light app's screens. Those it has in common with the game are the game's own, under the same names.
export default function LightLayout() {
  return <AppFrame home="Explore"><Stack.Screen name="saved" options={{ title: 'Saved', animation: 'slide_from_bottom' }} /></AppFrame>;
}
