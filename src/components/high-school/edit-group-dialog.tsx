
"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { doc, updateDoc, getDocs, collection, query, where } from "firebase/firestore";
import { Trash, X, ArrowLeft, ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
import type { StudentGroup, Teacher, Student, TimetableEntry, Class, Room } from "@/lib/types";
import { capitalizeWords } from "@/lib/utils";
import { ScrollArea } from "../ui/scroll-area";
import { Separator } from "../ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { DeleteGroupDialog } from "./delete-group-dialog";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Badge } from "../ui/badge";

const lessonSchema = z.object({
    day: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
    startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "HH:MM formatida bo'lishi kerak"),
    endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "HH:MM formatida bo'lishi kerak"),
    roomId: z.string().optional(),
});

const groupSchema = z.object({
  name: z.string().min(1, "Guruh nomi kiritilishi shart"),
  subject: z.string().min(1, "Fan tanlanishi shart"),
  teacherId: z.string().min(1, "O'qituvchi tanlanishi shart"),
  type: z.enum(['major', 'compulsory'], { required_error: "Guruh turini tanlang" }),
  studentIds: z.array(z.string()).optional(),
  lessons: z.array(lessonSchema).optional(),
});

type GroupFormData = z.infer<typeof groupSchema>;

type EditGroupDialogProps = {
  group: StudentGroup;
  allTeachers: Teacher[];
  allStudents: Student[];
  allSubjects: string[];
  allClasses: Class[];
  onClose: () => void;
};

const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

const timeToMinutes = (time: string): number => {
    if (!time || !time.includes(':')) return 0;
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
}

