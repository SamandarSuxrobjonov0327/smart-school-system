
"use client";

import { useEffect, useState, useMemo } from "react";
import { collection, query, where, getDocs, getDoc, doc } from "firebase/firestore";
import { format, getDay, isToday, startOfMonth, endOfMonth } from 'date-fns';

import { db } from "@/lib/firebase";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TimetableEntry, Class, Room, Teacher, SalaryGrade, StudentGroup, SchoolSettings, Student } from "@/lib/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { capitalizeWords, cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { Home, CheckCircle } from "lucide-react";
import { Skeleton } from "../ui/skeleton";

export type Lesson = {
    key: string;
    startTime: string;
    endTime: string;
    subject: string;
    classOrGroupName: string;
    teacherRate: number;
    salary: number; // Pre-calculated salary for this lesson
    period?: number;
    classId?: string;
    groupId?: string;
    roomId?: string;
    groupType?: 'major' | 'compulsory';
    groupLessons?: StudentGroup['lessons'];
};

const DEFAULT_MAJOR_SUBJECT_FEE_PER_MONTH = 250000;


type TeacherWeeklyTimetableProps = {
    teacher: Teacher;
    allClasses: (Class & { studentCount: number })[];
    allRooms: Room[];
    allSalaryGrades: SalaryGrade[];
    onLessonClick: (lesson: Lesson) => void;
    attendedLessons: Set<string>;
}

const timeSlots = [
    "08:20", "09:15", "10:10", "11:05",
    "12:50", "13:45", "14:40", "15:35"
];
const timeSlotsEnd = [
    "09:05", "10:00", "10:55", "11:50",
    "13:35", "14:20", "15:25", "16:20"
];

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const dayMap = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];


