
"use client";

import { useState, useMemo, useEffect } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { startOfMonth, endOfMonth, format, getDay, eachDayOfInterval } from 'date-fns';
import { onAuthStateChanged, User } from 'firebase/auth';
import { useRouter } from 'next/navigation';

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { db, auth } from '@/lib/firebase';
import type { Teacher, TimetableEntry, AttendanceRecord, SalaryGrade } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useTranslation } from '@/hooks/use-translation';


type PayrollReport = {
    teacherId: string;
    teacherName: string;
    salaryGradeName: string;
    rate: number;
    totalSalary: number;
};

const years = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - i).toString());
const dayMap = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];


export default function PayrollPage() {
    const [selectedYear, setSelectedYear] = useState<string>(new Date().getFullYear().toString());
    const [selectedMonth, setSelectedMonth] = useState<string>(new Date().getMonth().toString());
    const [isLoading, setIsLoading] = useState(false);
    const [isAllowed, setIsAllowed] = useState(false);
    const [report, setReport] = useState<PayrollReport[] | null>(null);
    const { toast } = useToast();
    const { t } = useTranslation();
    const router = useRouter();

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                if (user.email !== 'samandarsuhrobjonov@gmail.com') {
                    router.push('/teacher/dashboard');
                    return;
                }
                setIsAllowed(true);
            } else {
                router.push('/login');
                setIsAllowed(false);
            }
        });
        return () => unsubscribe();
    }, [router]);

    const months = useMemo(() => Array.from({ length: 12 }, (_, i) => {
        const date = new Date(0, i);
        // A bit of a hack to get month names based on locale, but `Intl` is the standard way.
        const monthName = date.toLocaleString(t('locale_code') as any, { month: 'long' });
        return { value: (i).toString(), label: monthName.charAt(0).toUpperCase() + monthName.slice(1) };
    }), [t]);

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

    const reportTitle = t('payroll_for_month_year')
        .replace('{month}', months.find(m => m.value === selectedMonth)?.label || '')
        .replace('{year}', selectedYear);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={t('payroll_title')} />
            <Card>
                <CardHeader>
                    <CardTitle>{t('generate_report_title')}</CardTitle>
                    <CardDescription>
                       {t('generate_report_description')}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col md:flex-row gap-4 md:items-end">
                        <div className="grid gap-2 w-full md:w-auto">
                            <label className="text-sm font-medium">{t('label_year')}</label>
                            <Select value={selectedYear} onValueChange={setSelectedYear}>
                                <SelectTrigger className="w-full md:w-[180px]">
                                    <SelectValue placeholder={t('select_year_placeholder')} />
                                </SelectTrigger>
                                <SelectContent>
                                    {years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2 w-full md:w-auto">
                            <label className="text-sm font-medium">{t('label_month')}</label>
                            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                                <SelectTrigger className="w-full md:w-[180px]">
                                    <SelectValue placeholder={t('select_month_placeholder')} />
                                </SelectTrigger>
                                <SelectContent>
                                    {months.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <Button onClick={generateReport} disabled={isLoading || !isAllowed} className="w-full md:w-auto">
                            {isLoading ? t('generating_button') : t('generate_report_button')}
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
                       <Skeleton className="h-48 w-full" />
                    </CardContent>
                </Card>
            )}

            {report && (
                 <Card>
                    <CardHeader>
                        <CardTitle>{reportTitle}</CardTitle>
                        <CardDescription>
                            {t('payroll_report_description')}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ScrollArea className="w-full whitespace-nowrap">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t('table_header_teacher')}</TableHead>
                                        <TableHead>{t('table_header_salary_grade')}</TableHead>
                                        <TableHead className="text-right">{t('table_header_rate')}</TableHead>
                                        <TableHead className="text-right">{t('table_header_total_salary')}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {report.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={4} className="text-center h-24">
                                                {t('no_data_found')}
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
                        </ScrollArea>
                    </CardContent>
                    <CardFooter className="flex justify-end font-bold text-lg border-t pt-4">
                        <div className="flex items-center gap-4">
                            <span>{t('total_payroll')}</span>
                            <span>{totalPayroll.toLocaleString('uz-UZ')} so'm</span>
                        </div>
                    </CardFooter>
                </Card>
            )}
        </div>
    );
}
