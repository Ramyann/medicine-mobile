import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { radius, space, toneColors, useTheme, type Palette, type Tone } from './theme';

/* -------------------------------------------------------------------------
   Icons drawn with plain Views so the app ships with no extra dependency
   and stays crisp at any density.
   ---------------------------------------------------------------------- */

export type IconName =
  | 'shield'
  | 'check'
  | 'chevron'
  | 'sync'
  | 'plus'
  | 'minus'
  | 'close'
  | 'alert'
  | 'box'
  | 'stethoscope'
  | 'user'
  | 'search';

export function Icon({
  name,
  size = 18,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const { palette } = useTheme();
  const tint = color ?? palette.text;
  const bar = Math.max(1.6, size * 0.11);

  if (name === 'check') {
    return (
      <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
        <View
          style={{
            width: size * 0.62,
            height: size * 0.34,
            borderLeftWidth: bar,
            borderBottomWidth: bar,
            borderColor: tint,
            transform: [{ rotate: '-45deg' }],
            marginTop: -size * 0.1,
          }}
        />
      </View>
    );
  }

  if (name === 'chevron') {
    return (
      <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
        <View
          style={{
            width: size * 0.38,
            height: size * 0.38,
            borderRightWidth: bar,
            borderTopWidth: bar,
            borderColor: tint,
            transform: [{ rotate: '45deg' }],
            marginLeft: -size * 0.08,
          }}
        />
      </View>
    );
  }

  if (name === 'sync') {
    return (
      <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
        <View
          style={{
            width: size * 0.8,
            height: size * 0.8,
            borderRadius: size,
            borderWidth: bar,
            borderColor: tint,
            borderTopColor: 'transparent',
            transform: [{ rotate: '35deg' }],
          }}
        />
      </View>
    );
  }

  if (name === 'plus' || name === 'minus' || name === 'close') {
    const rotate = name === 'close' ? '45deg' : '0deg';
    return (
      <View
        style={{
          width: size,
          height: size,
          justifyContent: 'center',
          alignItems: 'center',
          transform: [{ rotate }],
        }}
      >
        <View style={{ position: 'absolute', width: size * 0.66, height: bar, backgroundColor: tint, borderRadius: bar }} />
        {name !== 'minus' && (
          <View style={{ position: 'absolute', height: size * 0.66, width: bar, backgroundColor: tint, borderRadius: bar }} />
        )}
      </View>
    );
  }

  if (name === 'alert') {
    return (
      <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: size * 0.44,
            borderRightWidth: size * 0.44,
            borderBottomWidth: size * 0.78,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: tint,
          }}
        />
        <Text
          style={{
            position: 'absolute',
            bottom: size * 0.03,
            color: '#fff',
            fontSize: size * 0.44,
            fontWeight: '800',
          }}
        >
          !
        </Text>
      </View>
    );
  }

  if (name === 'search') {
    return (
      <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
        <View
          style={{
            width: size * 0.58,
            height: size * 0.58,
            borderRadius: size,
            borderWidth: bar,
            borderColor: tint,
            marginTop: -size * 0.08,
            marginLeft: -size * 0.08,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: bar,
            height: size * 0.3,
            backgroundColor: tint,
            borderRadius: bar,
            right: size * 0.16,
            bottom: size * 0.1,
            transform: [{ rotate: '-45deg' }],
          }}
        />
      </View>
    );
  }

  if (name === 'stethoscope') {
    return (
      <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
        <View
          style={{
            width: size * 0.62,
            height: size * 0.44,
            borderWidth: bar,
            borderTopColor: 'transparent',
            borderColor: tint,
            borderBottomLeftRadius: size,
            borderBottomRightRadius: size,
            marginTop: -size * 0.18,
          }}
        />
        <View
          style={{
            position: 'absolute',
            bottom: size * 0.08,
            right: size * 0.14,
            width: size * 0.3,
            height: size * 0.3,
            borderRadius: size,
            borderWidth: bar,
            borderColor: tint,
          }}
        />
      </View>
    );
  }

  if (name === 'user') {
    return (
      <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
        <View
          style={{
            width: size * 0.38,
            height: size * 0.38,
            borderRadius: size,
            borderWidth: bar,
            borderColor: tint,
            marginTop: -size * 0.12,
          }}
        />
        <View
          style={{
            position: 'absolute',
            bottom: size * 0.1,
            width: size * 0.7,
            height: size * 0.34,
            borderTopLeftRadius: size,
            borderTopRightRadius: size,
            borderWidth: bar,
            borderBottomWidth: 0,
            borderColor: tint,
          }}
        />
      </View>
    );
  }

  // 'shield' and 'box' share a simple rounded badge silhouette.
  return (
    <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
      <View
        style={{
          width: size * 0.74,
          height: size * 0.8,
          borderWidth: bar,
          borderColor: tint,
          borderRadius: size * 0.24,
          borderBottomLeftRadius: name === 'shield' ? size * 0.42 : size * 0.24,
          borderBottomRightRadius: name === 'shield' ? size * 0.42 : size * 0.24,
        }}
      />
      {name === 'box' && (
        <View style={{ position: 'absolute', width: size * 0.74, height: bar, backgroundColor: tint }} />
      )}
    </View>
  );
}

