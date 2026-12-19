import React from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TitleIcon } from '@/components/ui';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { useT } from '@/i18n';
import SupportHelper from '@/components/SupportHelper';
import {
  isSupportCourse,
  kstTodayStr,
  supportApplyUrlFor,
  supportProgramFor,
  supportRegionName,
} from '@/data/supportRegions';
import {
  loadSupportReminders,
  removeSupportReminder,
  saveSupportReminder,
} from '@/services/supportReminder';
import {
  ensureWebPushSubscription,
  getWebPushStatus,
  webPushStatusMessageKey,
  type WebPushStatus,
} from '@/services/webPush';
import {
  fetchSupportProgram,
  localSupportProgram,
  type SupportProgramInfo,
} from '@/services/supportPrograms';
import { getSignedInUser } from '@/services/auth';
import type { CourseInfo } from '@/types/heritage';

// 반값여행 정보 시트: 예전 코스소개 화면의 반값 탭 내용을 그대로 옮겼다.
// 포켓 상단 반값 배지를 누르면 열린다.
export default function SupportInfoSheet({
  visible,
  onClose,
  course,
}: {
  visible: boolean;
  onClose: () => void;
  course: CourseInfo;
}) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [isHelperOpen, setIsHelperOpen] = React.useState(false);
  const [fetchedInfo, setFetchedInfo] = React.useState<{ region: string; info: SupportProgramInfo } | null>(null);
  const [reminderSaved, setReminderSaved] = React.useState(false);
  const [pushStatus, setPushStatus] = React.useState<WebPushStatus | null>(null);
  const reminderRegion = supportRegionName(course) || course.region;

  React.useEffect(() => {
    if (!visible) return;
    const regionName = supportRegionName(course);
    if (!regionName) return;
    let alive = true;
    fetchSupportProgram(regionName)
      .then((info) => { if (alive) setFetchedInfo({ region: regionName, info }); })
      .catch(() => {});
    return () => { alive = false; };
  }, [visible, course]);

  React.useEffect(() => {
    if (!visible) return;
    let alive = true;
    loadSupportReminders()
      .then((list) => {
        if (!alive) return;
        const found = list.find(
          (r) => r.courseId === course.id && (r.kind || 'apply') === 'apply'
        );
        setReminderSaved(!!found);
        if (found) {
          void getWebPushStatus()
            .then((st) => {
              if (alive) setPushStatus(st);
            })
            .catch(() => {});
          if (!found.applyDate) {
            const program = supportProgramFor(reminderRegion);
            const todayStr = kstTodayStr();
            const date =
              program?.openDate && program.openDate > todayStr
                ? program.openDate
                : program?.closeDate && program.closeDate >= todayStr
                  ? program.closeDate
                  : undefined;
            if (date) {
              void saveSupportReminder({ ...found, applyDate: date }).catch(() => {});
            }
          }
        } else {
          setPushStatus(null);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [visible, course.id, reminderRegion]);

  // 비회원은 어떤 버튼을 눌러도 회원가입으로 안내한다.
  const requireAuth = async (action: () => void | Promise<void>) => {
    const user = await getSignedInUser().catch(() => null);
    if (!user) {
      onClose();
      router.push('/auth' as never);
      return;
    }
    await action();
  };

  if (!isSupportCourse(course)) return null;

  const regionName = supportRegionName(course) || course.region;
  const info = fetchedInfo?.region === regionName ? fetchedInfo.info : localSupportProgram(regionName);
  const fmt = (d?: string) => (d ? d.slice(5).replace('-', '.') : '');
  const range = (a?: string, b?: string) =>
    a && b ? `${fmt(a)}~${fmt(b)}` : b ? `~${fmt(b)}` : t('2027년 일정 발표 전');
  const rows: [string, string][] = [
    [t('지원처'), t(info.office)],
    [t('지원금'), t(info.maxAmount)],
    [t('지원율'), t(info.rate)],
    [t('지원방법'), t(info.method)],
    [t('신청방법'), t(info.applyMethod)],
    ...(info.selection ? [[t('선착순'), t(info.selection)] as [string, string]] : []),
    [
      t('신청(여행)기간'),
      info.openDate || info.closeDate
        ? range(info.openDate, info.closeDate) +
          ' (' +
          range(info.travelStart, info.travelEnd) +
          (info.lodging
            ? ' (' + t(info.lodging === 'daytrip' ? '당일 가능' : '1박 필수') + ')'
            : '') +
          ')'
        : t('2027년 일정 발표 전'),
    ],
    ...info.conditions.map(
      (c, i) => [i === 0 ? t('지원조건') : '', t(c)] as [string, string]
    ),
    [t('필요서류'), t('신분증 (대표자·동행인)')],
    [t(''), t('여행 계획 (일정·숙소)')],
    [t(''), t('결제 영수증·카드 매출전표')],
    [t(''), t('방문 인증 사진')],
    [t('기타'), t('환급 지역화폐 사용기한 내 사용')],
    [t(''), t('거주지 인접지역 신청 불가')],
  ];

  const actions = [
    {
      label: reminderSaved ? t('알림 예정') : t('신청일 알림'),
      icon: 'notifications-outline' as const,
      active: reminderSaved,
      onPress: async () => {
        const program = supportProgramFor(regionName);
        const todayStr = kstTodayStr();
        const reminderDate =
          program?.openDate && program.openDate > todayStr
            ? program.openDate
            : program?.closeDate && program.closeDate >= todayStr
              ? program.closeDate
              : undefined;
        if (reminderSaved) {
          await removeSupportReminder(course.id);
          setReminderSaved(false);
          setPushStatus(null);
          return;
        }
        const pushPromise = ensureWebPushSubscription().catch(
          () => 'error' as WebPushStatus
        );
        await saveSupportReminder({
          courseId: course.id,
          courseTitle: course.title,
          region: regionName,
          applyDate: reminderDate || '',
        });
        setReminderSaved(true);
        setPushStatus(await pushPromise);
      },
    },
    {
      label: t('신청페이지'),
      icon: 'globe-outline' as const,
      active: false,
      onPress: () => {
        const url = supportApplyUrlFor(regionName);
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.open(url, '_blank', 'noopener,noreferrer');
        } else {
          void Linking.openURL(url);
        }
      },
    },
    {
      label: t('신청 도우미'),
      icon: 'clipboard-outline' as const,
      active: false,
      onPress: () => setIsHelperOpen(true),
    },
    {
      label: t('신청서류'),
      icon: 'folder-outline' as const,
      active: false,
      onPress: () => {
        onClose();
        router.push('/notes?tab=support');
      },
    },
  ];

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.backdrop}>
          <Pressable
            style={styles.backdropTouch}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('안내 닫기')}
          />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + SPACE.lg }]}>
            <View style={styles.handleBar} />
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <TitleIcon name="map" />
                <Text style={styles.title}>{t('반값여행 지원 안내')}</Text>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel={t('안내 닫기')}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={20} color={THEME.ink} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>
              <View style={styles.noticeBanner}>
                <Text style={styles.noticeText}>
                  {t('⚠ 2026년 기준 안내입니다. 2027년 일정과 지원조건은 발표 후 달라질 수 있어요.')}
                </Text>
              </View>
              <View style={styles.rows}>
                {rows.map(([label, value], rowIndex) => (
                  <View key={`${label}-${rowIndex}`} style={styles.row}>
                    <Text style={styles.rowLabel} numberOfLines={1}>
                      {label}
                    </Text>
                    {rowIndex === 0 && info.phone ? (
                      <Text style={styles.rowValue}>
                        {value} (
                        <Text
                          style={styles.phoneLink}
                          accessibilityRole="link"
                          accessibilityLabel={`${t(info.office)} ${info.phone} ${t('전화 걸기')}`}
                          onPress={() => {
                            void Linking.openURL(
                              `tel:${info.phone.replace(/[^0-9+]/g, '')}`
                            ).catch(() => {});
                          }}
                        >
                          {info.phone}
                        </Text>
                        )
                      </Text>
                    ) : (
                      <Text style={styles.rowValue}>{value}</Text>
                    )}
                  </View>
                ))}
              </View>
            </ScrollView>
            {reminderSaved && pushStatus ? (
              <Text style={styles.pushStatusText} accessibilityLiveRegion="polite">
                {t(webPushStatusMessageKey(pushStatus))}
              </Text>
            ) : null}
            <View style={styles.actionRow}>
              {actions.map((item) => (
                <Pressable
                  key={item.label}
                  onPress={() => void requireAuth(item.onPress)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.actionBtn,
                    item.active && styles.actionBtnActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color={item.active ? '#FFFFFF' : THEME.primary}
                  />
                  <Text
                    style={[styles.actionText, item.active && styles.actionTextActive]}
                    numberOfLines={2}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>
      <SupportHelper
        visible={isHelperOpen}
        onClose={() => setIsHelperOpen(false)}
        region={regionName}
        courseId={course.id}
        courseTitle={course.title}
        applyUrl={info.applyUrl || supportApplyUrlFor(regionName)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(31, 36, 33, 0.45)' },
  backdropTouch: { flex: 1 },
  sheet: {
    maxHeight: '86%',
    backgroundColor: THEME.card,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
    gap: SPACE.md,
  },
  handleBar: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, flex: 1, minWidth: 0 },
  title: { ...TYPE.heading, fontFamily: FONT.serif, color: THEME.ink, flexShrink: 1 },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.cardWarm,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  scroll: { flexShrink: 1 },
  noticeBanner: {
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.accent,
  },
  noticeText: {
    fontFamily: FONT.sans,
    fontWeight: '700',
    fontSize: 13,
    lineHeight: 19,
    color: THEME.accent,
  },
  rows: { marginTop: SPACE.md, gap: 6, paddingBottom: SPACE.sm },
  row: { flexDirection: 'row', gap: SPACE.md },
  rowLabel: { width: 96, flexShrink: 0, fontFamily: FONT.sans, fontWeight: '700', color: THEME.accent },
  rowValue: { flex: 1, fontFamily: FONT.sans, color: THEME.ink },
  phoneLink: {
    fontFamily: FONT.sans,
    color: THEME.accent,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  pushStatusText: {
    fontFamily: FONT.sans,
    fontSize: 12,
    lineHeight: 17,
    color: THEME.inkMuted,
    textAlign: 'center',
  },
  actionRow: { flexDirection: 'row', gap: SPACE.sm },
  actionBtn: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: RADIUS.lg,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  actionBtnActive: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  actionText: {
    fontFamily: FONT.sans,
    fontWeight: '700',
    fontSize: 13,
    lineHeight: 17,
    color: THEME.ink,
    textAlign: 'center',
  },
  actionTextActive: { color: '#FFFFFF' },
});
