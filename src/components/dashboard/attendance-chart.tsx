"use client"

import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart"

const data = [
  { name: "Mon", present: 95, absent: 5 },
  { name: "Tue", present: 98, absent: 2 },
  { name: "Wed", present: 92, absent: 8 },
  { name: "Thu", present: 97, absent: 3 },
  { name: "Fri", present: 90, absent: 10 },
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
  return (
    <Card>
        <CardHeader>
            <CardTitle className="font-headline">Weekly Attendance</CardTitle>
            <CardDescription>Attendance percentage for the current week.</CardDescription>
        </CardHeader>
        <CardContent>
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
        </CardContent>
    </Card>
  )
}
