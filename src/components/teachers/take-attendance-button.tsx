
"use client"

import { useState, useMemo, useCallback, useEffect } from "react";
import { format, isAfter, isBefore, set } from 'date-fns';
import { BookOpen, CheckCircle, AlertTriangle } from "lucide-react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";

import { db, auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn, capitalizeWords } from "@/lib/utils";
import type { StudentGroup } from "@/lib/types";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";
import { createNotification } from "@/ai/flows/create-notification";

export type Lesson = {
    key: string;
    startTime: string;
    endTime: string;
    subject: string;
    classOrGroupName: string;
    classId?: string;
    groupId?: string;
    teacherRate: number;
    groupType?: 'major' | 'compulsory';
    groupLessons?: StudentGroup['lessons'];
    period?: number;
};

type TakeAttendanceButtonProps = {
    lesson: Lesson;
    now: Date;
    attendedLessons: Set<string>;
    missedLessons: Lesson[];
    onAttendanceSaved: () => void;
};


export function TakeAttendanceButton({ lesson, now, attendedLessons, missedLessons, onAttendanceSaved }: TakeAttendanceButtonProps) {
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    const isCurrent = useMemo(() => {
        const [startHour, startMinute] = lesson.startTime.split(':').map(Number);
        const [endHour, endMinute] = lesson.endTime.split(':').map(Number);
        const startTime = set(now, { hours: startHour, minutes: startMinute, seconds: 0, milliseconds: 0 });
        const endTime = set(now, { hours: endHour, minutes: endMinute, seconds: 0, milliseconds: 0 });
        return isAfter(now, startTime) && isBefore(now, endTime);
    }, [now, lesson.startTime, lesson.endTime]);

    const isAttended = useMemo(() => attendedLessons.has(lesson.key), [attendedLessons, lesson.key]);
    const isMissed = useMemo(() => missedLessons.some(missed => missed.key === lesson.key), [missedLessons, lesson.key]);

    const handleLessonClick = useCallback(() => {
        if (isCurrent && !isAttended) {
            setIsDialogOpen(true);
        }
    }, [isCurrent, isAttended]);

    // This useEffect handles missed lesson checks and notifications.
    useEffect(() => {
        const checkMissedLessons = async () => {
            const user = auth.currentUser;
            if (!user || !isMissed) return;

            const notifQuery = query(collection(db, "notifications"),
                where("type", "==", "alert"),
                where("metadata.teacherId", "==", user.uid),
                where("metadata.classId", "==", lesson.classId || null),
                where("metadata.date", "==", format(new Date(), 'yyyy-MM-dd')),
                where("metadata.subject", "==", lesson.subject)
            );
            const existingNotifs = await getDocs(notifQuery);
            
            if (existingNotifs.empty) {
                const teacherDoc = await getDoc(doc(db, "teachers", user.uid));
                const teacherName = teacherDoc.exists() ? `${teacherDoc.data().firstName} ${teacherDoc.data().lastName}` : "Noma'lum o'qituvchi";
                
                await createNotification({
                    title: "O'tilmagan dars haqida ogohlantirish",
                    description: `${teacherName} bugun ${lesson.classOrGroupName}da ${lesson.subject} darsini o'tmadi. Shu sababli, bu dars uchun maosh hisoblanmadi.`,
                    type: 'alert',
                    metadata: {
                        teacherId: user.uid,
                        classId: lesson.classId,
                        date: format(new Date(), 'yyyy-MM-dd'),
                        period: lesson.period,
                        subject: lesson.subject
                    }
                });
            }
        }
        checkMissedLessons();
    }, [isMissed, lesson, auth.currentUser]);
    
    const handleCloseDialog = () => {
        setIsDialogOpen(false);
        onAttendanceSaved();
    }


    return (
        <>
            <Button
                variant={isCurrent ? "default" : isAttended ? "outline" : "secondary"}
                className={cn("h-auto p-4 text-left flex flex-col items-start justify-start relative",
                    isMissed && "border-destructive hover:bg-destructive/10"
                )}
                onClick={handleLessonClick}
                disabled={!isCurrent || isAttended}
            >
                {isAttended && <div className="absolute top-2 right-2 p-1 bg-green-500 rounded-full text-white"><CheckCircle className="h-4 w-4" /></div>}
                {isMissed && <div className="absolute top-2 right-2 p-1 bg-destructive rounded-full text-white"><AlertTriangle className="h-4 w-4" /></div>}
                <p className="text-xs text-muted-foreground">{lesson.startTime} - {lesson.endTime}</p>
                <p className="font-bold text-lg">{capitalizeWords(lesson.subject)}</p>
                <div className="flex items-center gap-2 mt-1">
                    <BookOpen className="h-4 w-4" />
                    <p>{capitalizeWords(lesson.classOrGroupName)}</p>
                </div>
            </Button>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-4xl">
                     <DialogHeader>
                        <DialogTitle>Davomat olish: {capitalizeWords(lesson.subject)} ({capitalizeWords(lesson.classOrGroupName)})</DialogTitle>
                        <DialogDescription>
                            {format(now, 'dd MMMM yyyy')} uchun davomat varaqasi.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="p-0 pt-4">
                        <AttendanceSheet 
                            classId={lesson.classId}
                            groupId={lesson.groupId}
                            date={now}
                            activePeriod={lesson.classId ? lesson.period : 1}
                            teacherRate={lesson.teacherRate}
                            onClose={handleCloseDialog}
                            groupType={lesson.groupType}
                            groupLessons={lesson.groupLessons}
                        />
                    </div>
                </DialogContent>
            </Dialog>
        </>
    )
}
