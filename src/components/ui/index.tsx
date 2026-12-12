import React from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** 솔리드(딥그린)/아웃라인/텍스트 3종만 허용. 최소 높이 48. */
export function Button({
  label,
  onPress,
  variant = 'solid',
  icon,
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'solid' | 'accent' | 'outline' | 'text';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const fg =
    variant === 'solid'
      ? THEME.onPrimary
      : variant === 'accent'
        ? THEME.onAccent
        : THEME.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.btn,
        variant === 'solid' && styles.btnSolid,
        variant === 'accent' && styles.btnAccent,
        variant === 'outline' && styles.btnOutline,
        variant === 'text' && styles.btnText,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.btnLabel, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/** 스탬프/태그 모티프 칩. 최소 높이 36, hitSlop으로 44 확보. */
export function Chip({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && styles.pressed,
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={15}
          color={selected ? THEME.onPrimary : THEME.inkMuted}
        />
      ) : null}
      <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.segmentItem,
              active && styles.segmentItemActive,
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[styles.segmentLabel, active && styles.segmentLabelActive]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * 낙관(도장) 마크. 테라코타 바탕에 흰 글자 한 자, 살짝 기울여 찍은 느낌.
 * 글자는 보통 제목 첫 글자를 쓴다.
 */
export function SealMark({ char, size = 20 }: { char: string; size?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.sealMark,
        { width: size, height: size, borderRadius: Math.round(size * 0.24) },
      ]}
    >
      <Text
        style={[
          styles.sealMarkChar,
          { fontSize: Math.round(size * 0.6), lineHeight: Math.round(size * 0.72) },
        ]}
      >
        {char.slice(0, 1)}
      </Text>
    </View>
  );
}

/** 명조 제목 + 낙관 마크 섹션 헤더. */
export function SectionTitle({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionRow}>
      <SealMark char={title} />
      <Text style={styles.sectionTitle}>{title}</Text>
      {actionLabel ? (
        <Pressable
          onPress={onAction}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={({ pressed }) => [styles.sectionAction, pressed && styles.pressed]}
        >
          <Text style={styles.sectionActionLabel}>{actionLabel}</Text>
          <Ionicons name="chevron-forward" size={15} color={THEME.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function EmptyState({
  icon = 'leaf-outline',
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={THEME.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {message ? <Text style={styles.emptyMessage}>{message}</Text> : null}
      {actionLabel ? (
        <Button label={actionLabel} onPress={onAction} variant="outline" />
      ) : null}
    </View>
  );
}


/**
 * 카드/히어로 배경 사진. 부모는 position relative + overflow hidden 필요.
 * ImageBackground는 RN Web에서 내부 이미지 zIndex -1 쌓임이 불안정해 쓰지 않는다.
 * 콘텐츠는 zIndex 2, PhotoScrim은 zIndex 1로 이 위에 얹는다.
 */
export function CoverImage({
  source,
  style,
  accessibilityLabel,
  onLoad,
  onLoadEnd,
  onError,
}: {
  source: ImageSourcePropType;
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
  onLoad?: () => void;
  onLoadEnd?: () => void;
  onError?: () => void;
}) {
  return (
    <Image
      source={source}
      resizeMode="cover"
      fadeDuration={0}
      accessibilityLabel={accessibilityLabel}
      onLoad={onLoad}
      onLoadEnd={onLoadEnd}
      onError={onError}
      style={[
        styles.coverImage,
        Platform.OS === 'web'
          ? ({ objectFit: 'cover' } as ImageStyle)
          : null,
        style,
      ]}
    />
  );
}

/** 사진 위 텍스트용 하단 그라데이션 스크림. 부모는 position relative 필요. */
export function PhotoScrim({ height = '62%' }: { height?: number | `${number}%` }) {
  if (Platform.OS === 'web') {
    return (
      <View
        pointerEvents="none"
        style={[
          styles.scrim,
          { height },
          {
            // RN 웹 전용 CSS 그라데이션
            backgroundImage:
              'linear-gradient(to bottom, rgba(24,28,24,0) 0%, rgba(24,28,24,0.35) 55%, rgba(24,28,24,0.62) 100%)',
          } as ViewStyle,
        ]}
      />
    );
  }
  return (
    <View
      pointerEvents="none"
      style={[styles.scrim, { height, backgroundColor: THEME.scrim }]}
    />
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.45 },
  btn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
  },
  btnSolid: { backgroundColor: THEME.primary },
  btnAccent: { backgroundColor: THEME.accent },
  btnOutline: {
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.primary,
  },
  btnText: { minHeight: 44, paddingHorizontal: SPACE.sm },
  btnLabel: { ...TYPE.bodyStrong, fontFamily: FONT.sans },
  chip: {
    minHeight: 36,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  chipSelected: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  chipLabel: { ...TYPE.body, fontWeight: '600', color: THEME.inkMuted, fontFamily: FONT.sans },
  chipLabelSelected: { color: THEME.onPrimary },
  segment: {
    flexDirection: 'row',
    backgroundColor: THEME.cardWarm,
    borderRadius: RADIUS.pill,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
  },
  segmentItemActive: { backgroundColor: THEME.primary, ...SHADOW.card },
  segmentLabel: { ...TYPE.body, fontWeight: '600', color: THEME.inkMuted, fontFamily: FONT.sans },
  segmentLabelActive: { color: THEME.onPrimary },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginBottom: SPACE.md,
  },
  sealMark: {
    backgroundColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-2deg' }],
    borderWidth: 1,
    borderColor: 'rgba(255,253,248,0.35)',
    shadowColor: THEME.accent,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 1,
  },
  sealMarkChar: {
    color: '#FFFDF8',
    fontFamily: FONT.serif,
    fontWeight: '800',
    textAlign: 'center',
    includeFontPadding: false,
  },
  sectionTitle: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    color: THEME.ink,
    flex: 1,
  },
  sectionAction: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  sectionActionLabel: { ...TYPE.body, fontWeight: '600', color: THEME.primary, fontFamily: FONT.sans },
  card: {
    backgroundColor: THEME.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: SPACE.lg,
    ...SHADOW.card,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: SPACE.xxl,
    paddingHorizontal: SPACE.xl,
    gap: SPACE.sm,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.xs,
  },
  emptyTitle: { ...TYPE.title, fontFamily: FONT.serif, color: THEME.ink, textAlign: 'center' },
  emptyMessage: {
    ...TYPE.body,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
    textAlign: 'center',
    marginBottom: SPACE.sm,
  },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  coverImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    zIndex: 0,
  },
});
