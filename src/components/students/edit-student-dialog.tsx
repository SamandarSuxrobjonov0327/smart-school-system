
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { doc, updateDoc, getDocs, collection, arrayUnion, arrayRemove, writeBatch } from "firebase/firestore";
import { parse, format } from "date-fns";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import type { Student, StudentGroup, Teacher } from "@/lib/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { capitalizeWords } from "@/lib/utils";

const studentSchema = z.object({
  firstName: z.string().min(1, "Ism kiritilishi shart"),
  lastName: z.string().min(1, "Familiya kiritilishi shart"),
  dateOfBirth: z.string().regex(/^\d{2}\.\d{2}\.\d{4}$/, "Sana kk.oo.yyyy formatida bo'lishi kerak"),
  admissionDate: z.string().refine((val) => !isNaN(Date.parse(val)), { message: "Sana yaroqli bo'lishi kerak" }),
  parentEmail: z.string().email("Yaroqli email manzilini kiriting").optional(),
  fatherName: z.string().min(1, "Otasining ismi kiritilishi shart"),
  motherName: z.string().min(1, "Onasining ismi kiritilishi shart"),
  phone1: z.string().min(1, "Kamida bitta raqam kiritilishi shart"),
  phone2: z.string().optional(),
  phone3: z.string().optional(),
  address: z.string().optional(),
  status: z.enum(['active', 'inactive', 'waiting_list']),
  academicTrack: z.enum(['local', 'abroad']).optional(),
  majorSubject1: z.string().optional(),
  majorGroup1: z.string().optional(),
  majorSubject2: z.string().optional(),
  majorGroup2: z.string().optional(),
  compulsorySubject1: z.string().optional(),
  compulsoryGroup1: z.string().optional(),
  compulsorySubject2: z.string().optional(),
  compulsoryGroup2: z.string().optional(),
  compulsorySubject3: z.string().optional(),
  compulsoryGroup3: z.string().optional(),
}).refine(data => {
    if (data.academicTrack === 'local') {
        return data.compulsorySubject1 && data.compulsoryGroup1;
    }
    if (data.academicTrack === 'abroad') {
         return data.compulsorySubject1 && data.compulsoryGroup1 && data.compulsorySubject2 && data.compulsoryGroup2;
    }
    return true;
}, {
    message: "Yo'nalishga qarab majburiy fanlar soni noto'g'ri.",
    path: ["compulsoryGroup1"]
});

type StudentFormData = z.infer<typeof studentSchema>;

type EditStudentDialogProps = {
  student: Student;
  onStudentUpdated: () => void;
  children: React.ReactNode;
};

