
"use client"

import { useState, useEffect, useCallback }from "react"
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts"
import { collection, getDocs, query, where, Timestamp } from "firebase/firestore";
import { format, subDays, startOfDay, startOfMonth, subMonths, endOfMonth, startOfYear, subYears, endOfYear, getMonth, getYear } from 'date-fns';
import { enUS, ru, uz } from 'date-fns/locale';

import { db } from "@/lib/firebase";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Skeleton } from "../ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";

type ChartData = {
  name: string;
  present: number;
  absent: number;
}

const locales: Record<string, Locale> = {
    "en": enUS,
    "ru": ru,
    "uz": uz
}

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
  const [data, setData] = useState<ChartData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { t, locale } = useTranslation();

  const calculateAttendancePercentage = (records: any[], totalStudents: number): { present: number; absent: number } => {
    if (totalStudents === 0) return { present: 0, absent: 100 };
    
    const presentStudents = new Set<string>();
    
    records.forEach(doc => {
      const studentRecords = doc.records;
      if (!studentRecords) return;

      Object.keys(studentRecords).forEach(studentId => {
        const firstPeriodStatus = studentRecords[studentId]?.[0];
        if (firstPeriodStatus === 'present' || firstPeriodStatus === 'late') {
          presentStudents.add(studentId);
        }
      });
    });

    const presentPercentage = Math.round((presentStudents.size / totalStudents) * 100);
    return {
      present: presentPercentage,
      absent: 100 - presentPercentage,
    };
  };

  const fetchChartData = useCallback(async (period: 'weekly' | 'monthly' | 'yearly') => {
    setIsLoading(true);
    try {
        const studentsSnapshot = await getDocs(collection(db, "students"));
        const totalStudents = studentsSnapshot.size;
        
        if (totalStudents === 0) {
            setData([]);
            return;
        }

        let newChartData: ChartData[] = [];
        const currentLocale = locales[locale] || enUS;

        if (period === 'weekly') {
            const today = startOfDay(new Date());
            const promises = [];
            for (let i = 6; i >= 0; i--) {
                const day = subDays(today, i);
                const dayString = format(day, 'yyyy-MM-dd');
                const q = query(collection(db, "attendance"), where("date", "==", dayString));
                promises.push(getDocs(q));
            }
            const results = await Promise.all(promises);
            newChartData = results.map((snapshot, index) => {
                 const day = subDays(today, 6 - index);
                 const records = snapshot.docs.map(doc => doc.data());
                 const percentages = calculateAttendancePercentage(records, totalStudents);
                 return {
                     name: format(day, 'EEE', { locale: currentLocale }),
                     ...percentages,
                 };
            });
        } else if (period === 'monthly') {
            const today = new Date();
            const promises = [];
            for (let i = 5; i >= 0; i--) {
                const monthDate = subMonths(today, i);
                const start = startOfMonth(monthDate);
                const end = endOfMonth(monthDate);
                const q = query(collection(db, "attendance"), where("date", ">=", format(start, 'yyyy-MM-dd')), where("date", "<=", format(end, 'yyyy-MM-dd')));
                promises.push(getDocs(q));
            }
             const results = await Promise.all(promises);
             newChartData = results.map((snapshot, index) => {
                 const monthDate = subMonths(today, 5 - index);
                 const records = snapshot.docs.map(doc => doc.data());
                 const percentages = calculateAttendancePercentage(records, totalStudents);
                 return {
                     name: format(monthDate, 'MMM', { locale: currentLocale }),
                     ...percentages,
                 };
             });
        } else if (period === 'yearly') {
             const today = new Date();
             const promises = [];
             for (let i = 2; i >= 0; i--) {
                const yearDate = subYears(today, i);
                const start = startOfYear(yearDate);
                const end = endOfYear(yearDate);
                 const q = query(collection(db, "attendance"), where("date", ">=", format(start, 'yyyy-MM-dd')), where("date", "<=", format(end, 'yyyy-MM-dd')));
                promises.push(getDocs(q));
            }
             const results = await Promise.all(promises);
             newChartData = results.map((snapshot, index) => {
                 const yearDate = subYears(today, 2 - index);
                 const records = snapshot.docs.map(doc => doc.data());
                 const percentages = calculateAttendancePercentage(records, totalStudents);
                 return {
                     name: getYear(yearDate).toString(),
                     ...percentages,
                 };
             });
        }

        setData(newChartData);
    } catch (error) {
        console.error("Error fetching chart data:", error);
    } finally {
        setIsLoading(false);
    }
  }, [locale]);


  useEffect(() => {
      fetchChartData(view as any);
  }, [view, fetchChartData]);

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
               {isLoading ? (
                    <div className="flex items-center justify-center h-full">
                        <Skeleton className="h-[250px] w-full" />
                    </div>
                ) : (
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
                    <Bar dataKey="present" name={t('status_present')} fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="absent" name={t('status_absent')} fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                </BarChart>
                )}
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
