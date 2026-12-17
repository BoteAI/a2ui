import type { FC } from "react";

export interface OpenuiSurfaceProps {
  program: string;
  isStreaming?: boolean;
  initialState?: Record<string, unknown>;
  onStateUpdate?: (state: Record<string, unknown>) => void;
  onAction?: (action: { content: string }) => void;
}

export type OpenuiImageSearchFn = (query: string) => Promise<string[]>;

export type OpenuiImageSearchConfig = {
  search?: OpenuiImageSearchFn | null;
};

export const OpenuiSurface: FC<OpenuiSurfaceProps>;
export const openuiLibrary: object;
export function configureOpenuiImageSearch(config: OpenuiImageSearchConfig): void;

/** system-prompt Example 1–4 的 openui-lang 源码，供预览页回归。 */
export const exampleShoppingList: string;
export const exampleTrip: string;
export const examplePlanPicker: string;
export const exampleSteps: string;