/* ---------------------------------------------------------------- Layout */

export function Pill({
  label,
  tone = 'neutral',
  dot = false,
  style,
}: {
  label: string;
  tone?: Tone;
  dot?: boolean;
  style?: ViewStyle;
}) {
  const { palette } = useTheme();
  const { fg, bg } = toneColors(palette, tone);
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: 5,
          backgroundColor: bg,
          paddingHorizontal: 8,
          paddingVertical: 3,
          borderRadius: radius.pill,
        },
        style,
      ]}
    >
      {dot && <View style={{ width: 6, height: 6, borderRadius: 6, backgroundColor: fg }} />}
      <Text style={{ color: fg, fontSize: 11.5, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

export function Card({
  children,
  title,
  subtitle,
  action,
  style,
  padded = true,
}: {
  children?: ReactNode;
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  style?: ViewStyle;
  padded?: boolean;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: palette.surface,
          borderRadius: radius.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: palette.border,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {(title || action) && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: space.md,
            paddingHorizontal: space.lg,
            paddingTop: space.lg,
            paddingBottom: subtitle ? space.sm : space.md,
          }}
        >
          <View style={{ flex: 1 }}>
            {title && (
              <Text style={{ color: palette.text, fontSize: 15, fontWeight: '700' }}>{title}</Text>
            )}
            {subtitle && (
              <Text style={{ color: palette.textMuted, fontSize: 12.5, marginTop: 2, lineHeight: 18 }}>
                {subtitle}
              </Text>
            )}
          </View>
          {action}
        </View>
      )}
      <View style={padded ? { paddingHorizontal: space.lg, paddingBottom: space.lg, paddingTop: title ? 0 : space.lg } : undefined}>
        {children}
      </View>
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  const { palette } = useTheme();
  return (
    <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '600', marginBottom: 6 }}>
      {children}
    </Text>
  );
}

export function Hint({ children, tone }: { children: ReactNode; tone?: Tone }) {
  const { palette } = useTheme();
  const color = tone ? toneColors(palette, tone).fg : palette.textMuted;
  return <Text style={{ color, fontSize: 12, lineHeight: 17, marginTop: 6 }}>{children}</Text>;
}

export function Field({
  label,
  hint,
  hintTone,
  children,
  style,
}: {
  label?: string;
  hint?: string;
  hintTone?: Tone;
  children: ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View style={[{ marginBottom: space.lg }, style]}>
      {label && <Label>{label}</Label>}
      {children}
      {hint && <Hint tone={hintTone}>{hint}</Hint>}
    </View>
  );
}

export function Input(props: TextInputProps) {
  const { palette } = useTheme();
  return (
    <TextInput
      placeholderTextColor={palette.textFaint}
      {...props}
      style={[
        {
          borderWidth: 1,
          borderColor: palette.border,
          backgroundColor: palette.scheme === 'dark' ? palette.surfaceAlt : palette.surface,
          borderRadius: radius.md,
          paddingHorizontal: 12,
          paddingVertical: 11,
          fontSize: 16,
          color: palette.text,
        },
        props.multiline ? { minHeight: 108, textAlignVertical: 'top' } : null,
        props.style,
      ]}
    />
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  tone,
  disabled,
  loading,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  tone?: Tone;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  style?: ViewStyle;
}) {
  const { palette } = useTheme();
  const accent = tone ? toneColors(palette, tone).fg : palette.brand;

  const background =
    variant === 'primary' ? accent : variant === 'secondary' ? palette.surface : 'transparent';
  const textColor = variant === 'primary' ? palette.brandContrast : accent;
  const borderColor =
    variant === 'secondary' ? palette.borderStrong : variant === 'ghost' ? 'transparent' : accent;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled || loading) }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          minHeight: 48,
          paddingHorizontal: space.lg,
          borderRadius: radius.md,
          backgroundColor: background,
          borderWidth: 1,
          borderColor,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        icon && <Icon name={icon} size={17} color={textColor} />
      )}
      <Text style={{ color: textColor, fontSize: 15.5, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

/** Full-width selectable row used by the pharmacy / batch / visit pickers. */
export function OptionRow({
  title,
  detail,
  meta,
  selected,
  onPress,
}: {
  title: string;
  detail?: string;
  meta?: ReactNode;
  selected: boolean;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: 12,
        paddingHorizontal: space.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: selected ? palette.brand : palette.border,
        backgroundColor: selected ? palette.brandSoft : pressed ? palette.surfaceAlt : 'transparent',
        marginBottom: space.sm,
      })}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 20,
          borderWidth: selected ? 6 : 1.6,
          borderColor: selected ? palette.brand : palette.borderStrong,
        }}
      />
      <View style={{ flex: 1 }}>
        <Text style={{ color: palette.text, fontSize: 14.5, fontWeight: '600' }} numberOfLines={1}>
          {title}
        </Text>
        {detail && (
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
            {detail}
          </Text>
        )}
      </View>
      {meta}
    </Pressable>
  );
}

