import { useDebugValue, useEffect, useLayoutEffect, useState } from "react";

const objectIs = Object.is;

interface SnapshotInst<T> {
  value: T;
  getSnapshot: () => T;
}

function checkIfSnapshotChanged<T>(inst: SnapshotInst<T>): boolean {
  try {
    return !objectIs(inst.value, inst.getSnapshot());
  } catch {
    return true;
  }
}

/** React 17 没有 useSyncExternalStore。订阅解析结果时走这份垫片。 */
export function useSyncExternalStore<T>(
  subscribe: (onStoreChange: () => void) => () => void,
  getSnapshot: () => T,
): T {
  const value = getSnapshot();
  const [{ inst }, forceUpdate] = useState({ inst: { value, getSnapshot } });
  useLayoutEffect(() => {
    inst.value = value;
    inst.getSnapshot = getSnapshot;
    if (checkIfSnapshotChanged(inst)) {
      forceUpdate({ inst });
    }
  }, [subscribe, value, getSnapshot]);
  useEffect(() => {
    if (checkIfSnapshotChanged(inst)) {
      forceUpdate({ inst });
    }
    return subscribe(() => {
      if (checkIfSnapshotChanged(inst)) {
        forceUpdate({ inst });
      }
    });
  }, [subscribe]);
  useDebugValue(value);
  return value;
}
