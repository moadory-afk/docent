import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { FONT, THEME } from '@/constants/theme';
import { isSupportCourse } from '@/data/supportRegions';
import { useT } from '@/i18n';

// 여행지원금(지역사랑 휴가지원) 대상 코스 뱃지. 대상이 아니면 아무것도 그리지 않는다.
export default function SupportBadge({
  course,
  style,
}: {
  course: { title: string; region: string; id: string };
  style?: ViewStyle;
}) {
  const t = useT();
  if (!isSupportCourse(course)) return null;
  return (
    <View style={[styles.badge, style]}>
      <Text style={styles.star}>✦</Text>
      <Text style={styles.text}>{t('반값여행 지원')}</Text>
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
  text: { color: '#7A5A12', fontSize: 12, fontWeight: '800', fontFamily: FONT.sans },
  star: { color: THEME.gold, fontSize: 12, fontWeight: '800' },
});
