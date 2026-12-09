import React, { useEffect, useMemo, useState } from 'react';
import {
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { HeritageMap } from '@/components/HeritageMap';
import { THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { HeritagePoint } from '@/types/heritage';

export default function CourseEditScreen() {
  const {
    activeBundle,
    currentCoords,
    gpsHeading,
    locationMode,
    notifyRadiusMeters,
    stamps,
    setCustomSimCoords,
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

  const save = async () => {
    setSaving(true);
    await saveCourseOrder(activeBundle.course.id, orderIds);
    setSaving(false);
    router.back();
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerButton} accessibilityLabel="뒤로가기">
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerEyebrow}>나만의 답사 코스</Text>
          <Text style={styles.headerTitle} numberOfLines={1}>{activeBundle.course.title}</Text>
        </View>
        <Pressable onPress={save} style={[styles.saveButton, saving && styles.saveButtonDisabled]} disabled={saving}>
          <Ionicons name="checkmark" size={17} color="#FFFFFF" />
          <Text style={styles.saveButtonText}>{saving ? '저장 중' : '저장'}</Text>
        </Pressable>
      </View>

      <View style={styles.mapWrap}>
        <HeritageMap
          items={draftStops}
          routePoints={activeBundle.routePoints}
          trailheadCoords={activeBundle.course.trailheadCoords}
          currentCoords={currentCoords}
          activeId={selectedId}
          stamps={stamps}
          notifyRadiusMeters={notifyRadiusMeters}
          isSimMode={locationMode === 'sim'}
          userHeading={gpsHeading}
          onSelectHeritage={(item) => setSelectedId(item.id)}
          onSimMoveToCoords={setCustomSimCoords}
        />
        <View style={styles.mapInfo}>
          <Text style={styles.mapInfoTitle}>{activeBundle.course.title}</Text>
          <Text style={styles.mapInfoMeta}>출발지 포함 · {draftStops.length}개 스팟</Text>
        </View>
        <View style={styles.mapHint}>
          <Ionicons name="hand-left-outline" size={14} color="#FFFFFF" />
          <Text style={styles.mapHintText}>아래 카드를 길게 누른 뒤 위·아래로 움직여 순서를 바꿔보세요</Text>
        </View>
      </View>

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>스팟 순서</Text>
          <Text style={styles.listMeta}>{draftStops.length}개 · 지도에 즉시 반영</Text>
        </View>
        {draftStops.map((stop, index) => (
          <SortableStopCard
            key={stop.id}
            item={stop}
            index={index}
            isSelected={selectedId === stop.id}
            onSelect={() => setSelectedId(stop.id)}
            onMove={moveStop}
          />
        ))}
        <View style={styles.bottomSpace} />
      </ScrollView>
    </View>
  );
}

function SortableStopCard({
  item,
  index,
  isSelected,
  onSelect,
  onMove,
}: {
  item: HeritagePoint;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onMove: (from: number, to: number) => void;
}) {
  const [dragging, setDragging] = useState(false);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          dragging && Math.abs(gesture.dy) > 6,
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy < -24) onMove(index, index - 1);
          if (gesture.dy > 24) onMove(index, index + 1);
          setDragging(false);
        },
        onPanResponderTerminate: () => setDragging(false),
      }),
    [dragging, index, onMove]
  );

  return (
    <View {...responder.panHandlers}>
      <Pressable
        onPress={onSelect}
        onLongPress={() => setDragging(true)}
        delayLongPress={350}
        style={[
          styles.stopCard,
          isSelected && styles.stopCardSelected,
          dragging && styles.stopCardDragging,
        ]}
      >
        <View style={styles.orderBadge}>
          <Text style={styles.orderText}>{index + 1}</Text>
        </View>
        <View style={styles.stopCopy}>
          <Text style={styles.stopName}>{item.name}</Text>
          <Text style={styles.stopHint} numberOfLines={1}>
            {dragging ? '손을 위·아래로 움직여 이동' : '길게 눌러 순서 변경'}
          </Text>
        </View>
        <Ionicons name={dragging ? 'swap-vertical' : 'reorder-three-outline'} size={22} color={dragging ? '#93C5FD' : 'rgba(255,255,255,0.6)'} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#08131B' },
  header: {
    minHeight: 72,
    paddingTop: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(5,12,20,0.96)',
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  headerTitleWrap: { flex: 1 },
  headerEyebrow: { color: '#93C5FD', fontSize: 11, fontWeight: '800' },
  headerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', marginTop: 2 },
  saveButton: {
    minWidth: 76,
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
  mapWrap: { height: 285, position: 'relative', backgroundColor: '#122531' },
  mapInfo: { position: 'absolute', top: 12, left: 14, right: 14, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 10, backgroundColor: 'rgba(3,10,18,0.76)' },
  mapInfoTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  mapInfoMeta: { color: 'rgba(255,255,255,0.68)', fontSize: 10.5, marginTop: 2 },
  mapHint: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(3,10,18,0.76)',
  },
  mapHintText: { flex: 1, color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  list: { flex: 1 },
  listContent: { padding: 14, gap: 9 },
  listHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 2 },
  listTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  listMeta: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '700' },
  stopCard: {
    minHeight: 64,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  stopCardSelected: { borderColor: '#60A5FA', backgroundColor: 'rgba(37,99,235,0.2)' },
  stopCardDragging: { borderColor: '#93C5FD', backgroundColor: 'rgba(37,99,235,0.32)', transform: [{ scale: 1.02 }] },
  orderBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.primary },
  orderText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  stopCopy: { flex: 1 },
  stopName: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  stopHint: { color: 'rgba(255,255,255,0.54)', fontSize: 10.5, marginTop: 4 },
  bottomSpace: { height: 40 },
});