export function EditStudentDialog({ student, onStudentUpdated, children }: EditStudentDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [majorGroups, setMajorGroups] = useState<StudentGroup[]>([]);
  const [compulsoryGroups, setCompulsoryGroups] = useState<StudentGroup[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const { toast } = useToast();

  const isHighSchoolStudent = !!student.academicTrack;

  const getInitialValues = (): StudentFormData => {
    const studentGroupIds = student.groupIds || [];
    const majorsInStudent = majorGroups.filter(g => studentGroupIds.includes(g.id));
    const compulsoriesInStudent = compulsoryGroups.filter(g => studentGroupIds.includes(g.id));

    return {
      firstName: student.firstName || "",
      lastName: student.lastName || "",
      dateOfBirth: student.dateOfBirth ? format(new Date(student.dateOfBirth.split('.').reverse().join('-')), 'dd.MM.yyyy') : "",
      admissionDate: student.admissionDate || "",
      parentEmail: student.parentEmail || "",
      fatherName: student.fatherName || "",
      motherName: student.motherName || "",
      phone1: student.phoneNumbers?.[0] || "",
      phone2: student.phoneNumbers?.[1] || "",
      phone3: student.phoneNumbers?.[2] || "",
      address: student.address || "",
      status: student.status,
      academicTrack: student.academicTrack || undefined,
      majorSubject1: majorsInStudent[0]?.subject || undefined,
      majorGroup1: majorsInStudent[0]?.id || undefined,
      majorSubject2: majorsInStudent[1]?.subject || undefined,
      majorGroup2: majorsInStudent[1]?.id || undefined,
      compulsorySubject1: compulsoriesInStudent[0]?.subject || undefined,
      compulsoryGroup1: compulsoriesInStudent[0]?.id || undefined,
      compulsorySubject2: compulsoriesInStudent[1]?.subject || undefined,
      compulsoryGroup2: compulsoriesInStudent[1]?.id || undefined,
      compulsorySubject3: compulsoriesInStudent[2]?.subject || undefined,
      compulsoryGroup3: compulsoriesInStudent[2]?.id || undefined,
    }
  }


  const form = useForm<StudentFormData>({
    resolver: zodResolver(studentSchema),
    defaultValues: getInitialValues()
  });

  useEffect(() => {
    const fetchData = async () => {
        if (isOpen && isHighSchoolStudent) {
            try {
                const [groupsSnapshot, teachersSnapshot] = await Promise.all([
                     getDocs(collection(db, "studentGroups")),
                     getDocs(collection(db, "teachers"))
                ]);
                const allGroups = groupsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudentGroup));
                setMajorGroups(allGroups.filter(g => g.type === 'major'));
                setCompulsoryGroups(allGroups.filter(g => g.type === 'compulsory'));

                const teacherData = teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
                setTeachers(teacherData);
            } catch (error) {
                console.error("Error fetching data for dialog:", error);
            }
        }
    }
    fetchData();
  }, [isOpen, isHighSchoolStudent]);
  
   useEffect(() => {
    if (isOpen) {
      form.reset(getInitialValues());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, student, majorGroups, compulsoryGroups, form]);

  const watchedMajorSubject1 = form.watch("majorSubject1");
  const watchedMajorSubject2 = form.watch("majorSubject2");
  const watchedCompulsorySubject1 = form.watch("compulsorySubject1");
  const watchedCompulsorySubject2 = form.watch("compulsorySubject2");
  const watchedCompulsorySubject3 = form.watch("compulsorySubject3");
  const watchedAcademicTrack = form.watch("academicTrack");
  
  const majorSubjectsList = [...new Set(majorGroups.map(g => g.subject))];
  const compulsorySubjectsList = [...new Set(compulsoryGroups.map(g => g.subject))];

  const getTeacherName = (teacherId: string) => {
    const teacher = teachers.find(t => t.id === teacherId);
    return teacher ? capitalizeWords(`${teacher.firstName} ${teacher.lastName}`) : 'Noma\'lum';
  }

  const handleDateInputChange = (e: React.ChangeEvent<HTMLInputElement>, fieldChange: (value: string) => void) => {
    let value = e.target.value.replace(/[^\d]/g, '');
    if (value.length > 8) value = value.slice(0, 8);
    if (value.length > 4) value = `${value.slice(0, 2)}.${value.slice(2, 4)}.${value.slice(4)}`;
    else if (value.length > 2) value = `${value.slice(0, 2)}.${value.slice(2)}`;
    fieldChange(value);
  };

  const onSubmit = async (data: StudentFormData) => {
    setIsSubmitting(true);
    const batch = writeBatch(db);
    const studentRef = doc(db, "students", student.id);
    
    try {
      const phoneNumbers = [data.phone1, data.phone2, data.phone3].filter(Boolean) as string[];
      
      const updateData: Partial<Student> = {
        firstName: data.firstName,
        lastName: data.lastName,
        dateOfBirth: data.dateOfBirth,
        admissionDate: data.admissionDate,
        parentEmail: data.parentEmail,
        fatherName: data.fatherName,
        motherName: data.motherName,
        phoneNumbers: phoneNumbers,
        address: data.address,
        status: data.status,
      };

      if (isHighSchoolStudent) {
        updateData.academicTrack = data.academicTrack;
        const majorSubjects = [data.majorSubject1, data.majorSubject2].filter(Boolean);
        let compulsorySubjects = [data.compulsorySubject1, data.compulsorySubject2];
        if (data.academicTrack === 'local') {
          compulsorySubjects.push(data.compulsorySubject3);
        }
        compulsorySubjects = compulsorySubjects.filter(Boolean);

        updateData.majorSubjects = majorSubjects as string[];
        updateData.compulsorySubjects = compulsorySubjects as string[];

        let newGroupIds = [
            data.majorGroup1, data.majorGroup2,
            data.compulsoryGroup1, data.compulsoryGroup2
        ];
        if (data.academicTrack === 'local') {
            newGroupIds.push(data.compulsoryGroup3);
        }
        newGroupIds = newGroupIds.filter(Boolean) as string[];

        updateData.groupIds = newGroupIds;
        
        const oldGroupIds = new Set(student.groupIds || []);
        const newGroupIdsSet = new Set(newGroupIds);
        
        // Remove from old groups
        for (const groupId of oldGroupIds) {
            if (!newGroupIdsSet.has(groupId)) {
                batch.update(doc(db, "studentGroups", groupId), { studentIds: arrayRemove(student.id) });
            }
        }
        // Add to new groups
        for (const groupId of newGroupIdsSet) {
            if (!oldGroupIds.has(groupId)) {
                batch.update(doc(db, "studentGroups", groupId), { studentIds: arrayUnion(student.id) });
            }
        }
      }
      
      batch.update(studentRef, updateData as any);
      await batch.commit();
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `O'quvchi ${data.firstName} ${data.lastName} ma'lumotlari yangilandi.`,
      });
      onStudentUpdated();
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating student: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "O'quvchi ma'lumotlarini yangilashda xatolik yuz berdi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>O'quvchi ma'lumotlarini tahrirlash</DialogTitle>
          <DialogDescription>
            O'quvchining ma'lumotlarini o'zgartiring.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
            <ScrollArea className="max-h-[70vh] pr-6">
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={form.control} name="firstName" render={({ field }) => (
                        <FormItem><FormLabel>Ism</FormLabel><FormControl><Input placeholder="Ali" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="lastName" render={({ field }) => (
                        <FormItem><FormLabel>Familiya</FormLabel><FormControl><Input placeholder="Valiyev" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="dateOfBirth" render={({ field }) => (
                        <FormItem><FormLabel>Tug'ilgan sana</FormLabel><FormControl><Input placeholder="kk.oo.yyyy" {...field} onChange={(e) => handleDateInputChange(e, field.onChange)} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="admissionDate" render={({ field }) => (
                        <FormItem><FormLabel>Qabul qilingan sana</FormLabel><FormControl><Input type="date" placeholder="yyyy-MM-dd" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField
                        control={form.control}
                        name="status"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Holati</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Holatni tanlang" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                <SelectItem value="active">Faol</SelectItem>
                                <SelectItem value="inactive">Faol emas</SelectItem>
                                <SelectItem value="waiting_list">Kutish zalida</SelectItem>
                            </SelectContent>
                            </Select>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                </div>

                {isHighSchoolStudent && (
                    <div className="space-y-4 border-t pt-4">
                        <h3 className="font-medium">Yuqori sinf ma'lumotlari</h3>
                        <FormField
                            control={form.control}
                            name="academicTrack"
                            render={({ field }) => (
                                <FormItem className="space-y-3">
                                <FormLabel>O'qish yo'nalishi</FormLabel>
                                <FormControl>
                                    <RadioGroup
                                    onValueChange={(value) => field.onChange(value as 'local' | 'abroad')}
                                    value={field.value}
                                    className="flex space-x-4"
                                    >
                                    <FormItem className="flex items-center space-x-2 space-y-0">
                                        <FormControl><RadioGroupItem value="local" /></FormControl>
                                        <FormLabel className="font-normal">O'zbekiston OTM</FormLabel>
                                    </FormItem>
                                    <FormItem className="flex items-center space-x-2 space-y-0">
                                        <FormControl><RadioGroupItem value="abroad" /></FormControl>
                                        <FormLabel className="font-normal">Xorijiy OTM</FormLabel>
                                    </FormItem>
                                    </RadioGroup>
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="space-y-4">
                            <div>
                                <h4 className="text-sm font-medium mb-2">Asosiy fanlar (2 ta tanlang)</h4>
                                <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <FormField control={form.control} name="majorSubject1" render={({field}) => (
                                        <FormItem>
                                            <FormLabel className="text-xs">1-asosiy fan</FormLabel>
                                            <Select onValueChange={(value) => {field.onChange(value); form.setValue('majorGroup1', undefined);}} value={field.value}>
                                                <FormControl><SelectTrigger><SelectValue placeholder="Fanni tanlang"/></SelectTrigger></FormControl>
                                                <SelectContent>{majorSubjectsList.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                            </Select>
                                        </FormItem>
                                    )}/>
                                    <FormField control={form.control} name="majorGroup1" render={({field}) => (
                                        <FormItem>
                                            <Select onValueChange={field.onChange} value={field.value} disabled={!watchedMajorSubject1}>
                                                <FormControl><SelectTrigger><SelectValue placeholder="Guruhni tanlang"/></SelectTrigger></FormControl>
                                                <SelectContent>{majorGroups.filter(g => g.subject === watchedMajorSubject1).map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({getTeacherName(g.teacherId)})</SelectItem>)}</SelectContent>
                                            </Select>
                                            <FormMessage/>
                                        </FormItem>
                                    )}/>
                                </div>
                                <div className="space-y-2">
                                    <FormField control={form.control} name="majorSubject2" render={({field}) => (
                                        <FormItem>
                                            <FormLabel className="text-xs">2-asosiy fan</FormLabel>
                                            <Select onValueChange={(value) => {field.onChange(value); form.setValue('majorGroup2', undefined);}} value={field.value}>
                                                <FormControl><SelectTrigger><SelectValue placeholder="Fanni tanlang"/></SelectTrigger></FormControl>
                                                <SelectContent>{majorSubjectsList.filter(s => s !== watchedMajorSubject1).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                            </Select>
                                        </FormItem>
                                    )}/>
                                    <FormField control={form.control} name="majorGroup2" render={({field}) => (
                                        <FormItem>
                                            <Select onValueChange={field.onChange} value={field.value} disabled={!watchedMajorSubject2}>
                                                <FormControl><SelectTrigger><SelectValue placeholder="Guruhni tanlang"/></SelectTrigger></FormControl>
                                                <SelectContent>{majorGroups.filter(g => g.subject === watchedMajorSubject2).map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({getTeacherName(g.teacherId)})</SelectItem>)}</SelectContent>
                                            </Select>
                                            <FormMessage/>
                                        </FormItem>
                                    )}/>
                                </div>
                                </div>
                            </div>
                             <div>
                                <h4 className="text-sm font-medium mb-2">Majburiy fanlar ({watchedAcademicTrack === 'local' ? 'kamida 1 ta' : '2 ta'})</h4>
                                <div className="grid grid-cols-3 gap-4">
                                   <div className="space-y-2">
                                        <FormField control={form.control} name="compulsorySubject1" render={({field}) => (
                                            <FormItem>
                                                <FormLabel className="text-xs">1-majburiy fan</FormLabel>
                                                <Select onValueChange={(value) => {field.onChange(value); form.setValue('compulsoryGroup1', undefined);}} value={field.value}>
                                                    <FormControl><SelectTrigger><SelectValue placeholder="Fanni tanlang"/></SelectTrigger></FormControl>
                                                    <SelectContent>{compulsorySubjectsList.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                                </Select>
                                            </FormItem>
                                        )}/>
                                        <FormField control={form.control} name="compulsoryGroup1" render={({field}) => (
                                            <FormItem>
                                                <Select onValueChange={field.onChange} value={field.value} disabled={!watchedCompulsorySubject1}>
                                                    <FormControl><SelectTrigger><SelectValue placeholder="Guruhni tanlang"/></SelectTrigger></FormControl>
                                                    <SelectContent>{compulsoryGroups.filter(g => g.subject === watchedCompulsorySubject1).map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({getTeacherName(g.teacherId)})</SelectItem>)}</SelectContent>
                                                </Select>
                                                <FormMessage/>
                                            </FormItem>
                                        )}/>
                                    </div>
                                   <div className="space-y-2">
                                        <FormField control={form.control} name="compulsorySubject2" render={({field}) => (
                                            <FormItem>
                                                <FormLabel className="text-xs">2-majburiy fan</FormLabel>
                                                <Select onValueChange={(value) => {field.onChange(value); form.setValue('compulsoryGroup2', undefined);}} value={field.value}>
                                                    <FormControl><SelectTrigger><SelectValue placeholder="Fanni tanlang"/></SelectTrigger></FormControl>
                                                    <SelectContent>{compulsorySubjectsList.filter(s => s !== watchedCompulsorySubject1).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                                </Select>
                                            </FormItem>
                                        )}/>
                                        <FormField control={form.control} name="compulsoryGroup2" render={({field}) => (
                                            <FormItem>
                                                <Select onValueChange={field.onChange} value={field.value} disabled={!watchedCompulsorySubject2}>
                                                    <FormControl><SelectTrigger><SelectValue placeholder="Guruhni tanlang"/></SelectTrigger></FormControl>
                                                    <SelectContent>{compulsoryGroups.filter(g => g.subject === watchedCompulsorySubject2).map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({getTeacherName(g.teacherId)})</SelectItem>)}</SelectContent>
                                                </Select>
                                                <FormMessage/>
                                            </FormItem>
                                        )}/>
                                    </div>
                                    {watchedAcademicTrack === 'local' && (
                                        <div className="space-y-2">
                                            <FormField control={form.control} name="compulsorySubject3" render={({field}) => (
                                                <FormItem>
                                                    <FormLabel className="text-xs">3-majburiy fan</FormLabel>
                                                    <Select onValueChange={(value) => {field.onChange(value); form.setValue('compulsoryGroup3', undefined);}} value={field.value}>
                                                        <FormControl><SelectTrigger><SelectValue placeholder="Fanni tanlang"/></SelectTrigger></FormControl>
                                                        <SelectContent>{compulsorySubjectsList.filter(s => s !== watchedCompulsorySubject1 && s !== watchedCompulsorySubject2).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                                    </Select>
                                                </FormItem>
                                            )}/>
                                            <FormField control={form.control} name="compulsoryGroup3" render={({field}) => (
                                                <FormItem>
                                                    <Select onValueChange={field.onChange} value={field.value} disabled={!watchedCompulsorySubject3}>
                                                        <FormControl><SelectTrigger><SelectValue placeholder="Guruhni tanlang"/></SelectTrigger></FormControl>
                                                        <SelectContent>{compulsoryGroups.filter(g => g.subject === watchedCompulsorySubject3).map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({getTeacherName(g.teacherId)})</SelectItem>)}</SelectContent>
                                                    </Select>
                                                    <FormMessage/>
                                                </FormItem>
                                            )}/>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <div className="border-t pt-4 mt-2">
                    <h4 className="text-sm font-medium mb-2">Ota-ona uchun kirish ma'lumotlari</h4>
                    <FormField control={form.control} name="parentEmail" render={({ field }) => (
                        <FormItem><FormLabel>Ota-onaning Emaili</FormLabel><FormControl><Input type="email" placeholder="parent@example.com" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                </div>

                 <div className="border-t pt-4 mt-2">
                    <h4 className="text-sm font-medium mb-2">Bog'lanish ma'lumotlari</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField control={form.control} name="fatherName" render={({ field }) => (
                            <FormItem><FormLabel>Otasining F.I.Sh.</FormLabel><FormControl><Input placeholder="Valiyev Anvar" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="motherName" render={({ field }) => (
                            <FormItem><FormLabel>Onasining F.I.Sh.</FormLabel><FormControl><Input placeholder="Valiyeva Dilnoza" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="phone1" render={({ field }) => (
                            <FormItem><FormLabel>Telefon raqam 1</FormLabel><FormControl><Input placeholder="+998901234567" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="phone2" render={({ field }) => (
                            <FormItem><FormLabel>Telefon raqam 2 (ixtiyoriy)</FormLabel><FormControl><Input placeholder="+998917654321" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="phone3" render={({ field }) => (
                            <FormItem><FormLabel>Telefon raqam 3 (ixtiyoriy)</FormLabel><FormControl><Input placeholder="+998931112233" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <div className="md:col-span-2">
                            <FormField control={form.control} name="address" render={({ field }) => (
                                <FormItem><FormLabel>Manzil</FormLabel><FormControl><Textarea placeholder="Toshkent sh., Yunusobod t., 19-kvartal, 25-uy, 3-xonadon" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                        </div>
                    </div>
                </div>

                <div className="md:col-span-2 flex justify-end gap-2 pt-4">
                    <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Bekor qilish</Button>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting ? "Saqlanmoqda..." : "Saqlash"}
                    </Button>
                </div>
              </form>
            </ScrollArea>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
