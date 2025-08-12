
"use client";

import { useState, useMemo } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { startOfMonth, endOfMonth, format, getDay } from 'date-fns';

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { mockSalaryGrades } from '@/lib/mock-data';
import type { Teacher, TimetableEntry, AttendanceRecord } from '@/lib/types';
import { Badge } from '@/components/ui/badge';


type PayrollReport = {
    teacherId: string;
    teacherName: string;
    lessonsTaught: number;
    salaryGradeName: string;
    rate: number;
    totalSalary: number;
};

const years = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - i).toString());
const months = Array.from({ length: 12 }, (_, i) => ({ value: (i).toString(), label: new Date(0, i).toLocaleString('default', { month: 'long' }) }));
const dayMap = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];


export default function PayrollPage() {
    const [selectedYear, setSelectedYear] = useState<string>(new Date().getFullYear().toString());
    const [selectedMonth, setSelectedMonth] = useState<string>(new Date().getMonth().toString());
    const [isLoading, setIsLoading] = useState(false);
    const [report, setReport] = useState<PayrollReport[] | null>(null);
    const { toast } = useToast();

    const generateReport = async () => {
        setIsLoading(true);
        setReport(null);
        
        try {
            const startDate = startOfMonth(new Date(parseInt(selectedYear), parseInt(selectedMonth)));
            const endDate = endOfMonth(startDate);
            const startDateString = format(startDate, 'yyyy-MM-dd');
            const endDateString = format(endDate, 'yyyy-MM-dd');

            const [teachersSnap, timetableSnap, attendanceSnap] = await Promise.all([
                getDocs(collection(db, "teachers")),
                getDocs(collection(db, "timetables")),
                getDocs(query(
                    collection(db, "attendance"), 
                    where("date", ">=", startDateString),
                    where("date", "<=", endDateString)
                )),
            ]);

            const teachers = teachersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
            const timetable = timetableSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as TimetableEntry));
            const attendanceRecords = attendanceSnap.docs.map(doc => doc.data() as AttendanceRecord);
            
            const timetableByClassId: Record<string, TimetableEntry[]> = {};
            for (const entry of timetable) {
                if (!timetableByClassId[entry.classId]) {
                    timetableByClassId[entry.classId] = [];
                }
                timetableByClassId[entry.classId].push(entry);
            }

            const lessonsTaughtByTeacher: Record<string, number> = {};

            // Iterate through each attendance record for the month
            for (const record of attendanceRecords) {
                const day = new Date(record.date + 'T12:00:00'); // Use midday to avoid timezone issues
                const dayName = dayMap[getDay(day)];
                const classTimetable = timetableByClassId[record.classId] || [];
                if (classTimetable.length === 0) continue;

                const lessonsForDay = classTimetable.filter(entry => entry.day === dayName);
                if (lessonsForDay.length === 0) continue;

                const studentIds = Object.keys(record.records);
                if (studentIds.length === 0) continue;
                
                const maxPeriods = Math.max(...Object.values(record.records).map(r => r.length));

                for (let periodIndex = 0; periodIndex < maxPeriods; periodIndex++) { // 8 periods max
                    let lessonWasTaught = false;
                    for (const studentId of studentIds) {
                        const status = record.records[studentId]?.[periodIndex];
                        if (status === 'present' || status === 'late') {
                            lessonWasTaught = true;
                            break;
                        }
                    }

                    if (lessonWasTaught) {
                        const lesson = lessonsForDay.find(l => l.period === periodIndex + 1);
                        if (lesson) {
                            lessonsTaughtByTeacher[lesson.teacherId] = (lessonsTaughtByTeacher[lesson.teacherId] || 0) + 1;
                        }
                    }
                }
            }
            
            const payrollData = teachers.map(teacher => {
                const salaryGrade = mockSalaryGrades.find(sg => sg.id === teacher.salaryGradeId);
                const lessonsTaught = lessonsTaughtByTeacher[teacher.id] || 0;
                const rate = salaryGrade?.rate || 0;

                return {
                    teacherId: teacher.id,
                    teacherName: `${teacher.firstName} ${teacher.lastName}`,
                    lessonsTaught,
                    salaryGradeName: salaryGrade?.name || 'N/A',
                    rate,
                    totalSalary: lessonsTaught * rate,
                };
            }).sort((a, b) => b.totalSalary - a.totalSalary);

            setReport(payrollData);
            
            if (attendanceSnap.empty) {
                 toast({
                    variant: "default",
                    title: "Hisobot bo'sh",
                    description: "Tanlangan davr uchun davomat yozuvlari topilmadi. Hisob-kitob qilib bo'lmadi.",
                });
            }

        } catch (error) {
            console.error("Error generating payroll report: ", error);
            toast({
                variant: "destructive",
                title: "Error!",
                description: "Failed to generate payroll report.",
            });
        } finally {
            setIsLoading(false);
        }
    };
    
    const totalPayroll = useMemo(() => {
        if (!report) return 0;
        return report.reduce((sum, item) => sum + item.totalSalary, 0);
    }, [report]);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title="Payroll" />
            <Card>
                <CardHeader>
                    <CardTitle>Generate Payroll Report</CardTitle>
                    <CardDescription>
                       Select a month and year to generate a payroll report based on taught lessons (attendance records).
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col md:flex-row gap-4 items-end">
                        <div className="grid gap-2 w-full md:w-auto">
                            <label className="text-sm font-medium">Year</label>
                            <Select value={selectedYear} onValueChange={setSelectedYear}>
                                <SelectTrigger className="w-full md:w-[180px]">
                                    <SelectValue placeholder="Select Year" />
                                </SelectTrigger>
                                <SelectContent>
                                    {years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2 w-full md:w-auto">
                            <label className="text-sm font-medium">Month</label>
                            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                                <SelectTrigger className="w-full md:w-[180px]">
                                    <SelectValue placeholder="Select Month" />
                                </SelectTrigger>
                                <SelectContent>
                                    {months.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <Button onClick={generateReport} disabled={isLoading}>
                            {isLoading ? "Generating..." : "Generate Report"}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {isLoading && (
                 <Card>
                    <CardHeader>
                        <Skeleton className="h-6 w-48"/>
                        <Skeleton className="h-4 w-64 mt-2"/>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    {Array.from({length: 5}).map((_, i) => <TableHead key={i}><Skeleton className="h-5 w-24"/></TableHead>)}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                 {Array.from({length: 5}).map((_, i) => (
                                     <TableRow key={i}>
                                         {Array.from({length: 5}).map((_, j) => <TableCell key={j}><Skeleton className="h-6 w-full"/></TableCell>)}
                                     </TableRow>
                                 ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            )}

            {report && (
                 <Card>
                    <CardHeader>
                        <CardTitle>Payroll for {months.find(m => m.value === selectedMonth)?.label} {selectedYear}</CardTitle>
                        <CardDescription>
                            This report shows the calculated salary for each teacher based on actual lessons taught in the selected period.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Teacher</TableHead>
                                    <TableHead className="text-center">Taught Lessons</TableHead>
                                    <TableHead>Salary Grade</TableHead>
                                    <TableHead className="text-right">Rate (per lesson)</TableHead>
                                    <TableHead className="text-right">Total Salary</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {report.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center h-24">
                                            No data found for the selected period. Make sure attendance has been recorded.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    report.map(item => (
                                        <TableRow key={item.teacherId}>
                                            <TableCell className="font-medium">{item.teacherName}</TableCell>
                                            <TableCell className="text-center">{item.lessonsTaught}</TableCell>
                                            <TableCell>
                                                <Badge variant="secondary">{item.salaryGradeName}</Badge>
                                            </TableCell>
                                            <TableCell className="text-right">{item.rate.toLocaleString('uz-UZ')} so'm</TableCell>
                                            <TableCell className="text-right font-bold">{item.totalSalary.toLocaleString('uz-UZ')} so'm</TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                    <CardFooter className="flex justify-end font-bold text-lg border-t pt-4">
                        <div className="flex items-center gap-4">
                            <span>Total Payroll:</span>
                            <span>{totalPayroll.toLocaleString('uz-UZ')} so'm</span>
                        </div>
                    </CardFooter>
                </Card>
            )}
        </div>
    );
}
