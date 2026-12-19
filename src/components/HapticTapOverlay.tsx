import React from 'react';
import { Platform } from 'react-native';
import { isHapticsEnabled, markIosTapHaptic } from '@/services/haptics';

/**
 * iOS 웹 햅틱 오버레이.
 *
 * 아이폰 사파리/PWA는 navigator.vibrate가 없고, 네이티브 스위치
 * (<input type="checkbox" switch>)가 실제 손가락 탭으로 토글될 때만
 * 시스템 틱이 난다(iOS 17.4+; 26.5+는 스크립트 클릭 틱 차단).
 * 그래서 버튼 위에 투명 label을 겹쳐 손가락이 label에 직접 닿게 하고,
 * label 클릭에서 원래 onPress를 한 번만 실행한다. 스위치 input의
 * 뒤이은 클릭(target=input)은 무시해 이중 실행을 막는다.
 * 햅틱을 끈 경우와 네이티브/안드로이드에서는 렌더하지 않아
 * 기존 Pressable 동작 그대로다.
 */
export function HapticTapOverlay({ onPress }: { onPress?: () => void }) {
  if (Platform.OS !== 'web' || !onPress || !isHapticsEnabled()) return null;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    return null;
  }
  return React.createElement(
    'label',
    {
      'aria-hidden': true,
      style: {
        position: 'absolute',
        inset: 0,
        margin: 0,
        cursor: 'pointer',
        touchAction: 'manipulation',
        WebkitTapHighlightColor: 'transparent',
      },
      onClick: (event: any) => {
        event.stopPropagation();
        // 스위치로 전달된 클릭은 틱만 내고, 실행은 label 클릭에서 1회만.
        if (event.target && event.target.tagName === 'INPUT') return;
        markIosTapHaptic();
        onPress();
      },
    },
    React.createElement('input', {
      type: 'checkbox',
      switch: '',
      tabIndex: -1,
      style: {
        position: 'absolute',
        width: 1,
        height: 1,
        margin: 0,
        opacity: 0,
        pointerEvents: 'none',
      },
    })
  );
}