export function EditGroupDialog({ group, allTeachers, allStudents, allSubjects, allClasses, onClose }: EditGroupDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [otherGroupSchedules, setOtherGroupSchedules] = useState<StudentGroup[]>([]);
  const [allRooms, setAllRooms] = useState<Room[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterClassId, setFilterClassId] = useState("all");
  const { toast } = useToast();

  const form = useForm<GroupFormData>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      name: group.name,
      subject: group.subject,
      teacherId: group.teacherId,
      type: group.type,
      studentIds: group.studentIds || [],
      lessons: group.lessons || [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "lessons",
  });
  
  const watchedLessons = form.watch("lessons");
  const watchedStudentIds = form.watch("studentIds") || [];
  
  const getClassName = (classId: string) => {
    const cls = allClasses.find(c => c.id === classId);
    return cls ? cls.name : "N/A";
  }

  useEffect(() => {
    const fetchSchedules = async () => {
        try {
            const [groupsSnap, roomsSnap] = await Promise.all([
                 getDocs(query(collection(db, "studentGroups"), where("__name__", "!=", group.id))),
                 getDocs(collection(db, "rooms"))
            ]);
           
            setOtherGroupSchedules(groupsSnap.docs.map(doc => ({id: doc.id, ...doc.data()} as StudentGroup)));
            setAllRooms(roomsSnap.docs.map(doc => ({id: doc.id, ...doc.data()} as Room)).sort((a,b) => a.number.localeCompare(b.number)));
        } catch (error) {
            console.error("Error fetching other group schedules:", error);
        }
    }
    fetchSchedules();
  }, [group.id]);


  const onSubmit = async (data: GroupFormData) => {
    setIsSubmitting(true);
    try {
      const groupRef = doc(db, "studentGroups", group.id);
      await updateDoc(groupRef, {
          name: data.name,
          subject: data.subject,
          teacherId: data.teacherId,
          type: data.type,
          studentIds: data.studentIds || [],
          lessons: data.lessons || [],
      });
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `Guruh "${data.name}" ma'lumotlari yangilandi.`,
      });
      onClose();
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
  
  const isRoomBooked = (day: string, startTime: string, endTime: string, roomId: string, currentIndex: number): boolean => {
    if (!startTime || !endTime || !roomId) return false;

    const startMinutes = timeToMinutes(startTime);
    const endMinutes = timeToMinutes(endTime);
    if (startMinutes >= endMinutes) return false;

    const formConflict = watchedLessons?.some((lesson, index) => {
      if (index === currentIndex || !lesson.roomId || !lesson.startTime || !lesson.endTime) return false;
      
      const lessonStartMinutes = timeToMinutes(lesson.startTime);
      const lessonEndMinutes = timeToMinutes(lesson.endTime);
      if (lessonStartMinutes >= lessonEndMinutes) return false;

      return day === lesson.day && roomId === lesson.roomId && startMinutes < lessonEndMinutes && lessonStartMinutes < endMinutes;
    });
    if (formConflict) return true;

    const otherGroupConflict = otherGroupSchedules.some(g => 
        (g.lessons || []).some(lesson => {
            if (!lesson.roomId || !lesson.startTime || !lesson.endTime) return false;
             
            const lessonStartMinutes = timeToMinutes(lesson.startTime);
            const lessonEndMinutes = timeToMinutes(lesson.endTime);
            if (lessonStartMinutes >= lessonEndMinutes) return false;

            return day === lesson.day && roomId === lesson.roomId && startMinutes < lessonEndMinutes && lessonStartMinutes < endMinutes;
        })
    );
    return otherGroupConflict;
  }
  
  const handleStudentToggle = (studentId: string, isInGroup: boolean) => {
    const currentStudentIds = form.getValues("studentIds") || [];
    const newStudentIds = isInGroup
      ? currentStudentIds.filter(id => id !== studentId)
      : [...currentStudentIds, studentId];
    form.setValue("studentIds", newStudentIds, { shouldValidate: true, shouldDirty: true });
  };
  
  const { availableStudents, groupMembers } = useMemo(() => {
    const groupStudentIds = new Set(watchedStudentIds);
    const groupMembers = allStudents.filter(s => groupStudentIds.has(s.id));
    
    let baseAvailableStudents = allStudents.filter(s => !groupStudentIds.has(s.id));
    
    const filteredAvailableStudents = baseAvailableStudents.filter(s => {
         const classMatch = filterClassId === 'all' || s.classId === filterClassId;
         const nameMatch = `${s.firstName} ${s.lastName}`.toLowerCase().includes(searchQuery.toLowerCase());
         return classMatch && nameMatch;
    });

    return { availableStudents: filteredAvailableStudents, groupMembers };
  }, [allStudents, watchedStudentIds, searchQuery, filterClassId]);


  return (
    <Dialog open={true} onOpenChange={(open) => !open && onClose()}>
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
                 <div>
                    <h3 className="text-lg font-medium mb-4">Asosiy ma'lumotlar</h3>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                       <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem><FormLabel>Guruh Nomi</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="subject" render={({ field }) => (
                            <FormItem><FormLabel>Fan</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl><SelectContent>{allSubjects.map(s=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select><FormMessage/></FormItem>
                        )}/>
                         <FormField control={form.control} name="teacherId" render={({ field }) => (
                            <FormItem><FormLabel>O'qituvchi</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl><SelectContent>{allTeachers.map(t=><SelectItem key={t.id} value={t.id}>{capitalizeWords(`${t.firstName} ${t.lastName}`)}</SelectItem>)}</SelectContent></Select><FormMessage/></FormItem>
                        )}/>
                        <FormField
                            control={form.control}
                            name="type"
                            render={({ field }) => (
                                <FormItem className="space-y-2">
                                <FormLabel>Guruh turi</FormLabel>
                                <FormControl>
                                    <RadioGroup
                                    onValueChange={field.onChange}
                                    value={field.value}
                                    className="flex space-x-4 items-center h-10"
                                    >
                                    <FormItem className="flex items-center space-x-2 space-y-0">
                                        <FormControl>
                                        <RadioGroupItem value="major" />
                                        </FormControl>
                                        <FormLabel className="font-normal">Asosiy fan</FormLabel>
                                    </FormItem>
                                    <FormItem className="flex items-center space-x-2 space-y-0">
                                        <FormControl>
                                        <RadioGroupItem value="compulsory" />
                                        </FormControl>
                                        <FormLabel className="font-normal">Majburiy fan</FormLabel>
                                    </FormItem>
                                    </RadioGroup>
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                            />
                     </div>
                 </div>
                 
                 <Separator/>

                 <div>
                    <h3 className="text-lg font-medium mb-4">O'quvchilarni boshqarish</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="border rounded-lg p-2">
                           <h4 className="text-sm font-semibold mb-2 p-2">Mavjud o'quvchilar ({availableStudents.length})</h4>
                            <div className="flex gap-2 mb-2">
                               <Input placeholder="Qidirish..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="flex-1"/>
                               <Select value={filterClassId} onValueChange={setFilterClassId}>
                                   <SelectTrigger className="w-[180px]">
                                       <SelectValue placeholder="Sinfni tanlang" />
                                   </SelectTrigger>
                                   <SelectContent>
                                       <SelectItem value="all">Barcha sinflar</SelectItem>
                                       {allClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                   </SelectContent>
                               </Select>
                            </div>
                           <ScrollArea className="h-52">
                                <div className="space-y-1">
                                    {availableStudents.length > 0 ? availableStudents.map(student => (
                                        <div key={student.id} className="flex items-center justify-between p-2 rounded-md hover:bg-secondary">
                                            <div className="flex items-center gap-2">
                                                <Avatar className="h-8 w-8"><AvatarImage src={student.avatarUrl}/><AvatarFallback>{student.firstName[0]}</AvatarFallback></Avatar>
                                                <div className="flex-grow">
                                                    <span className="text-sm font-medium">{capitalizeWords(student.firstName)} {capitalizeWords(student.lastName)}</span>
                                                    <p className="text-xs text-muted-foreground">{getClassName(student.classId)}</p>
                                                    <div className="flex flex-wrap gap-1 mt-1">
                                                        {(student.majorSubjects || []).map(subject => (
                                                            <Badge key={subject} variant="default" className="text-[10px] px-1 py-0">{subject}</Badge>
                                                        ))}
                                                        {(student.compulsorySubjects || []).map(subject => (
                                                            <Badge key={subject} variant="secondary" className="text-[10px] px-1 py-0">{subject}</Badge>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                            <Button type="button" size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => handleStudentToggle(student.id, false)}>
                                                <ArrowRight className="h-4 w-4 text-green-500" />
                                            </Button>
                                        </div>
                                    )) : <p className="text-xs text-center text-muted-foreground p-4">O'quvchi topilmadi.</p>}
                                </div>
                           </ScrollArea>
                        </div>
                        <div className="border rounded-lg p-2">
                           <h4 className="text-sm font-semibold mb-2 p-2">Guruh a'zolari ({groupMembers.length})</h4>
                           <ScrollArea className="h-[270px]">
                               <div className="space-y-1">
                                   {groupMembers.length > 0 ? groupMembers.map(student => (
                                       <div key={student.id} className="flex items-center justify-between p-2 rounded-md hover:bg-secondary">
                                           <div className="flex items-center gap-2">
                                                <Avatar className="h-8 w-8"><AvatarImage src={student.avatarUrl}/><AvatarFallback>{student.firstName[0]}</AvatarFallback></Avatar>
                                                <div className="flex-grow">
                                                    <span className="text-sm font-medium">{capitalizeWords(student.firstName)} {capitalizeWords(student.lastName)}</span>
                                                    <p className="text-xs text-muted-foreground">{getClassName(student.classId)}</p>
                                                    <div className="flex flex-wrap gap-1 mt-1">
                                                        {(student.majorSubjects || []).map(subject => (
                                                            <Badge key={subject} variant="default" className="text-[10px] px-1 py-0">{subject}</Badge>
                                                        ))}
                                                        {(student.compulsorySubjects || []).map(subject => (
                                                            <Badge key={subject} variant="secondary" className="text-[10px] px-1 py-0">{subject}</Badge>
                                                        ))}
                                                    </div>
                                                </div>
                                           </div>
                                           <Button type="button" size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => handleStudentToggle(student.id, true)}>
                                                <ArrowLeft className="h-4 w-4 text-destructive"/>
                                           </Button>
                                       </div>
                                   )) : <p className="text-xs text-center text-muted-foreground p-4">Guruhga o'quvchi qo'shilmagan.</p>}
                               </div>
                           </ScrollArea>
                        </div>
                    </div>
                 </div>

                 <Separator/>

                 <div>
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-medium">Dars jadvali</h3>
                        <Button type="button" variant="outline" onClick={() => append({day: 'Monday', startTime: "09:00", endTime: "09:45", roomId: undefined })}>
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
                                    <FormItem><FormLabel>Xona</FormLabel><Select onValueChange={(v) => field.onChange(v === "none" ? undefined : v)} value={field.value?.toString()}><FormControl><SelectTrigger><SelectValue placeholder="Xona..."/></SelectTrigger></FormControl><SelectContent>{allRooms.map(r => {
                                        const isBooked = currentLesson ? isRoomBooked(currentLesson.day, currentLesson.startTime, currentLesson.endTime, r.id, index) : false;
                                        return (
                                            <SelectItem key={r.id} value={r.id} disabled={isBooked}>
                                                {r.number} - {r.name} {isBooked && '(Band)'}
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
            <DialogFooter className="pt-6 justify-between">
                <DeleteGroupDialog
                    groupId={group.id}
                    groupName={group.name}
                    onGroupDeleted={onClose}
                >
                    <Button type="button" variant="destructive">
                        <Trash className="mr-2 h-4 w-4"/>
                        Guruhni o'chirish
                    </Button>
                </DeleteGroupDialog>
                <div className="flex gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Bekor qilish</Button>
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? "Saqlanmoqda..." : "O'zgarishlarni saqlash"}
                    </Button>
                </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
