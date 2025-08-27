
"use client";

import { useEffect, useState, useMemo } from "react";
import { collection, query, where, getDocs, getDoc, doc } from "firebase/firestore";
import { format, getDay, isToday, startOfMonth, endOfMonth } from 'date-fns';

import { db } from "@/lib/firebase";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Class, Room, Teacher, SalaryGrade, StudentGroup, SchoolSettings } from "@/lib/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { capitalizeWords, cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { Home, CheckCircle } from "lucide-react";
import { Skeleton } from "../ui/skeleton";
import type { Lesson } from "./teacher-weekly-timetable";

const DEFAULT_MAJOR_SUBJECT_FEE_PER_MONTH = 250000;

type TeacherGroupTimetableProps = {
    teacher: Teacher;
    groups: StudentGroup[];
    allRooms: Room[];
    allSalaryGrades: SalaryGrade[];
    onLessonClick: (lesson: Lesson) => void;
    attendedLessons: Set<string>;
}

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const dayMap = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function TeacherGroupTimetable({ teacher, groups, allRooms, allSalaryGrades, onLessonClick, attendedLessons }: TeacherGroupTimetableProps) {
    const { t } = useTranslation();
    const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const todayIndex = getDay(new Date());
    const todayName = dayMap[todayIndex];

    const teacherRate = useMemo(() => {
        const grade = allSalaryGrades.find(g => g.id === teacher.salaryGradeId);
        return grade?.rate || 0;
    }, [teacher.salaryGradeId, allSalaryGrades]);

    useEffect(() => {
        const fetchSettings = async () => {
            setIsLoading(true);
            try {
                const settingsDoc = await getDoc(doc(db, "schoolSettings", "main"));
                if (settingsDoc.exists()) {
                    setSchoolSettings(settingsDoc.data() as SchoolSettings);
                }
            } catch (error) {
                console.error("Error fetching school settings:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSettings();
    }, []);

    const calculateLessonSalary = (lesson: Omit<Lesson, 'salary'>): number => {
        let studentCount = 0;
        if(lesson.groupId) {
             studentCount = groups.find(g => g.id === lesson.groupId)?.studentIds?.length || 0;
        }
        
        if (studentCount === 0) return 0;

        if (lesson.groupType === 'compulsory') {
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
    
    const allLessonsByDay = useMemo(() => {
        const lessons: Record<string, Lesson[]> = {};
        days.forEach(day => {
            lessons[day] = [];
            groups.forEach(group => {
                (group.lessons || []).forEach(lessonEntry => {
                    if (lessonEntry.day === day) {
                        const lessonBase: Omit<Lesson, 'salary'> = {
                            key: `${group.id}_${day}_${lessonEntry.startTime}`,
                            startTime: lessonEntry.startTime,
                            endTime: lessonEntry.endTime,
                            subject: group.subject,
                            classOrGroupName: group.name,
                            teacherRate,
                            groupId: group.id,
                            roomId: lessonEntry.roomId,
                            groupType: group.type,
                            groupLessons: group.lessons,
                        };
                        lessons[day].push({ ...lessonBase, salary: calculateLessonSalary(lessonBase) });
                    }
                });
            });
            lessons[day].sort((a,b) => a.startTime.localeCompare(b.startTime));
        });
        return lessons;
    }, [groups, teacherRate, schoolSettings]);


    if (isLoading) {
        return (
            <Card>
                <CardHeader>
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-4 w-1/2 mt-2" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-48 w-full" />
                </CardContent>
            </Card>
        )
    }
    
    return (
        <Card>
            <CardHeader>
                <CardTitle>Yuqori Sinf Guruhlaringiz</CardTitle>
                <CardDescription>
                    Sizga biriktirilgan moslashuvchan dars jadvali bo'yicha guruhlar.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    {days.map(day => (
                        <div key={day} className={cn("p-2 rounded-lg", day === todayName && "bg-primary/10")}>
                            <h3 className="font-semibold text-center mb-2">{t(day.toLowerCase() as any)}</h3>
                             <div className="space-y-2">
                                {allLessonsByDay[day].length > 0 ? (
                                    allLessonsByDay[day].map(lesson => {
                                        const isAttended = attendedLessons.has(lesson.key);
                                        const isCurrentDay = day === todayName;
                                        return (
                                            <div 
                                                key={lesson.key}
                                                className={cn("p-2 rounded-lg bg-secondary text-secondary-foreground space-y-1 relative min-h-[70px]", 
                                                            isCurrentDay && "cursor-pointer hover:bg-primary/20"
                                                )}
                                                onClick={() => isCurrentDay ? onLessonClick(lesson) : undefined}
                                            >
                                                 {isAttended && <div className="absolute top-1 right-1 p-0.5 bg-green-500 rounded-full text-white"><CheckCircle className="h-3 w-3" /></div>}
                                                <p className="text-xs text-muted-foreground">{lesson.startTime} - {lesson.endTime}</p>
                                                <p className="font-bold text-sm whitespace-normal">{capitalizeWords(lesson.subject)}</p>
                                                <p className="text-xs font-medium text-muted-foreground">{capitalizeWords(lesson.classOrGroupName)}</p>
                                                 {lesson.roomId && (
                                                    <div className="flex items-center gap-1 text-xs text-muted-foreground pt-1">
                                                        <Home className="h-3 w-3"/>
                                                        <span>{getRoomInfo(lesson.roomId)}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })
                                ) : (
                                    <p className="text-xs text-center text-muted-foreground p-4">- Dars yo'q -</p>
                                )}
                             </div>
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    )
}
