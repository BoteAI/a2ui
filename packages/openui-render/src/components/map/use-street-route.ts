import type { LatLng } from "./map-utils";

/**
 * 博特不接入 demo 的 /api/street-route。
 * 标记仍按模型给出的坐标渲染；没有外部路线几何时返回空。
 */
export function useStreetRoute(routingKey: string, enabled: boolean): LatLng[] | null | undefined {
  if (!enabled || !routingKey.includes(";")) {
    return undefined;
  }
  return null;
}
