import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { compact } from "@/lib/finance/format";
import { useFinance } from "@/store/finance";
import { CHART_COLORS, ChartTip } from "./ui";

const axis = { fontSize: 12, fill: "var(--muted-foreground)" };

export function IncomeExpenseBar({ data }: { data: { label: string; income: number; expenses: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <BarChart data={data} barGap={6} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} />
          <YAxis tickLine={false} axisLine={false} tick={axis} tickFormatter={compact} />
          <Tooltip content={<ChartTip />} cursor={{ fill: "var(--muted)", opacity: 0.5 }} />
          <Bar dataKey="income" name="Income" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={28} />
          <Bar dataKey="expenses" name="Expenses" fill="var(--chart-2)" radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({
  data,
  centerLabel,
  centerValue,
}: {
  data: { name: string; value: number }[];
  centerLabel: string;
  centerValue: string;
}) {
  const { money } = useFinance();
  const total = data.reduce((a, b) => a + b.value, 0);
  return (
    <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[minmax(0,180px)_minmax(0,1fr)]">
      <div className="relative mx-auto h-44 w-44">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={58}
              outerRadius={82}
              paddingAngle={2}
              stroke="none"
            >
              {data.map((_, i) => (
                <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length] ?? "var(--chart-1)"} />
              ))}
            </Pie>
            <Tooltip content={<ChartTip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[11px] text-muted-foreground">{centerLabel}</p>
            <p className="figure text-base">{centerValue}</p>
          </div>
        </div>
      </div>
      <ul className="min-w-0 space-y-2 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
            <span
              className="size-2.5 rounded-full"
              style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}
            />
            <span className="truncate text-muted-foreground">{d.name}</span>
            <span className="tabular-nums">
              {money(d.value)}
              <span className="ml-1.5 text-xs text-muted-foreground">
                {total > 0 ? Math.round((d.value / total) * 100) : 0}%
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TrendLine({
  data,
  dataKey,
  name,
  color = "var(--chart-1)",
}: {
  data: Record<string, string | number>[];
  dataKey: string;
  name: string;
  color?: string;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} />
          <YAxis tickLine={false} axisLine={false} tick={axis} tickFormatter={compact} />
          <Tooltip content={<ChartTip />} />
          <Line
            type="monotone"
            dataKey={dataKey}
            name={name}
            stroke={color}
            strokeWidth={2.5}
            dot={{ r: 3, fill: color, strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
