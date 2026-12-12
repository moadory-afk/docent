import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { PhotoScrim } from '@/components/ui';

interface SpotPhotoCardProps {
  imageUrl: string;
  caption: string;
  height?: number;
  onPress?: () => void;
}

export function SpotPhotoCard({
  imageUrl,
  caption,
  height = 190,
  onPress,
}: SpotPhotoCardProps) {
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
        <Image
          source={source}
          style={styles.image}
          resizeMode="cover"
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
          <Text style={styles.fallbackText}>사진을 불러올 수 없습니다</Text>
        </View>
      )}

      {isLoading ? (
        <View pointerEvents="none" style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color={THEME.primary} />
        </View>
      ) : null}

      <PhotoScrim height="45%" />
      <View style={styles.captionBar}>
        <Ionicons name="camera-outline" size={14} color={THEME.onPrimary} />
        <Text style={styles.captionText} numberOfLines={1}>
          {caption}
        </Text>
      </View>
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
  image: { width: '100%', height: '100%' },
  loadingOverlay: {
    position: 'absolute',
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
