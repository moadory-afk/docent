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
        <Text style={styles.circleText}>{t('반값')}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.badge, style]}>
      <Text style={styles.star}>✦</Text>
      <Text style={styles.text}>{t('반값')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: 10,
    left: 10,
    zIndex: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.goldSoft,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  circleBadge: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.accent,
    zIndex: 20,
  },
  circleText: { color: '#FFFFFF', fontSize: 19, lineHeight: 22, textAlign: 'center', fontFamily: "'East Sea Dokdo', " + FONT.sans },
  text: { color: '#7A5A12', fontSize: 12, fontWeight: '800', fontFamily: FONT.sans },
  star: { color: THEME.gold, fontSize: 12, fontWeight: '800' },
});
