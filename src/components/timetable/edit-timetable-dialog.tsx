
"use client";

import { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { collection, doc, writeBatch, query, where, getDocs } from "firebase/firestore";

import { db } from "@/lib/firebase";
import type { Class, Teacher, TimetableEntry } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";

const timeSlots = [
    "08:20", "09:15", "10:10", "11:05", "12:00", "12:55", "13:50", "14:45"
];
const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

const timetableEntrySchema = z.object({
  subject: z.string(),
  teacherId: z.string(),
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

export function EditTimetableDialog({ classData, timetableEntries, teachers, allSubjects, onTimetableUpdated, children }: EditTimetableDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const getInitialSchedule = () => {
    return daysOfWeek.map(day =>
      timeSlots.map((_, periodIndex) => {
        const entry = timetableEntries.find(e => e.day === day && e.period === periodIndex + 1);
        return {
          subject: entry?.subject || "",
          teacherId: entry?.teacherId || "",
        };
      })
    );
  };

  const form = useForm<TimetableFormData>({
    resolver: zodResolver(timetableFormSchema),
    defaultValues: {
      schedule: getInitialSchedule(),
    },
  });

  const { fields } = useFieldArray({
    control: form.control,
    name: "schedule",
  });

  const onSubmit = async (data: TimetableFormData) => {
    setIsSubmitting(true);
    const batch = writeBatch(db);

    try {
        // First, delete existing entries for this class
        const q = query(collection(db, "timetables"), where("classId", "==", classData.id));
        const existingDocsSnapshot = await getDocs(q);
        existingDocsSnapshot.forEach(doc => {
            batch.delete(doc.ref);
        });

        // Then, add the new entries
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
                            <TableHead className="min-w-[120px]">Time / Period</TableHead>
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
                                {daysOfWeek.map((day, dayIndex) => (
                                    <TableCell key={day}>
                                        <div className="flex flex-col gap-2">
                                            <FormField
                                                control={form.control}
                                                name={`schedule.${dayIndex}.${periodIndex}.subject`}
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <Select onValueChange={field.onChange} value={field.value}>
                                                            <FormControl>
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Select Subject" />
                                                                </SelectTrigger>
                                                            </FormControl>
                                                            <SelectContent>
                                                                <SelectItem value="">- None -</SelectItem>
                                                                {allSubjects.map(subject => (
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
                                                        <Select onValueChange={field.onChange} value={field.value}>
                                                            <FormControl>
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Select Teacher" />
                                                                </SelectTrigger>
                                                            </FormControl>
                                                            <SelectContent>
                                                                <SelectItem value="">- None -</SelectItem>
                                                                {teachers.map(teacher => (
                                                                    <SelectItem key={teacher.id} value={teacher.id}>
                                                                        {teacher.firstName} {teacher.lastName}
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </FormItem>
                                                )}
                                            />
                                        </div>
                                    </TableCell>
                                ))}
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
