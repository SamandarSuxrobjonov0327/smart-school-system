
"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TimetableEntry, Class, Teacher } from "@/lib/types";

type ClassTimetableProps = {
    classData: Class;
    timetableEntries: TimetableEntry[];
    teachers: Teacher[];
}

const timeSlots = [
    "08:20 - 09:05", "09:15 - 10:00", "10:10 - 10:55", "11:05 - 11:50",
    "12:00 - 12:45", "12:55 - 13:40", "13:50 - 14:35", "14:45 - 15:30"
];
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export function ClassTimetable({ classData, timetableEntries, teachers }: ClassTimetableProps) {

    const getEntry = (day: string, period: number) => {
        return timetableEntries.find(e => e.day === day && e.period === period);
    }
    
    const getTeacherName = (teacherId: string) => teachers.find(t => t.id === teacherId)?.lastName || 'N/A';

    return (
        <Card>
            <CardHeader>
            <CardTitle>Timetable for Class: {classData.name}</CardTitle>
            <CardDescription>
                Weekly schedule of lessons for the selected class.
            </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="overflow-x-auto">
                <Table className="border">
                    <TableHeader>
                        <TableRow>
                            <TableHead className="min-w-[120px]">Time</TableHead>
                            {days.map(day => <TableHead key={day} className="min-w-[150px]">{day}</TableHead>)}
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
                                                    <p className="font-bold">{entry.subject}</p>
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
                </div>
            </CardContent>
        </Card>
    )
}
