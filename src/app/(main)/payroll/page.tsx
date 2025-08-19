
"use client";

import { useState, useMemo, useEffect, useCallback } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { startOfMonth, endOfMonth, format, getDay, eachDayOfInterval } from 'date-fns';
import { onAuthStateChanged, User } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { db, auth } from '@/lib/firebase';
import type { Teacher, TimetableEntry, AttendanceRecord, SalaryGrade, StudentGroup, SchoolSettings, Student } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useTranslation } from '@/hooks/use-translation';
import { Download } from 'lucide-react';


type PayrollReportItem = {
    teacherId: string;
    teacherName: string;
    salaryGradeName: string;
    rate: number;
    totalSalary: number;
    // Detailed breakdown
    regularLessons: { count: number; students: number; salary: number; hours: number };
    majorLessons: { count: number; students: number; salary: number; hours: number };
    compulsoryLessons: { count: number; students: number; salary: number; hours: number };
};

const years = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - i).toString());
const dayMap = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const lessonDurationMinutes = 45;

export default function PayrollPage() {
    const [selectedYear, setSelectedYear] = useState<string>(new Date().getFullYear().toString());
    const [selectedMonth, setSelectedMonth] = useState<string>(new Date().getMonth().toString());
    const [isLoading, setIsLoading] = useState(false);
    const [isAllowed, setIsAllowed] = useState(false);
    const [report, setReport] = useState<PayrollReportItem[] | null>(null);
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
        const monthName = date.toLocaleString(t('locale_code') as any, { month: 'long' });
        return { value: (i).toString(), label: monthName.charAt(0).toUpperCase() + monthName.slice(1) };
    }), [t]);
    
    const timeToMinutes = (time: string): number => {
        if (!time || !time.includes(':')) return 0;
        const [hours, minutes] = time.split(':').map(Number);
        return hours * 60 + minutes;
    }

    const generateReport = async () => {
        setIsLoading(true);
        setReport(null);
        
        try {
            const startDate = startOfMonth(new Date(parseInt(selectedYear), parseInt(selectedMonth)));
            const endDate = endOfMonth(startDate);
            const startDateString = format(startDate, 'yyyy-MM-dd');
            const endDateString = format(endDate, 'yyyy-MM-dd');

            const [
                teachersSnap, timetableSnap, groupsSnap, attendanceSnap, salaryGradesSnap, settingsSnap
            ] = await Promise.all([
                getDocs(collection(db, "teachers")),
                getDocs(collection(db, "timetables")),
                getDocs(collection(db, "studentGroups")),
                getDocs(query(
                    collection(db, "attendance"), 
                    where("date", ">=", startDateString),
                    where("date", "<=", endDateString)
                )),
                getDocs(collection(db, "salaryGrades")),
                getDocs(collection(db, "schoolSettings")),
            ]);

            const teachers = teachersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
            const timetable = timetableSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as TimetableEntry));
            const studentGroups = groupsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudentGroup));
            const salaryGrades = salaryGradesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));
            const schoolSettings = settingsSnap.docs.length > 0 ? settingsSnap.docs[0].data() as SchoolSettings : null;
            const majorSubjectFee = schoolSettings?.majorSubjectFee || 250000;
            
            const attendanceById: Record<string, AttendanceRecord> = {};
            attendanceSnap.docs.forEach(doc => { attendanceById[doc.id] = doc.data() as AttendanceRecord; });

            const reportData: PayrollReportItem[] = [];

            for (const teacher of teachers) {
                const teacherReport: Omit<PayrollReportItem, 'totalSalary'> = {
                    teacherId: teacher.id,
                    teacherName: `${teacher.firstName} ${teacher.lastName}`,
                    salaryGradeName: salaryGrades.find(sg => sg.id === teacher.salaryGradeId)?.name || 'N/A',
                    rate: salaryGrades.find(sg => sg.id === teacher.salaryGradeId)?.rate || 0,
                    regularLessons: { count: 0, students: 0, salary: 0, hours: 0 },
                    majorLessons: { count: 0, students: 0, salary: 0, hours: 0 },
                    compulsoryLessons: { count: 0, students: 0, salary: 0, hours: 0 },
                };

                const monthDays = eachDayOfInterval({ start: startDate, end: endDate });

                for (const day of monthDays) {
                    const dayName = dayMap[getDay(day)];
                    const dateString = format(day, 'yyyy-MM-dd');
                    
                    // Regular lessons
                    const lessonsForDay = timetable.filter(t => t.day === dayName && t.teacherId === teacher.id);
                    for (const lesson of lessonsForDay) {
                        const attendanceRecord = attendanceById[`${lesson.classId}_${dateString}`];
                        if (attendanceRecord?.saveCounts?.[lesson.period]) {
                             const studentIds = Object.keys(attendanceRecord.records);
                             const presentStudentCount = studentIds.filter(studentId => (attendanceRecord.records[studentId]?.[lesson.period - 1] || '') === 'present').length;

                            if (presentStudentCount > 0) {
                                teacherReport.regularLessons.count++;
                                teacherReport.regularLessons.students += presentStudentCount;
                                teacherReport.regularLessons.salary += presentStudentCount * teacherReport.rate;
                                teacherReport.regularLessons.hours += lessonDurationMinutes / 60;
                            }
                        }
                    }
                    
                    // Group lessons
                    const groupsForTeacher = studentGroups.filter(g => g.teacherId === teacher.id);
                    for (const group of groupsForTeacher) {
                        const groupLessonsForDay = (group.lessons || []).filter(l => l.day === dayName);
                        for (const groupLesson of groupLessonsForDay) {
                            const attendanceRecord = attendanceById[`${group.id}_${dateString}`];
                            if(attendanceRecord?.saveCounts?.[1]) { // Group lessons are always period 1
                                const presentStudentCount = (group.studentIds || []).filter(studentId => (attendanceRecord.records[studentId]?.[0] || '') === 'present').length;
                                
                                if (presentStudentCount > 0) {
                                    const lessonHours = (timeToMinutes(groupLesson.endTime) - timeToMinutes(groupLesson.startTime)) / 60;
                                    if (group.type === 'major') {
                                        let totalLessonsInMonth = 0;
                                        const groupMonthDays = eachDayOfInterval({ start: startOfMonth(day), end: endOfMonth(day) });
                                        for(const d of groupMonthDays) {
                                            totalLessonsInMonth += (group.lessons || []).filter(l => l.day === dayMap[getDay(d)]).length;
                                        }
                                        const feePerLesson = totalLessonsInMonth > 0 ? majorSubjectFee / totalLessonsInMonth : 0;
                                        teacherReport.majorLessons.salary += Math.round(feePerLesson * presentStudentCount);
                                        teacherReport.majorLessons.count++;
                                        teacherReport.majorLessons.students += presentStudentCount;
                                        teacherReport.majorLessons.hours += lessonHours;
                                    } else { // Compulsory
                                        teacherReport.compulsoryLessons.salary += presentStudentCount * teacherReport.rate;
                                        teacherReport.compulsoryLessons.count++;
                                        teacherReport.compulsoryLessons.students += presentStudentCount;
                                        teacherReport.compulsoryLessons.hours += lessonHours;
                                    }
                                }
                            }
                        }
                    }
                }
                
                const totalSalary = teacherReport.regularLessons.salary + teacherReport.majorLessons.salary + teacherReport.compulsoryLessons.salary;
                if (totalSalary > 0) {
                    reportData.push({ ...teacherReport, totalSalary });
                }
            }
            
            setReport(reportData.sort((a, b) => b.totalSalary - a.totalSalary));
            
            if (Object.keys(attendanceById).length === 0) {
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
    
    const handleExport = () => {
        if (!report) {
            toast({ variant: "destructive", title: "Hisobot mavjud emas", description: "Avval hisobotni yarating." });
            return;
        }

        const dataToExport = report.map(item => ({
            "O'qituvchi": item.teacherName,
            "Darajasi": item.salaryGradeName,
            "Stavkasi (so'm)": item.rate,
            "Jami maosh (so'm)": item.totalSalary,
            "Oddiy darslar soni": item.regularLessons.count,
            "Oddiy darslar (soat)": item.regularLessons.hours.toFixed(2),
            "Oddiy darslar maoshi (so'm)": item.regularLessons.salary,
            "Asosiy fanlar darslari": item.majorLessons.count,
            "Asosiy fanlar (soat)": item.majorLessons.hours.toFixed(2),
            "Asosiy fanlar maoshi (so'm)": item.majorLessons.salary,
            "Majburiy fanlar darslari": item.compulsoryLessons.count,
            "Majburiy fanlar (soat)": item.compulsoryLessons.hours.toFixed(2),
            "Majburiy fanlar maoshi (so'm)": item.compulsoryLessons.salary,
        }));
        
        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Maoshlar hisoboti");
        
        const cols = Object.keys(dataToExport[0] || {}).map(key => ({
             wch: Math.max(20, ...dataToExport.map(row => (row[key as keyof typeof row] || '').toString().length))
        }));
        worksheet['!cols'] = cols;

        const reportMonth = months.find(m => m.value === selectedMonth)?.label || 'Oy';
        XLSX.writeFile(workbook, `Maosh_hisoboti_${reportMonth}_${selectedYear}.xlsx`);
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
                        <Button onClick={handleExport} disabled={!report || isLoading} variant="outline" className="w-full md:w-auto">
                            <Download className="mr-2 h-4 w-4" />
                            Hisobotni yuklab olish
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
