
"use client"

import { useState } from "react"
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { useTranslation } from "@/hooks/use-translation"

const weeklyData = [
  { name: "Mon", present: 95, absent: 5 },
  { name: "Tue", present: 98, absent: 2 },
  { name: "Wed", present: 92, absent: 8 },
  { name: "Thu", present: 97, absent: 3 },
  { name: "Fri", present: 90, absent: 10 },
]

const monthlyData = [
    { name: "Jan", present: 90, absent: 10 },
    { name: "Feb", present: 92, absent: 8 },
    { name: "Mar", present: 88, absent: 12 },
    { name: "Apr", present: 93, absent: 7 },
    { name: "May", present: 91, absent: 9 },
    { name: "Jun", present: 95, absent: 5 },
]

const yearlyData = [
    { name: "2022", present: 85, absent: 15 },
    { name: "2023", present: 89, absent: 11 },
    { name: "2024", present: 91, absent: 9 },
]


const chartConfig = {
    present: {
        label: "Present",
        color: "hsl(var(--primary))",
    },
    absent: {
        label: "Absent",
        color: "hsl(var(--accent))",
    },
}

export function AttendanceChart() {
  const [view, setView] = useState("weekly");
  const { t } = useTranslation();

  const data = {
      weekly: weeklyData,
      monthly: monthlyData,
      yearly: yearlyData,
  }[view] || weeklyData;

  const description = {
    weekly: t('attendance_overview_weekly'),
    monthly: t('attendance_overview_monthly'),
    yearly: t('attendance_overview_yearly'),
  }[view]

  return (
    <Card>
        <CardHeader>
            <CardTitle className="font-headline">{t('attendance_overview_title')}</CardTitle>
            <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
            <ChartContainer config={chartConfig} className="min-h-[300px] w-full">
                <BarChart data={data} accessibilityLayer>
                    <XAxis
                        dataKey="name"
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
                        tickFormatter={(value) => `${value}%`}
                    />
                    <Tooltip content={<ChartTooltipContent />} cursor={{fill: 'hsl(var(--muted))'}} />
                    <Bar dataKey="present" name="Present" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="absent" name="Absent" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                </BarChart>
            </ChartContainer>

            <RadioGroup defaultValue="weekly" onValueChange={setView} className="flex items-center justify-center gap-4">
                <div className="flex items-center space-x-2">
                    <RadioGroupItem value="weekly" id="r-weekly" />
                    <Label htmlFor="r-weekly">{t('chart_weekly')}</Label>
                </div>
                <div className="flex items-center space-x-2">
                    <RadioGroupItem value="monthly" id="r-monthly" />
                    <Label htmlFor="r-monthly">{t('chart_monthly')}</Label>
                </div>
                <div className="flex items-center space-x-2">
                    <RadioGroupItem value="yearly" id="r-yearly" />
                    <Label htmlFor="r-yearly">{t('chart_yearly')}</Label>
                </div>
            </RadioGroup>
        </CardContent>
    </Card>
  )
}
