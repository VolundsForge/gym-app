import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Body, Muted, useTheme } from '@/components/ui';
import { Radius } from '@/constants/Colors';
import { useWorkouts } from '@/context/WorkoutContext';
import { tallyExp, type ExpProgress } from '@/lib/exp';

const SIZE = 40;
const STROKE = 3.5;
const SEGMENTS = 32;
const RING_RADIUS = SIZE / 2 - STROKE / 2 - 0.5;
/** Longer than the gap between marks so the ring closes at the top. */
const MARK_WIDTH = (2 * Math.PI * RING_RADIUS) / SEGMENTS + STROKE;

function ExpRing({
  ratio,
  color,
  track,
}: {
  ratio: number;
  color: string;
  track: string;
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled =
    clamped <= 0 ? 0 : clamped >= 1 ? SEGMENTS : Math.max(1, Math.round(clamped * SEGMENTS));

  const marks = Array.from({ length: SEGMENTS }, (_, index) => ({
    index,
    color: index < filled ? color : track,
  }));
  // Track first, then the filled arc, so overlaps stay one color and the top joins.
  marks.sort((a, b) => Number(a.index < filled) - Number(b.index < filled));

  return (
    <View style={styles.ring} pointerEvents="none">
      {marks.map(({ index, color: markColor }) => (
        <View
          key={index}
          style={[
            styles.pivot,
            { transform: [{ rotate: `${(index / SEGMENTS) * 360}deg` }] },
          ]}>
          <View style={[styles.mark, { backgroundColor: markColor }]} />
        </View>
      ))}
    </View>
  );
}

export function LevelBadge({ progress }: { progress: ExpProgress }) {
  const theme = useTheme();
  const levelLabel = String(progress.level);

  return (
    <View
      accessibilityLabel={`Level ${progress.level}`}
      style={styles.button}>
      <ExpRing ratio={progress.ratio} color={theme.tint} track={theme.muted} />
      <View pointerEvents="none" style={styles.levelSlot}>
        <Body style={[styles.levelNumber, levelLabel.length > 1 && styles.levelNumberSmall]}>
          {levelLabel}
        </Body>
      </View>
    </View>
  );
}

export function HeaderLevelButton() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { workouts, exercises } = useWorkouts();
  const progress = useMemo(
    () => tallyExp(workouts, exercises),
    [workouts, exercises]
  );
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Level ${progress.level}, ${progress.intoLevel} of ${progress.needed} experience`}
        onPress={() => setOpen(true)}
        hitSlop={8}>
        <LevelBadge progress={progress} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View
            style={[
              styles.dropdown,
              {
                top: insets.top + 48,
                backgroundColor: theme.card,
                borderColor: theme.border,
              },
            ]}>
            <Body style={styles.dropdownTitle}>Level {progress.level}</Body>
            <Muted>
              {progress.intoLevel} / {progress.needed} EXP
            </Muted>
            <View style={[styles.track, { backgroundColor: theme.muted }]}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${Math.round(progress.ratio * 100)}%`,
                    backgroundColor: theme.tint,
                  },
                ]}
              />
            </View>
            <Muted>
              {progress.needed - progress.intoLevel} EXP to level {progress.level + 1}
            </Muted>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    width: SIZE,
    height: SIZE,
  },
  pivot: {
    position: 'absolute',
    left: SIZE / 2,
    top: SIZE / 2,
    width: 0,
    height: 0,
  },
  mark: {
    position: 'absolute',
    width: MARK_WIDTH,
    height: STROKE,
    borderRadius: STROKE / 2,
    left: -MARK_WIDTH / 2,
    top: -(RING_RADIUS + STROKE / 2),
  },
  levelSlot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelNumber: {
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 16,
  },
  levelNumberSmall: {
    fontSize: 11,
    lineHeight: 13,
  },
  overlay: {
    flex: 1,
  },
  dropdown: {
    position: 'absolute',
    right: 58,
    width: 196,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
    elevation: 8,
    boxShadow: '0 8px 28px rgba(28,28,28,0.16)',
  },
  dropdownTitle: {
    fontWeight: '700',
    fontSize: 18,
  },
  track: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
