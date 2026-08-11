import React, { useMemo, useRef, useState, useEffect } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

export const PIECHART_PREFIX = 'preset-pie-chart';

/** 设计基准：默认外径 80、内径 40；窄容器时按短边等比缩小，避免截断 */
const DESIGN_OUTER_RADIUS = 80;
const DESIGN_INNER_RADIUS = 40;
const CHART_HEIGHT = 200;
const RADIUS_PADDING = 8;

export interface PieDataItem {
  label?: string;
  value?: number;
  color?: string;
}

export type PresetPieChartWidgetProps = {
  data?: PieDataItem[];
  innerRadius?: number;
  showLegend?: boolean;
  className?: string;
};

const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#6366f1'];

/** 监听图表容器尺寸变化，供半径自适应计算使用 */
function useContainerSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: CHART_HEIGHT });

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize({
        width: Math.max(0, Math.floor(width)),
        height: Math.max(0, Math.floor(height)),
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return { ref, size };
}

export function PresetPieChartWidget({ data = [], innerRadius = DESIGN_INNER_RADIUS, showLegend = false, className }: PresetPieChartWidgetProps) {
  const chartData = useMemo(() => data.map(item => ({ name: item.label || 'Unknown', value: Number(item.value) || 0, color: item.color })), [data]);
  const { ref, size } = useContainerSize<HTMLDivElement>();

  /** 从固定尺寸饼图，改成随容器宽度自适应的响应式饼图 */
  // 按容器短边计算 outer/inner，窄容器时等比缩小，避免固定半径导致截断
  const radii = useMemo(() => {
    // 取宽高中的短边作为可用直径上限；尺寸未就绪时回退到设计基准
    const shortSide = Math.min(size.width || DESIGN_OUTER_RADIUS * 2, size.height || CHART_HEIGHT);
    // 半径 = 短边/2 - padding，且不低于 12
    const maxOuter = Math.max(Math.floor(shortSide / 2) - RADIUS_PADDING, 12);
    // 不超过设计外径 80
    const outer = Math.min(DESIGN_OUTER_RADIUS, maxOuter);
    const designInner = Math.max(0, Number(innerRadius) || 0);
    // 内径随外径等比缩放，保持甜甜圈比例；为 0 则实心饼图；并保证内径小于外径
    const inner =
      designInner > 0
        ? Math.min(Math.round((designInner / DESIGN_OUTER_RADIUS) * outer), Math.max(outer - 4, 0))
        : 0;
    return { outer, inner };
  }, [size.width, size.height, innerRadius]);

  if (chartData.length === 0) return null;

  return (
    <div ref={ref} className={className} style={{ width: '100%', height: CHART_HEIGHT }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={radii.inner}
            outerRadius={radii.outer}
            paddingAngle={2}
          >
            {chartData.map((entry, i) => (
              <Cell key={i} fill={entry.color ?? COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
          {showLegend && <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 11 }} />}
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
