import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { DayMark, MonthCalendar } from '@/components/MonthCalendar';
import { Label } from '@/components/ui';
import { fromKey, prettyDate } from '@/lib/date';
import { createStyles, R, useColors } from '@/lib/theme';

export function DateField({
  label,
  value,
  onChange,
  marks,
}: {
  label: string;
  value: string;
  onChange: (key: string) => void;
  marks?: Record<string, DayMark>;
}) {
  const C = useColors();
  const s = useStyles();
  const [open, setOpen] = useState(false);
  const d = fromKey(value);
  const [ym, setYm] = useState({ y: d.getFullYear(), m: d.getMonth() });

  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <Pressable
        style={s.field}
        onPress={() => {
          setYm({ y: d.getFullYear(), m: d.getMonth() });
          setOpen(true);
        }}>
        <Ionicons name="calendar-outline" size={18} color={C.primary} />
        <Text style={s.text}>{prettyDate(value)}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={s.sheet} onPress={() => {}}>
            <MonthCalendar
              compact
              year={ym.y}
              month={ym.m}
              onChangeMonth={(y, m) => setYm({ y, m })}
              selected={value}
              marks={marks}
              onSelect={(k) => {
                onChange(k);
                setOpen(false);
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const useStyles = createStyles((C) => ({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  text: { fontSize: 16, color: C.text },
  backdrop: { flex: 1, backgroundColor: C.backdrop, justifyContent: 'center', padding: 16 },
  sheet: { backgroundColor: C.card, borderRadius: R.lg, padding: 16, width: '100%', maxWidth: 420, alignSelf: 'center' },
}));
