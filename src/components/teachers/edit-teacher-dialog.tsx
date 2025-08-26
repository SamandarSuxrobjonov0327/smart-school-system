
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { doc, updateDoc } from "firebase/firestore";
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
import type { Teacher, SalaryGrade } from "@/lib/types";


const teacherSchema = z.object({
  firstName: z.string().min(1, "Ism kiritilishi shart"),
  lastName: z.string().min(1, "Familiya kiritilishi shart"),
  email: z.string().email("Yaroqli email manzilini kiriting"),
  dateOfBirth: z.string().regex(/^\d{2}\.\d{2}\.\d{4}$/, "Sana kk.oo.yyyy formatida bo'lishi kerak"),
  phoneNumbers: z.string().min(1, "Telefon raqam kiritilishi shart"),
  subjects: z.string().min(1, "Fan kiritilishi shart"),
  department: z.string().min(1, "Bo'lim kiritilishi shart"),
  hireDate: z.string().regex(/^\d{2}\.\d{2}\.\d{4}$/, "Sana kk.oo.yyyy formatida bo'lishi kerak"),
  salaryGradeId: z.string().min(1, "Maosh darajasi tanlanishi shart"),
});

type TeacherFormData = z.infer<typeof teacherSchema>;

type EditTeacherDialogProps = {
  teacher: Teacher;
  salaryGrades: SalaryGrade[];
  onTeacherUpdated: () => void;
  children: React.ReactNode;
};

export function EditTeacherDialog({ teacher, salaryGrades, onTeacherUpdated, children }: EditTeacherDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  // Function to safely parse yyyy-MM-dd format without timezone issues
  const parseDateString = (dateString: string) => {
    if (!dateString) return new Date();
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  const form = useForm<TeacherFormData>({
    resolver: zodResolver(teacherSchema),
    defaultValues: {
      firstName: teacher.firstName || "",
      lastName: teacher.lastName || "",
      email: teacher.email || "",
      dateOfBirth: teacher.dateOfBirth ? format(parseDateString(teacher.dateOfBirth), 'dd.MM.yyyy') : "",
      phoneNumbers: Array.isArray(teacher.phoneNumbers) ? teacher.phoneNumbers.join(', ') : "",
      subjects: Array.isArray(teacher.subjects) ? teacher.subjects.join(', ') : "",
      department: teacher.department || "",
      hireDate: teacher.hireDate ? format(parseDateString(teacher.hireDate), 'dd.MM.yyyy') : "",
      salaryGradeId: teacher.salaryGradeId || "",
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
      const dateOfBirthDate = parse(data.dateOfBirth, 'dd.MM.yyyy', new Date());
      const hireDateDate = parse(data.hireDate, 'dd.MM.yyyy', new Date());
      
      const teacherRef = doc(db, "teachers", teacher.id);

      await updateDoc(teacherRef, {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        dateOfBirth: format(dateOfBirthDate, 'yyyy-MM-dd'),
        hireDate: format(hireDateDate, 'yyyy-MM-dd'),
        phoneNumbers: data.phoneNumbers.split(',').map(p => p.trim()),
        subjects: data.subjects.split(',').map(s => s.trim()),
        department: data.department,
        salaryGradeId: data.salaryGradeId,
      });
      
      toast({
        title: "Muvaffaqiyatli!",
        description: "O'qituvchi ma'lumotlari yangilandi.",
      });
      onTeacherUpdated();
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating teacher: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "O'qituvchi ma'lumotlarini yangilashda xatolik yuz berdi.",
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
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>O'qituvchi ma'lumotlarini tahrirlash</DialogTitle>
          <DialogDescription>
            O'qituvchining ma'lumotlarini o'zgartiring.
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
