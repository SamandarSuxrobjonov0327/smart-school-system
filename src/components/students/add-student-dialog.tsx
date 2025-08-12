
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { addDoc, collection } from "firebase/firestore";
import { PlusCircle } from "lucide-react";
import { format } from 'date-fns';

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
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";

const studentSchema = z.object({
  firstName: z.string().min(1, "Ism kiritilishi shart"),
  lastName: z.string().min(1, "Familiya kiritilishi shart"),
  dateOfBirth: z.string().regex(/^\d{2}\.\d{2}\.\d{4}$/, "Sana kk.oo.yyyy formatida bo'lishi kerak"),
  parentEmail: z.string().email("Yaroqli email manzilini kiriting"),
  parentPassword: z.string().min(6, "Parol kamida 6 belgidan iborat bo'lishi kerak"),
  fatherName: z.string().min(1, "Otasining ismi kiritilishi shart"),
  motherName: z.string().min(1, "Onasining ismi kiritilishi shart"),
  phone1: z.string().min(1, "Kamida bitta raqam kiritilishi shart"),
  phone2: z.string().optional(),
  phone3: z.string().optional(),
  address: z.string().optional(),
});

type StudentFormData = z.infer<typeof studentSchema>;

type AddStudentDialogProps = {
  classId: string;
  onStudentAdded: () => void;
};

export function AddStudentDialog({ classId, onStudentAdded }: AddStudentDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { t } = useTranslation();

  const form = useForm<StudentFormData>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      dateOfBirth: "",
      parentEmail: "",
      parentPassword: "",
      fatherName: "",
      motherName: "",
      phone1: "",
      phone2: "",
      phone3: "",
      address: "",
    },
  });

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

      await addDoc(collection(db, "students"), {
        classId: classId,
        firstName: data.firstName,
        lastName: data.lastName,
        dateOfBirth: data.dateOfBirth,
        fatherName: data.fatherName,
        motherName: data.motherName,
        phoneNumbers: phoneNumbers,
        address: data.address,
        parentEmail: data.parentEmail,
        // In a real app, do NOT save passwords in plaintext.
        // The password should be used to create a user with Firebase Auth on the backend.
        admissionDate: format(new Date(), 'yyyy-MM-dd'),
        avatarUrl: `https://placehold.co/100x100.png`,
      });
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `Yangi o'quvchi ${data.firstName} ${data.lastName} sinfga qo'shildi.`,
      });
      onStudentAdded();
      setIsOpen(false);
      form.reset();
    } catch (error) {
      console.error("Error adding student: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "O'quvchini qo'shishda xatolik yuz berdi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
            <PlusCircle className="mr-2 h-4 w-4" />
            {t('add_student_button')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Yangi o'quvchi qo'shish</DialogTitle>
          <DialogDescription>
            Yangi o'quvchining va ota-onasining ma'lumotlarini to'liq kiriting.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
            <ScrollArea className="max-h-[70vh] pr-6">
              <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                <FormField control={form.control} name="firstName" render={({ field }) => (
                    <FormItem><FormLabel>Ism</FormLabel><FormControl><Input placeholder="Ali" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="lastName" render={({ field }) => (
                    <FormItem><FormLabel>Familiya</FormLabel><FormControl><Input placeholder="Valiyev" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="dateOfBirth" render={({ field }) => (
                    <FormItem><FormLabel>Tug'ilgan sana</FormLabel><FormControl><Input placeholder="kk.oo.yyyy" {...field} onChange={(e) => handleDateInputChange(e, field.onChange)} /></FormControl><FormMessage /></FormItem>
                )} />
                <div className="md:col-span-2 border-t pt-4 mt-2">
                    <h4 className="text-sm font-medium mb-2">Ota-ona uchun kirish ma'lumotlari</h4>
                </div>
                 <FormField control={form.control} name="parentEmail" render={({ field }) => (
                    <FormItem><FormLabel>Ota-onaning Emaili</FormLabel><FormControl><Input type="email" placeholder="parent@example.com" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                 <FormField control={form.control} name="parentPassword" render={({ field }) => (
                    <FormItem><FormLabel>Ota-ona uchun vaqtinchalik parol</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>
                )} />

                 <div className="md:col-span-2 border-t pt-4 mt-2">
                    <h4 className="text-sm font-medium mb-2">Bog'lanish ma'lumotlari</h4>
                </div>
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

                <div className="md:col-span-2 flex justify-end gap-2 pt-4">
                    <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Bekor qilish</Button>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting ? "Qo'shilmoqda..." : "Qo'shish"}
                    </Button>
                </div>
              </form>
            </ScrollArea>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
