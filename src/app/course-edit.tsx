import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { HeritageMap } from '@/components/HeritageMap';
import { THEME } from '@/constants/theme';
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
  const [selectedId, setSelectedId] = useState(activeBundle.stops[0]?.id);
  const [deleteVisibleId, setDeleteVisibleId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraftStops(activeBundle.stops);
    setSelectedId(activeBundle.stops[0]?.id);
    setDeleteVisibleId(undefined);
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

  const removeStop = (id: string) => {
    setDraftStops((prev) =>
      prev
        .filter((stop) => stop.id !== id)
        .map((stop, index) => ({ ...stop, order: index + 1 }))
    );
    setSelectedId((current) => (current === id ? undefined : current));
    setDeleteVisibleId(undefined);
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

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>스팟 순서</Text>
          <Text style={styles.listMeta}>{draftStops.length}개 · 지도에 즉시 반영</Text>
        </View>
        <View style={styles.cardGrid}>
          {draftStops.map((stop, index) => (
            <SortableStopCard
              key={stop.id}
              item={stop}
              index={index}
              isSelected={selectedId === stop.id}
              showDelete={deleteVisibleId === stop.id}
              onSelect={() => {
                setSelectedId(stop.id);
                setDeleteVisibleId(undefined);
              }}
              onLongPress={() => setDeleteVisibleId(stop.id)}
              onMove={moveStop}
              onDelete={() => removeStop(stop.id)}
              itemCount={draftStops.length}
              isLast={index === draftStops.length - 1}
              distanceLabel={getSafeDistanceLabel(
                index === 0 ? activeBundle.intro?.coords : draftStops[index - 1]?.coords,
                stop?.coords
              )}
              walkMinutes={stop.walkMinutesFromPrev}
            />
          ))}
        </View>
        {draftStops.length === 0 ? (
          <Text style={styles.emptyText}>남아 있는 스팟이 없습니다.</Text>
        ) : null}
        <View style={styles.bottomSpace} />
      </ScrollView>
    </View>
  );
}

