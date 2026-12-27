import { pinStepLook, pinSteps } from './pinDrop';

it.each([false, true])('starts out of sight and ends on its stop, Reduce Motion %s', (still) => {
  const steps = pinSteps(still);
  expect(pinStepLook(steps[0])).toMatchObject({ iconOpacity: 0, iconTranslateTransition: { duration: 0 }, iconOpacityTransition: { duration: 0 } });
  expect(pinStepLook(steps.at(-1)!)).toMatchObject({ iconOpacity: 1, iconTranslate: [0, -0] });
  // Every step but the last leads on to another.
  expect(steps.map((s) => s.next > 0)).toEqual(steps.map((_, i) => i < steps.length - 1));
});

it('lands once, straight after the fall, and not at all with Reduce Motion on', () => {
  expect(pinSteps(false).map((s) => !!s.lands)).toEqual([false, false, true, false]);
  expect(pinSteps(true).some((s) => s.lands)).toBe(false);
});

it('does not move with Reduce Motion on', () => {
  expect(pinSteps(true).every((s) => s.up === 0)).toBe(true);
  expect(pinSteps(false).some((s) => s.up > 0)).toBe(true);
});
