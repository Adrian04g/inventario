import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const currency = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 2,
});
const compactCurrency = new Intl.NumberFormat('es-CO', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

function monthLabel(value) {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CO', { month: 'short' })
    .format(new Date(year, month - 1, 1))
    .replace('.', '');
}

function PurchaseTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label ? monthLabel(label) : ''}</strong>
      <span>{currency.format(Number(payload[0].value) || 0)}</span>
    </div>
  );
}

export default function PurchaseTrendChart({ data }) {
  const chartData = data.map((item) => ({ ...item, total: Number(item.total) }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="#edf0f5" strokeDasharray="4 4" vertical={false} />
        <XAxis
          dataKey="month"
          tickFormatter={monthLabel}
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#8792a4', fontSize: 11 }}
          dy={8}
        />
        <YAxis
          tickFormatter={(value) => compactCurrency.format(value)}
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#8792a4', fontSize: 10 }}
          width={58}
        />
        <Tooltip content={<PurchaseTooltip />} cursor={{ fill: '#f4f7fc' }} />
        <Bar dataKey="total" fill="#4775dc" radius={[5, 5, 0, 0]} maxBarSize={34} />
      </BarChart>
    </ResponsiveContainer>
  );
}
