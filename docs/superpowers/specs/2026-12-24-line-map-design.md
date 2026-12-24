# Line map: the app's look

The owner chose "Line map" from three drawn directions on 2026-12-24: still a game, but professional. All 32 screens were
drawn first. The drawings are the reference for how things look; this says why.

## Rules

- Like Singapore's transit signs: white, navy ink, Barlow type, thin dividers instead of boxes. Trip choices are the
  one place with cards.
- Yellow is only for what the rider has earned or lit. Green is only for an arriving bus. Red is the rider, the
  destination and disruptions. Buttons are navy.
- Bus numbers are plates, as on the front of a bus. MRT lines are tags in the line's colour, with white text unless the
  colour is too light.
- Colours are in `packages/shared/src/theme.ts`, map drawing in `apps/mobile/src/lib/mapLayers.ts`, shared pieces in
  `apps/mobile/src/components/ui/`.

## Maps

- Quest and the result screen use the line map: each pair of stops that some bus goes straight between is a white line.
  A line is lit once both its stops are collected. OneMap's grey streets fade in close up.
- Buses and the ride use OneMap's grey tiles. On a ride the part passed is yellow.
- Underground, a straight line of stations stands in for the map.
- Maps stay light in dark mode.

## Choices made while building

- Fonts and icons are JavaScript packages only, so the installed iPhone app can take them as an update.
- The street address under "Your location" comes from the phone's own maps, and is left out when there is none.
- The result screen lists what was new, not the points for each part.
- Trip screens draw their own top. Bus times, Stats and End trip here are in the ride's menu.
- Dark mode uses the same rules in navy but has not been designed screen by screen.
