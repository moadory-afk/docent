import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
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
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { DocentIcon, type IconName as DocentIconName } from '@/components/icons';
import { optimizedImageUrl, type ImageWidth } from '@/utils/imageProxy';
import { useT } from '@/i18n';
import { HapticTapOverlay } from '@/components/HapticTapOverlay';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** 버튼 색 규칙: 일반 메인=solid(딥그린), 핵심 행동(화면 대표 CTA 최대 1개)만 accent(테라코타), 파괴적 행동=danger. 최소 높이 48. */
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
  variant?: 'solid' | 'accent' | 'danger' | 'outline' | 'text';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const fg =
    variant === 'solid'
      ? THEME.onPrimary
      : variant === 'accent' || variant === 'danger'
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
        variant === 'danger' && styles.btnDanger,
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

/**
 * 투어 플레이 공용 재생 버튼 (지도/포켓/코스 모드 동일 규격).
 * 48px 원형, 대기=딥그린+재생 삼각형, 재생 중=테라코타 채움+
 * 이퀄라이저 막대 애니메이션+맥동 링으로 "재생되고 있음"을 표시한다.
 * 로딩 중=테라코타+스피너. 다시 누르면 정지하는 토글 전제.
 * 음성 데이터가 없으면 A안(회색 원+연한 삼각형+테라코타 슬래시)으로
 * 재생할 수 없음을 표시하고 누를 수 없게 한다.
 */
export function PlayButton({
  playing,
  loading,
  unavailable,
  onPress,
  accessibilityLabel,
  size = 48,
}: {
  playing?: boolean;
  loading?: boolean;
  /** 준비된 음성 데이터가 없어 재생할 수 없음 */
  unavailable?: boolean;
  onPress?: (event: any) => void;
  accessibilityLabel: string;
  /** 원형 지름. 스팟명 옆에서는 글자 크기와 같은 높이로 줄여 쓴다. */
  size?: number;
}) {
  const [bars] = useState(() => [
    new Animated.Value(0.45),
    new Animated.Value(1),
    new Animated.Value(0.65),
  ]);
  const [ring] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!playing) return;
    const loops = bars.map((bar, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(bar, {
            toValue: [1, 0.4, 0.9][i],
            duration: 340 + i * 110,
            useNativeDriver: true,
          }),
          Animated.timing(bar, {
            toValue: [0.4, 1, 0.45][i],
            duration: 340 + i * 110,
            useNativeDriver: true,
          }),
        ])
      )
    );
    const ringLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(ring, {
          toValue: 1,
          duration: 1100,
          useNativeDriver: true,
        }),
        Animated.timing(ring, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    loops.forEach((loop) => loop.start());
    ringLoop.start();
    return () => {
      loops.forEach((loop) => loop.stop());
      ringLoop.stop();
      ring.setValue(0);
    };
  }, [playing, bars, ring]);

  const active = playing || loading;
  // 재생·로딩 중이면 정지/취소할 수 있게 비활성 표시를 덮지 않는다.
  const disabled = !!unavailable && !active;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      // 작게 표시해도 터치 영역은 hitSlop으로 확보한다
      hitSlop={Math.max(10, Math.round((52 - size) / 2))}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{
        busy: !!loading,
        selected: !!playing,
        disabled,
      }}
      style={({ pressed }) => [
        styles.playBtn,
        { width: size, height: size },
        active && styles.playBtnActive,
        disabled && styles.playBtnUnavailable,
        pressed && !disabled && styles.pressed,
      ]}
    >
      {playing ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.playRing,
            {
              opacity: ring.interpolate({
                inputRange: [0, 1],
                outputRange: [0.55, 0],
              }),
              transform: [
                {
                  scale: ring.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.28],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator size="small" color={THEME.onAccent} />
      ) : playing ? (
        <View style={[styles.equalizer, { height: Math.round(size * 0.38) }]}>
          {bars.map((bar, i) => (
            <Animated.View
              key={i}
              style={[
                styles.equalizerBar,
                {
                  height: Math.round(size * 0.38),
                  width: Math.max(2, size * 0.07),
                  transform: [{ scaleY: bar }],
                },
              ]}
            />
          ))}
        </View>
      ) : disabled ? (
        <>
          <View style={styles.playIconOffset}>
            <DocentIcon
              name="play"
              size={Math.round(size * 0.46)}
              color="#B8BBB3"
              filled
            />
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.playUnavailableSlash,
              {
                width: Math.round(size * 0.84),
                height: Math.max(3, Math.round(size * 0.08)),
                left: Math.round((size - size * 0.84) / 2),
                top: Math.round(
                  (size - Math.max(3, Math.round(size * 0.08))) / 2
                ),
              },
            ]}
          />
        </>
      ) : (
        <View style={styles.playIconOffset}>
          <DocentIcon name="play" size={Math.round(size * 0.46)} color={THEME.onPrimary} filled />
        </View>
      )}
      {!disabled ? <HapticTapOverlay onPress={onPress ? () => onPress(undefined) : undefined} /> : null}
    </Pressable>
  );
}