export function TeacherWeeklyTimetable({ teacher, allClasses, allRooms, allSalaryGrades, onLessonClick, attendedLessons }: TeacherWeeklyTimetableProps) {
    const { t } = useTranslation();
    const [regularTimetable, setRegularTimetable] = useState<TimetableEntry[]>([]);
    const [groupTimetable, setGroupTimetable] = useState<StudentGroup[]>([]);
    const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const todayIndex = getDay(new Date());
    const todayName = dayMap[todayIndex];

    const teacherRate = useMemo(() => {
        const grade = allSalaryGrades.find(g => g.id === teacher.salaryGradeId);
        return grade?.rate || 0;
    }, [teacher.salaryGradeId, allSalaryGrades]);

    useEffect(() => {
        const fetchTimetable = async () => {
            setIsLoading(true);
            try {
                const timetableQuery = query(collection(db, "timetables"), where("teacherId", "==", teacher.id));
                const groupQuery = query(collection(db, "studentGroups"), where("teacherId", "==", teacher.id));
                const settingsDoc = await getDoc(doc(db, "schoolSettings", "main"));


                const [timetableSnap, groupSnap] = await Promise.all([
                    getDocs(timetableQuery),
                    getDocs(groupQuery)
                ]);
                
                if (settingsDoc.exists()) {
                    setSchoolSettings(settingsDoc.data() as SchoolSettings);
                }

                const timetableData = timetableSnap.docs.map(d => ({id: d.id, ...d.data()} as TimetableEntry));
                setRegularTimetable(timetableData);
                
                const groupData = groupSnap.docs.map(d => ({id: d.id, ...d.data()} as StudentGroup));
                setGroupTimetable(groupData);

            } catch (error) {
                console.error("Error fetching weekly timetable for teacher:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchTimetable();
    }, [teacher.id]);

    const calculateLessonSalary = (lesson: Omit<Lesson, 'salary'>): number => {
        if (!teacherRate && !lesson.groupType) return 0;
        
        let studentCount = 0;
        if(lesson.classId) {
             studentCount = allClasses.find(c => c.id === lesson.classId)?.studentCount || 0;
        } else if (lesson.groupId) {
             studentCount = groupTimetable.find(g => g.id === lesson.groupId)?.studentIds?.length || 0;
        }
        
        if (studentCount === 0) return 0;

        if (lesson.groupType === 'compulsory' || lesson.period) {
            return studentCount * teacherRate;
        }

        if (lesson.groupType === 'major' && lesson.groupLessons && lesson.groupLessons.length > 0) {
            const date = new Date();
            const monthStart = startOfMonth(date);
            const monthEnd = endOfMonth(date);
            const weekDaysInUz = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            const majorSubjectFee = schoolSettings?.majorSubjectFee || DEFAULT_MAJOR_SUBJECT_FEE_PER_MONTH;

            let totalLessonsInMonth = 0;
            let currentLoopDate = new Date(monthStart);
            while(currentLoopDate <= monthEnd) {
                const dayName = weekDaysInUz[getDay(currentLoopDate)];
                const lessonsOnThisDay = lesson.groupLessons.filter(l => l.day === dayName).length;
                totalLessonsInMonth += lessonsOnThisDay;
                currentLoopDate.setDate(currentLoopDate.getDate() + 1);
            }

            if (totalLessonsInMonth === 0) return 0;
            
            const feePerLessonPerStudent = majorSubjectFee / totalLessonsInMonth;
            return Math.round(feePerLessonPerStudent * studentCount);
        }

        return studentCount * teacherRate;
    };


    const getRoomInfo = (roomId: string) => {
        const room = allRooms.find(r => r.id === roomId);
        return room ? `${room.number} - ${room.name}` : null;
    }
    
    const getLessonForSlot = (day: string, period: number): Lesson | null => {
        const regularLesson = regularTimetable.find(e => e.day === day && e.period === period);
        if (regularLesson) {
             const className = allClasses.find(c => c.id === regularLesson.classId)?.name || 'N/A';
             const lessonBase: Omit<Lesson, 'salary'> = {
                key: regularLesson.id,
                startTime: timeSlots[period - 1],
                endTime: timeSlotsEnd[period - 1],
                subject: regularLesson.subject,
                classOrGroupName: className,
                teacherRate: teacherRate,
                period: regularLesson.period,
                classId: regularLesson.classId,
                roomId: regularLesson.roomId
             };
             return { ...lessonBase, salary: calculateLessonSalary(lessonBase) };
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
                <CardTitle>Haftalik Dars Jadvali</CardTitle>
                <CardDescription>
                    Davomat olish uchun bugungi dars katakchasini bosing.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <ScrollArea className="w-full whitespace-nowrap">
                    <Table className="border">
                        <TableHeader>
                            <TableRow>
                                <TableHead className="min-w-[120px]">Vaqt</TableHead>
                                {days.map(day => 
                                <TableHead key={day} className={cn("min-w-[170px]", day === todayName && "bg-primary/10")}>
                                    {t(day.toLowerCase() as any)}
                                </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {timeSlots.map((slot, index) => (
                                <TableRow key={slot}>
                                    <TableCell className="font-medium">
                                        <div className="text-sm">{index + 1}-soat</div>
                                        <div className="text-xs text-muted-foreground">{slot} - {timeSlotsEnd[index]}</div>
                                    </TableCell>
                                    {days.map(day => {
                                        const lesson = getLessonForSlot(day, index + 1);
                                        const isAttended = lesson ? attendedLessons.has(lesson.key) : false;
                                        const isCurrentDay = day === todayName;
                                        return (
                                            <TableCell 
                                                key={day} 
                                                className={cn(isCurrentDay && "bg-primary/10", (isCurrentDay && lesson) && "cursor-pointer hover:bg-primary/20")}
                                                onClick={() => (isCurrentDay && lesson) ? onLessonClick(lesson) : undefined}
                                            >
                                                {lesson ? (
                                                    <div className="p-2 rounded-lg bg-secondary text-secondary-foreground space-y-1 relative">
                                                        {isAttended && <div className="absolute top-1 right-1 p-0.5 bg-green-500 rounded-full text-white"><CheckCircle className="h-3 w-3" /></div>}
                                                        <p className="font-bold text-sm">{capitalizeWords(lesson.subject)}</p>
                                                        <p className="text-xs text-muted-foreground">{capitalizeWords(lesson.classOrGroupName)}</p>
                                                        {lesson.roomId && (
                                                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                                <Home className="h-3 w-3"/>
                                                                <span>{getRoomInfo(lesson.roomId)}</span>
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
