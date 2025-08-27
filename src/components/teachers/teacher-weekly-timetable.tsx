
"use client";

import { useEffect, useState } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TimetableEntry, Class, Room } from "@/lib/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { capitalizeWords } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { Home } from "lucide-react";
import { Skeleton } from "../ui/skeleton";

type TeacherWeeklyTimetableProps = {
    teacherId: string;
    allClasses: Class[];
    allRooms: Room[];
}

const timeSlots = [
    "08:20 - 09:05", "09:15 - 10:00", "10:10 - 10:55", "11:05 - 11:50",
    "12:50 - 13:35", "13:45 - 14:30", "14:40 - 15:25", "15:35 - 16:20"
];
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export function TeacherWeeklyTimetable({ teacherId, allClasses, allRooms }: TeacherWeeklyTimetableProps) {
    const { t } = useTranslation();
    const [regularTimetable, setRegularTimetable] = useState<TimetableEntry[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchTimetable = async () => {
            setIsLoading(true);
            try {
                const timetableQuery = query(collection(db, "timetables"), where("teacherId", "==", teacherId));
                const timetableSnap = await getDocs(timetableQuery);
                const timetableData = timetableSnap.docs.map(d => ({id: d.id, ...d.data()} as TimetableEntry));
                setRegularTimetable(timetableData);
            } catch (error) {
                console.error("Error fetching weekly timetable for teacher:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchTimetable();
    }, [teacherId]);


    const getRoomInfo = (roomId: string) => {
        const room = allRooms.find(r => r.id === roomId);
        return room ? `${room.number} - ${room.name}` : null;
    }
    
    const getLessonForSlot = (day: string, period: number) => {
        const regularLesson = regularTimetable.find(e => e.day === day && e.period === period);
        if (regularLesson) {
             const className = allClasses.find(c => c.id === regularLesson.classId)?.name || 'N/A';
             const roomInfo = regularLesson.roomId ? getRoomInfo(regularLesson.roomId) : null;
             return {
                 key: regularLesson.id,
                 subject: regularLesson.subject,
                 name: className,
                 roomInfo
             };
        }
        return null;
    }

    if (isLoading) {
        return (
            <Card>
                <CardHeader>
                    <Skeleton className="h-6 w-1/2" />
                    <Skeleton className="h-4 w-3/4 mt-2" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-64 w-full" />
                </CardContent>
            </Card>
        )
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>An'anaviy Haftalik Dars Jadvali</CardTitle>
                <CardDescription>
                    Sizning hafta davomidagi oddiy sinflardagi darslaringiz.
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
                                        const lesson = getLessonForSlot(day, index + 1);
                                        return (
                                            <TableCell key={day}>
                                                {lesson ? (
                                                    <div className="p-2 rounded-lg bg-secondary text-secondary-foreground space-y-1">
                                                        <p className="font-bold text-sm">{capitalizeWords(lesson.subject)}</p>
                                                        <p className="text-xs text-muted-foreground">{capitalizeWords(lesson.name)}</p>
                                                        {lesson.roomInfo && (
                                                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                                <Home className="h-3 w-3"/>
                                                                <span>{lesson.roomInfo}</span>
                                                            </div>
                                                        )}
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
