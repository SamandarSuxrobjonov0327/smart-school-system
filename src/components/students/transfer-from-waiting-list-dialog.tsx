
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { doc, getDoc, updateDoc } from "firebase/firestore";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import type { Student, Class } from "@/lib/types";
import { capitalizeWords } from "@/lib/utils";

const transferSchema = z.object({
  newClassId: z.string().min(1, "Yangi sinf tanlanishi shart"),
});

type TransferFormData = z.infer<typeof transferSchema>;

type TransferFromWaitingListDialogProps = {
  student: Student;
  classes: Class[];
  onStudentTransferred: (student: Student) => void;
  children: React.ReactNode;
};

export function TransferFromWaitingListDialog({ student, classes, onStudentTransferred, children }: TransferFromWaitingListDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<TransferFormData>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      newClassId: "",
    },
  });

  const onSubmit = async (data: TransferFormData) => {
    setIsSubmitting(true);
    try {
      const studentRef = doc(db, "students", student.id);
      await updateDoc(studentRef, {
        classId: data.newClassId,
        status: 'active',
      });
      
      const newClassName = classes.find(c => c.id === data.newClassId)?.name || "";
      const updatedStudentDoc = await getDoc(studentRef);
      const updatedStudentData = { id: updatedStudentDoc.id, ...updatedStudentDoc.data() } as Student;

      toast({
        title: "Muvaffaqiyatli!",
        description: `O'quvchi ${capitalizeWords(student.firstName)} ${capitalizeWords(student.lastName)} ${capitalizeWords(newClassName)} sinfiga o'tkazildi. Endi to'lovni belgilang.`,
      });
      onStudentTransferred(updatedStudentData);
      setIsOpen(false);
      form.reset();
    } catch (error) {
      console.error("Error transferring student: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "O'quvchini ko'chirishda xatolik yuz berdi.",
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
          <DialogTitle>O'quvchini sinfga o'tkazish</DialogTitle>
          <DialogDescription>
            <span className="font-semibold">{capitalizeWords(student.firstName)} {capitalizeWords(student.lastName)}</span>ni qaysi sinfga o'tkazmoqchisiz?
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
            <FormField
              control={form.control}
              name="newClassId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Sinfni tanlang</FormLabel>
                   <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Sinfni tanlang" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {classes.length === 0 ? (
                         <SelectItem value="no-class" disabled>Sinflar mavjud emas</SelectItem>
                      ) : (
                        classes.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {capitalizeWords(c.name)}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Bekor qilish</Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "O'tkazilmoqda..." : "O'tkazish va to'lovni belgilash"}
                </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
