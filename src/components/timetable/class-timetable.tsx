
"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TimetableEntry, Class, Teacher } from "@/lib/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { capitalizeWords } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";

type ClassTimetableProps = {
    classData: Class;
    timetableEntries: TimetableEntry[];
    teachers: Teacher[];
}

const timeSlots = [
    "08:20 - 09:05", "09:15 - 10:00", "10:10 - 10:55", "11:05 - 11:50",
    "12:50 - 13:35", "13:45 - 14:30", "14:40 - 15:25", "15:35 - 16:20"
];
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export function ClassTimetable({ classData, timetableEntries, teachers }: ClassTimetableProps) {
    const { t } = useTranslation();

    const getEntry = (day: string, period: number) => {
        return timetableEntries.find(e => e.day === day && e.period === period);
    }
    
    const getTeacherName = (teacherId: string) => {
        const teacher = teachers.find(t => t.id === teacherId);
        return teacher ? capitalizeWords(teacher.lastName) : 'N/A';
    }

    return (
        <Card>
            <CardHeader>
            <CardTitle>{t('timetable_for_class').replace('{className}', classData.name)}</CardTitle>
            <CardDescription>
                {t('timetable_description')}
            </CardDescription>
            </CardHeader>
            <CardContent>
                <ScrollArea className="w-full whitespace-nowrap">
                    <Table className="border">
                        <TableHeader>
                            <TableRow>
                                <TableHead className="min-w-[120px]">{t('time_header')}</TableHead>
                                {days.map(day => <TableHead key={day} className="min-w-[150px]">{t(day.toLowerCase() as any)}</TableHead>)}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {timeSlots.map((slot, index) => (
                                <TableRow key={slot}>
                                    <TableCell className="font-medium">{slot}</TableCell>
                                    {days.map(day => {
                                        const entry = getEntry(day, index + 1);
                                        return (
                                            <TableCell key={day}>
                                                {entry ? (
                                                    <div className="p-2 rounded-lg bg-secondary text-secondary-foreground">
                                                        <p className="font-bold">{capitalizeWords(entry.subject)}</p>
                                                        <p className="text-xs text-muted-foreground">{getTeacherName(entry.teacherId)}</p>
                                                    </div>
                                                ) : (
                                                    <div className="p-2 text-center text-muted-foreground">-</div>
                                                )}
                                            </TableCell>
                                        )
                                    })}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </ScrollArea>
            </CardContent>
        </Card>
    )
}
