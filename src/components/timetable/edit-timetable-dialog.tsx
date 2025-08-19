
"use client";

import * as React from "react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { collection, doc, writeBatch, query, where, getDocs } from "firebase/firestore";

import { db } from "@/lib/firebase";
import type { Class, Teacher, TimetableEntry, StudentGroup, Room } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { capitalizeWords } from "@/lib/utils";

const timeSlots = [
    "08:20", "09:15", "10:10", "11:05",
    "12:50", "13:45", "14:40", "15:35"
];
const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;
const lessonDurationMinutes = 45;

const timetableEntrySchema = z.object({
  subject: z.string().optional(),
  teacherId: z.string().optional(),
  roomId: z.string().optional(),
});

const timetableFormSchema = z.object({
  schedule: z.array(z.array(timetableEntrySchema)),
});

type TimetableFormData = z.infer<typeof timetableFormSchema>;

type EditTimetableDialogProps = {
  classData: Class;
  timetableEntries: TimetableEntry[];
  teachers: Teacher[];
  allSubjects: string[];
  onTimetableUpdated: () => void;
  children: React.ReactNode;
};

const timeToMinutes = (time: string): number => {
    if (!time || !time.includes(':')) return 0;
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
}

export function EditTimetableDialog({ classData, timetableEntries, teachers, allSubjects, onTimetableUpdated, children }: EditTimetableDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [allTimetableEntries, setAllTimetableEntries] = useState<TimetableEntry[]>([]);
  const [allGroupSchedules, setAllGroupSchedules] = useState<StudentGroup[]>([]);
  const [allRooms, setAllRooms] = useState<Room[]>([]);
  const { toast } = useToast();

  const getInitialSchedule = React.useCallback(() => {
    return daysOfWeek.map(day =>
      timeSlots.map((_, periodIndex) => {
        const entry = timetableEntries.find(e => e.day === day && e.period === periodIndex + 1);
        return {
          subject: entry?.subject || "",
          teacherId: entry?.teacherId || "",
          roomId: entry?.roomId || undefined,
        };
      })
    );
  }, [timetableEntries]);

  const form = useForm<TimetableFormData>({
    resolver: zodResolver(timetableFormSchema),
    defaultValues: {
      schedule: getInitialSchedule(),
    },
  });
  
  const watchedSchedule = form.watch('schedule');

  React.useEffect(() => {
    if(isOpen) {
        form.reset({ schedule: getInitialSchedule() });
        const fetchAllSchedules = async () => {
             try {
                const [timetableSnap, groupsSnap, roomsSnap] = await Promise.all([
                    getDocs(query(collection(db, "timetables"), where("classId", "!=", classData.id))),
                    getDocs(collection(db, "studentGroups")),
                    getDocs(collection(db, "rooms"))
                ]);
                const otherTimetableEntries = timetableSnap.docs.map(doc => ({id: doc.id, ...doc.data()} as TimetableEntry));
                setAllTimetableEntries(otherTimetableEntries);
                setAllGroupSchedules(groupsSnap.docs.map(doc => ({id: doc.id, ...doc.data()} as StudentGroup)));
                setAllRooms(roomsSnap.docs.map(doc => ({id: doc.id, ...doc.data()} as Room)).sort((a,b) => a.number.localeCompare(b.number)));
            } catch (error) {
                console.error("Error fetching all schedules for conflict check:", error);
            }
        }
        fetchAllSchedules();
    }
  }, [isOpen, timetableEntries, classData, form, getInitialSchedule]);


  const onSubmit = async (data: TimetableFormData) => {
    setIsSubmitting(true);
    const batch = writeBatch(db);

    try {
        const q = query(collection(db, "timetables"), where("classId", "==", classData.id));
        const existingDocsSnapshot = await getDocs(q);
        existingDocsSnapshot.forEach(doc => {
            batch.delete(doc.ref);
        });

        data.schedule.forEach((daySchedule, dayIndex) => {
            daySchedule.forEach((entry, periodIndex) => {
                if (entry.subject && entry.teacherId) {
                    const newEntry: Omit<TimetableEntry, 'id'> = {
                        classId: classData.id,
                        day: daysOfWeek[dayIndex],
                        period: periodIndex + 1,
                        subject: entry.subject,
                        teacherId: entry.teacherId,
                    };
                    if (entry.roomId) {
                        newEntry.roomId = entry.roomId;
                    }
                    const docRef = doc(collection(db, "timetables"));
                    batch.set(docRef, newEntry);
                }
            });
        });

        await batch.commit();

        toast({
            title: "Success!",
            description: `Timetable for class ${classData.name} has been updated.`,
        });
        onTimetableUpdated();
        setIsOpen(false);
    } catch (error) {
        console.error("Error updating timetable: ", error);
        toast({
            variant: "destructive",
            title: "Error!",
            description: "Failed to update the timetable.",
        });
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const getSortedSubjectsForDay = (dayIndex: number) => {
      const daySchedule = watchedSchedule?.[dayIndex] || [];
      const usedSubjects = daySchedule.map(entry => entry.subject).filter(Boolean) as string[];
      const uniqueUsedSubjects = [...new Set(usedSubjects)];

      const otherSubjects = allSubjects.filter(s => !uniqueUsedSubjects.includes(s));

      return [...uniqueUsedSubjects, ...otherSubjects];
  }

 const isRoomBooked = (day: (typeof daysOfWeek)[number], period: number, roomId: string) => {
    const periodStartMinutes = timeToMinutes(timeSlots[period - 1]);
    const periodEndMinutes = periodStartMinutes + lessonDurationMinutes;

    // Check against other regular timetable entries
    const regularTimetableConflict = allTimetableEntries.some(entry =>
        entry.day === day &&
        entry.period === period &&
        entry.roomId === roomId
    );
    if(regularTimetableConflict) return true;
    
    // Check against high school group schedules
    const groupConflict = allGroupSchedules.some(g => 
        (g.lessons || []).some(lesson => {
            if (!lesson.roomId || !lesson.startTime || !lesson.endTime) return false;
             
            const lessonStartMinutes = timeToMinutes(lesson.startTime);
            const lessonEndMinutes = timeToMinutes(lesson.endTime);

            const isSameDay = lesson.day === day;
            const isSameRoom = lesson.roomId === roomId;
            const isOverlapping = periodStartMinutes < lessonEndMinutes && lessonStartMinutes < periodEndMinutes;

            return isSameDay && isSameRoom && isOverlapping;
        })
    );

    return groupConflict;
  };


  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-7xl">
        <DialogHeader>
          <DialogTitle>Edit Timetable for {classData.name}</DialogTitle>
          <DialogDescription>
            Update the weekly schedule. Select a subject and teacher for each time slot.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <ScrollArea className="h-[60vh] border rounded-md">
                <Table>
                    <TableHeader className="sticky top-0 bg-background z-10">
                        <TableRow>
                            <TableHead className="w-[120px]">Time / Period</TableHead>
                            {daysOfWeek.map(day => <TableHead key={day}>{day}</TableHead>)}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                         {timeSlots.map((slot, periodIndex) => (
                             <TableRow key={slot}>
                                <TableCell className="font-medium">
                                    <div className="text-sm">{periodIndex + 1}-soat</div>
                                    <div className="text-xs text-muted-foreground">{slot}</div>
                                </TableCell>
                                {daysOfWeek.map((day, dayIndex) => {
                                    const selectedSubject = watchedSchedule?.[dayIndex]?.[periodIndex]?.subject;
                                    const filteredTeachers = selectedSubject
                                        ? teachers.filter(t => t.subjects && Array.isArray(t.subjects) && t.subjects.map(s => s.toLowerCase()).includes(selectedSubject.toLowerCase()))
                                        : [];
                                    const sortedSubjects = getSortedSubjectsForDay(dayIndex);
                                    
                                    return (
                                    <TableCell key={`${day}-${periodIndex}`}>
                                        <div className="flex flex-col gap-2">
                                            <FormField
                                                control={form.control}
                                                name={`schedule.${dayIndex}.${periodIndex}.subject`}
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <Select 
                                                            onValueChange={(value) => {
                                                                field.onChange(value === "none" ? "" : value);
                                                                form.setValue(`schedule.${dayIndex}.${periodIndex}.teacherId`, "");
                                                                form.setValue(`schedule.${dayIndex}.${periodIndex}.roomId`, undefined);
                                                            }} 
                                                            value={field.value}
                                                        >
                                                            <FormControl>
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Select Subject" />
                                                                </SelectTrigger>
                                                            </FormControl>
                                                            <SelectContent>
                                                                <SelectItem value="none">- Dars yo'q -</SelectItem>
                                                                {sortedSubjects.map(subject => (
                                                                    <SelectItem key={subject} value={subject}>{subject}</SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </FormItem>
                                                )}
                                            />
                                            <FormField
                                                control={form.control}
                                                name={`schedule.${dayIndex}.${periodIndex}.teacherId`}
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <Select 
                                                            onValueChange={field.onChange} 
                                                            value={field.value || ""}
                                                            disabled={!selectedSubject}
                                                        >
                                                            <FormControl>
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Select Teacher" />
                                                                </SelectTrigger>
                                                            </FormControl>
                                                            <SelectContent>
                                                                {filteredTeachers.map(teacher => (
                                                                    <SelectItem key={teacher.id} value={teacher.id}>
                                                                        {capitalizeWords(`${teacher.firstName} ${teacher.lastName}`)}
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </FormItem>
                                                )}
                                            />
                                             <FormField
                                                control={form.control}
                                                name={`schedule.${dayIndex}.${periodIndex}.roomId`}
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <Select 
                                                            onValueChange={(value) => field.onChange(value === "none" ? undefined : value)}
                                                            value={field.value ?? undefined}
                                                            disabled={!selectedSubject}
                                                        >
                                                            <FormControl>
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Select Room" />
                                                                </SelectTrigger>
                                                            </FormControl>
                                                            <SelectContent>
                                                                 <SelectItem value="none">- Xona yo'q -</SelectItem>
                                                                {allRooms.map(room => {
                                                                    const isBooked = isRoomBooked(day, periodIndex + 1, room.id);
                                                                    return (
                                                                        <SelectItem key={room.id} value={room.id} disabled={isBooked}>
                                                                            {room.number} - {room.name} {isBooked && '(Band)'}
                                                                        </SelectItem>
                                                                    )
                                                                })}
                                                            </SelectContent>
                                                        </Select>
                                                    </FormItem>
                                                )}
                                            />
                                        </div>
                                    </TableCell>
                                    )
                                })}
                             </TableRow>
                         ))}
                    </TableBody>
                </Table>
            </ScrollArea>
            <DialogFooter className="pt-6">
                <DialogClose asChild>
                    <Button type="button" variant="ghost">Cancel</Button>
                </DialogClose>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Saving..." : "Save Changes"}
                </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
