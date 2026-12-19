import React from 'react';
import { Platform } from 'react-native';
import { isHapticsEnabled, markIosTapHaptic } from '@/services/haptics';

// 네이티브 스위치 기본 크기(대략). 오버레이를 화면 크기로 확대할 때 쓴다.
export const IOS_SWITCH_WIDTH = 51;
export const IOS_SWITCH_HEIGHT = 31;
export const IOS_SWITCH_SCALE_Y = 30;

export function iosSwipeSwitchTransform(width: number, shiftX: number) {
  const scaleX = Math.max(1, width / IOS_SWITCH_WIDTH);
  return `translateX(${shiftX}px) scale(${scaleX}, ${IOS_SWITCH_SCALE_Y})`;
}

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
export function HapticTapOverlay({
  onPress,
  touchAction = 'manipulation',
}: {
  onPress?: () => void;
  // 드래그 제스처가 있는 영역(하단 시트 손잡이·제목)은 'none'으로
  // 브라우저 스크롤 제스처에 터치를 빼앗기지 않게 한다.
  touchAction?: string;
}) {
  // 드래그 뒤에 따라오는 click으로 토글이 되돌아가지 않게,
  // 손가락이 10px 넘게 움직였으면 click 실행을 건너뛴다.
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const draggedRef = React.useRef(false);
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
        touchAction,
        WebkitTapHighlightColor: 'transparent',
      },
      onTouchStart: (event: any) => {
        const touch = event.touches?.[0];
        touchStartRef.current = touch
          ? { x: touch.clientX, y: touch.clientY }
          : null;
        draggedRef.current = false;
      },
      onTouchMove: (event: any) => {
        const touch = event.touches?.[0];
        const start = touchStartRef.current;
        if (!touch || !start) return;
        if (
          Math.abs(touch.clientX - start.x) > 10 ||
          Math.abs(touch.clientY - start.y) > 10
        ) {
          draggedRef.current = true;
        }
      },
      onClick: (event: any) => {
        event.stopPropagation();
        // 스위치로 전달된 클릭은 틱만 내고, 실행은 label 클릭에서 1회만.
        if (event.target && event.target.tagName === 'INPUT') return;
        if (draggedRef.current) {
          draggedRef.current = false;
          return;
        }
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

/**
 * iOS 웹 스와이프 햅틱 오버레이.
 *
 * 스와이프는 손가락이 10px 이상 움직여 클릭이 발생하지 않으므로
 * 탭 오버레이(label 클릭)로는 틱을 낼 수 없다. 대신 네이티브 스위치
 * 자체를 사진 영역에 깔아, 손가락이 스위치 썸을 직접 미는 상태로
 * 만든다. live.tsx가 스와이프 방향이 정해지는 순간 스위치 중심
 * (썸이 넘어가는 지점)을 손가락 바로 앞에 고정해 두면, 계속 미는
 * 손가락이 중심을 넘는 순간 시스템 틱이 난다.
 *
 * 스위치 하나를 화면 폭으로 확대하면 썸이 중심까지 가야 하는
 * 거리가 폭에 비례해 길어지고, 특히 오른쪽 스와이프는 드래그 중
 * checked를 뒤집어야 해서 틱이 누락됐다. 그래서 가로 4개 타일로
 * 나눠 각 스위치 확대율을 낮추고(썸 이동 거리 단축), 손가락이 닿은
 * 타일만 live.tsx에 알려 그 타일을 무장한다.
 *
 * - 사진 위에, 제목·버튼(pocketInfo zIndex 2) 아래에 깔려 버튼 탭을
 *   막지 않는다. 터치 이벤트는 부모 PanResponder로 그대로 버블링된다.
 * - touchAction none이라 브라우저 스크롤/뒤로가기 제스처를 만들지 않는다.
 * - 단순 탭은 클릭 기본 동작을 막아 사진 탭 틱·상태 토글을 피한다.
 * - 손가락이 닿는 순간 checked를 손가락 쪽으로 맞춰, 닿자마자
 *   반대쪽으로 토글되며 틱이 나는 것을 막는다.
 * 햅틱을 끈 경우와 네이티브/안드로이드에서는 렌더하지 않는다.
 */
export const IOS_SWIPE_TILES = 4;

export function HapticSwipeOverlay({
  width,
  onTouchSwitch,
  onTick,
}: {
  width: number;
  onTouchSwitch: (
    el: HTMLInputElement,
    tileCenterX: number,
    tileWidth: number
  ) => void;
  onTick: () => void;
}) {
  if (Platform.OS !== 'web' || !isHapticsEnabled()) return null;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    return null;
  }
  const tileWidth = width / IOS_SWIPE_TILES;
  return React.createElement(
    React.Fragment,
    null,
    ...Array.from({ length: IOS_SWIPE_TILES }, (_, i) => {
      const tileCenterX = tileWidth * (i + 0.5);
      return React.createElement('input', {
        key: i,
        type: 'checkbox',
        switch: '',
        tabIndex: -1,
        'aria-hidden': true,
        style: {
          position: 'absolute',
          left: tileCenterX,
          top: '50%',
          width: IOS_SWITCH_WIDTH,
          height: IOS_SWITCH_HEIGHT,
          marginLeft: -IOS_SWITCH_WIDTH / 2,
          marginTop: -IOS_SWITCH_HEIGHT / 2,
          opacity: 0,
          transform: iosSwipeSwitchTransform(tileWidth, 0),
          touchAction: 'none',
          WebkitTapHighlightColor: 'transparent',
        },
        onTouchStart: (event: any) => {
          const el = event.currentTarget as HTMLInputElement;
          const touch = event.touches?.[0];
          if (!touch) return;
          const rect = el.getBoundingClientRect();
          // 손가락이 중심 오른쪽이면 켜짐, 왼쪽이면 꺼짐으로 맞춰
          // 닿는 순간 토글 틱이 나지 않게 한다.
          el.checked = touch.clientX > rect.left + rect.width / 2;
          onTouchSwitch(el, tileCenterX, tileWidth);
        },
        onChange: () => {
          // 썸이 중심을 넘어 토글된 순간 = 스와이프 틱이 난 순간.
          markIosTapHaptic();
          onTick();
        },
        onClick: (event: any) => {
          // 단순 탭 토글 방지. 드래그 뒤에는 클릭 자체가 발생하지 않는다.
          event.preventDefault();
          event.stopPropagation();
        },
      });
    })
  );
}