/** 스탬프/태그 모티프 칩. 최소 높이 36, hitSlop으로 44 확보. */
export function Chip({
  label,
  selected,
  onPress,
  icon,
  disabled,
  disabledReason,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  disabled?: boolean;
  /** 비활성 이유 (예: 준비 중) — 라벨 옆에 작게 표시 */
  disabledReason?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel={disabled && disabledReason ? `${label}, ${disabledReason}` : label}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      style={({ pressed }) => [
        styles.chip,
        selected && !disabled && styles.chipSelected,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={15}
          color={selected && !disabled ? THEME.onPrimary : THEME.inkMuted}
        />
      ) : null}
      <Text
        style={[
          styles.chipLabel,
          selected && !disabled && styles.chipLabelSelected,
        ]}
      >
        {label}
      </Text>
      {disabled && disabledReason ? (
        <Text style={styles.chipDisabledReason}>{disabledReason}</Text>
      ) : null}
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  compact,
}: {
  options: { value: T; label: string; disabled?: boolean; disabledReason?: string }[];
  value: T;
  onChange: (v: T) => void;
  /** 제목 줄 우측에 얹는 작은 토글 (너비 자동, 높이 44 유지) */
  compact?: boolean;
}) {
  return (
    <View
      style={[styles.segment, compact && styles.segmentCompact]}
      accessibilityRole="tablist"
    >
      {options.map((o) => {
        const active = o.value === value && !o.disabled;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            disabled={o.disabled}
            accessibilityRole="tab"
            accessibilityLabel={
              o.disabled && o.disabledReason
                ? `${o.label}, ${o.disabledReason}`
                : o.label
            }
            accessibilityState={{ selected: active, disabled: !!o.disabled }}
            style={({ pressed }) => [
              styles.segmentItem,
              compact && styles.segmentItemCompact,
              active && styles.segmentItemActive,
              o.disabled && styles.disabled,
              pressed && !o.disabled && styles.pressed,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[styles.segmentLabel, active && styles.segmentLabelActive]}
            >
              {o.label}
            </Text>
            {o.disabled && o.disabledReason ? (
              <Text numberOfLines={1} style={styles.segmentDisabledReason}>
                {o.disabledReason}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * 제목 아이콘(A-1): 메인 아이콘(지붕선)과 같은 선 스타일,
 * 테라코타 라인 + 딥그린 포인트. 제목별 모티프는 DocentIcon 이름으로 지정.
 */
export function TitleIcon({
  name,
  size = 26,
}: {
  name: DocentIconName;
  size?: number;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <DocentIcon
        name={name}
        size={size}
        // 홈(나길동) 아이콘만 앱 아이콘 색 그대로: 딥그린 지붕 + 테라코타 해·발자국
        color={name === 'home' ? THEME.primary : THEME.accent}
        accentColor={name === 'home' ? THEME.accent : THEME.primary}
      />
    </View>
  );
}

/** 제목 + 제목별 라인 아이콘(A-1) 섹션 헤더. */
export function SectionTitle({
  title,
  icon,
  actionLabel,
  onAction,
  onTitlePress,
  titleAccessibilityLabel,
  right,
  style,
}: {
  title: string;
  icon?: DocentIconName;
  actionLabel?: string;
  onAction?: () => void;
  /** 제목(아이콘 포함)을 눌렀을 때 이동 등 */
  onTitlePress?: () => void;
  titleAccessibilityLabel?: string;
  /** 제목 줄 우측 요소 (예: 지역별/테마별 토글) */
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const titleContent = (
    <>
      {icon ? <TitleIcon name={icon} /> : null}
      <Text style={styles.sectionTitle}>{title}</Text>
    </>
  );
  return (
    <View style={[styles.sectionRow, style]}>
      {onTitlePress ? (
        <Pressable
          onPress={onTitlePress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={titleAccessibilityLabel ?? title}
          style={({ pressed }) => [styles.sectionTitlePressable, pressed && styles.pressed]}
        >
          {titleContent}
        </Pressable>
      ) : (
        titleContent
      )}
      {right}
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

/**
 * 전 화면 상단 페이지 제목: TYPE.pageTitle(24) + A-1 제목 아이콘(26)으로 통일.
 * 네이티브 헤더와 중복되지 않도록 각 화면은 이 제목 하나만 쓴다.
 */
export function PageTitle({
  title,
  icon,
  style,
  lines = 1,
}: {
  title: string;
  icon?: DocentIconName;
  style?: StyleProp<ViewStyle>;
  /** 긴 스팟명 등 1줄로 잘리면 안 되는 제목은 2줄까지 허용 */
  lines?: number;
}) {
  return (
    <View style={[styles.pageTitleRow, style]}>
      {icon ? <TitleIcon name={icon} size={26} /> : null}
      <Text style={styles.pageTitleText} numberOfLines={lines}>
        {title}
      </Text>
    </View>
  );
}

export type BottomTabKey = 'home' | 'live' | 'notes';

const BOTTOM_TABS: { key: BottomTabKey; label: string; icon: DocentIconName }[] = [
  { key: 'home', label: '홈', icon: 'home' },
  { key: 'live', label: '투어 플레이', icon: 'tour' },
  { key: 'notes', label: '내 산책', icon: 'notebook' },
];

/**
 * 하단 메뉴 공용 컴포넌트. 홈 수제 탭바와 (tabs) 커스텀 탭바가
 * 이 하나를 공유해 높이·패딩·아이콘·라벨이 전환 시 1px도 바뀌지 않는다.
 * 높이 공식: 58 + 안전영역 초과분(max(0, insets.bottom - 4)). 아이콘 32 + 라벨 11.
 */
export function BottomTabBar({
  active,
  onActivePress,
}: {
  active: BottomTabKey;
  /** 이미 선택된 탭을 다시 눌렀을 때 (예: 홈 맨 위로 스크롤) */
  onActivePress?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const t = useT();
  const onPress = (key: BottomTabKey) => {
    if (key === active) {
      onActivePress?.();
      return;
    }
    router.navigate(key === 'home' ? '/' : `/${key}`);
  };
  return (
    <View
      style={[
        styles.bottomTabBar,
        {
          height: 58 + Math.max(0, insets.bottom - 4),
          paddingBottom: Math.max(insets.bottom, 4),
        },
      ]}
    >
      {BOTTOM_TABS.map((item) => {
        const focused = item.key === active;
        return (
          <Pressable
            key={item.key}
            onPress={() => onPress(item.key)}
            hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
            accessibilityRole="tab"
            accessibilityLabel={t(item.label)}
            accessibilityState={{ selected: focused }}
            style={({ pressed }) => [styles.bottomTabItem, pressed && styles.pressed]}
          >
            <DocentIcon
              name={item.icon}
              size={32}
              filled={focused}
              color={focused ? THEME.primary : THEME.inkLight}
              strokeWidth={1.6}
            />
            <Text
              numberOfLines={1}
              style={[styles.bottomTabLabel, focused && styles.bottomTabLabelActive]}
            >
              {t(item.label)}
            </Text>
          </Pressable>
        );
      })}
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
  width,
  resizeMode = 'cover',
}: {
  source: ImageSourcePropType;
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
  onLoad?: () => void;
  onLoadEnd?: () => void;
  onError?: () => void;
  /** 원격 사진이면 이 너비로 리사이즈 프록시를 경유한다(마커 160/카드 480/히어로·포켓 800). */
  width?: ImageWidth;
  resizeMode?: 'cover' | 'contain';
}) {
  // 프록시 실패 시 원본으로 한 번 더 시도한 뒤에야 onError를 알린다.
  const [proxyFailedFor, setProxyFailedFor] = useState<string | null>(null);
  const uri =
    source && typeof source === 'object' && !Array.isArray(source)
      ? (source as { uri?: string }).uri
      : undefined;
  const proxiedUri = width && uri ? optimizedImageUrl(uri, width) : uri;
  const useProxy = Boolean(proxiedUri && proxiedUri !== uri && proxyFailedFor !== uri);
  const effectiveSource =
    useProxy && source && typeof source === 'object' && !Array.isArray(source)
      ? { ...(source as object), uri: proxiedUri }
      : source;
  return (
    <Image
      source={effectiveSource}
      resizeMode={resizeMode}
      fadeDuration={0}
      accessibilityLabel={accessibilityLabel}
      onLoad={onLoad}
      onLoadEnd={onLoadEnd}
      onError={() => {
        if (useProxy && uri) {
          setProxyFailedFor(uri);
          return;
        }
        onError?.();
      }}
      style={[
        styles.coverImage,
        Platform.OS === 'web'
          ? ({ objectFit: resizeMode } as ImageStyle)
          : null,
        style,
      ]}
    />
  );
}

/** 사진 위 텍스트용 하단 그라데이션 스크림. 부모는 position relative 필요. */
export function PhotoScrim({ height = '62%', opacity = 1 }: { height?: number | `${number}%`; opacity?: number }) {
  if (Platform.OS === 'web') {
    return (
      <View
        pointerEvents="none"
        style={[
          styles.scrim,
          { height },
          {
            opacity,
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
      style={[styles.scrim, { height, opacity, backgroundColor: THEME.scrim }]}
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
  btnDanger: { backgroundColor: THEME.danger },
  btnOutline: {
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.primary,
  },
  btnText: { minHeight: 44, paddingHorizontal: SPACE.sm },
  btnLabel: { ...TYPE.bodyStrong, fontFamily: FONT.sans },
  playBtn: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW.floating,
  },
  // 재생 중/로딩 = 테라코타 (진행 상태)
  playBtnActive: { backgroundColor: THEME.accent },
  // 음성 없음(A안) = 회색 원, 그림자 없이 가라앉혀 비활성으로 읽히게 한다
  playBtnUnavailable: {
    backgroundColor: '#E1E2DC',
    shadowOpacity: 0,
    elevation: 0,
  },
  playUnavailableSlash: {
    position: 'absolute',
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.accent,
    transform: [{ rotate: '-45deg' }],
  },
  playRing: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: RADIUS.pill,
    borderWidth: 2,
    borderColor: THEME.accent,
  },
  playIconOffset: { marginLeft: 2 },
  equalizer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 18,
  },
  equalizerBar: {
    width: 3.5,
    height: 18,
    borderRadius: 2,
    backgroundColor: THEME.onAccent,
  },
  chip: {
    minHeight: 42,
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
  chipDisabledReason: { fontSize: 11, lineHeight: 15, color: THEME.inkMuted, fontFamily: FONT.sans },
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
  // compact 토글은 제목 줄에서 눌려 줄어들면 라벨이 한 자씩 꺾이므로 너비를 고정한다
  segmentCompact: { flexShrink: 0 },
  segmentItemCompact: {
    // flex:0은 웹에서 flexBasis 0%가 돼 라벨이 사라지므로 basis auto로 고정
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    minHeight: 36,
    paddingHorizontal: SPACE.md,
  },
  segmentItemActive: { backgroundColor: THEME.primary, ...SHADOW.card },
  segmentLabel: {
    ...TYPE.body,
    fontWeight: '600',
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
    flexShrink: 0,
  },
  segmentLabelActive: { color: THEME.onPrimary },
  segmentDisabledReason: {
    fontSize: 10,
    lineHeight: 13,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
    flexShrink: 0,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginBottom: SPACE.md,
  },
  sectionTitle: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    color: THEME.ink,
    flex: 1,
    minWidth: 0,
  },
  sectionTitlePressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 44,
  },
  sectionAction: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  pageTitleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, flexShrink: 1, minWidth: 0 },
  pageTitleText: { ...TYPE.pageTitle, fontFamily: FONT.serif, color: THEME.ink, flex: 1, minWidth: 0 },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: THEME.card,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    paddingTop: 4,
  },
  bottomTabItem: {
    flex: 1,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  bottomTabLabel: {
    ...TYPE.caption,
    fontSize: 11,
    lineHeight: 13,
    fontFamily: FONT.sans,
    color: THEME.inkLight,
  },
  bottomTabLabelActive: { fontWeight: '600', color: THEME.primary },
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
