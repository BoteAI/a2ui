import type { FC } from "react";

export interface OpenuiSurfaceProps {
  program: string;
  isStreaming?: boolean;
  initialState?: Record<string, unknown>;
  onStateUpdate?: (state: Record<string, unknown>) => void;
  onAction?: (action: { content: string }) => void;
}

export const OpenuiSurface: FC<OpenuiSurfaceProps>;
export const openuiLibrary: object;

/** system-prompt Example 1–4 的 openui-lang 源码，供预览页回归。 */
export const exampleShoppingList: string;
export const exampleTrip: string;
export const examplePlanPicker: string;
export const exampleSteps: string;
