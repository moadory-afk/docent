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
import { useDocent } from '@/context/DocentContext';
import { HeritagePoint } from '@/types/heritage';
import { formatDistance, getDistanceMeters } from '@/utils/geo';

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
      return (
        <View style={styles.mapFallback}>
          <Ionicons name="map-outline" size={30} color="#64748B" />
          <Text style={styles.mapFallbackTitle}>지도를 불러오지 못했습니다</Text>
          <Text style={styles.mapFallbackText}>아래 스팟 카드로 순서를 편집하고 저장할 수 있습니다.</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function CourseEditScreen() {
  const {
    activeBundle,
    stamps,
    saveCourseOrder,
  } = useDocent();

  const [draftStops, setDraftStops] = useState<HeritagePoint[]>(activeBundle.stops);
  const [selectedId, setSelectedId] = useState<string | undefined>(activeBundle.stops[0]?.id);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraftStops(activeBundle.stops);
    setSelectedId(activeBundle.stops[0]?.id);
  }, [activeBundle.course.id]);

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
    setSaving(true);
    await saveCourseOrder(activeBundle.course.id, orderIds);
    setSaving(false);
    router.back();
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.pageHeader}>
        <Pressable onPress={() => router.back()} style={styles.backButton} accessibilityLabel="이전">
          <Ionicons name="chevron-back" size={22} color="#1F2937" />
        </Pressable>
        <Text style={styles.pageTitle} numberOfLines={1}>나만의 답사 코스</Text>
        <Pressable
          onPress={save}
          style={[styles.saveHeaderButton, saving && styles.saveButtonDisabled]}
          disabled={saving}
          accessibilityLabel="코스 순서 저장"
        >
          <Ionicons name="checkmark" size={17} color="#FFFFFF" />
          <Text style={styles.saveButtonText}>{saving ? '저장 중' : '저장'}</Text>
        </Pressable>
      </View>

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
            <Text style={styles.listTitle}>스팟 순서</Text>
            <Text style={styles.listHint}>오른쪽 핸들을 잡고 끌어 순서를 바꿔보세요</Text>
          </View>
          <Text style={styles.listMeta}>{draftStops.length}개 · 지도에 즉시 반영</Text>
        </View>
        <View style={[styles.routeList, { height: draftStops.length * ROW_H }]}>
          <View style={styles.routeRail} pointerEvents="none" />
          {draggingId ? (
            <View style={[styles.dropPlaceholder, { top: dragHover * ROW_H + 4 }]} pointerEvents="none">
              <Text style={styles.dropPlaceholderText}>{dragHover + 1}번 자리</Text>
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
                isFirst={index === 0}
                distanceLabel={getSafeDistanceLabel(
                  index === 0 ? activeBundle.intro?.coords : draftStops[index - 1]?.coords,
                  stop?.coords
                )}
                walkMinutes={stop.walkMinutesFromPrev}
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
          <Text style={styles.emptyText}>남아 있는 스팟이 없습니다.</Text>
        ) : null}
        <View style={styles.bottomSpace} />
      </ScrollView>
    </View>
  );
}

