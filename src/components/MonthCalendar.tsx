import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import { fromKey, monthGrid, MONTHS, todayKey, WEEKDAYS } from '@/lib/date';
import { createStyles, useColors } from '@/lib/theme';

export type DayMark = 'booked' | 'tentative';

type Props = {
  year: number;
  month: number;
  onChangeMonth: (year: number, month: number) => void;
  selected?: string | null;
  onSelect: (key: string) => void;
  marks?: Record<string, DayMark>;
  /** Small text shown under the day number (e.g. customer initials) */
  labels?: Record<string, string>;
  compact?: boolean;
};

export function MonthCalendar({ year, month, onChangeMonth, selected, onSelect, marks = {}, labels = {}, compact }: Props) {
  const C = useColors();
  const s = useStyles();
  const cells = monthGrid(year, month);
  const today = todayKey();
  const go = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    onChangeMonth(d.getFullYear(), d.getMonth());
  };

  return (
    <View>
      <View style={s.header}>
        <Pressable onPress={() => go(-1)} hitSlop={12} style={s.navBtn} accessibilityLabel="Previous month">
          <Ionicons name="chevron-back" size={22} color={C.text} />
        </Pressable>
        <Text style={s.monthTitle}>
          {MONTHS[month]} {year}
        </Text>
        <Pressable onPress={() => go(1)} hitSlop={12} style={s.navBtn} accessibilityLabel="Next month">
          <Ionicons name="chevron-forward" size={22} color={C.text} />
        </Pressable>
      </View>

      <View style={s.row}>
        {WEEKDAYS.map((w) => (
          <Text key={w} style={s.weekday}>
            {w.slice(0, compact ? 1 : 3)}
          </Text>
        ))}
      </View>

      <View style={s.grid}>
        {cells.map((key, i) => {
          if (!key) return <View key={`p${i}`} style={s.cell} />;
          const mark = marks[key];
          const isSel = key === selected;
          const isToday = key === today;
          const isPast = key < today;
          const bg = mark === 'booked' ? C.booked : mark === 'tentative' ? C.tentative : C.freeSoft;
          const fg = mark ? '#fff' : C.free;
          return (
            <View key={key} style={s.cell}>
              <Pressable
                onPress={() => onSelect(key)}
                accessibilityLabel={`${key} ${mark ?? 'available'}`}
                style={[
                  s.day,
                  { height: compact ? 40 : 52, backgroundColor: bg, opacity: isPast && !isSel ? 0.55 : 1 },
                  isToday && s.today,
                  isSel && s.selected,
                ]}>
                <Text style={[s.dayNum, { color: fg }]}>{fromKey(key).getDate()}</Text>
                {!compact && labels[key] ? (
                  <Text style={[s.dayLabel, { color: fg }]} numberOfLines={1}>
                    {labels[key]}
                  </Text>
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function Legend() {
  const C = useColors();
  const s = useStyles();
  const item = (color: string, text: string, border?: string) => (
    <View style={s.legendItem}>
      <View style={[s.legendDot, { backgroundColor: color, borderColor: border ?? color }]} />
      <Text style={s.legendText}>{text}</Text>
    </View>
  );
  return (
    <View style={s.legend}>
      {item(C.freeSoft, 'Available', C.free)}
      {item(C.booked, 'Booked')}
      {item(C.tentative, 'Tentative')}
    </View>
  );
}

const useStyles = createStyles((C) => ({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  navBtn: { padding: 6, borderRadius: 999, backgroundColor: C.bg },
  monthTitle: { fontSize: 18, fontWeight: '700', color: C.text },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600', color: C.muted, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, padding: 2 },
  day: { borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  today: { borderColor: C.text },
  selected: { borderColor: C.primary, transform: [{ scale: 1.06 }] },
  dayNum: { fontSize: 15, fontWeight: '700' },
  dayLabel: { fontSize: 9, fontWeight: '600', marginTop: 1, paddingHorizontal: 2 },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 14, height: 14, borderRadius: 4, borderWidth: 1.5 },
  legendText: { fontSize: 13, color: C.muted },
}));
