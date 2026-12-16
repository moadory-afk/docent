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
  course: { title: string; region: string; id: string };
  style?: ViewStyle;
  variant?: 'pill' | 'circle';
}) {
  const t = useT();
  if (!isSupportCourse(course)) return null;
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
      <Text style={styles.text}>{t('반값')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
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
  circleBadge: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,253,248,0.92)',
    borderWidth: 1.5,
    borderColor: THEME.accent,
    zIndex: 20,
  },
  circlePercent: { color: THEME.accent, fontSize: 13, lineHeight: 15, fontWeight: '800', textAlign: 'center', fontFamily: FONT.sans },
  circleText: { color: THEME.accent, fontSize: 12, lineHeight: 15, fontWeight: '700', textAlign: 'center', fontFamily: FONT.sans, maxWidth: 38 },
  text: { color: THEME.accent, fontSize: 12, lineHeight: 17, fontWeight: '700', fontFamily: FONT.sans },
  percent: { color: THEME.accent, fontSize: 12, lineHeight: 17, fontWeight: '800', fontFamily: FONT.sans },
});