function getSafeDistanceLabel(
  from: HeritagePoint['coords'] | undefined,
  to: HeritagePoint['coords'] | undefined,
): string {
  if (!from || !to) return '거리 확인 중';
  try {
    return formatDistance(getDistanceMeters(from, to));
  } catch {
    return '거리 확인 중';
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
  isFirst,
  distanceLabel,
  walkMinutes,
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
  isFirst: boolean;
  distanceLabel: string;
  walkMinutes: number;
  onSelect: () => void;
  onDelete: () => void;
  onDragStart: (moveY: number) => void;
  onDragMove: (dy: number, moveY: number) => void;
  onDragEnd: () => void;
}) {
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
        style={[
          styles.stopRow,
          isSelected && styles.stopRowSelected,
          isDragging && styles.stopRowDragging,
        ]}
        accessibilityLabel={`${index + 1}번 ${item.name}`}
      >
        <View style={styles.stopMain}>
          <Text style={styles.stopName} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.stopSub} numberOfLines={1}>
            {isFirst ? '출발 지점' : `이전 스팟에서 ${distanceLabel} · 도보 약 ${walkMinutes}분`}
          </Text>
        </View>
        <View style={styles.perforation} pointerEvents="none" />
        <Pressable
          onPress={onDelete}
          style={styles.deleteButton}
          accessibilityLabel={`${item.name} 삭제`}
          hitSlop={8}
        >
          <Ionicons name="trash-outline" size={17} color="#CBD5E1" />
        </Pressable>
        <View
          {...handleProps}
          style={[styles.dragHandle, isDragging && styles.dragHandleActive]}
          accessibilityLabel={`${item.name} 순서 이동 핸들`}
        >
          <Ionicons name="reorder-three" size={24} color={isDragging ? '#FFFFFF' : '#94A3B8'} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4EFE3' },
  pageHeader: { height: 58, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F4EFE3' },
  backButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  pageTitle: { flex: 1, color: '#1F2937', fontSize: 18, fontWeight: '900' },
  mapWrap: { height: 300, position: 'relative', backgroundColor: '#122531' },
  mapFallback: { height: 270, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 24, backgroundColor: '#E2E8F0' },
  mapFallbackTitle: { color: '#334155', fontSize: 15, fontWeight: '900' },
  mapFallbackText: { color: '#64748B', fontSize: 12, fontWeight: '600', textAlign: 'center' },
 
  saveHeaderButton: {
    minWidth: 72,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#2563EB',
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  list: { flex: 1, backgroundColor: '#F4EFE3' },
  listContent: { padding: 16, gap: 14 },
  listHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  listTitle: { color: '#1F2937', fontSize: 19, fontWeight: '900', letterSpacing: -0.3 },
  listHint: { color: '#94A3B8', fontSize: 11.5, fontWeight: '600', marginTop: 3 },
  listMeta: { color: '#64748B', fontSize: 11, fontWeight: '700', marginTop: 4 },
  routeList: { position: 'relative' },
  routeRail: {
    position: 'absolute',
    left: 19,
    top: 18,
    bottom: 18,
    width: 0,
    borderLeftWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#C9B992',
  },
  dropPlaceholder: {
    position: 'absolute',
    left: 52,
    right: 0,
    height: 68,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#2563EB',
    backgroundColor: 'rgba(37, 99, 235, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropPlaceholderText: { color: '#2563EB', fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
  rowWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nodeBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFBF0',
    borderWidth: 2,
    borderColor: '#C9B992',
    zIndex: 2,
  },
  nodeBadgeActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  nodeBadgeText: { color: '#8A6D3B', fontSize: 15, fontWeight: '900' },
  nodeBadgeTextActive: { color: '#FFFFFF' },
  stopRow: {
    flex: 1,
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E7DFC9',
    paddingLeft: 16,
    paddingRight: 6,
    shadowColor: '#7A5C2E',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
    userSelect: 'none',
  },
  stopRowSelected: { borderColor: '#2563EB' },
  stopRowDragging: {
    borderColor: '#2563EB',
    shadowColor: '#1E3A8A',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  stopMain: { flex: 1, gap: 3, paddingRight: 8 },
  stopName: { color: '#1F2937', fontSize: 15.5, fontWeight: '900', letterSpacing: -0.2 },
  stopSub: { color: '#94A3B8', fontSize: 11.5, fontWeight: '600' },
  perforation: {
    width: 0,
    alignSelf: 'stretch',
    marginVertical: 8,
    borderLeftWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#E7DFC9',
  },
  deleteButton: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  dragHandle: {
    width: 44,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8F5EC',
    touchAction: 'none',
    cursor: 'grab',
  } as any,
  dragHandleActive: { backgroundColor: '#2563EB' },
  emptyText: { color: '#64748B', textAlign: 'center', paddingVertical: 28 },
  bottomSpace: { height: 40 },
});
