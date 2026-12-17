import { createContext, useContext } from "react";

/** True when rendering under an OpenUI Svg root (shapes must not use HTML divs). */
export const SvgParentContext = createContext(false);

export function useInsideSvg(): boolean {
  return useContext(SvgParentContext);
}
