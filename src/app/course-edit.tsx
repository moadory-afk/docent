import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Platform,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { HeritageMap } from '@/components/HeritageMap';
import { PageTitle } from '@/components/ui';
import { useDocent } from '@/context/DocentContext';
import { HeritagePoint } from '@/types/heritage';
import { formatDistance, getDistanceMeters } from '@/utils/geo';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { useT, type Translate } from '@/i18n';

class MapErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('[course-edit] 지도 렌더링 오류', error);
  }

  render() {
    if (this.state.hasError) {
      return <MapFallback />;
    }
    return this.props.children;
  }
}

function MapFallback() {
  const t = useT();
  return (
    <View style={styles.mapFallback}>
      <Ionicons name="map-outline" size={30} color={THEME.inkMuted} />
      <Text style={styles.mapFallbackTitle}>{t('지도를 불러오지 못했습니다')}</Text>
      <Text style={styles.mapFallbackText}>{t('아래 스팟 카드로 순서를 편집하고 저장할 수 있습니다.')}</Text>
    </View>
  );
}

export default function CourseEditScreen() {
  const t = useT();
  const {
    activeBundle,
    stamps,
    saveCourseOrder,
  } = useDocent();

  const [draftStops, setDraftStops] = useState<HeritagePoint[]>(activeBundle.stops);
  const [selectedId, setSelectedId] = useState<string | undefined>(activeBundle.stops[0]?.id);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // 코스가 바뀌면 편집 초안을 그 코스 스팟으로 되돌린다. effect 대신
  // 렌더 중 상태 조정으로 처리해 연쇄 렌더를 피한다.
  const [draftCourseId, setDraftCourseId] = useState<string | null>(null);
  if (draftCourseId !== activeBundle.course.id) {
    setDraftCourseId(activeBundle.course.id);
    setDraftStops(activeBundle.stops);
    setSelectedId(activeBundle.stops[0]?.id);
  }

  const orderIds = useMemo(() => draftStops.map((stop) => stop.id), [draftStops]);

  const moveStop = React.useCallback((from: number, to: number) => {
    if (to < 0 || to >= draftStops.length || from === to) return;
    setDraftStops((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next.map((stop, index) => ({ ...stop, order: index + 1 }));
    });
  }, [draftStops.length]);


  // --- vertical drag-to-reorder ---
  const ROW_H = 78;
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState(0);
  const [dragHover, setDragHover] = useState(0);
  const [dragY] = useState(() => new Animated.Value(0));
  const dragRef = useRef<{ id: string; from: number; hover: number; rawDy: number; scrollComp: number; moveY: number } | null>(null);
  const settlingRef = useRef(false);
  const scrollRef = useRef<any>(null);
  const scrollOffsetRef = useRef(0);
  const listViewportRef = useRef({ top: 358, height: 0 }); // header 58 + map 300 fallback
  const autoScrollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const draftCountRef = useRef(draftStops.length);
  useEffect(() => { draftCountRef.current = draftStops.length; }, [draftStops.length]);

  const applyDragDy = () => {
    const drag = dragRef.current;
    if (!drag) return;
    const count = draftCountRef.current;
    // Hover is always derived from the start index plus total finger travel
    // (raw dy + autoscroll compensation), never from the current position.
    const totalDy = drag.rawDy + drag.scrollComp;
    const clamped = Math.max(-drag.from * ROW_H, Math.min((count - 1 - drag.from) * ROW_H, totalDy));
    dragY.setValue(clamped);
    const hover = Math.max(0, Math.min(count - 1, Math.round((drag.from * ROW_H + clamped) / ROW_H)));
    if (hover !== drag.hover) {
      drag.hover = hover;
      setDragHover(hover);
    }
  };

  const stopAutoScroll = () => {
    if (autoScrollTimer.current) {
      clearInterval(autoScrollTimer.current);
      autoScrollTimer.current = null;
    }
  };

  const startAutoScroll = () => {
    stopAutoScroll();
    autoScrollTimer.current = setInterval(() => {
      const drag = dragRef.current;
      if (!drag) return;
      const { top, height } = listViewportRef.current;
      if (!height) return;
      const edge = 64;
      let delta = 0;
      if (drag.moveY > top + height - edge) delta = 9;
      else if (drag.moveY < top + edge) delta = -9;
      if (!delta) return;
      const nextOffset = Math.max(0, scrollOffsetRef.current + delta);
      const applied = nextOffset - scrollOffsetRef.current;
      if (!applied) return;
      scrollOffsetRef.current = nextOffset;
      scrollRef.current?.scrollTo({ y: nextOffset, animated: false });
      drag.scrollComp += applied;
      applyDragDy();
    }, 16);
  };

  const beginDrag = (id: string, index: number, moveY: number) => {
    if (dragRef.current || settlingRef.current) return;
    dragRef.current = { id, from: index, hover: index, rawDy: 0, scrollComp: 0, moveY };
    setDraggingId(id);
    setDragFrom(index);
    setDragHover(index);
    dragY.setValue(0);
    setSelectedId(id);
    startAutoScroll();
  };

  const endDrag = () => {
    const drag = dragRef.current;
    stopAutoScroll();
    if (!drag) return;
    dragRef.current = null;
    settlingRef.current = true;
    Animated.timing(dragY, {
      toValue: (drag.hover - drag.from) * ROW_H,
      duration: 190,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      if (drag.hover !== drag.from) moveStop(drag.from, drag.hover);
      dragY.setValue(0);
      setDraggingId(null);
      settlingRef.current = false;
    });
  };

  const removeStop = (id: string) => {
    setDraftStops((prev) =>
      prev
        .filter((stop) => stop.id !== id)
        .map((stop, index) => ({ ...stop, order: index + 1 }))
    );
    setSelectedId((current) => (current === id ? undefined : current));
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await saveCourseOrder(activeBundle.course.id, orderIds);
      router.back();
    } catch {
      setSaveError('저장에 실패했어요. 연결을 확인하고 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.pageHeader}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('이전')}
        >
          <Ionicons name="chevron-back" size={22} color={THEME.ink} />
        </Pressable>
        <PageTitle title={t('나만의 답사 코스')} icon="route" />
        <Pressable
          onPress={save}
          style={({ pressed }) => [
            styles.saveHeaderButton,
            saving && styles.saveButtonDisabled,
            pressed && styles.pressed,
          ]}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel={t('코스 순서 저장')}
          accessibilityState={{ disabled: saving, busy: saving }}
        >
          <Ionicons name="checkmark" size={17} color={THEME.onPrimary} />
          <Text style={styles.saveButtonText}>{saving ? t('저장 중') : t('저장')}</Text>
        </Pressable>
      </View>

      {saveError ? (
        <View style={styles.saveErrorBar} accessibilityRole="alert">
          <Ionicons name="alert-circle-outline" size={16} color={THEME.danger} />
          <Text style={styles.saveErrorText}>{t(saveError)}</Text>
        </View>
      ) : null}

      <View style={styles.mapWrap}>
        <MapErrorBoundary>
          <HeritageMap
          items={draftStops}
          routePoints={activeBundle.routePoints}
          trailheadCoords={activeBundle.course.trailheadCoords}
          currentCoords={activeBundle.course.trailheadCoords}
          activeId={selectedId}
          stamps={stamps}
          notifyRadiusMeters={0}
          isSimMode={false}
          showUserLocation={false}
          showMapControls={false}
          fullScreen
          fitAllMarkers
          onSelectHeritage={(item) => setSelectedId(item.id)}
          />
        </MapErrorBoundary>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!draggingId}
        scrollEventThrottle={16}
        onScroll={(event) => { scrollOffsetRef.current = event.nativeEvent.contentOffset.y; }}
        onLayout={(event) => {
          const { height } = event.nativeEvent.layout;
          listViewportRef.current.height = height;
          scrollRef.current?.measureInWindow?.((_x: number, y: number) => {
            if (y > 0) listViewportRef.current.top = y;
          });
        }}
      >
        <View style={styles.listHeader}>
          <View>
            <Text style={styles.listTitle}>{t('스팟 순서')}</Text>
            <Text style={styles.listHint}>{t('오른쪽 핸들을 잡고 끌어 순서를 바꿔보세요')}</Text>
          </View>
          <Text style={styles.listMeta}>{t('{count}개 · 지도에 즉시 반영', { count: draftStops.length })}</Text>
        </View>
        <View style={[styles.routeList, { height: draftStops.length * ROW_H }]}>
          <View style={styles.routeRail} pointerEvents="none" />
          {draggingId ? (
            <View style={[styles.dropPlaceholder, { top: dragHover * ROW_H + 4 }]} pointerEvents="none">
              <Text style={styles.dropPlaceholderText}>{t('{n}번 자리', { n: dragHover + 1 })}</Text>
            </View>
          ) : null}
          {draftStops.map((stop, index) => {
            const isDragging = draggingId === stop.id;
            let shift = 0;
            if (draggingId && !isDragging) {
              if (dragFrom < dragHover && index > dragFrom && index <= dragHover) shift = -ROW_H;
              else if (dragFrom > dragHover && index < dragFrom && index >= dragHover) shift = ROW_H;
            }
            return (
              <SortableStopRow
                key={stop.id}
                item={stop}
                index={index}
                displayIndex={isDragging ? dragHover : index + Math.sign(shift)}
                top={index * ROW_H}
                shift={shift}
                isDragging={isDragging}
                dragActive={!!draggingId}
                dragY={dragY}
                isSelected={selectedId === stop.id}
                legLabel={
                  index === 0
                    ? t('출발 지점')
                    : getLegLabel(t, draftStops[index - 1]?.coords, stop?.coords)
                }
                onSelect={() => setSelectedId(stop.id)}
                onDelete={() => removeStop(stop.id)}
                onDragStart={(moveY) => beginDrag(stop.id, index, moveY)}
                onDragMove={(dy, moveY) => {
                  const drag = dragRef.current;
                  if (!drag || drag.id !== stop.id) return;
                  drag.moveY = moveY;
                  drag.rawDy = dy;
                  applyDragDy();
                }}
                onDragEnd={endDrag}
              />
            );
          })}
        </View>
        {draftStops.length === 0 ? (
          <Text style={styles.emptyText}>{t('남아 있는 스팟이 없습니다.')}</Text>
        ) : null}
        <View style={styles.bottomSpace} />
      </ScrollView>
    </View>
  );
}

