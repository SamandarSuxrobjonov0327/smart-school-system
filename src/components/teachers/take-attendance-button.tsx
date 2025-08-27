
"use client";

import { useMemo } from "react";
import { isAfter, isBefore, set } from 'date-fns';
import { BookOpen, CheckCircle, AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn, capitalizeWords } from "@/lib/utils";
import type { StudentGroup } from "@/lib/types";

export type Lesson = {
    key: string;
    startTime: string;
    endTime?: string; // Optional for regular lessons
    period?: number; // Optional for group lessons
    subject: string;
    classOrGroupName: string;
    classId?: string;
    groupId?: string;
    teacherRate: number;
    groupType?: 'major' | 'compulsory';
    groupLessons?: StudentGroup['lessons'];
};

type TakeAttendanceButtonProps = {
    lesson: Lesson;
    isAttended: boolean;
    onTakeAttendance: () => void;
};

const lessonDurationMinutes = 45;

export function TakeAttendanceButton({ lesson, isAttended, onTakeAttendance }: TakeAttendanceButtonProps) {
    const now = new Date();
    
    const { startTime, endTime, isCurrent, isMissed } = useMemo(() => {
        const [startHour, startMinute] = lesson.startTime.split(':').map(Number);
        const derivedStartTime = set(now, { hours: startHour, minutes: startMinute, seconds: 0, milliseconds: 0 });
        
        let derivedEndTime;
        if (lesson.endTime) {
            const [endHour, endMinute] = lesson.endTime.split(':').map(Number);
            derivedEndTime = set(now, { hours: endHour, minutes: endMinute, seconds: 0, milliseconds: 0 });
        } else {
            derivedEndTime = new Date(derivedStartTime.getTime() + lessonDurationMinutes * 60000);
        }

        const current = isAfter(now, derivedStartTime) && isBefore(now, derivedEndTime);
        const missed = isAfter(now, derivedEndTime) && !isAttended;

        return {
            startTime: derivedStartTime,
            endTime: derivedEndTime,
            isCurrent: current,
            isMissed: missed,
        };
    }, [lesson.startTime, lesson.endTime, isAttended, now]);

    return (
        <Button
            variant={isCurrent ? "default" : isAttended ? "outline" : "secondary"}
            className={cn("h-auto p-4 text-left flex flex-col items-start justify-start relative",
                isMissed && "border-destructive hover:bg-destructive/10"
            )}
            onClick={onTakeAttendance}
            disabled={!isCurrent && !isMissed}
        >
            {isAttended && <div className="absolute top-2 right-2 p-1 bg-green-500 rounded-full text-white"><CheckCircle className="h-4 w-4" /></div>}
            {isMissed && !isAttended && <div className="absolute top-2 right-2 p-1 bg-destructive rounded-full text-white"><AlertTriangle className="h-4 w-4" /></div>}
            <p className="text-xs text-muted-foreground">{lesson.startTime} - {endTime.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>
            <p className="font-bold text-lg">{capitalizeWords(lesson.subject)}</p>
            <div className="flex items-center gap-2 mt-1">
                <BookOpen className="h-4 w-4" />
                <p>{capitalizeWords(lesson.classOrGroupName)}</p>
            </div>
        </Button>
    )
}
