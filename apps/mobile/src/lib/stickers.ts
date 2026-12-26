import type { ImageSourcePropType } from 'react-native';

/** Each badge's pictures. empty: its shape in grey, for a level not earned yet. levels: lowest first. */
type Pictures = { empty: { light: ImageSourcePropType; dark: ImageSourcePropType }; levels: ImageSourcePropType[] };

/** How far each sticker leans once stuck in the book, in degrees, as if by hand. Always the same, so none moves about. */
export const TILT: Record<string, number> = {
  first: -3, regular: 2.5, explore: 3.5, buff: -2, line: -3.5, both: 2.5, km50: 3, haul: -2.5, quick: 4, free: -3,
  early: 3, owl: -3.5, rain: 2.5, fly: -2.5, tree: 3.5,
};

// Metro needs each path written out.
/* eslint-disable @typescript-eslint/no-require-imports */
export const STICKERS: Record<string, Pictures> = {
  first: {
    empty: { light: require('../../assets/stickers/first-0.png'), dark: require('../../assets/stickers/first-0-dark.png') },
    levels: [
      require('../../assets/stickers/first-1.png'),
    ],
  },
  regular: {
    empty: { light: require('../../assets/stickers/regular-0.png'), dark: require('../../assets/stickers/regular-0-dark.png') },
    levels: [
      require('../../assets/stickers/regular-1.png'),
      require('../../assets/stickers/regular-2.png'),
      require('../../assets/stickers/regular-3.png'),
    ],
  },
  explore: {
    empty: { light: require('../../assets/stickers/explore-0.png'), dark: require('../../assets/stickers/explore-0-dark.png') },
    levels: [
      require('../../assets/stickers/explore-1.png'),
      require('../../assets/stickers/explore-2.png'),
      require('../../assets/stickers/explore-3.png'),
    ],
  },
  buff: {
    empty: { light: require('../../assets/stickers/buff-0.png'), dark: require('../../assets/stickers/buff-0-dark.png') },
    levels: [
      require('../../assets/stickers/buff-1.png'),
      require('../../assets/stickers/buff-2.png'),
      require('../../assets/stickers/buff-3.png'),
    ],
  },
  line: {
    empty: { light: require('../../assets/stickers/line-0.png'), dark: require('../../assets/stickers/line-0-dark.png') },
    levels: [
      require('../../assets/stickers/line-1.png'),
      require('../../assets/stickers/line-2.png'),
      require('../../assets/stickers/line-3.png'),
    ],
  },
  both: {
    empty: { light: require('../../assets/stickers/both-0.png'), dark: require('../../assets/stickers/both-0-dark.png') },
    levels: [
      require('../../assets/stickers/both-1.png'),
      require('../../assets/stickers/both-2.png'),
      require('../../assets/stickers/both-3.png'),
    ],
  },
  km50: {
    empty: { light: require('../../assets/stickers/km50-0.png'), dark: require('../../assets/stickers/km50-0-dark.png') },
    levels: [
      require('../../assets/stickers/km50-1.png'),
      require('../../assets/stickers/km50-2.png'),
      require('../../assets/stickers/km50-3.png'),
    ],
  },
  haul: {
    empty: { light: require('../../assets/stickers/haul-0.png'), dark: require('../../assets/stickers/haul-0-dark.png') },
    levels: [
      require('../../assets/stickers/haul-1.png'),
      require('../../assets/stickers/haul-2.png'),
      require('../../assets/stickers/haul-3.png'),
    ],
  },
  quick: {
    empty: { light: require('../../assets/stickers/quick-0.png'), dark: require('../../assets/stickers/quick-0-dark.png') },
    levels: [
      require('../../assets/stickers/quick-1.png'),
      require('../../assets/stickers/quick-2.png'),
      require('../../assets/stickers/quick-3.png'),
    ],
  },
  free: {
    empty: { light: require('../../assets/stickers/free-0.png'), dark: require('../../assets/stickers/free-0-dark.png') },
    levels: [
      require('../../assets/stickers/free-1.png'),
      require('../../assets/stickers/free-2.png'),
      require('../../assets/stickers/free-3.png'),
    ],
  },
  early: {
    empty: { light: require('../../assets/stickers/early-0.png'), dark: require('../../assets/stickers/early-0-dark.png') },
    levels: [
      require('../../assets/stickers/early-1.png'),
      require('../../assets/stickers/early-2.png'),
      require('../../assets/stickers/early-3.png'),
    ],
  },
  owl: {
    empty: { light: require('../../assets/stickers/owl-0.png'), dark: require('../../assets/stickers/owl-0-dark.png') },
    levels: [
      require('../../assets/stickers/owl-1.png'),
      require('../../assets/stickers/owl-2.png'),
      require('../../assets/stickers/owl-3.png'),
    ],
  },
  rain: {
    empty: { light: require('../../assets/stickers/rain-0.png'), dark: require('../../assets/stickers/rain-0-dark.png') },
    levels: [
      require('../../assets/stickers/rain-1.png'),
      require('../../assets/stickers/rain-2.png'),
      require('../../assets/stickers/rain-3.png'),
    ],
  },
  fly: {
    empty: { light: require('../../assets/stickers/fly-0.png'), dark: require('../../assets/stickers/fly-0-dark.png') },
    levels: [
      require('../../assets/stickers/fly-1.png'),
    ],
  },
  tree: {
    empty: { light: require('../../assets/stickers/tree-0.png'), dark: require('../../assets/stickers/tree-0-dark.png') },
    levels: [
      require('../../assets/stickers/tree-1.png'),
    ],
  },
};
