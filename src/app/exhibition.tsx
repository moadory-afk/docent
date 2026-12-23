import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { Button, CoverImage, PhotoScrim } from '@/components/ui';
import { useDocent } from '@/context/DocentContext';
import { exhibitionById } from '@/data/exhibitions';
import { isSupportCourse, supportPeriodFor, supportRegionName, SUPPORT_REGIONS } from '@/data/supportRegions';
import { SUPPORT_HERO_IMAGE } from '../data/supportHero';
import SupportBadge from '@/components/SupportBadge';
import { useT } from '@/i18n';
import { courseDurationLabel } from '@/utils/courseDuration';
import { BTS_THUMB_IMAGES } from '@/data/btsCoverImages';

const INITIAL_COURSE_COUNT = 4;
// 모듈 로드 시점 고정 높이 대신 화면 높이에 비례+하한/상한.
// 작은 화면·가로 회전에서 제목이 배지·뒤로 버튼을 덮지 않게 한다.
const heroHeightFor = (windowHeight: number) =>
  Math.max(248, Math.min(340, Math.round(windowHeight / 3)));

export default function ExhibitionScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { allCourses, selectCourse } = useDocent();
  const [expanded, setExpanded] = useState(false);
  const { height: windowHeight } = useWindowDimensions();
  const heroHeight = heroHeightFor(windowHeight);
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
  const visibleBundles = expanded ? bundles : bundles.slice(0, INITIAL_COURSE_COUNT);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>
          <View style={[styles.hero, { height: heroHeight }]}>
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
                <Text style={styles.badgeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t(exhibition.badge)}</Text>
              </View>
              <Text style={styles.heroTitle} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.62} maxFontSizeMultiplier={1.15}>{t(exhibition.title)}</Text>
            </View>
          </View>

          <View style={styles.body}>
            <Text style={styles.intro}>{t(exhibition.intro)}</Text>
            <View style={styles.listHeaderRow}>
              <Text style={styles.listHeaderTitle}>
                {t('담긴 코스')}
                {exhibition.kind === 'support' ? (
                  <Text style={styles.listHeaderSub}> · {t('현재 {n}곳 접수중', { n: openCount })}</Text>
                ) : null}
              </Text>
              <Text style={styles.listHeaderCount}>{t('{n}개', { n: bundles.length })}</Text>
            </View>

            {visibleBundles.map((bundle) => {
              const c = bundle.course;
              const region = supportRegionName(c);
              const isOpen = exhibition.kind === 'support' && region && supportPeriodFor(region) === 'open';
              return (
                <View key={c.id} style={styles.courseRow}>
                  <Pressable
                    onPress={() => {
                      selectCourse(c.id);
                      router.push({ pathname: '/live', params: { mode: 'pocket', courseId: c.id } });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={t('{title} 코스 열기', { title: c.title })}
                    style={({ pressed }) => [styles.courseMain, pressed && styles.pressed]}
                  >
                    <View style={styles.thumb}>
                      {/* 썸네일 자리는 104px이라 160 너비면 충분하다. 320으로
                          받으면 원본이 큰 사진(경복궁 19MB)은 프록시 첫 변환이
                          늦어 빈 자리가 오래 보인다. 홈에서 160으로 미리 받아 둔다. */}
                      <View style={styles.thumbPlaceholder}>
                        <Ionicons name="image-outline" size={22} color={THEME.primary} />
                      </View>
                      {/* BTS 가로 커버는 안에 여백이 있어 썸네일에서 작게 뜬다.
                          썸네일 비율로 자른 전용본으로 가득 채운다. */}
                      {(BTS_THUMB_IMAGES[c.id] || c.coverImageUrl) ? (
                        <CoverImage width={160} source={{ uri: BTS_THUMB_IMAGES[c.id] || c.coverImageUrl }} />
                      ) : null}
                      <SupportBadge course={c} variant="compact" style={{ top: 4, left: 4 }} />
                    </View>
                    <View style={styles.courseBody}>
                      <Text style={styles.courseTitle} numberOfLines={2}>{c.title}</Text>
                      <Text style={styles.courseMeta} numberOfLines={2}>
                        {t(c.region || '대한민국')} · {courseDurationLabel(c, t)} · {t('스팟 {n}곳', { n: bundle.stops.length })}
                      </Text>
                      {isOpen ? <Text style={styles.openLabel}>{t('접수중')}</Text> : null}
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={THEME.inkLight} />
                  </Pressable>
                </View>
              );
            })}

            {bundles.length === 0 ? (
              <Text style={styles.emptyText}>{t('코스를 불러오는 중…')}</Text>
            ) : null}

            {bundles.length > INITIAL_COURSE_COUNT && !expanded ? (
              <Button
                label={t('코스 더 보기')}
                onPress={() => setExpanded(true)}
                style={styles.moreBtn}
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
    padding: SPACE.lg, gap: SPACE.sm, maxHeight: '82%',
  },
  badge: {
    alignSelf: 'flex-start', maxWidth: '86%', backgroundColor: THEME.accent,
    paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm, borderRadius: RADIUS.pill,
  },
  badgeText: { ...TYPE.caption, fontWeight: '600', fontFamily: FONT.sans, color: THEME.onAccent },
  heroTitle: { ...TYPE.display, fontFamily: FONT.serif, color: THEME.onPrimary },
  body: { paddingHorizontal: SPACE.lg, paddingTop: SPACE.lg, gap: SPACE.md },
  intro: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink, lineHeight: 24 },
  listHeaderRow: {
    flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between',
  },
  listHeaderTitle: {
    flex: 1, minWidth: 0,
    fontSize: 16, lineHeight: 22, fontWeight: '800', fontFamily: FONT.sans, color: THEME.primary,
  },
  listHeaderSub: { fontSize: 13, fontWeight: '700', color: THEME.accent },
  listHeaderCount: {
    fontSize: 16, lineHeight: 22, fontWeight: '800', fontFamily: FONT.sans, color: THEME.accent,
  },
  courseRow: { gap: SPACE.xs },
  courseMain: {
    flexDirection: 'row', alignItems: 'center', gap: SPACE.md,
    backgroundColor: THEME.card, borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: THEME.border, padding: SPACE.sm,
  },
  thumb: {
    width: 104, height: 84, borderRadius: RADIUS.md, overflow: 'hidden',
    backgroundColor: THEME.primarySoft, position: 'relative',
  },
  thumbPlaceholder: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center',
  },
  courseBody: { flex: 1, minWidth: 0, gap: 2 },
  courseTitle: { ...TYPE.bodyStrong, fontFamily: FONT.serif, color: THEME.ink },
  courseMeta: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  openLabel: { ...TYPE.caption, fontWeight: '800', fontFamily: FONT.sans, color: THEME.accent },
  moreBtn: { marginTop: SPACE.sm },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.md, padding: SPACE.lg },
  emptyText: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted, textAlign: 'center' },
});
