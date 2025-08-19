
"use client";

import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { doc, updateDoc, getDocs, collection, query, where } from "firebase/firestore";
import { Trash } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import type { StudentGroup, Teacher, Student, TimetableEntry } from "@/lib/types";
import { capitalizeWords } from "@/lib/utils";
import { ScrollArea } from "../ui/scroll-area";
import { Separator } from "../ui/separator";

const lessonSchema = z.object({
    day: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
    startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "HH:MM formatida bo'lishi kerak"),
    endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "HH:MM formatida bo'lishi kerak"),
    roomId: z.coerce.number().optional(),
});

const groupSchema = z.object({
  name: z.string().min(1, "Guruh nomi kiritilishi shart"),
  subject: z.string().min(1, "Fan tanlanishi shart"),
  teacherId: z.string().min(1, "O'qituvchi tanlanishi shart"),
  lessons: z.array(lessonSchema).optional(),
});

type GroupFormData = z.infer<typeof groupSchema>;

type EditGroupDialogProps = {
  group: StudentGroup;
  allTeachers: Teacher[];
  allStudents: Student[];
  allSubjects: string[];
  onGroupUpdated: () => void;
  children: React.ReactNode;
};

const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const roomOptions = Array.from({ length: 50 }, (_, i) => i + 1);
const timeSlots = [
    "08:20", "09:15", "10:10", "11:05",
    "12:50", "13:45", "14:40", "15:35"
];
const lessonDurationMinutes = 45;

const timeToMinutes = (time: string): number => {
    if (!time || !time.includes(':')) return 0;
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
}


