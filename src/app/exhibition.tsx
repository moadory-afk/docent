import React, { useMemo } from 'react';
import { Dimensions, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { Button, CoverImage, PhotoScrim } from '@/components/ui';
import { useDocent } from '@/context/DocentContext';
import { exhibitionById } from '@/data/exhibitions';
import { isSupportCourse, supportApplyUrlFor, supportPeriodFor, supportRegionName, SUPPORT_REGIONS } from '@/data/supportRegions';
import { SUPPORT_HERO_IMAGE } from '../data/supportHero';
import SupportBadge from '@/components/SupportBadge';
import { useT } from '@/i18n';
import { getSignedInUser } from '@/services/auth';

const HERO_HEIGHT = Math.round(Dimensions.get('window').height / 3);

export default function ExhibitionScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { allCourses, selectCourse, coursePlans, toggleCoursePlanned } = useDocent();
  const exhibition = exhibitionById(typeof id === 'string' ? id : '');

  const bundles = useMemo(() => {
    if (!exhibition) return [];
    if (exhibition.kind === 'support') {
      // 접수중 지역 코스를 먼저, 그다음 나머지 반값 코스.
      const openRegions = SUPPORT_REGIONS.filter((r) => supportPeriodFor(r) === 'open');
      const support = allCourses.filter((b) => isSupportCourse(b.course));
      return [...support].sort((a, b) => {
        const ao = openRegions.includes(supportRegionName(a.course)) ? 0 : 1;
        const bo = openRegions.includes(supportRegionName(b.course)) ? 0 : 1;
        return ao - bo;
      });
    }
    return exhibition.courseIds
      .map((courseId) => allCourses.find((b) => b.course.id === courseId))
      .filter((b): b is NonNullable<typeof b> => !!b);
  }, [allCourses, exhibition]);

  if (!exhibition) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>{t('기획전을 찾을 수 없어요')}</Text>
          <Button label={t('홈으로')} onPress={() => router.replace('/')} />
        </View>
      </SafeAreaView>
    );
  }

  const heroImage =
    exhibition.imageUrl ||
    (exhibition.kind === 'support' ? SUPPORT_HERO_IMAGE : bundles[0]?.course.coverImageUrl || '');
  const openCount = SUPPORT_REGIONS.filter((r) => supportPeriodFor(r) === 'open').length;
  const unsaved = bundles.filter((b) => coursePlans[b.course.id] !== 'planned');

  const requireAuth = async (action: () => void) => {
    const user = await getSignedInUser().catch(() => null);
    if (!user) {
      router.push('/auth');
      return;
    }
    action();
  };

  const saveAll = () =>
    void requireAuth(() => {
      unsaved.forEach((b) => toggleCoursePlanned(b.course.id));
    });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>
          <View style={styles.hero}>
            {heroImage ? <CoverImage width={800} source={{ uri: heroImage }} /> : null}
            <PhotoScrim height="62%" />
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel={t('뒤로 가기')}
              style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            >
              <Ionicons name="chevron-back" size={20} color={THEME.onPrimary} />
            </Pressable>
            <View style={styles.heroContent}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{t(exhibition.badge)}</Text>
              </View>
              <Text style={styles.heroTitle}>{t(exhibition.title)}</Text>
            </View>
          </View>

          <View style={styles.body}>
            <Text style={styles.intro}>{t(exhibition.intro)}</Text>
            {exhibition.kind === 'support' ? (
              <Text style={styles.supportMeta}>
                {t('현재 {n}곳 접수중', { n: openCount })} · {t('코스 {n}개', { n: bundles.length })}
              </Text>
            ) : (
              <Text style={styles.supportMeta}>{t('코스 {n}개', { n: bundles.length })}</Text>
            )}

            {bundles.map((bundle) => {
              const c = bundle.course;
              const region = supportRegionName(c);
              const isOpen = exhibition.kind === 'support' && region && supportPeriodFor(region) === 'open';
              return (
                <View key={c.id} style={styles.courseRow}>
                  <Pressable
                    onPress={() => {
                      selectCourse(c.id);
                      router.push({ pathname: '/course-start', params: { courseId: c.id } });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={t('{title} 코스 열기', { title: c.title })}
                    style={({ pressed }) => [styles.courseMain, pressed && styles.pressed]}
                  >
                    <View style={styles.thumb}>
                      {c.coverImageUrl ? <CoverImage width={320} source={{ uri: c.coverImageUrl }} /> : null}
                      <SupportBadge course={c} style={{ top: 6, left: 6 }} />
                    </View>
                    <View style={styles.courseBody}>
                      <Text style={styles.courseTitle} numberOfLines={1}>{c.title}</Text>
                      <Text style={styles.courseMeta} numberOfLines={1}>
                        {t(c.region || '대한민국')} · {t('약 {minutes}분', { minutes: c.totalWalkMinutes || 60 })} · {t('스팟 {n}곳', { n: bundle.stops.length })}
                      </Text>
                      {isOpen ? <Text style={styles.openLabel}>{t('접수중')}</Text> : null}
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={THEME.inkLight} />
                  </Pressable>
                  {isOpen ? (
                    <Pressable
                      onPress={() => void Linking.openURL(supportApplyUrlFor(region)).catch(() => {})}
                      accessibilityRole="link"
                      accessibilityLabel={t('{region} 반값여행 신청페이지', { region })}
                      style={({ pressed }) => [styles.applyBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.applyBtnText}>{t('신청페이지')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}

            {bundles.length === 0 ? (
              <Text style={styles.emptyText}>{t('코스를 불러오는 중…')}</Text>
            ) : null}

            {exhibition.kind !== 'support' && bundles.length > 0 ? (
              <Button
                label={unsaved.length === 0 ? t('기획전 코스 모두 담겼어요') : t('기획전 코스 한 번에 담기')}
                disabled={unsaved.length === 0}
                onPress={saveAll}
                style={styles.saveAllBtn}
              />
            ) : null}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  safeArea: { flex: 1, backgroundColor: THEME.bg },
  screen: { flex: 1, backgroundColor: THEME.bg },
  content: { paddingBottom: SPACE.xl, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 640 },
  hero: {
    height: HERO_HEIGHT,
    marginHorizontal: SPACE.lg,
    marginTop: SPACE.lg,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    backgroundColor: THEME.primary,
    position: 'relative',
    ...SHADOW.card,
  },
  backBtn: {
    position: 'absolute', top: SPACE.md, left: SPACE.md, zIndex: 3,
    width: 40, height: 40, borderRadius: RADIUS.pill,
    backgroundColor: THEME.scrim, alignItems: 'center', justifyContent: 'center',
  },
  heroContent: {
    position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2,
    padding: SPACE.lg, gap: SPACE.sm,
  },
  badge: {
    alignSelf: 'flex-start', backgroundColor: THEME.accent,
    paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm, borderRadius: RADIUS.pill,
  },
  badgeText: { ...TYPE.caption, fontWeight: '600', fontFamily: FONT.sans, color: THEME.onAccent },
  heroTitle: { ...TYPE.display, fontFamily: FONT.serif, color: THEME.onPrimary },
  body: { paddingHorizontal: SPACE.lg, paddingTop: SPACE.lg, gap: SPACE.md },
  intro: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink, lineHeight: 24 },
  supportMeta: { ...TYPE.caption, fontWeight: '700', fontFamily: FONT.sans, color: THEME.accent },
  courseRow: { gap: SPACE.xs },
  courseMain: {
    flexDirection: 'row', alignItems: 'center', gap: SPACE.md,
    backgroundColor: THEME.card, borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: THEME.border, padding: SPACE.sm,
  },
  thumb: {
    width: 76, height: 64, borderRadius: RADIUS.md, overflow: 'hidden',
    backgroundColor: THEME.primarySoft, position: 'relative',
  },
  courseBody: { flex: 1, gap: 2 },
  courseTitle: { ...TYPE.bodyStrong, fontFamily: FONT.serif, color: THEME.ink },
  courseMeta: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  openLabel: { ...TYPE.caption, fontWeight: '800', fontFamily: FONT.sans, color: THEME.accent },
  applyBtn: {
    alignSelf: 'flex-end', paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm,
    borderRadius: RADIUS.pill, borderWidth: 1, borderColor: THEME.accent,
    backgroundColor: THEME.card,
  },
  applyBtnText: { ...TYPE.caption, fontWeight: '800', fontFamily: FONT.sans, color: THEME.accent },
  saveAllBtn: { marginTop: SPACE.sm },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.md, padding: SPACE.lg },
  emptyText: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted, textAlign: 'center' },
});
