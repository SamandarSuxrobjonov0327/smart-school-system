
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { doc, updateDoc } from "firebase/firestore";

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
import type { Student } from "@/lib/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Checkbox } from "../ui/checkbox";
import { Separator } from "../ui/separator";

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
  // Fields for high school
  academicTrack: z.enum(['local', 'abroad']).optional(),
  majorSubjects: z.array(z.string()).optional(),
  compulsorySubjects: z.array(z.string()).optional(),
  isFlexSchedule: z.boolean().default(false).optional(),
}).refine(data => {
    if (data.academicTrack) {
        return data.majorSubjects && data.majorSubjects.length > 0 && data.majorSubjects.length <= 2;
    }
    return true;
}, {
    message: "Ikkita asosiy fanni tanlashingiz kerak.",
    path: ["majorSubjects"],
});

type StudentFormData = z.infer<typeof studentSchema>;

type EditStudentDialogProps = {
  student: Student;
  onStudentUpdated: () => void;
  children: React.ReactNode;
};

const allMajors = {
    abroad: ["Matematika", "Ingliz tili", "Fizika", "Kimyo", "Biologiya"],
    local: ["Matematika", "Ingliz tili", "Fizika", "Kimyo", "Biologiya", "Tarix", "Ona tili"]
};

const allCompulsory = {
    abroad: ["Tarix", "Ona tili", "Ingliz tili"],
    local: ["Ona tili", "Tarix", "Ingliz tili", "Matematika"]
};

export function EditStudentDialog({ student, onStudentUpdated, children }: EditStudentDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<StudentFormData>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      firstName: student.firstName || "",
      lastName: student.lastName || "",
      dateOfBirth: student.dateOfBirth,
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
      majorSubjects: student.majorSubjects || [],
      compulsorySubjects: student.compulsorySubjects || [],
      isFlexSchedule: student.isFlexSchedule || false,
    },
  });
  
  const watchedAcademicTrack = form.watch("academicTrack");
  const watchedMajorSubjects = form.watch("majorSubjects");
  
  useEffect(() => {
    if (watchedAcademicTrack) {
      form.setValue('majorSubjects', []); 
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedAcademicTrack]);
  
  useEffect(() => {
      if (watchedMajorSubjects && watchedAcademicTrack) {
          const compulsory = allCompulsory[watchedAcademicTrack];
          const finalCompulsory = compulsory.filter(s => !watchedMajorSubjects.includes(s));
          form.setValue('compulsorySubjects', finalCompulsory);
      }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedMajorSubjects, watchedAcademicTrack]);

  const handleDateInputChange = (e: React.ChangeEvent<HTMLInputElement>, fieldChange: (value: string) => void) => {
    let value = e.target.value.replace(/[^\d]/g, '');
    if (value.length > 8) value = value.slice(0, 8);
    if (value.length > 4) value = `${value.slice(0, 2)}.${value.slice(2, 4)}.${value.slice(4)}`;
    else if (value.length > 2) value = `${value.slice(0, 2)}.${value.slice(2)}`;
    fieldChange(value);
  };

  const onSubmit = async (data: StudentFormData) => {
    setIsSubmitting(true);
    try {
      const phoneNumbers = [data.phone1, data.phone2, data.phone3].filter(Boolean) as string[];
      
      const studentRef = doc(db, "students", student.id);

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

      if (student.academicTrack) {
        updateData.academicTrack = data.academicTrack;
        updateData.majorSubjects = data.majorSubjects;
        updateData.compulsorySubjects = data.compulsorySubjects;
        updateData.isFlexSchedule = data.isFlexSchedule;
      }


      await updateDoc(studentRef, updateData as any);
      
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
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>O'quvchi ma'lumotlarini tahrirlash</DialogTitle>
          <DialogDescription>
            O'quvchining ma'lumotlarini o'zgartiring. To'lov ma'lumotlari alohida menyuda tahrirlanadi.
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

                {student.academicTrack && (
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
                                    onValueChange={field.onChange}
                                    defaultValue={field.value}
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
                        {watchedAcademicTrack && (
                            <>
                            <FormField
                                control={form.control}
                                name="majorSubjects"
                                render={() => (
                                    <FormItem>
                                        <div className="mb-4">
                                            <FormLabel className="text-base">Asosiy fanlar (2 ta tanlang)</FormLabel>
                                        </div>
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                            {(allMajors[watchedAcademicTrack] || []).map((subject) => (
                                            <FormField
                                                key={subject}
                                                control={form.control}
                                                name="majorSubjects"
                                                render={({ field }) => {
                                                return (
                                                    <FormItem
                                                        key={subject}
                                                        className="flex flex-row items-start space-x-3 space-y-0"
                                                    >
                                                        <FormControl>
                                                        <Checkbox
                                                            checked={field.value?.includes(subject)}
                                                            disabled={!field.value?.includes(subject) && field.value?.length === 2}
                                                            onCheckedChange={(checked) => {
                                                                return checked
                                                                ? field.onChange([...(field.value || []), subject])
                                                                : field.onChange(
                                                                    field.value?.filter(
                                                                        (value) => value !== subject
                                                                    )
                                                                    )
                                                            }}
                                                        />
                                                        </FormControl>
                                                        <FormLabel className="font-normal">
                                                            {subject}
                                                        </FormLabel>
                                                    </FormItem>
                                                )
                                                }}
                                            />
                                            ))}
                                        </div>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            
                            <Separator className="my-4" />

                            <FormField
                                control={form.control}
                                name="compulsorySubjects"
                                render={() => (
                                    <FormItem>
                                        <div className="mb-4">
                                            <FormLabel className="text-base">Majburiy fanlar (tahrirlash mumkin)</FormLabel>
                                        </div>
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                            {(allCompulsory[watchedAcademicTrack] || []).map((subject) => (
                                                <FormField
                                                    key={subject}
                                                    control={form.control}
                                                    name="compulsorySubjects"
                                                    render={({ field }) => {
                                                        const isChecked = field.value?.includes(subject) ?? false;
                                                        return (
                                                            <FormItem
                                                                key={subject}
                                                                className="flex flex-row items-start space-x-3 space-y-0"
                                                            >
                                                                <FormControl>
                                                                    <Checkbox
                                                                        checked={isChecked}
                                                                        onCheckedChange={(checked) => {
                                                                            const currentValue = field.value || [];
                                                                            return checked
                                                                                ? field.onChange([...currentValue, subject])
                                                                                : field.onChange(currentValue.filter(value => value !== subject));
                                                                        }}
                                                                    />
                                                                </FormControl>
                                                                <FormLabel className="font-normal">
                                                                    {subject}
                                                                </FormLabel>
                                                            </FormItem>
                                                        );
                                                    }}
                                                />
                                            ))}
                                        </div>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                             <FormField
                                control={form.control}
                                name="isFlexSchedule"
                                render={({ field }) => (
                                    <FormItem className="flex flex-row items-center space-x-3 space-y-0 rounded-md border p-4 mt-4">
                                    <FormControl>
                                        <Checkbox
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                        />
                                    </FormControl>
                                    <div className="space-y-1 leading-none">
                                        <FormLabel>
                                            Moslashuvchan dars jadvali
                                        </FormLabel>
                                        <FormDescription>
                                            Bu o'quvchi uchun alohida dars jadvali tuziladi.
                                        </FormDescription>
                                    </div>
                                    </FormItem>
                                )}
                                />
                            </>
                        )}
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
