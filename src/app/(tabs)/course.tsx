import React from 'react';
import { Redirect } from 'expo-router';

/**
 * 답사 코스 탭은 투어 플레이 '코스 모드'로 통합됐다.
 * 기존 /course 링크·딥링크는 코스 모드로 보내 깨지지 않게 한다.
 */
export default function CourseRedirectScreen() {
  return <Redirect href={{ pathname: '/live', params: { mode: 'course' } }} />;
}