function truncateSpotName(name: string): string {
  const chars = Array.from(name);
  return chars.length > 8 ? `${chars.slice(0, 8).join('')}...` : name;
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

function SortableStopCard({
  item,
  index,
  isSelected,
  showDelete,
  onSelect,
  onLongPress,
  onMove,
  onDelete,
  distanceLabel,
  walkMinutes,
  itemCount,
  isLast,
}: {
  item: HeritagePoint;
  index: number;
  isSelected: boolean;
  showDelete: boolean;
  onSelect: () => void;
  onLongPress: () => void;
  onMove: (from: number, to: number) => void;
  onDelete: () => void;
  distanceLabel: string;
  walkMinutes: number;
  itemCount: number;
  isLast: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const draggingRef = useRef(false);
  const currentIndexRef = useRef(index);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragScale = useRef(new Animated.Value(1)).current;
  const dragOffset = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  const beginDragging = () => {
    if (draggingRef.current) return;
    draggingRef.current = true;
    setDragging(true);
    onLongPress();
    Animated.parallel([
      Animated.spring(dragScale, { toValue: 1.06, friction: 7, tension: 90, useNativeDriver: false }),
      Animated.timing(dragOffset.y, { toValue: -8, duration: 160, useNativeDriver: false }),
      Animated.timing(dragOffset.x, { toValue: 0, duration: 160, useNativeDriver: false }),
    ]).start();
  };

  const endDragging = () => {
    draggingRef.current = false;
    setDragging(false);
    Animated.parallel([
      Animated.spring(dragScale, { toValue: 1, friction: 8, tension: 90, useNativeDriver: false }),
      Animated.spring(dragOffset.x, { toValue: 0, friction: 8, tension: 90, useNativeDriver: false }),
      Animated.spring(dragOffset.y, { toValue: 0, friction: 8, tension: 90, useNativeDriver: false }),
    ]).start();
  };

  useEffect(() => {
    currentIndexRef.current = index;
  }, [index]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          longPressTimer.current = setTimeout(() => {
            beginDragging();
          }, 450);
        },
        onPanResponderMove: (_, gesture) => {
          if (!draggingRef.current) return;
          const columnShift = Math.round(gesture.dx / 150);
          const rowShift = Math.round(gesture.dy / 96);
          dragOffset.setValue({ x: gesture.dx, y: gesture.dy });
          const targetIndex = Math.max(
            0,
            Math.min(currentIndexRef.current + rowShift * 3 + columnShift, itemCount - 1)
          );
          if (targetIndex !== currentIndexRef.current) {
            onMove(currentIndexRef.current, targetIndex);
            currentIndexRef.current = targetIndex;
          }
        },
        onPanResponderRelease: () => {
          if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
          }
          endDragging();
        },
        onPanResponderTerminate: () => {
          if (longPressTimer.current) clearTimeout(longPressTimer.current);
          endDragging();
        },
      }),
    [itemCount, onLongPress, onMove]
  );

  const applyPointerMove = (clientX: number, clientY: number, startX: number, startY: number) => {
    if (!draggingRef.current) return;
    dragOffset.setValue({ x: clientX - startX, y: clientY - startY });
    const columnShift = Math.round((clientX - startX) / 150);
    const rowShift = Math.round((clientY - startY) / 96);
    const targetIndex = Math.max(
      0,
      Math.min(currentIndexRef.current + rowShift * 3 + columnShift, itemCount - 1)
    );
    if (targetIndex !== currentIndexRef.current) {
      onMove(currentIndexRef.current, targetIndex);
      currentIndexRef.current = targetIndex;
    }
  };

  const pointerStart = useRef({ x: 0, y: 0 });
  const pointerHandlers = useMemo(() => ({
    onPointerDown: (event: any) => {
      const native = event?.nativeEvent ?? event;
      pointerStart.current = { x: native.clientX ?? 0, y: native.clientY ?? 0 };
      event?.preventDefault?.();
      longPressTimer.current = setTimeout(() => {
        beginDragging();
      }, 450);
    },
    onPointerMove: (event: any) => {
      const native = event?.nativeEvent ?? event;
      applyPointerMove(
        native.clientX ?? 0,
        native.clientY ?? 0,
        pointerStart.current.x,
        pointerStart.current.y
      );
    },
    onPointerUp: () => {
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
      endDragging();
    },
    onPointerCancel: () => {
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
      endDragging();
    },
  }), [itemCount, onLongPress, onMove]);

  const displayName = truncateSpotName(item.name);
  const cardWidth = Math.min(198, Math.max(116, 58 + displayName.length * 13));

  return (
    <View style={styles.cardSlot}>
      <Animated.View {...responder.panHandlers} {...(pointerHandlers as any)} style={[styles.dragTarget, { transform: [{ translateX: dragOffset.x }, { translateY: dragOffset.y }, { scale: dragScale }] }]}>
        <Pressable
          onPress={onSelect}
          style={[
            styles.stopCard,
            { width: cardWidth },
            isSelected && styles.stopCardSelected,
            dragging && styles.stopCardDragging,
          ]}
        >
          <Text style={styles.orderWatermark}>{index + 1}</Text>
          <Text style={styles.stopName} numberOfLines={2}>{displayName}</Text>
          {showDelete ? (
            <Pressable
              onPress={onDelete}
              style={styles.deleteButton}
              accessibilityLabel={`${item.name} 삭제`}
              hitSlop={8}
            >
              <Ionicons name="trash-outline" size={17} color="#DC2626" />
            </Pressable>
          ) : null}
        </Pressable>
      </View>
      {!isLast ? (
        <View style={styles.routeConnector}>
          <Text style={styles.routeArrow}>╌╌➜</Text>
          <Text style={styles.routeText}>{distanceLabel} · 약 {walkMinutes || 0}분</Text>
        </View>
      ) : null}
    </View>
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
  listContent: { padding: 14, gap: 12 },
  listHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  listTitle: { color: '#1F2937', fontSize: 18, fontWeight: '900' },
  listMeta: { color: '#64748B', fontSize: 11, fontWeight: '700' },
  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  cardSlot: { minHeight: 82, flexDirection: 'row', alignItems: 'center' },
  dragTarget: { zIndex: 2 },
  stopCard: {
    userSelect: 'none',
    minHeight: 64,
    paddingHorizontal: 0,
    paddingVertical: 10,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stopCardSelected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  stopCardDragging: { borderColor: '#2563EB', backgroundColor: '#DBEAFE', transform: [{ scale: 1.03 }] },
  orderWatermark: { userSelect: 'none', position: 'absolute', left: 7, top: 1, color: 'rgba(37,99,235,0.16)', fontSize: 48, lineHeight: 58, fontWeight: '900' },
  stopName: { userSelect: 'none', flex: 1, paddingLeft: 0, paddingRight: 0, color: '#1F2937', fontSize: 12.5, lineHeight: 17, fontWeight: '800' },
  deleteButton: { width: 24, height: 28, alignItems: 'center', justifyContent: 'center' },
  routeConnector: { width: 54, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 1 },
  routeArrow: { color: '#94A3B8', fontSize: 15, letterSpacing: 0 },
  routeText: { color: '#64748B', fontSize: 9.5, fontWeight: '700' },
  emptyText: { color: '#64748B', textAlign: 'center', paddingVertical: 28 },
  bottomSpace: { height: 40 },
});