export function EmptyState({
  title,
  description,
  icon = 'box',
}: {
  title: string;
  description?: string;
  icon?: IconName;
}) {
  const { palette } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xl, gap: space.sm }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: radius.md,
          backgroundColor: palette.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={20} color={palette.textFaint} />
      </View>
      <Text style={{ color: palette.text, fontSize: 14, fontWeight: '600' }}>{title}</Text>
      {description && (
        <Text
          style={{
            color: palette.textMuted,
            fontSize: 12.5,
            textAlign: 'center',
            lineHeight: 18,
            maxWidth: 260,
          }}
        >
          {description}
        </Text>
      )}
    </View>
  );
}

export function Banner({
  tone = 'info',
  title,
  message,
  action,
}: {
  tone?: Tone;
  title?: string;
  message: string;
  action?: ReactNode;
}) {
  const { palette } = useTheme();
  const { fg, bg } = toneColors(palette, tone);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        backgroundColor: bg,
        borderRadius: radius.md,
        paddingHorizontal: space.md,
        paddingVertical: space.md,
      }}
    >
      <View style={{ flex: 1 }}>
        {title && <Text style={{ color: fg, fontSize: 13.5, fontWeight: '700' }}>{title}</Text>}
        <Text style={{ color: fg, fontSize: 12.5, lineHeight: 18, marginTop: title ? 2 : 0 }}>
          {message}
        </Text>
      </View>
      {action}
    </View>
  );
}

/** Search box used above long cached lists. */
export function SearchBox({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        borderWidth: 1,
        borderColor: palette.border,
        backgroundColor: palette.scheme === 'dark' ? palette.surfaceAlt : palette.surface,
        borderRadius: radius.md,
        paddingHorizontal: 12,
        marginBottom: space.md,
      }}
    >
      <Icon name="search" size={16} color={palette.textFaint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.textFaint}
        autoCapitalize="none"
        style={{ flex: 1, paddingVertical: 10, fontSize: 15, color: palette.text }}
      />
      {value.length > 0 && (
        <Pressable onPress={() => onChangeText('')} hitSlop={8} accessibilityLabel="Clear search">
          <Icon name="close" size={15} color={palette.textFaint} />
        </Pressable>
      )}
    </View>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  step = 1,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  step?: number;
}) {
  const { palette } = useTheme();
  const button = (icon: IconName, next: number, label: string) => (
    <Pressable
      accessibilityLabel={label}
      onPress={() => onChange(Math.max(min, next))}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? palette.surfaceAlt : 'transparent',
      })}
    >
      <Icon name={icon} size={17} color={palette.text} />
    </Pressable>
  );

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: palette.border,
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: palette.scheme === 'dark' ? palette.surfaceAlt : palette.surface,
      }}
    >
      {button('minus', value - step, 'Decrease')}
      <TextInput
        value={String(value)}
        keyboardType="number-pad"
        onChangeText={(text) => onChange(Math.max(min, Number(text.replace(/[^0-9]/g, '')) || 0))}
        style={{
          flex: 1,
          textAlign: 'center',
          fontSize: 16,
          fontWeight: '600',
          color: palette.text,
          paddingVertical: 11,
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderColor: palette.border,
        }}
      />
      {button('plus', value + step, 'Increase')}
    </View>
  );
}

export function ScrollList({ children, maxHeight = 236 }: { children: ReactNode; maxHeight?: number }) {
  return (
    <ScrollView style={{ maxHeight }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function initials(name: string) {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || '·'
  );
}

export function useSurfaceStyles(palette: Palette) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: palette.background },
    content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
    sectionTitle: { color: palette.text, fontSize: 20, fontWeight: '700' },
    sectionBody: { color: palette.textMuted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  });
}
