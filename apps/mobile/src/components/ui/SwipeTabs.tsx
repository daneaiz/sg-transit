import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ViewProps } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { ShownContext } from '../../hooks/useShown';
import { pageAt } from '../../lib/pages';
import { Tabs } from './Tabs';

/** Tabs over pages that lie side by side: tap a tab, or swipe the page, which the bar under the tabs follows. */
export function SwipeTabs<K extends string>({ tabs, chosen, onChoose, page, above, cover, grip, children }: {
  tabs: readonly { key: K; label: string }[];
  chosen: K;
  onChoose(key: K): void;
  page(key: K, shown: boolean): ReactNode;
  /** Over the tabs. */
  above?: ReactNode;
  /** Lies on the tabs themselves. */
  cover?: ReactNode;
  /** Touches on the tabs and what is over them, to drag it all by. */
  grip?: ViewProps;
  /** Lies over the pages. */
  children?: ReactNode;
}) {
  const still = useReducedMotion();
  const at = tabs.findIndex((t) => t.key === chosen);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  // Each page is given this size: a phone and a browser differ on what a page takes by itself.
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  const [x] = useState(() => new Animated.Value(0));
  // The page a tapped tab is on its way to. Those it passes are not chosen.
  const heading = useRef<number | null>(null);
  const [first] = useState(at);

  useEffect(() => {
    // A new width moves every page but the first.
    if (width > 0) scroller.current?.scrollTo({ x: at * width, animated: false });
  }, [width]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const to = e.nativeEvent.contentOffset.x;
    if (heading.current !== null) {
      if (Math.abs(to - heading.current * width) < 1) heading.current = null;
      return;
    }
    const i = pageAt(to, width, tabs.length);
    if (i !== at) onChoose(tabs[i].key);
  };

  return (
    <View style={styles.fill}>
      <View {...grip}>
        {above}
        <View>
          <Tabs
            tabs={tabs}
            chosen={chosen}
            position={width > 0 ? Animated.divide(x, width) : undefined}
            onChoose={(key) => {
              const i = tabs.findIndex((t) => t.key === key);
              heading.current = i;
              scroller.current?.scrollTo({ x: i * width, animated: !still });
              onChoose(key);
            }}
          />
          {cover}
        </View>
      </View>
      <View
        style={styles.fill}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          if (first > 0 && width === 0) x.setValue(first * w);
          setSize({ width: w, height: h });
        }}
      >
        {width > 0 ? (
          <Animated.ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            directionalLockEnabled
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: first * width, y: 0 }}
            scrollEventThrottle={16}
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: true, listener: onMove })}
            onScrollBeginDrag={() => {
              heading.current = null;
            }}
          >
            {tabs.map(({ key }) => {
              const shown = key === chosen;
              return (
                <View
                  key={key}
                  accessibilityElementsHidden={!shown}
                  importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
                  aria-hidden={!shown}
                  style={{ width, height }}
                >
                  <ShownContext.Provider value={shown}>{page(key, shown)}</ShownContext.Provider>
                </View>
              );
            })}
          </Animated.ScrollView>
        ) : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