export function EditGroupDialog({ group, allTeachers, allStudents, allSubjects, onGroupUpdated, children }: EditGroupDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [allTimetableEntries, setAllTimetableEntries] = useState<TimetableEntry[]>([]);
  const [allGroupSchedules, setAllGroupSchedules] = useState<StudentGroup[]>([]);
  const { toast } = useToast();

  const form = useForm<GroupFormData>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      name: group.name,
      subject: group.subject,
      teacherId: group.teacherId,
      lessons: group.lessons || [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "lessons",
  });
  
  const watchedLessons = form.watch("lessons");

  useEffect(() => {
    if (isOpen) {
        form.reset({
            name: group.name,
            subject: group.subject,
            teacherId: group.teacherId,
            lessons: group.lessons || [],
        });
        
        const fetchSchedules = async () => {
            try {
                const [timetableSnap, groupsSnap] = await Promise.all([
                    getDocs(collection(db, "timetables")),
                    getDocs(query(collection(db, "studentGroups"), where("id", "!=", group.id)))
                ]);
                setAllTimetableEntries(timetableSnap.docs.map(doc => ({id: doc.id, ...doc.data()} as TimetableEntry)));
                const otherGroups = groupsSnap.docs.filter(doc => doc.id !== group.id).map(doc => ({id: doc.id, ...doc.data()} as StudentGroup));
                setAllGroupSchedules(otherGroups);
            } catch (error) {
                console.error("Error fetching all schedules for conflict check:", error);
            }
        }
        fetchSchedules();

    }
  }, [isOpen, group, form]);


  const onSubmit = async (data: GroupFormData) => {
    setIsSubmitting(true);
    try {
      const groupRef = doc(db, "studentGroups", group.id);
      await updateDoc(groupRef, {
          name: data.name,
          subject: data.subject,
          teacherId: data.teacherId,
          lessons: data.lessons || [],
      });
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `Guruh "${data.name}" ma'lumotlari yangilandi.`,
      });
      onGroupUpdated();
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating group: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "Guruhni yangilashda xatolik yuz berdi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const isRoomBooked = (day: string, startTime: string, endTime: string, roomId: number, currentIndex: number) => {
    if (!startTime || !endTime || !roomId) return false;

    const startMinutes = timeToMinutes(startTime);
    const endMinutes = timeToMinutes(endTime);

    // Check against other lessons within the currently edited form
    const formConflict = watchedLessons?.some((lesson, index) => {
      if (index === currentIndex || !lesson.roomId || !lesson.startTime || !lesson.endTime) return false;
      
      const lessonStartMinutes = timeToMinutes(lesson.startTime);
      const lessonEndMinutes = timeToMinutes(lesson.endTime);

      const isSameDay = lesson.day === day;
      const isSameRoom = lesson.roomId === roomId;
      const isOverlapping = startMinutes < lessonEndMinutes && lessonStartMinutes < endMinutes;
      
      return isSameDay && isSameRoom && isOverlapping;
    });

    if (formConflict) return true;

    // Check against other student groups
    const groupConflict = allGroupSchedules.some(g => 
        (g.lessons || []).some(lesson => {
            if (!lesson.roomId || !lesson.startTime || !lesson.endTime) return false;
             
            const lessonStartMinutes = timeToMinutes(lesson.startTime);
            const lessonEndMinutes = timeToMinutes(lesson.endTime);

            const isSameDay = lesson.day === day;
            const isSameRoom = lesson.roomId === roomId;
            const isOverlapping = startMinutes < lessonEndMinutes && lessonStartMinutes < endMinutes;

            return isSameDay && isSameRoom && isOverlapping;
        })
    );

    if(groupConflict) return true;

    // Check against regular timetable
    const regularTimetableConflict = allTimetableEntries.some(entry => {
        if (!entry.roomId || !entry.period) return false;
        
        const lessonStartMinutes = timeToMinutes(timeSlots[entry.period - 1]);
        const lessonEndMinutes = lessonStartMinutes + lessonDurationMinutes;

        const isSameDay = entry.day === day;
        const isSameRoom = entry.roomId === roomId;
        const isOverlapping = startMinutes < lessonEndMinutes && lessonStartMinutes < endMinutes;

        return isSameDay && isSameRoom && isOverlapping;
    });

    return regularTimetableConflict;
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Guruhni tahrirlash: {capitalizeWords(group.name)}</DialogTitle>
          <DialogDescription>
            Guruh ma'lumotlarini, a'zolarini va dars jadvalini boshqaring.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <ScrollArea className="h-[65vh] p-1 pr-4">
               <div className="space-y-6">
                {/* Basic Info */}
                 <div>
                    <h3 className="text-lg font-medium mb-4">Asosiy ma'lumotlar</h3>
                     <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                       <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem><FormLabel>Guruh Nomi</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="subject" render={({ field }) => (
                            <FormItem><FormLabel>Fan</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl><SelectContent>{allSubjects.map(s=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select><FormMessage/></FormItem>
                        )}/>
                         <FormField control={form.control} name="teacherId" render={({ field }) => (
                            <FormItem><FormLabel>O'qituvchi</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl><SelectContent>{allTeachers.map(t=><SelectItem key={t.id} value={t.id}>{capitalizeWords(`${t.firstName} ${t.lastName}`)}</SelectItem>)}</SelectContent></Select><FormMessage/></FormItem>
                        )}/>
                     </div>
                 </div>
                 
                 <Separator/>

                 {/* Student Management */}
                 <div>
                    <h3 className="text-lg font-medium mb-4">O'quvchilarni boshqarish</h3>
                     <p className="text-sm text-muted-foreground">Bu funksiya keyingi bosqichda qo'shiladi.</p>
                 </div>

                 <Separator/>

                 {/* Schedule Management */}
                 <div>
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-medium">Dars jadvali</h3>
                        <Button type="button" variant="outline" onClick={() => append({day: 'Monday', startTime: "09:00", endTime: "10:30", roomId: undefined })}>
                            Yangi dars qo'shish
                        </Button>
                    </div>
                     <div className="space-y-4">
                        {fields.map((field, index) => {
                             const currentLesson = watchedLessons?.[index];
                             return (
                             <div key={field.id} className="grid grid-cols-5 items-end gap-2 p-2 border rounded-lg">
                                <FormField control={form.control} name={`lessons.${index}.day`} render={({field}) => (
                                    <FormItem><FormLabel>Hafta kuni</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl><SelectContent>{daysOfWeek.map(d=><SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select><FormMessage/></FormItem>
                                )}/>
                                <FormField control={form.control} name={`lessons.${index}.startTime`} render={({field}) => (
                                    <FormItem><FormLabel>Boshlanish vaqti</FormLabel><FormControl><Input type="time" {...field}/></FormControl><FormMessage/></FormItem>
                                )}/>
                                <FormField control={form.control} name={`lessons.${index}.endTime`} render={({field}) => (
                                    <FormItem><FormLabel>Tugash vaqti</FormLabel><FormControl><Input type="time" {...field}/></FormControl><FormMessage/></FormItem>
                                )}/>
                                <FormField control={form.control} name={`lessons.${index}.roomId`} render={({field}) => (
                                    <FormItem><FormLabel>Xona</FormLabel><Select onValueChange={(v) => field.onChange(parseInt(v))} value={field.value?.toString()}><FormControl><SelectTrigger><SelectValue placeholder="Xona..."/></SelectTrigger></FormControl><SelectContent>{roomOptions.map(r => {
                                        const isBooked = currentLesson ? isRoomBooked(currentLesson.day, currentLesson.startTime, currentLesson.endTime, r, index) : false;
                                        return (
                                            <SelectItem key={r} value={r.toString()} disabled={isBooked}>
                                                {r} {isBooked && '(Band)'}
                                            </SelectItem>
                                        )
                                    })}</SelectContent></Select><FormMessage/></FormItem>
                                )}/>
                                <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                                    <Trash className="h-4 w-4 text-destructive"/>
                                </Button>
                             </div>
                             )
                        })}
                        {fields.length === 0 && <p className="text-sm text-center text-muted-foreground py-4">Hozircha darslar qo'shilmagan.</p>}
                     </div>
                 </div>

               </div>
            </ScrollArea>
            <DialogFooter className="pt-6">
              <DialogClose asChild>
                <Button type="button" variant="ghost">Bekor qilish</Button>
              </DialogClose>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saqlanmoqda..." : "O'zgarishlarni saqlash"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
