
"use client"

import { useState } from "react"
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"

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

  const data = {
      weekly: weeklyData,
      monthly: monthlyData,
      yearly: yearlyData,
  }[view] || weeklyData;

  const description = {
    weekly: "Attendance percentage for the current week.",
    monthly: "Attendance percentage for the last 6 months.",
    yearly: "Attendance percentage for the last 3 years.",
  }[view]

  return (
    <Card>
        <CardHeader>
            <CardTitle className="font-headline">Attendance Overview</CardTitle>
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
                    <Label htmlFor="r-weekly">Haftalik</Label>
                </div>
                <div className="flex items-center space-x-2">
                    <RadioGroupItem value="monthly" id="r-monthly" />
                    <Label htmlFor="r-monthly">Oylik</Label>
                </div>
                <div className="flex items-center space-x-2">
                    <RadioGroupItem value="yearly" id="r-yearly" />
                    <Label htmlFor="r-yearly">Yillik</Label>
                </div>
            </RadioGroup>
        </CardContent>
    </Card>
  )
}
