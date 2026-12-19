import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { CoverImage, PhotoScrim } from '@/components/ui';
import type { ImageWidth } from '@/utils/imageProxy';
import { useT } from '@/i18n';

interface SpotPhotoCardProps {
  imageUrl: string;
  caption: string;
  height?: number;
  onPress?: () => void;
  /** 리사이즈 프록시 너비. 기본 카드용 480. */
  width?: ImageWidth;
}

export function SpotPhotoCard({
  imageUrl,
  caption,
  height = 190,
  onPress,
  width = 480,
}: SpotPhotoCardProps) {
  const t = useT();
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [timedOutUrl, setTimedOutUrl] = useState<string | null>(null);

  const isFailed = failedUrl === imageUrl;
  const isLoaded = loadedUrl === imageUrl;
  const isLoading = !isLoaded && !isFailed && timedOutUrl !== imageUrl;

  // Never allow the loading spinner to stay stuck indefinitely
  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(() => {
      setTimedOutUrl(imageUrl);
    }, 5000);
    return () => clearTimeout(timer);
  }, [imageUrl, isLoading]);

  const source =
    Platform.OS === 'web'
      ? { uri: imageUrl }
      : {
          uri: imageUrl,
          headers: {
            'User-Agent': 'DocentMobileApp/1.0 (https://commons.wikimedia.org)',
          },
        };

  const content = (
    <View style={[styles.container, { height }]}>
      {!isFailed ? (
        <CoverImage
          width={width}
          source={source}
          onLoad={() => setLoadedUrl(imageUrl)}
          onLoadEnd={() => setLoadedUrl(imageUrl)}
          onError={() => {
            setLoadedUrl(imageUrl);
            setFailedUrl(imageUrl);
          }}
        />
      ) : (
        <View style={styles.fallback}>
          <Ionicons name="image-outline" size={28} color={THEME.inkMuted} />
          <Text style={styles.fallbackText}>{t('사진을 불러올 수 없습니다')}</Text>
        </View>
      )}

      {isLoading ? (
        <View pointerEvents="none" style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color={THEME.primary} />
        </View>
      ) : null}

      {caption ? (
        <>
          <PhotoScrim height="42%" />
          <View style={styles.captionBar}>
            <Ionicons name="camera-outline" size={14} color={THEME.onPrimary} />
            <Text style={styles.captionText} numberOfLines={2}>
              {caption}
            </Text>
          </View>
        </>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={caption}
        style={({ pressed }) => pressed && styles.pressed}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.88 },
  container: {
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    position: 'relative',
  },
  loadingOverlay: {
    position: 'absolute',
    zIndex: 2,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    padding: SPACE.lg,
  },
  fallbackText: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted, textAlign: 'center' },
  captionBar: {
    position: 'absolute',
    zIndex: 2,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
  },
  captionText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    flex: 1,
    color: THEME.onPrimary,
  },
});
