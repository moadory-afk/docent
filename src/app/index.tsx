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
import { THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';

const HERO_IMAGE =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Gyeongbokgung_Palace%2C_Seoul%2C_South_Korea.jpg/960px-Gyeongbokgung_Palace%2C_Seoul%2C_South_Korea.jpg';

const FALLBACK_COURSE_IMAGE =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg';

const QUICK_CATEGORIES = [
  {
    key: 'history',
    label: '역사 여행',
    icon: 'trail-sign-outline' as const,
    route: '/explore' as const,
  },
  {
    key: 'architecture',
    label: '건축·유적',
    icon: 'business-outline' as const,
    route: '/explore' as const,
  },
  {
    key: 'museum',
    label: '답사 코스',
    icon: 'map-outline' as const,
    route: '/course' as const,
  },
  {
    key: 'nature',
    label: '자연 속 유산',
    icon: 'leaf-outline' as const,
    route: '/live' as const,
  },
];

const REGION_TILES = [
  {
    key: 'seoul',
    label: '서울·경기',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Gyeongbokgung_Palace%2C_Seoul%2C_South_Korea.jpg/640px-Gyeongbokgung_Palace%2C_Seoul%2C_South_Korea.jpg',
  },
  {
    key: 'gyeongsang',
    label: '부산·경상',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Haedong_Yonggungsa_Temple%2C_Busan%2C_South_Korea.jpg/640px-Haedong_Yonggungsa_Temple%2C_Busan%2C_South_Korea.jpg',
  },
  {
    key: 'chungcheong',
    label: '경주·신라',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/640px-Dabotap_02.jpg',
  },
  {
    key: 'jeolla',
    label: '전라·산사',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Seonamsa_Seungseongyo_11-06765.JPG/640px-Seonamsa_Seungseongyo_11-06765.JPG',
  },
];

export default function MainHomeScreen() {
  const { allCourses, activeBundle, selectCourse } = useDocent();

  const featured = allCourses[0] ?? activeBundle;
  const featuredCourse = featured.course;
  const featuredImage = featuredCourse.coverImageUrl || FALLBACK_COURSE_IMAGE;

  const handleOpenFeatured = () => {
    if (featuredCourse.id && featuredCourse.id !== 'loading') {
      selectCourse(featuredCourse.id);
    }
    router.push('/live');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Navigation Header */}
        <View style={styles.topHeader}>
          <View style={styles.brandRow}>
            <View style={styles.brandIconWrap}>
              <Ionicons name="home" size={18} color="#2E4739" />
            </View>
            <Text style={styles.brandTitle}>문화유산 도슨트</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push('/explore')}
              style={styles.headerIconBtn}
              accessibilityLabel="코스 검색"
            >
              <Ionicons name="search-outline" size={22} color="#1F2421" />
            </Pressable>
            <Pressable
              onPress={() => router.push('/notes')}
              style={styles.headerIconBtn}
              accessibilityLabel="내 정보 및 설정"
            >
              <Ionicons name="person-circle-outline" size={24} color="#1F2421" />
            </Pressable>
          </View>
        </View>

        {/* Hero Banner */}
        <View style={styles.heroWrap}>
          <ImageBackground
            source={{ uri: HERO_IMAGE }}
            style={styles.heroBg}
            imageStyle={styles.heroBgImage}
          >
            <View style={styles.heroScrim}>
              <Text style={styles.heroTitle}>
                시간을 따라 걷는{'\n'}우리 문화유산
              </Text>
              <Text style={styles.heroSub}>
                이야기가 있는 답사,{'\n'}깊이 있는 문화유산 탐방
              </Text>

              <Pressable
                onPress={() => router.push('/explore')}
                style={styles.heroCta}
              >
                <Text style={styles.heroCtaText}>지금 바로 시작하기</Text>
                <Ionicons name="chevron-forward" size={15} color="#FFFFFF" />
              </Pressable>

              <View style={styles.heroDots}>
                <View style={[styles.dot, styles.dotActive]} />
                <View style={styles.dot} />
                <View style={styles.dot} />
              </View>
            </View>
          </ImageBackground>

          {/* Floating Quick Category Card */}
          <View style={styles.categoryCard}>
            {QUICK_CATEGORIES.map((cat) => (
              <Pressable
                key={cat.key}
                onPress={() => router.push(cat.route)}
                style={styles.categoryItem}
              >
                <View style={styles.categoryCircle}>
                  <Ionicons name={cat.icon} size={22} color="#2E4739" />
                </View>
                <Text style={styles.categoryLabel}>{cat.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Recommended Course Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>추천 답사 코스</Text>
            <Pressable
              onPress={() => router.push('/explore')}
              style={styles.moreBtn}
            >
              <Text style={styles.moreText}>더보기</Text>
              <Ionicons name="chevron-forward" size={14} color={THEME.inkMuted} />
            </Pressable>
          </View>

          <Pressable onPress={handleOpenFeatured} style={styles.featuredCard}>
            <ImageBackground
              source={{ uri: featuredImage }}
              style={styles.featuredBg}
              imageStyle={styles.featuredBgImage}
            >
              <View style={styles.featuredScrim}>
                <View style={styles.popularBadge}>
                  <Ionicons name="star" size={12} color="#FFFFFF" />
                  <Text style={styles.popularBadgeText}>인기 코스</Text>
                </View>

                <View style={styles.featuredBottom}>
                  <View style={styles.featuredTextCol}>
                    <Text style={styles.featuredTitle} numberOfLines={1}>
                      {featuredCourse.title}
                    </Text>
                    <Text style={styles.featuredSub} numberOfLines={1}>
                      {featuredCourse.subtitle}
                    </Text>
                    <View style={styles.featuredMetaRow}>
                      <Ionicons name="location-outline" size={12} color="#E6ECE8" />
                      <Text style={styles.featuredMetaText}>
                        {featuredCourse.region || '대한민국'}
                      </Text>
                      <Text style={styles.featuredMetaSep}>|</Text>
                      <Ionicons name="time-outline" size={12} color="#E6ECE8" />
                      <Text style={styles.featuredMetaText}>
                        약 {featuredCourse.totalWalkMinutes || 60}분
                      </Text>
                      <Text style={styles.featuredMetaSep}>|</Text>
                      <Ionicons name="footsteps-outline" size={12} color="#E6ECE8" />
                      <Text style={styles.featuredMetaText}>도보 중심</Text>
                    </View>
                  </View>

                  <View style={styles.featuredArrowBtn}>
                    <Ionicons name="chevron-forward" size={18} color="#1F2421" />
                  </View>
                </View>
              </View>
            </ImageBackground>
          </Pressable>
        </View>

        {/* Region Tiles Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>지역별 코스 찾기</Text>
          </View>

          <View style={styles.regionGrid}>
            {REGION_TILES.map((reg) => (
              <Pressable
                key={reg.key}
                onPress={() => router.push('/explore')}
                style={styles.regionTile}
              >
                <ImageBackground
                  source={{ uri: reg.image }}
                  style={styles.regionBg}
                  imageStyle={styles.regionBgImage}
                >
                  <View style={styles.regionScrim}>
                    <Text style={styles.regionLabel}>{reg.label}</Text>
                  </View>
                </ImageBackground>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Bottom CTA Banner */}
        <Pressable
          onPress={() => router.push('/live')}
          style={styles.bottomCtaCard}
        >
          <View style={styles.bottomCtaLeft}>
            <View style={styles.bottomCtaIcon}>
              <Ionicons name="map-outline" size={22} color="#2E4739" />
            </View>
            <View style={styles.bottomCtaTextCol}>
              <Text style={styles.bottomCtaTitle}>지금, 떠나볼까요?</Text>
              <Text style={styles.bottomCtaSub}>
                우리의 문화유산을 직접 만나보세요.
              </Text>
            </View>
          </View>
          <View style={styles.bottomCtaArrow}>
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </View>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF8F3',
  },
  screen: {
    flex: 1,
    backgroundColor: '#FAF8F3',
  },
  content: {
    paddingBottom: 28,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: '#FAF8F3',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#E8EFE9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#1F2421',
    letterSpacing: -0.4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBtn: {
    padding: 4,
  },
  heroWrap: {
    marginBottom: 44,
  },
  heroBg: {
    height: 285,
    width: '100%',
  },
  heroBgImage: {
    resizeMode: 'cover',
  },
  heroScrim: {
    flex: 1,
    backgroundColor: 'rgba(248, 244, 234, 0.72)',
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 56,
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1F2B23',
    lineHeight: 37,
    letterSpacing: -0.6,
  },
  heroSub: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 20,
    color: '#465249',
    fontWeight: '500',
  },
  heroCta: {
    marginTop: 18,
    alignSelf: 'flex-start',
    backgroundColor: '#2E4739',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  heroCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  heroDots: {
    position: 'absolute',
    bottom: 42,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  dotActive: {
    width: 16,
    backgroundColor: '#FFFFFF',
  },
  categoryCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: -34,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 10,
    flexDirection: 'row',
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  categoryItem: {
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  categoryCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EFF4F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2A332D',
  },
  section: {
    paddingHorizontal: 18,
    marginTop: 18,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#1F2421',
    letterSpacing: -0.3,
  },
  moreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  moreText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.inkMuted,
  },
  featuredCard: {
    borderRadius: 18,
    overflow: 'hidden',
    height: 205,
  },
  featuredBg: {
    flex: 1,
  },
  featuredBgImage: {
    resizeMode: 'cover',
  },
  featuredScrim: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(18, 24, 20, 0.36)',
  },
  popularBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#C89B3C',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  popularBadgeText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  featuredBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  featuredTextCol: {
    flex: 1,
    gap: 4,
  },
  featuredTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  featuredSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
  },
  featuredMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  featuredMetaText: {
    fontSize: 11.5,
    color: '#E6ECE8',
    fontWeight: '600',
  },
  featuredMetaSep: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
  },
  featuredArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  regionGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  regionTile: {
    flex: 1,
    height: 88,
    borderRadius: 14,
    overflow: 'hidden',
  },
  regionBg: {
    flex: 1,
  },
  regionBgImage: {
    resizeMode: 'cover',
  },
  regionScrim: {
    flex: 1,
    backgroundColor: 'rgba(18, 24, 20, 0.34)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 8,
  },
  regionLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  bottomCtaCard: {
    marginHorizontal: 18,
    marginTop: 22,
    backgroundColor: '#E9EFE4',
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomCtaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  bottomCtaIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomCtaTextCol: {
    flex: 1,
    gap: 2,
  },
  bottomCtaTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1F2421',
  },
  bottomCtaSub: {
    fontSize: 12.5,
    color: '#4B574E',
  },
  bottomCtaArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2E4739',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
