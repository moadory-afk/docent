import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '@/constants/theme';
import { Coordinates } from '@/types/heritage';
import { HeritageMapProps } from './HeritageMap.types';

export function HeritageMap({
  items,
  trailheadCoords,
  currentCoords,
  activeId,
  stamps,
  isSimMode,
  onSelectHeritage,
  onSimMoveToCoords,
}: HeritageMapProps) {
  const [zoom, setZoom] = useState(1);
  const [centerOnUser, setCenterOnUser] = useState(true);

  const bounds = useMemo(() => {
    const allPoints = [trailheadCoords, ...items.map((i) => i.coords)];
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLon = Infinity;
    let maxLon = -Infinity;
    for (const p of allPoints) {
      if (p.latitude < minLat) minLat = p.latitude;
      if (p.latitude > maxLat) maxLat = p.latitude;
      if (p.longitude < minLon) minLon = p.longitude;
      if (p.longitude > maxLon) maxLon = p.longitude;
    }
    const padLat = Math.max(0.0006, (maxLat - minLat) * 0.2);
    const padLon = Math.max(0.0006, (maxLon - minLon) * 0.2);
    return {
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
      minLon: minLon - padLon,
      maxLon: maxLon + padLon,
    };
  }, [items, trailheadCoords]);

  const rawProject = (coords: Coordinates): { x: number; y: number } => {
    const x =
      ((coords.longitude - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * 100;
    const y =
      (1 - (coords.latitude - bounds.minLat) / (bounds.maxLat - bounds.minLat)) *
      100;
    return { x, y };
  };

  const userRaw = rawProject(currentCoords);
  const anchorX = centerOnUser ? Math.max(10, Math.min(90, userRaw.x)) : 50;
  const anchorY = centerOnUser ? Math.max(12, Math.min(88, userRaw.y)) : 50;

  const project = (coords: Coordinates): { leftPct: number; topPct: number } => {
    const raw = rawProject(coords);
    const x = 50 + (raw.x - anchorX) * zoom;
    const y = 50 + (raw.y - anchorY) * zoom;
    return {
      leftPct: Math.max(-20, Math.min(120, x)),
      topPct: Math.max(-20, Math.min(120, y)),
    };
  };

  const userPos = project(currentCoords);
  const startPos = project(trailheadCoords);

  const handleZoomIn = () => setZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)));
  const handleZoomOut = () => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)));
  const handleReset = () => {
    setZoom(1);
    setCenterOnUser(true);
  };

  return (
    <View style={styles.container}>
      <View style={styles.canvas}>
        {/* Decorative valley contour bands */}
        <View style={styles.streamBand} />

        {/* Trailhead marker */}
        <Pressable
          onPress={() => isSimMode && onSimMoveToCoords?.(trailheadCoords)}
          style={[
            styles.trailheadPin,
            { left: `${startPos.leftPct}%`, top: `${startPos.topPct}%` },
          ]}
        >
          <Text style={styles.trailheadText}>출발</Text>
        </Pressable>

        {/* Heritage stops */}
        {items.map((item) => {
          const pos = project(item.coords);
          const isActive = item.id === activeId;
          const isStamped = Boolean(stamps[item.id]);

          return (
            <Pressable
              key={item.id}
              onPress={() => onSelectHeritage(item)}
              style={[
                styles.nodeWrap,
                { left: `${pos.leftPct}%`, top: `${pos.topPct}%` },
              ]}
            >
              <View
                style={[
                  styles.markerBubble,
                  isStamped && styles.markerStamped,
                  isActive && styles.markerActive,
                ]}
              >
                <Text
                  style={[
                    styles.markerNumber,
                    (isActive || isStamped) && styles.markerNumberLight,
                  ]}
                >
                  {isStamped ? '✓' : item.order}
                </Text>
              </View>
              <Text style={[styles.nodeLabel, isActive && styles.nodeLabelActive]}>
                {item.name.split(' ')[0]}
              </Text>
            </Pressable>
          );
        })}

        {/* Current user / simulated position */}
        <View
          pointerEvents="none"
          style={[
            styles.userWrap,
            { left: `${userPos.leftPct}%`, top: `${userPos.topPct}%` },
          ]}
        >
          <View
            style={[
              styles.userRing,
              !isSimMode && styles.userRingGps,
            ]}
          >
            <View
              style={[
                styles.userDot,
                !isSimMode && styles.userDotGps,
              ]}
            />
          </View>
          <View style={styles.userLabelPill}>
            <Text style={styles.userLabelText}>
              {isSimMode ? '가상 위치' : '내 위치'}
            </Text>
          </View>
        </View>
      </View>

      {/* Zoom & Center Controls */}
      <View style={styles.zoomControls}>
        <Pressable onPress={handleZoomIn} style={styles.zoomBtn} accessibilityLabel="지도 확대">
          <Ionicons name="add" size={18} color={THEME.ink} />
        </Pressable>
        <Pressable onPress={handleZoomOut} style={styles.zoomBtn} accessibilityLabel="지도 축소">
          <Ionicons name="remove" size={18} color={THEME.ink} />
        </Pressable>
        <Pressable onPress={handleReset} style={styles.zoomBtn} accessibilityLabel="전체 보기">
          <Ionicons name="locate-outline" size={16} color={THEME.primary} />
        </Pressable>
      </View>

      <View style={styles.legendBadge}>
        <Text style={styles.legendText}>
          {zoom > 1 ? `${zoom}x 확대 중 · ` : ''}핀을 눌러 도슨트 열기
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 250,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: '#EAE4D3',
  },
  canvas: {
    flex: 1,
    position: 'relative',
  },
  streamBand: {
    position: 'absolute',
    left: -20,
    right: -20,
    top: '48%',
    height: 28,
    backgroundColor: 'rgba(116, 168, 165, 0.24)',
    transform: [{ rotate: '-28deg' }],
  },
  trailheadPin: {
    position: 'absolute',
    transform: [{ translateX: -18 }, { translateY: -12 }],
    backgroundColor: THEME.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  trailheadText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  nodeWrap: {
    position: 'absolute',
    transform: [{ translateX: -16 }, { translateY: -16 }],
    alignItems: 'center',
  },
  markerBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerStamped: {
    backgroundColor: THEME.gold,
    borderColor: '#FFFFFF',
  },
  markerActive: {
    backgroundColor: THEME.accent,
    borderColor: '#FFFFFF',
  },
  markerNumber: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.primary,
  },
  markerNumberLight: {
    color: '#FFFFFF',
  },
  nodeLabel: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '700',
    color: THEME.ink,
    backgroundColor: 'rgba(255,255,255,0.85)',
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  nodeLabelActive: {
    color: THEME.accent,
  },
  userWrap: {
    position: 'absolute',
    transform: [{ translateX: -17 }, { translateY: -17 }],
    alignItems: 'center',
  },
  userRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(158, 71, 42, 0.22)',
    borderWidth: 1.5,
    borderColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userRingGps: {
    backgroundColor: 'rgba(0, 122, 255, 0.22)',
    borderColor: '#007AFF',
  },
  userDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: THEME.accent,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  userDotGps: {
    backgroundColor: '#007AFF',
  },
  userLabelPill: {
    marginTop: 2,
    backgroundColor: 'rgba(31, 36, 33, 0.84)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  userLabelText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '700',
  },
  zoomControls: {
    position: 'absolute',
    top: 10,
    right: 10,
    gap: 6,
  },
  zoomBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(31, 36, 33, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  legendText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
});
