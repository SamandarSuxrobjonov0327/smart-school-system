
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
import type { Teacher, Class } from "@/lib/types";

const classSchema = z.object({
  name: z.string().min(1, "Sinf nomi kiritilishi shart"),
  teacherId: z.string().min(1, "Sinf rahbari tanlanishi shart"),
  level: z.enum(['primary', 'middle', 'high'], { required_error: "Sinf darajasini tanlang"}),
  masteryLevel: z.coerce
    .number()
    .min(0, "Daraja 0 dan kam bo'lmasligi kerak")
    .max(100, "Daraja 100 dan ko'p bo'lmasligi kerak")
    .optional(),
});

type ClassFormData = z.infer<typeof classSchema>;

type EditClassDialogProps = {
  classData: Class;
  teachers: Teacher[];
  onClassUpdated: () => void;
  children: React.ReactNode;
};

export function EditClassDialog({ classData, teachers, onClassUpdated, children }: EditClassDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<ClassFormData>({
    resolver: zodResolver(classSchema),
    defaultValues: {
      name: classData.name,
      teacherId: classData.teacherId,
      level: classData.level,
      masteryLevel: classData.masteryLevel || 0,
    },
  });
  
  useEffect(() => {
    if (isOpen) {
        form.reset({
            name: classData.name,
            teacherId: classData.teacherId,
            level: classData.level,
            masteryLevel: classData.masteryLevel || 0,
        });
    }
  }, [isOpen, classData, form]);

  const onSubmit = async (data: ClassFormData) => {
    setIsSubmitting(true);
    try {
      const classRef = doc(db, "classes", classData.id);
      await updateDoc(classRef, {
        name: data.name,
        teacherId: data.teacherId,
        level: data.level,
        masteryLevel: data.masteryLevel,
      });
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `${data.name} sinfi ma'lumotlari yangilandi.`,
      });
      onClassUpdated();
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating class: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "Sinf ma'lumotlarini yangilashda xatolik yuz berdi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Sinfni tahrirlash</DialogTitle>
          <DialogDescription>
            Sinf nomini o'zgartiring, yangi sinf rahbari tayinlang yoki o'zlashtirish darajasini kiriting.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Sinf Nomi</FormLabel>
                  <FormControl>
                    <Input placeholder="Masalan: 5-A" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="teacherId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Sinf Rahbari</FormLabel>
                   <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="O'qituvchini tanlang" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {teachers.map((teacher) => (
                          <SelectItem key={teacher.id} value={teacher.id}>
                            {teacher.firstName} {teacher.lastName}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="level"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Sinf Darajasi</FormLabel>
                   <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Darajani tanlang" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                        <SelectItem value="primary">Boshlang'ich (1-4)</SelectItem>
                        <SelectItem value="middle">O'rta (5-8)</SelectItem>
                        <SelectItem value="high">Yuqori (9-11)</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="masteryLevel"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>O'zlashtirish darajasi (%)</FormLabel>
                  <FormControl>
                    <Input type="number" min="0" max="100" placeholder="0-100" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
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
