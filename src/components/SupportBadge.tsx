import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { FONT, THEME } from '@/constants/theme';
import { isSupportCourse } from '@/data/supportRegions';
import { useT } from '@/i18n';

// 여행지원금(지역사랑 휴가지원) 대상 코스 뱃지. 대상이 아니면 아무것도 그리지 않는다.
export default function SupportBadge({
  course,
  style,
  variant = 'pill',
}: {
  // supportRegion이 있어야 외국어(번역된 제목·지역)에서도 판정이 유지된다.
  course: { title: string; region: string; id: string; supportRegion?: string };
  style?: ViewStyle;
  variant?: 'pill' | 'circle' | 'compact';
}) {
  const t = useT();
  if (!isSupportCourse(course)) return null;
  if (variant === 'compact') {
    // 작은 썸네일용: 썸네일을 가리지 않게 축소한 알약.
    return (
      <View style={[styles.compactBadge, style]}>
        <Text style={styles.compactPercent}>%</Text>
        <Text style={styles.compactText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{t('반값')}</Text>
      </View>
    );
  }
  if (variant === 'circle') {
    return (
      <View style={[styles.circleBadge, style]}>
        <Text style={styles.circlePercent}>%</Text>
        <Text style={styles.circleText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{t('반값')}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.badge, style]}>
      <Text style={styles.percent}>%</Text>
      <Text style={styles.text} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{t('반값')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    maxWidth: '52%',
    zIndex: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    backgroundColor: 'rgba(255,253,248,0.92)',
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 999,
    paddingHorizontal: 8,
  },
  compactBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    maxWidth: '72%',
    zIndex: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 20,
    backgroundColor: 'rgba(255,253,248,0.92)',
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 999,
    paddingHorizontal: 6,
  },
  compactText: { color: THEME.accent, fontSize: 10, lineHeight: 13, fontWeight: '700', fontFamily: FONT.sans, flexShrink: 1, minWidth: 0 },
  compactPercent: { color: THEME.accent, fontSize: 10, lineHeight: 13, fontWeight: '800', fontFamily: FONT.sans },
  circleBadge: {
    position: 'absolute',
    minWidth: 44,
    maxWidth: 76,
    height: 44,
    paddingHorizontal: 6,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,253,248,0.92)',
    borderWidth: 1.5,
    borderColor: THEME.accent,
    zIndex: 20,
  },
  circlePercent: { color: THEME.accent, fontSize: 13, lineHeight: 15, fontWeight: '800', textAlign: 'center', fontFamily: FONT.sans },
  circleText: { color: THEME.accent, fontSize: 11, lineHeight: 14, fontWeight: '700', textAlign: 'center', fontFamily: FONT.sans, maxWidth: 64 },
  text: { color: THEME.accent, fontSize: 12, lineHeight: 17, fontWeight: '700', fontFamily: FONT.sans, flexShrink: 1, minWidth: 0 },
  percent: { color: THEME.accent, fontSize: 12, lineHeight: 17, fontWeight: '800', fontFamily: FONT.sans },
});
