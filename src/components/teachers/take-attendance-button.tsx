
"use client";

import { useMemo, useState, useEffect } from "react";
import { isAfter, isBefore, set } from 'date-fns';
import { BookOpen, CheckCircle, AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn, capitalizeWords } from "@/lib/utils";
import type { Lesson } from "./teacher-weekly-timetable";


type TakeAttendanceButtonProps = {
    lesson: Lesson;
    isAttended: boolean;
    isToday: boolean;
    onTakeAttendance: (isMissed: boolean) => void;
};

const lessonDurationMinutes = 45;

export function TakeAttendanceButton({ lesson, isAttended, isToday, onTakeAttendance }: TakeAttendanceButtonProps) {
    const [now, setNow] = useState(new Date());

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 60000); // Update time every minute
        return () => clearInterval(timer);
    }, []);
    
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

        const current = isToday && isAfter(now, derivedStartTime) && isBefore(now, derivedEndTime);
        const missed = isToday && isAfter(now, derivedEndTime) && !isAttended;

        return {
            startTime: derivedStartTime,
            endTime: derivedEndTime,
            isCurrent: current,
            isMissed: missed,
        };
    }, [lesson.startTime, lesson.endTime, isAttended, now, isToday]);

    return (
        <Button
            variant={isCurrent ? "default" : isAttended ? "outline" : "secondary"}
            className={cn("h-auto p-4 text-left flex flex-col items-start justify-start relative w-full",
                isMissed && "border-destructive hover:bg-destructive/10"
            )}
            onClick={() => onTakeAttendance(isMissed)}
            disabled={!isCurrent && !(isMissed && isToday)}
        >
            {isAttended && <div className="absolute top-2 right-2 p-1 bg-green-500 rounded-full text-white"><CheckCircle className="h-4 w-4" /></div>}
            {isMissed && !isAttended && <div className="absolute top-2 right-2 p-1 bg-destructive rounded-full text-white"><AlertTriangle className="h-4 w-4" /></div>}
            <p className="text-xs text-muted-foreground">{lesson.startTime} - {lesson.endTime}</p>
            <p className="font-bold text-lg">{capitalizeWords(lesson.subject)}</p>
            <div className="flex items-center gap-2 mt-1">
                <BookOpen className="h-4 w-4" />
                <p>{capitalizeWords(lesson.classOrGroupName)}</p>
            </div>
        </Button>
    )
}