// 실제 좌표가 있을 때만 거리·도보 시간을 계산한다. 없으면 표기를 생략(null).
function getLegLabel(
  t: Translate,
  from: HeritagePoint['coords'] | undefined,
  to: HeritagePoint['coords'] | undefined,
): string | null {
  if (!from || !to) return null;
  try {
    const meters = getDistanceMeters(from, to);
    if (!Number.isFinite(meters) || meters <= 0) return null;
    const walkMinutes = Math.max(1, Math.round(meters / 67)); // 도보 약 4km/h
    return t('이전 스팟에서 {distance} · 도보 약 {minutes}분', {
      distance: formatDistance(meters),
      minutes: walkMinutes,
    });
  } catch {
    return null;
  }
}

function SortableStopRow({
  item,
  index,
  displayIndex,
  top,
  shift,
  isDragging,
  dragActive,
  dragY,
  isSelected,
  legLabel,
  onSelect,
  onDelete,
  onDragStart,
  onDragMove,
  onDragEnd,
}: {
  item: HeritagePoint;
  index: number;
  displayIndex: number;
  top: number;
  shift: number;
  isDragging: boolean;
  dragActive: boolean;
  dragY: Animated.Value;
  isSelected: boolean;
  legLabel: string | null;
  onSelect: () => void;
  onDelete: () => void;
  onDragStart: (moveY: number) => void;
  onDragMove: (dy: number, moveY: number) => void;
  onDragEnd: () => void;
}) {
  const t = useT();
  const [shiftAnim] = useState(() => new Animated.Value(0));
  const callbacksRef = useRef({ onDragStart, onDragMove, onDragEnd });
  useEffect(() => {
    callbacksRef.current = { onDragStart, onDragMove, onDragEnd };
  }, [onDragStart, onDragMove, onDragEnd]);

  useLayoutEffect(() => {
    if (!dragActive) {
      shiftAnim.setValue(0);
      return;
    }
    Animated.spring(shiftAnim, {
      toValue: shift,
      friction: 9,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [shift, dragActive, shiftAnim]);

  // PanResponder callbacks run on gestures, not during render; refs there are intentional.
  /* eslint-disable react-hooks/refs -- gesture callbacks, not render */
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => callbacksRef.current.onDragStart(event.nativeEvent.pageY),
        onPanResponderMove: (_event, gesture) => callbacksRef.current.onDragMove(gesture.dy, gesture.moveY),
        onPanResponderRelease: () => callbacksRef.current.onDragEnd(),
        onPanResponderTerminate: () => callbacksRef.current.onDragEnd(),
      }),
    []
  );
  /* eslint-enable react-hooks/refs */

  const pointerStartY = useRef(0);
  const pointerHandlers = useMemo(
    () => ({
      onPointerDown: (event: any) => {
        const native = event?.nativeEvent ?? event;
        pointerStartY.current = native.clientY ?? 0;
        event?.preventDefault?.();
        event?.currentTarget?.setPointerCapture?.(native.pointerId);
        callbacksRef.current.onDragStart(native.clientY ?? 0);
      },
      onPointerMove: (event: any) => {
        const native = event?.nativeEvent ?? event;
        callbacksRef.current.onDragMove((native.clientY ?? 0) - pointerStartY.current, native.clientY ?? 0);
      },
      onPointerUp: () => callbacksRef.current.onDragEnd(),
      onPointerCancel: () => callbacksRef.current.onDragEnd(),
    }),
    []
  );

  const handleProps = Platform.OS === 'web' ? (pointerHandlers as any) : panResponder.panHandlers;

  return (
    <Animated.View
      style={[
        styles.rowWrap,
        { top, zIndex: isDragging ? 10 : 1 },
        {
          transform: isDragging
            ? [{ translateY: dragY }, { scale: 1.03 }, { rotate: '-1.2deg' }]
            : [{ translateY: shiftAnim }],
        },
      ]}
    >
      <View style={[styles.nodeBadge, (isSelected || isDragging) && styles.nodeBadgeActive]}>
        <Text style={[styles.nodeBadgeText, (isSelected || isDragging) && styles.nodeBadgeTextActive]}>
          {displayIndex + 1}
        </Text>
      </View>
      <Pressable
        onPress={onSelect}
        style={({ pressed }) => [
          styles.stopRow,
          isSelected && styles.stopRowSelected,
          isDragging && styles.stopRowDragging,
          pressed && !isDragging && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={t('{n}번 {name}', { n: index + 1, name: item.name })}
        accessibilityState={{ selected: isSelected }}
      >
        <View style={styles.stopMain}>
          <Text style={styles.stopName} numberOfLines={1}>{item.name}</Text>
          {legLabel ? (
            <Text style={styles.stopSub} numberOfLines={1}>{legLabel}</Text>
          ) : null}
        </View>
        <View style={styles.perforation} pointerEvents="none" />
        <Pressable
          onPress={onDelete}
          style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('{name} 삭제', { name: item.name })}
        >
          <Ionicons name="trash-outline" size={19} color={THEME.danger} />
        </Pressable>
        <View
          {...handleProps}
          style={[styles.dragHandle, isDragging && styles.dragHandleActive]}
          accessibilityLabel={t('{name} 순서 이동 핸들', { name: item.name })}
        >
          <Ionicons name="reorder-three" size={24} color={isDragging ? THEME.onPrimary : THEME.inkMuted} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82 },
  screen: { flex: 1, backgroundColor: THEME.bg },
  pageHeader: {
    minHeight: 60,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    backgroundColor: THEME.bg,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  saveErrorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginHorizontal: SPACE.lg,
    marginBottom: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.dangerSoft,
    borderWidth: 1,
    borderColor: THEME.danger,
  },
  saveErrorText: { ...TYPE.caption, fontFamily: FONT.sans, flex: 1, color: THEME.danger },
  mapWrap: { height: 300, position: 'relative', backgroundColor: THEME.primary },
  mapFallback: {
    height: 270,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.xl,
    backgroundColor: THEME.cardWarm,
  },
  mapFallbackTitle: { ...TYPE.title, fontFamily: FONT.serif, color: THEME.ink },
  mapFallbackText: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted, textAlign: 'center' },
  saveHeaderButton: {
    minWidth: 76,
    minHeight: 44,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.xs,
    backgroundColor: THEME.primary,
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { ...TYPE.bodyStrong, fontFamily: FONT.sans, color: THEME.onPrimary },
  list: { flex: 1, backgroundColor: THEME.bg },
  listContent: { padding: SPACE.lg, gap: SPACE.md },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  listTitle: { ...TYPE.heading, fontFamily: FONT.serif, color: THEME.ink },
  listHint: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted, marginTop: 2 },
  listMeta: {
    ...TYPE.caption,
    fontFamily: FONT.serif,
    letterSpacing: 0.4,
    fontWeight: '600',
    color: THEME.inkMuted,
    marginTop: SPACE.xs,
  },
  routeList: { position: 'relative' },
  routeRail: {
    position: 'absolute',
    left: 19,
    top: 18,
    bottom: 18,
    width: 0,
    borderLeftWidth: 2,
    borderStyle: 'dashed',
    borderColor: THEME.gold,
  },
  dropPlaceholder: {
    position: 'absolute',
    left: 52,
    right: 0,
    height: 68,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: THEME.primary,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropPlaceholderText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    letterSpacing: 0.4,
    color: THEME.primary,
  },
  rowWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  nodeBadge: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.card,
    borderWidth: 2,
    borderColor: THEME.gold,
    zIndex: 2,
  },
  nodeBadgeActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  nodeBadgeText: { ...TYPE.record, fontFamily: FONT.serif, color: THEME.accent },
  nodeBadgeTextActive: { color: THEME.onPrimary },
  stopRow: {
    flex: 1,
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingLeft: SPACE.lg,
    paddingRight: SPACE.xs,
    ...SHADOW.card,
    userSelect: 'none',
  } as any,
  stopRowSelected: { borderColor: THEME.primary, borderWidth: 1.5 },
  stopRowDragging: {
    borderColor: THEME.primary,
    borderWidth: 1.5,
    ...SHADOW.floating,
  },
  stopMain: { flex: 1, gap: 2, paddingRight: SPACE.sm },
  stopName: { ...TYPE.title, fontFamily: FONT.sans, color: THEME.ink },
  stopSub: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  perforation: {
    width: 0,
    alignSelf: 'stretch',
    marginVertical: SPACE.sm,
    borderLeftWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: THEME.border,
  },
  deleteButton: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.dangerSoft,
    marginLeft: SPACE.xs,
  },
  dragHandle: {
    width: 44,
    height: 52,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.cardWarm,
    touchAction: 'none',
    cursor: 'grab',
  } as any,
  dragHandleActive: { backgroundColor: THEME.primary },
  emptyText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    textAlign: 'center',
    paddingVertical: SPACE.xl,
  },
  bottomSpace: { height: 40 },
});
