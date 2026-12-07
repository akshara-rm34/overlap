import Feather from '@expo/vector-icons/Feather';
import { StyleSheet, Text, View } from 'react-native';

import { formatDate } from '@/lib/dates';
import { colors, fonts, space, type } from '@/lib/theme';

import { fieldStyles } from './TextField';

// Web version of DateField. The phone date picker library doesn't render on web, so this uses
// the browser's own date picker: an invisible <input type="date"> sits on top of the field.

type Props = {
  label: string;
  value: string | null; // YYYY-MM-DD
  onChange: (value: string) => void;
  minimumDate?: string;
};

export function DateField({ label, value, onChange, minimumDate }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={[type.label, styles.label]}>{label}</Text>
      <View style={fieldStyles.box}>
        <Text style={[styles.value, !value && styles.placeholder]}>
          {value ? formatDate(value, true) : 'Select a date'}
        </Text>
        <Feather name="calendar" size={16} color={colors.text} />
        <input
          type="date"
          aria-label={label}
          value={value ?? ''}
          min={minimumDate}
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value);
          }}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              // Older browsers open the picker on click by themselves.
            }
          }}
          style={inputStyle}
        />
      </View>
    </View>
  );
}

const inputStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  opacity: 0,
  cursor: 'pointer',
  border: 'none',
  padding: 0,
  margin: 0,
};

const styles = StyleSheet.create({
  wrap: { marginBottom: space.md },
  label: { marginBottom: space.sm },
  value: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.text },
  placeholder: { color: colors.faint },
});
