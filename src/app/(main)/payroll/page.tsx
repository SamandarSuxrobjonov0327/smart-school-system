
"use client";

import { useState, useMemo } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { startOfMonth, endOfMonth, format, getDay, eachDayOfInterval } from 'date-fns';

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import type { Teacher, TimetableEntry, AttendanceRecord, SalaryGrade } from '@/lib/types';
import { Badge } from '@/components/ui/badge';


type PayrollReport = {
    teacherId: string;
    teacherName: string;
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

            const [teachersSnap, timetableSnap, attendanceSnap, salaryGradesSnap] = await Promise.all([
                getDocs(collection(db, "teachers")),
                getDocs(collection(db, "timetables")),
                getDocs(query(
                    collection(db, "attendance"), 
                    where("date", ">=", startDateString),
                    where("date", "<=", endDateString)
                )),
                getDocs(collection(db, "salaryGrades"))
            ]);

            const teachers = teachersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
            const timetable = timetableSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as TimetableEntry));
            const salaryGrades = salaryGradesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));
            
            const attendanceByDate: Record<string, AttendanceRecord[]> = {};
            attendanceSnap.docs.forEach(doc => {
                const data = doc.data() as AttendanceRecord;
                if (!attendanceByDate[data.date]) {
                    attendanceByDate[data.date] = [];
                }
                attendanceByDate[data.date].push(data);
            });

            const salaryByTeacher: Record<string, number> = {};
            const monthDays = eachDayOfInterval({ start: startDate, end: endDate });

            for (const day of monthDays) {
                const dayName = dayMap[getDay(day)];
                const dateString = format(day, 'yyyy-MM-dd');
                const dayAttendanceRecords = attendanceByDate[dateString];
                
                if (!dayAttendanceRecords || dayAttendanceRecords.length === 0) continue;

                for (const attendanceRecord of dayAttendanceRecords) {
                    const classId = attendanceRecord.classId;
                    const classTimetable = timetable.filter(t => t.classId === classId && t.day === dayName);

                    if (classTimetable.length === 0) continue;

                    const studentIds = Object.keys(attendanceRecord.records);
                    if (studentIds.length === 0) continue;
                    
                    const maxPeriods = Math.max(0, ...Object.values(attendanceRecord.records).map(r => r ? r.length : 0));

                    for (let periodIndex = 0; periodIndex < maxPeriods; periodIndex++) {
                        const lesson = classTimetable.find(l => l.period === periodIndex + 1);
                        if (!lesson) continue;

                        let presentStudentCount = 0;
                        for (const studentId of studentIds) {
                            const status = attendanceRecord.records[studentId]?.[periodIndex];
                            if (status === 'present' || status === 'late') {
                                presentStudentCount++;
                            }
                        }

                        if (presentStudentCount > 0) {
                            const teacher = teachers.find(t => t.id === lesson.teacherId);
                            if (teacher) {
                                const salaryGrade = salaryGrades.find(sg => sg.id === teacher.salaryGradeId);
                                const rate = salaryGrade?.rate || 0;
                                const lessonSalary = presentStudentCount * rate;
                                salaryByTeacher[teacher.id] = (salaryByTeacher[teacher.id] || 0) + lessonSalary;
                            }
                        }
                    }
                }
            }
            
            const payrollData = teachers.map(teacher => {
                const salaryGrade = salaryGrades.find(sg => sg.id === teacher.salaryGradeId);
                const totalSalary = salaryByTeacher[teacher.id] || 0;
                return {
                    teacherId: teacher.id,
                    teacherName: `${teacher.firstName} ${teacher.lastName}`,
                    salaryGradeName: salaryGrade?.name || 'N/A',
                    rate: salaryGrade?.rate || 0,
                    totalSalary: totalSalary,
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
                       Select a month and year to generate a payroll report based on taught lessons and student attendance.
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
                                    {Array.from({length: 4}).map((_, i) => <TableHead key={i}><Skeleton className="h-5 w-24"/></TableHead>)}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                 {Array.from({length: 5}).map((_, i) => (
                                     <TableRow key={i}>
                                         {Array.from({length: 4}).map((_, j) => <TableCell key={j}><Skeleton className="h-6 w-full"/></TableCell>)}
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
                            This report shows the calculated salary for each teacher based on lessons taught and actual student attendance.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Teacher</TableHead>
                                    <TableHead>Salary Grade</TableHead>
                                    <TableHead className="text-right">Rate (per student)</TableHead>
                                    <TableHead className="text-right">Total Salary</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {report.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="text-center h-24">
                                            No data found for the selected period. Make sure attendance has been recorded.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    report.map(item => (
                                        <TableRow key={item.teacherId}>
                                            <TableCell className="font-medium">{item.teacherName}</TableCell>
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
