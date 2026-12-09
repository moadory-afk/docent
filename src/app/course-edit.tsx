import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
          fitAllMarkers
          onSelectHeritage={(item) => setSelectedId(item.id)}
          />
        </MapErrorBoundary>
        <View style={styles.topLeftOverlay}>
          <Pressable onPress={() => router.navigate('/')} style={styles.homeButton} accessibilityLabel="홈으로">
            <Ionicons name="home-outline" size={18} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.mapTitle} numberOfLines={1}>나만의 답사 코스</Text>
        </View>
        <Pressable
          onPress={save}
          style={[styles.saveFloating, saving && styles.saveButtonDisabled]}
          disabled={saving}
          accessibilityLabel="코스 순서 저장"
        >
          <Ionicons name="checkmark" size={17} color="#FFFFFF" />
          <Text style={styles.saveButtonText}>{saving ? '저장 중' : '저장'}</Text>
        </Pressable>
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
              onSelect={() => setSelectedId(stop.id)}
              onMove={moveStop}
              onDelete={() => removeStop(stop.id)}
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
  onSelect,
  onMove,
  onDelete,
  distanceLabel,
  walkMinutes,
}: {
  item: HeritagePoint;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onMove: (from: number, to: number) => void;
  onDelete: () => void;
  distanceLabel: string;
  walkMinutes: number;
}) {
  const [dragging, setDragging] = useState(false);
  const draggingRef = useRef(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          longPressTimer.current = setTimeout(() => {
            draggingRef.current = true;
            setDragging(true);
          }, 350);
        },
        onPanResponderMove: () => undefined,
        onPanResponderRelease: (_, gesture) => {
          if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
          }
          if (draggingRef.current) {
            const columnShift = Math.round(gesture.dx / 112);
            const rowShift = Math.round(gesture.dy / 76);
            const targetIndex = Math.max(
              0,
              Math.min(index + rowShift * 3 + columnShift, 999)
            );
            onMove(index, targetIndex);
          }
          draggingRef.current = false;
          setDragging(false);
        },
        onPanResponderTerminate: () => {
          if (longPressTimer.current) clearTimeout(longPressTimer.current);
          draggingRef.current = false;
          setDragging(false);
        },
      }),
    [index, onMove]
  );

  return (
    <View style={styles.cardSlot}>
      <Pressable
        {...responder.panHandlers}
        onPress={onSelect}
        style={[
          styles.stopCard,
          { width: item.name.length > 8 ? 156 : 108 },
          isSelected && styles.stopCardSelected,
          dragging && styles.stopCardDragging,
        ]}
      >
        <View style={styles.orderBadge}>
          <Text style={styles.orderText}>{index + 1}</Text>
        </View>
        <Text style={styles.stopName} numberOfLines={2}>{item.name}</Text>
        <Pressable
          onPress={onDelete}
          style={styles.deleteButton}
          accessibilityLabel={`${item.name} 삭제`}
          hitSlop={6}
        >
          <Ionicons name="trash-outline" size={16} color="#FCA5A5" />
        </Pressable>
      </Pressable>
      <View style={styles.routeConnector}>
        <Ionicons name="arrow-down" size={14} color="#64748B" />
        <Text style={styles.routeText}>{distanceLabel} · 약 {walkMinutes || 0}분</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4EFE3' },
  mapWrap: { height: 270, position: 'relative', backgroundColor: '#122531' },
  mapFallback: { height: 270, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 24, backgroundColor: '#E2E8F0' },
  mapFallbackTitle: { color: '#334155', fontSize: 15, fontWeight: '900' },
  mapFallbackText: { color: '#64748B', fontSize: 12, fontWeight: '600', textAlign: 'center' },
  topLeftOverlay: { position: 'absolute', top: 14, left: 14, zIndex: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  homeButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(3,10,18,0.78)' },
  mapTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  saveFloating: {
    position: 'absolute',
    top: 14,
    right: 14,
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
  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 },
  cardSlot: { minHeight: 92, alignItems: 'flex-start' },
  stopCard: {
    minHeight: 64,
    paddingHorizontal: 10,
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
  orderBadge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.primary },
  orderText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  stopName: { flex: 1, color: '#1F2937', fontSize: 12.5, lineHeight: 17, fontWeight: '800' },
  deleteButton: { width: 24, height: 28, alignItems: 'center', justifyContent: 'center' },
  routeConnector: { width: '100%', minHeight: 24, alignItems: 'center', justifyContent: 'center', gap: 1 },
  routeText: { color: '#64748B', fontSize: 9.5, fontWeight: '700' },
  emptyText: { color: '#64748B', textAlign: 'center', paddingVertical: 28 },
  bottomSpace: { height: 40 },
});
