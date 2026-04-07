import React from 'react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

type DataItem = { name: string; value: number };

type Props = {
  data: DataItem[];
  colors?: string[];
  height?: number;
  valueFormatter?: (val: number) => string;
  innerRadius?: number | string;
  showPercentageLegend?: boolean;
};

const DEFAULT_COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16'];

const RADIAN = Math.PI / 180;

const renderCustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
  if (percent < 0.05) return null;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={600}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

export const DonutChartComponent: React.FC<Props> = ({
  data,
  colors = DEFAULT_COLORS,
  height = 280,
  valueFormatter,
  innerRadius = '55%',
  showPercentageLegend = false,
}) => {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const validData = data.filter(d => d.value > 0);

  if (validData.length === 0) {
    return (
      <div style={{ height }} className="flex items-center justify-center text-slate-400 text-xs">
        No data available
      </div>
    );
  }

  return (
    <div style={{ width: '100%' }}>
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={validData}
              cx="50%"
              cy="50%"
              innerRadius={innerRadius}
              outerRadius="78%"
              paddingAngle={2}
              dataKey="value"
              labelLine={false}
              label={renderCustomLabel}
            >
              {validData.map((_, index) => (
                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                borderRadius: '10px',
                border: 'none',
                boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.15)',
                padding: '8px 12px',
                fontSize: '12px',
              }}
              formatter={(value: any, name: any) => [
                valueFormatter ? valueFormatter(value) : value,
                name,
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Custom Legend */}
      <div className="mt-1 space-y-1.5 px-1">
        {validData.map((item, index) => {
          const pct = total > 0 ? ((item.value / total) * 100).toFixed(0) : '0';
          return (
            <div key={item.name} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: colors[index % colors.length] }}
                />
                <span className="text-[11px] text-slate-600 truncate">{item.name}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-semibold text-slate-500">{pct}%</span>
                {showPercentageLegend && valueFormatter && (
                  <span className="text-[10px] text-slate-400">{valueFormatter(item.value)}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
