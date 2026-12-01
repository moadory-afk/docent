import React from 'react';
import {
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PERSONA_META, THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';

export default function MainHomeScreen() {
  const {
    allCourses,
    activeBundle,
    stamps,
    persona,
    locationMode,
    autoPlayOnApproach,
  } = useDocent();

  const { course, stops } = activeBundle;
  const stampedCount = stops.filter((s) => stamps[s.id]).length;

  const menuCards = [
    {
      key: 'explore',
      title: '코스 선택',
      subtitle: '지역·테마별 답사 고르기',
      badge: `총 ${allCourses.length}개 코스`,
      icon: 'trail-sign' as const,
      bg: '#E8F1EC',
      accent: THEME.primary,
      route: '/explore' as const,
    },
    {
      key: 'live',
      title: '현장 도슨트',
      subtitle: '지도·사진·자동 음성 안내',
      badge: locationMode === 'gps' ? '실제 GPS' : '가상 답사',
      icon: 'compass' as const,
      bg: '#F8EAE4',
      accent: THEME.accent,
      route: '/live' as const,
    },
    {
      key: 'course',
      title: '답사 코스',
      subtitle: '스팟 동선·스탬프 확인',
      badge: `${stampedCount} / ${stops.length} 스탬프`,
      icon: 'map' as const,
      bg: '#FBF3DF',
      accent: THEME.gold,
      route: '/course' as const,
    },
    {
      key: 'notes',
      title: '기록 · 설정',
      subtitle: '해설 스타일·관리자 등록',
      badge: PERSONA_META[persona].shortLabel,
      icon: 'settings' as const,
      bg: '#EAECEB',
      accent: '#35403B',
      route: '/notes' as const,
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand Header */}
        <View style={styles.brandRow}>
          <View style={styles.emblem}>
            <Ionicons name="library" size={20} color="#FFFFFF" />
          </View>
          <View style={styles.brandTextCol}>
            <Text style={styles.brandTitle}>문화유산 도슨트</Text>
            <Text style={styles.brandSub}>
              걸으며 만나는 우리 유산 이야기
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/notes')}
            style={styles.modeTag}
          >
            <View
              style={[
                styles.modeDot,
                locationMode === 'gps' ? styles.modeDotGps : styles.modeDotSim,
              ]}
            />
            <Text style={styles.modeTagText}>
              {locationMode === 'gps' ? 'GPS' : '시뮬레이션'}
            </Text>
          </Pressable>
        </View>

        {/* Graphic Hero Banner */}
        <Pressable
          onPress={() => router.push('/live')}
          style={styles.heroWrap}
        >
          <ImageBackground
            source={{ uri: course.coverImageUrl }}
            style={styles.heroImage}
            imageStyle={styles.heroImageRadius}
          >
            <View style={styles.heroOverlay}>
              {/* Decorative architectural frame lines */}
              <View style={styles.heroDecorCircle} />

              <View style={styles.heroTopRow}>
                <View style={styles.heroPill}>
                  <Ionicons name="location" size={12} color="#FFFFFF" />
                  <Text style={styles.heroPillText}>
                    {course.regionCategory} · {course.theme}
                  </Text>
                </View>
                <View style={styles.heroStampPill}>
                  <Text style={styles.heroStampText}>
                    스탬프 {stampedCount}/{stops.length}
                  </Text>
                </View>
              </View>

              <View style={styles.heroBottom}>
                <Text style={styles.heroCaption}>현재 선택된 답사 코스</Text>
                <Text style={styles.heroTitle} numberOfLines={2}>
                  {course.title}
                </Text>
                <Text style={styles.heroSub} numberOfLines={2}>
                  {course.subtitle}
                </Text>

                <View style={styles.heroCta}>
                  <Text style={styles.heroCtaText}>현장 도슨트 바로 시작</Text>
                  <Ionicons name="arrow-forward" size={16} color={THEME.ink} />
                </View>
              </View>
            </View>
          </ImageBackground>
        </Pressable>

        {/* 2x2 Graphic Menu Grid */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>주요 메뉴</Text>
          <Text style={styles.sectionHint}>원하시는 기능을 선택하세요</Text>
        </View>

        <View style={styles.grid}>
          {menuCards.map((card) => (
            <Pressable
              key={card.key}
              onPress={() => router.push(card.route)}
              style={[styles.menuCard, { backgroundColor: card.bg }]}
            >
              {/* Graphic corner accent */}
              <View
                style={[
                  styles.cardDecorRing,
                  { borderColor: card.accent },
                ]}
              />

              <View style={styles.cardTopRow}>
                <View
                  style={[styles.iconCircle, { backgroundColor: card.accent }]}
                >
                  <Ionicons name={card.icon} size={22} color="#FFFFFF" />
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={card.accent}
                />
              </View>

              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{card.title}</Text>
                <Text style={styles.cardSub} numberOfLines={2}>
                  {card.subtitle}
                </Text>
              </View>

              <View style={styles.cardBadge}>
                <Text style={[styles.cardBadgeText, { color: card.accent }]}>
                  {card.badge}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        {/* Footer Status Strip */}
        <Pressable
          onPress={() => router.push('/notes')}
          style={styles.footerStrip}
        >
          <View style={styles.footerLeft}>
            <Ionicons name="headset-outline" size={18} color={THEME.primary} />
            <Text style={styles.footerText}>
              현재 해설: <Text style={styles.footerBold}>{PERSONA_META[persona].label}</Text>
              {' · '}
              {autoPlayOnApproach ? '반경 진입 시 자동 재생' : '수동 재생'}
            </Text>
          </View>
          <Text style={styles.footerLink}>변경 ›</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  content: {
    padding: 18,
    gap: 16,
    paddingBottom: 32,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  emblem: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextCol: {
    flex: 1,
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: THEME.ink,
  },
  brandSub: {
    fontSize: 12,
    color: THEME.inkMuted,
    marginTop: 1,
  },
  modeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.card,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  modeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  modeDotGps: {
    backgroundColor: THEME.primary,
  },
  modeDotSim: {
    backgroundColor: THEME.accent,
  },
  modeTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.ink,
  },
  heroWrap: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  heroImage: {
    height: 245,
    width: '100%',
  },
  heroImageRadius: {
    borderRadius: 24,
  },
  heroOverlay: {
    flex: 1,
    backgroundColor: 'rgba(22, 34, 29, 0.58)',
    padding: 18,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  heroDecorCircle: {
    position: 'absolute',
    right: -45,
    top: -45,
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 18,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  heroStampPill: {
    backgroundColor: 'rgba(182, 134, 44, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroStampText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  heroBottom: {
    gap: 4,
  },
  heroCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: '#D5E7DF',
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 27,
  },
  heroSub: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.86)',
    lineHeight: 17,
  },
  heroCta: {
    marginTop: 10,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  heroCtaText: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.ink,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
  },
  sectionHint: {
    fontSize: 12,
    color: THEME.inkMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  menuCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 12,
    minHeight: 152,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  cardDecorRing: {
    position: 'absolute',
    right: -24,
    bottom: -24,
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 10,
    opacity: 0.09,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    gap: 3,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
  },
  cardSub: {
    fontSize: 12,
    color: THEME.inkMuted,
    lineHeight: 17,
  },
  cardBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  cardBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  footerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  footerText: {
    fontSize: 12,
    color: THEME.inkMuted,
    flex: 1,
  },
  footerBold: {
    fontWeight: '800',
    color: THEME.ink,
  },
  footerLink: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.primary,
  },
});
