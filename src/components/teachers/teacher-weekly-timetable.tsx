
"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TimetableEntry, Class, StudentGroup, Room } from "@/lib/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { capitalizeWords } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { Home } from "lucide-react";

type TeacherWeeklyTimetableProps = {
    regularTimetable: TimetableEntry[];
    groupTimetable: StudentGroup[];
    allClasses: Class[];
    allRooms: Room[];
}

const timeSlots = [
    "08:20 - 09:05", "09:15 - 10:00", "10:10 - 10:55", "11:05 - 11:50",
    "12:50 - 13:35", "13:45 - 14:30", "14:40 - 15:25", "15:35 - 16:20"
];
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export function TeacherWeeklyTimetable({ regularTimetable, groupTimetable, allClasses, allRooms }: TeacherWeeklyTimetableProps) {
    const { t } = useTranslation();

    const getRoomInfo = (roomId: string) => {
        const room = allRooms.find(r => r.id === roomId);
        return room ? `${room.number} - ${room.name}` : null;
    }
    
    const getLessonsForSlot = (day: string, period: number) => {
        const regularLesson = regularTimetable.find(e => e.day === day && e.period === period);
        if (regularLesson) {
             const className = allClasses.find(c => c.id === regularLesson.classId)?.name || 'N/A';
             const roomInfo = regularLesson.roomId ? getRoomInfo(regularLesson.roomId) : null;
             return [{
                 key: regularLesson.id,
                 subject: regularLesson.subject,
                 name: className,
                 roomInfo
             }];
        }
        
        const periodStartMinutes = timeToMinutes(timeSlots[period - 1].split(' - ')[0]);
        const periodEndMinutes = timeToMinutes(timeSlots[period - 1].split(' - ')[1]);

        const groupLessons = groupTimetable.flatMap(g => 
            (g.lessons || [])
            .filter(l => l.day === day)
            .filter(l => {
                const lessonStartMinutes = timeToMinutes(l.startTime);
                const lessonEndMinutes = timeToMinutes(l.endTime);
                return periodStartMinutes < lessonEndMinutes && lessonStartMinutes < periodEndMinutes;
            })
            .map(l => {
                 const roomInfo = l.roomId ? getRoomInfo(l.roomId) : null;
                 return {
                    key: `${g.id}-${l.startTime}`,
                    subject: g.subject,
                    name: g.name,
                    roomInfo,
                    isGroup: true
                 }
            })
        );
        
        return groupLessons;
    }

    const timeToMinutes = (time: string): number => {
        if (!time || !time.includes(':')) return 0;
        const [hours, minutes] = time.split(':').map(Number);
        return hours * 60 + minutes;
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Haftalik Dars Jadvali</CardTitle>
                <CardDescription>
                    Sizning hafta davomidagi barcha darslaringiz.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <ScrollArea className="w-full whitespace-nowrap">
                    <Table className="border">
                        <TableHeader>
                            <TableRow>
                                <TableHead className="min-w-[120px]">Vaqt</TableHead>
                                {days.map(day => <TableHead key={day} className="min-w-[170px]">{t(day.toLowerCase() as any)}</TableHead>)}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {timeSlots.map((slot, index) => (
                                <TableRow key={slot}>
                                    <TableCell className="font-medium">
                                        <div className="text-sm">{index + 1}-soat</div>
                                        <div className="text-xs text-muted-foreground">{slot}</div>
                                    </TableCell>
                                    {days.map(day => {
                                        const lessons = getLessonsForSlot(day, index + 1);
                                        return (
                                            <TableCell key={day}>
                                                {lessons && lessons.length > 0 ? (
                                                    <div className="space-y-2">
                                                        {lessons.map(lesson => (
                                                            <div key={lesson.key} className="p-2 rounded-lg bg-secondary text-secondary-foreground space-y-1">
                                                                <p className="font-bold text-sm">{capitalizeWords(lesson.subject)}</p>
                                                                <p className="text-xs text-muted-foreground">{capitalizeWords(lesson.name)}</p>
                                                                {lesson.roomInfo && (
                                                                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                                        <Home className="h-3 w-3"/>
                                                                        <span>{lesson.roomInfo}</span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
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
