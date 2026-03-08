import { Complaint } from '@/types/complaint';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

interface CategoryBreakdownChartProps {
  complaints: Complaint[];
}

const COLORS = [
  'hsl(200, 75%, 55%)',
  'hsl(145, 55%, 42%)',
  'hsl(45, 90%, 50%)',
  'hsl(0, 65%, 50%)',
  'hsl(270, 50%, 55%)',
  'hsl(30, 80%, 55%)',
  'hsl(180, 60%, 45%)',
  'hsl(330, 60%, 50%)',
];

const formatCategory = (category: string) =>
  category.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

export const CategoryBreakdownChart = ({ complaints }: CategoryBreakdownChartProps) => {
  const categoryMap: Record<string, number> = {};
  complaints.forEach(c => {
    categoryMap[c.category] = (categoryMap[c.category] || 0) + 1;
  });

  const data = Object.entries(categoryMap)
    .map(([name, value]) => ({ name: formatCategory(name), value }))
    .sort((a, b) => b.value - a.value);

  if (data.length === 0) {
    return (
      <div className="card-elevated p-6 text-center">
        <p className="text-sm text-muted-foreground">No data for category breakdown</p>
      </div>
    );
  }

  return (
    <div className="card-elevated p-6">
      <h3 className="mb-4 font-serif text-lg font-semibold">Complaints by Category</h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={100}
            paddingAngle={3}
            dataKey="value"
            label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
            labelLine={false}
          >
            {data.map((_, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: number) => [value, 'Complaints']}
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid hsl(var(--border))',
              background: 'hsl(var(--card))',
              color: 'hsl(var(--card-foreground))',
            }}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
