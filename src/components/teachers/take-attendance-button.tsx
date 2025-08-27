
"use client"

import { useState, useMemo, useCallback } from "react";
import { isAfter, isBefore, set } from 'date-fns';
import { BookOpen, CheckCircle, AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn, capitalizeWords } from "@/lib/utils";
import type { StudentGroup } from "@/lib/types";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";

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
    isMissed: boolean;
    attendedLessons: Set<string>;
    onAttendanceSaved: (lessonKey: string) => void;
};


export function TakeAttendanceButton({ lesson, isMissed, attendedLessons, onAttendanceSaved }: TakeAttendanceButtonProps) {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    
    const isCurrent = useMemo(() => {
        const now = new Date();
        const [startHour, startMinute] = lesson.startTime.split(':').map(Number);
        const [endHour, endMinute] = lesson.endTime.split(':').map(Number);
        const startTime = set(now, { hours: startHour, minutes: startMinute, seconds: 0, milliseconds: 0 });
        const endTime = set(now, { hours: endHour, minutes: endMinute, seconds: 0, milliseconds: 0 });
        return isAfter(now, startTime) && isBefore(now, endTime);
    }, [lesson.startTime, lesson.endTime]);

    const isAttended = useMemo(() => attendedLessons.has(lesson.key), [attendedLessons, lesson.key]);
    
    const handleCloseDialog = useCallback(() => {
        setIsDialogOpen(false);
        onAttendanceSaved(lesson.key);
    }, [onAttendanceSaved, lesson.key]);


    return (
        <>
            <Button
                variant={isCurrent ? "default" : isAttended ? "outline" : "secondary"}
                className={cn("h-auto p-4 text-left flex flex-col items-start justify-start relative",
                    isMissed && "border-destructive hover:bg-destructive/10"
                )}
                onClick={() => setIsDialogOpen(true)}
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
            
            {isDialogOpen && (
                <AttendanceSheet 
                    lesson={lesson}
                    onClose={handleCloseDialog}
                />
            )}
        </>
    )
}
