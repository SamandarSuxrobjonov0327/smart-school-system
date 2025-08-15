
"use client"

import { useState } from "react"
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts"
import { enUS, ru, uz } from 'date-fns/locale';

import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Skeleton } from "../ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";

const monthlyData = [
  { month: "Yan", income: 18600000, expenses: 8000000 },
  { month: "Fev", income: 30500000, expenses: 20000000 },
  { month: "Mar", income: 23700000, expenses: 12000000 },
  { month: "Apr", income: 27800000, expenses: 29000000 },
  { month: "May", income: 18900000, expenses: 9000000 },
  { month: "Iyn", income: 23900000, expenses: 18000000 },
]

const yearlyData = [
  { year: "2022", income: 280000000, expenses: 210000000 },
  { year: "2023", income: 350000000, expenses: 280000000 },
  { year: "2024", income: 154000000, expenses: 98000000 },
]


const chartConfig = {
    income: {
        label: "Tushumlar",
        color: "hsl(var(--primary))",
    },
    expenses: {
        label: "Xarajatlar",
        color: "hsl(var(--accent))",
    },
}

export function FinancialChart() {
  const [view, setView] = useState("monthly");
  const [isLoading, setIsLoading] = useState(false); // Will be used later for dynamic data
  const { t } = useTranslation();

  const data = view === 'monthly' ? monthlyData : yearlyData;
  const dataKey = view === 'monthly' ? 'month' : 'year';

  return (
    <div className="flex flex-col gap-6">
        <ChartContainer config={chartConfig} className="min-h-[300px] w-full">
            {isLoading ? (
                <div className="flex items-center justify-center h-full">
                    <Skeleton className="h-[250px] w-full" />
                </div>
            ) : (
            <BarChart data={data} accessibilityLayer>
                <XAxis
                    dataKey={dataKey}
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                />
                <YAxis
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => `${value / 1000000}M`}
                />
                <Tooltip content={<ChartTooltipContent 
                    formatter={(value) => value.toLocaleString('uz-UZ')}
                />} cursor={{fill: 'hsl(var(--muted))'}} />
                <Bar dataKey="income" name="Tushumlar" fill="var(--color-income)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Xarajatlar" fill="var(--color-expenses)" radius={[4, 4, 0, 0]} />
            </BarChart>
            )}
        </ChartContainer>

        <RadioGroup defaultValue="monthly" onValueChange={setView} className="flex items-center justify-center gap-4">
            <div className="flex items-center space-x-2">
                <RadioGroupItem value="monthly" id="r-monthly" />
                <Label htmlFor="r-monthly">{t('chart_monthly')}</Label>
            </div>
            <div className="flex items-center space-x-2">
                <RadioGroupItem value="yearly" id="r-yearly" />
                <Label htmlFor="r-yearly">{t('chart_yearly')}</Label>
            </div>
        </RadioGroup>
    </div>
  )
}
