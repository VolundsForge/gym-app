import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Body, Muted, useTheme } from '@/components/ui';
import { expToAdvance, progressFromExp, type ExpProgress } from '@/lib/exp';

export function ExpBar({
  progress,
  hint,
}: {
  progress: ExpProgress;
  hint?: boolean;
}) {
  const theme = useTheme();
  const width = `${Math.round(progress.ratio * 100)}%` as const;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Body style={styles.level}>Level {progress.level}</Body>
        <Muted>
          {progress.intoLevel} / {progress.needed} EXP
        </Muted>
      </View>
      <View style={[styles.track, { backgroundColor: theme.muted }]}>
        <View
          style={[styles.fill, { width, backgroundColor: theme.tint }]}
        />
      </View>
      {hint ? (
        <Muted>10 EXP for a finished session. 5 EXP when an exercise beats its last result.</Muted>
      ) : null}
    </View>
  );
}

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function slide(from: number, to: number, duration: number, onUpdate: (value: number) => void) {
  return new Promise<void>((resolve) => {
    const value = new Animated.Value(from);
    const id = value.addListener(({ value: next }) => onUpdate(next));
    Animated.timing(value, {
      toValue: to,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(() => {
      value.removeListener(id);
      onUpdate(to);
      resolve();
    });
  });
}

/** Plays the bar from the EXP total before this workout to the total after it. */
export function useExpGain(fromTotal: number, toTotal: number, run: boolean): ExpProgress {
  const [shown, setShown] = useState(() => progressFromExp(fromTotal));

  useEffect(() => {
    if (!run) return;
    let cancelled = false;
    const start = progressFromExp(fromTotal);
    setShown(start);

    const play = async () => {
      let level = start.level;
      let into = start.intoLevel;
      let needed = start.needed;
      let remain = Math.max(0, toTotal - fromTotal);
      while (remain > 0 && !cancelled) {
        const gain = Math.min(needed - into, remain);
        const startInto = into;
        await slide(startInto, startInto + gain, Math.min(1200, Math.max(560, gain * 55)), (value) => {
          if (cancelled) return;
          setShown({
            ...start,
            level,
            intoLevel: Math.round(value),
            needed,
            ratio: needed <= 0 ? 0 : Math.min(1, value / needed),
            totalExp: Math.round(fromTotal + (toTotal - fromTotal - remain) + (value - startInto)),
          });
        });
        if (cancelled) return;
        into += gain;
        remain -= gain;
        if (into >= needed) {
          setShown({
            ...start,
            level,
            intoLevel: needed,
            needed,
            ratio: 1,
            totalExp: toTotal - remain,
          });
          await wait(240);
          if (cancelled) return;
          level += 1;
          into = 0;
          needed = expToAdvance(level);
          setShown({
            ...start,
            level,
            intoLevel: 0,
            needed,
            ratio: 0,
            totalExp: toTotal - remain,
          });
          if (remain > 0) await wait(120);
        }
      }
    };

    void play();
    return () => {
      cancelled = true;
    };
  }, [fromTotal, run, toTotal]);

  return shown;
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  level: {
    fontWeight: '700',
    fontSize: 16,
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
