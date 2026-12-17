export {
  Children,
  Component,
  Fragment,
  cloneElement,
  createContext,
  createElement,
  createRef,
  forwardRef,
  isValidElement,
  memo,
  useCallback,
  useContext,
  useDebugValue,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";

export { useSyncExternalStore } from "./useSyncExternalStore";

import { useLayoutEffect, useState } from "react";

/** RendererRoot 只在这里注入一次样式，垫成 useLayoutEffect。 */
export function useInsertionEffect(effect: () => void | (() => void), deps?: readonly unknown[]) {
  return useLayoutEffect(effect, deps);
}

let nextId = 0;

/** 本方案不使用 WithPreviewRenderer，仍垫上，避免产物向 React 17 要 useId。 */
export function useId(): string {
  const [id] = useState(() => {
    nextId += 1;
    return `:openui${nextId}:`;
  });
  return id;
}
