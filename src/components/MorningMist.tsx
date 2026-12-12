import React from 'react';
import { StyleSheet, View } from 'react-native';
import { THEME } from '@/constants/theme';

// 5번 '아침 안개' 배경 — 연한 그린에서 종이 크림으로 번지는 그라데이션.
// expo-linear-gradient 의존성 없이 가로 띠를 겹쳐 만든다(웹·네이티브 공통).
const BANDS = 14;

function bandColor(i: number): string {
  // #DCE8DF(연한 그린) → #FAF6EE(종이 크림) 선형 보간
  const t = i / (BANDS - 1);
  const from = [220, 232, 223];
  const to = [250, 246, 238];
  const rgb = from.map((v, k) => Math.round(v + (to[k] - v) * t));
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

export function MorningMistBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: BANDS }, (_, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: `${(i / BANDS) * 100}%`,
            height: `${100 / BANDS + 0.5}%`,
            backgroundColor: bandColor(i),
          }}
        />
      ))}
      {/* 안개 덩어리 — 부드러운 원 두 개 */}
      <View style={[styles.fog, styles.fogTop]} />
      <View style={[styles.fog, styles.fogBottom]} />
    </View>
  );
}

const styles = StyleSheet.create({
  fog: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(255, 253, 248, 0.5)',
  },
  fogTop: {
    width: 340,
    height: 340,
    top: -150,
    right: -110,
  },
  fogBottom: {
    width: 280,
    height: 280,
    bottom: -130,
    left: -100,
    backgroundColor: 'rgba(233, 239, 231, 0.65)',
  },
});

export const MIST_TOP = '#DCE8DF';
export const MIST_BOTTOM = THEME.bg;
