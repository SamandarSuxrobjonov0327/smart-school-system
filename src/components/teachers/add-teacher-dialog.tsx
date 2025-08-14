
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { doc, setDoc } from "firebase/firestore";
import { PlusCircle } from "lucide-react";
import { parse } from "date-fns";
import { createUserWithEmailAndPassword } from "firebase/auth";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { db, auth } from "@/lib/firebase";
import type { SalaryGrade } from "@/lib/types";
import { useTranslation } from "@/hooks/use-translation";


const teacherSchema = z.object({
  firstName: z.string().min(1, "Ism kiritilishi shart"),
  lastName: z.string().min(1, "Familiya kiritilishi shart"),
  email: z.string().email("Yaroqli email manzilini kiriting"),
  password: z.string().min(6, "Parol kamida 6 belgidan iborat bo'lishi kerak"),
  dateOfBirth: z.string().regex(/^\d{2}\.\d{2}\.\d{4}$/, "Sana kk.oo.yyyy formatida bo'lishi kerak"),
  phoneNumbers: z.string().min(1, "Telefon raqam kiritilishi shart"),
  subjects: z.string().min(1, "Fan kiritilishi shart"),
  department: z.string().min(1, "Bo'lim kiritilishi shart"),
  hireDate: z.string().regex(/^\d{2}\.\d{2}\.\d{4}$/, "Sana kk.oo.yyyy formatida bo'lishi kerak"),
  salaryGradeId: z.string().min(1, "Maosh darajasi tanlanishi shart"),
});

type TeacherFormData = z.infer<typeof teacherSchema>;

type AddTeacherDialogProps = {
  salaryGrades: SalaryGrade[];
  onTeacherAdded: () => void;
};

export function AddTeacherDialog({ salaryGrades, onTeacherAdded }: AddTeacherDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { t } = useTranslation();

  const form = useForm<TeacherFormData>({
    resolver: zodResolver(teacherSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      dateOfBirth: "",
      phoneNumbers: "",
      subjects: "",
      department: "",
      hireDate: "",
      salaryGradeId: "",
    }
  });

  const handleDateInputChange = (e: React.ChangeEvent<HTMLInputElement>, fieldChange: (value: string) => void) => {
    let value = e.target.value.replace(/[^\d]/g, '');
    if (value.length > 8) {
      value = value.slice(0, 8);
    }
    if (value.length > 4) {
      value = `${value.slice(0, 2)}.${value.slice(2, 4)}.${value.slice(4)}`;
    } else if (value.length > 2) {
      value = `${value.slice(0, 2)}.${value.slice(2)}`;
    }
    fieldChange(value);
  };
  
  const onSubmit = async (data: TeacherFormData) => {
    setIsSubmitting(true);
    try {
      // 1. Create user in Firebase Authentication
      const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
      const user = userCredential.user;

      // 2. Save teacher data to Firestore with the same UID
      const dateOfBirthDate = parse(data.dateOfBirth, 'dd.MM.yyyy', new Date());
      const hireDateDate = parse(data.hireDate, 'dd.MM.yyyy', new Date());

      const teacherDocRef = doc(db, "teachers", user.uid);

      await setDoc(teacherDocRef, {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        dateOfBirth: dateOfBirthDate.toISOString().split('T')[0],
        hireDate: hireDateDate.toISOString().split('T')[0],
        phoneNumbers: [data.phoneNumbers],
        subjects: data.subjects.split(',').map(s => s.trim()),
        department: data.department,
        salaryGradeId: data.salaryGradeId,
        avatarUrl: `https://placehold.co/100x100.png`,
      });
      
      toast({
        title: "Muvaffaqiyatli!",
        description: "Yangi o'qituvchi tizimga qo'shildi va akkaunti yaratildi.",
      });
      onTeacherAdded();
      setIsOpen(false);
      form.reset();
    } catch (error: any) {
      console.error("Error adding teacher: ", error);
      let description = "O'qituvchini qo'shishda xatolik yuz berdi.";
      if (error.code === 'auth/email-already-in-use') {
        description = "Bu email manzili allaqachon ro'yxatdan o'tgan.";
      }
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: description,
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
          {t('add_teacher_button')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Yangi o'qituvchi qo'shish</DialogTitle>
          <DialogDescription>
            Yangi o'qituvchining ma'lumotlarini kiriting. Akkaunt avtomatik yaratiladi.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
            <FormField
              control={form.control}
              name="firstName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ism</FormLabel>
                  <FormControl>
                    <Input placeholder="Olim" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="lastName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Familiya</FormLabel>
                  <FormControl>
                    <Input placeholder="Tursunov" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="teacher@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Vaqtinchalik Parol</FormLabel>
                  <FormControl>
                    <Input type="password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="dateOfBirth"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tug'ilgan sana</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="kk.oo.yyyy"
                      {...field}
                      onChange={(e) => handleDateInputChange(e, field.onChange)}
                     />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="phoneNumbers"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Telefon raqami</FormLabel>
                  <FormControl>
                    <Input placeholder="+998901234567" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="subjects"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Fanlar (vergul bilan ajrating)</FormLabel>
                  <FormControl>
                    <Input placeholder="Matematika, Fizika" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="department"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bo'lim</FormLabel>
                  <FormControl>
                    <Input placeholder="Aniq fanlar" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
              <FormField
              control={form.control}
              name="hireDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ishga olingan sana</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="kk.oo.yyyy"
                      {...field}
                      onChange={(e) => handleDateInputChange(e, field.onChange)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="salaryGradeId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Maosh darajasi</FormLabel>
                   <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Darajani tanlang" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {salaryGrades.map((grade) => (
                        <SelectItem key={grade.id} value={grade.id}>
                          {grade.name} ({grade.rate} so'm)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Bekor qilish</Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saqlanmoqda..." : "Saqlash"}
                </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
