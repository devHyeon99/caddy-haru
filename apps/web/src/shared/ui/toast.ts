import { useSyncExternalStore } from 'react';

/**
 * 성공 알림 토스트 — ui-design §1.2 "화면 하단 토스트 3초", ADR-0009 "토스트는 구현하면서 정한다"
 * 저장 성공 뒤 화면을 옮겨도 보여야 하므로 화면 밖(모듈)에 한 개만 둔다. 새 토스트는 이전 것을 바꾼다.
 */
export const TOAST_DURATION_MS = 3_000;
/** 버튼이 있는 토스트는 누를 시간을 더 준다 — [같은 날 하나 더] (ui-design §4.5) */
export const TOAST_WITH_ACTION_DURATION_MS = 5_000;

/** 토스트 안의 이동 버튼 (44px). 누르면 `to`로 이동하고 토스트를 닫는다 */
export interface ToastAction {
  label: string;
  to: string;
}

export interface ToastState {
  id: number;
  message: string;
  action?: ToastAction;
}

let current: ToastState | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function showToast(message: string, action?: ToastAction) {
  clearTimeout(timer);
  current = { id: nextId++, message, ...(action ? { action } : {}) };
  emit();
  timer = setTimeout(
    () => {
      current = null;
      emit();
    },
    action ? TOAST_WITH_ACTION_DURATION_MS : TOAST_DURATION_MS,
  );
}

export function dismissToast() {
  clearTimeout(timer);
  current = null;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useToast(): ToastState | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
