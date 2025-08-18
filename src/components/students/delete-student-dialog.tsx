
"use client";

import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { format } from "date-fns";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { cn } from "@/lib/utils";

type DeleteStudentDialogProps = {
  studentId: string;
  studentName: string;
  onStudentDeleted: () => void;
  children: React.ReactNode;
};

export function DeleteStudentDialog({ studentId, studentName, onStudentDeleted, children }: DeleteStudentDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleDeactivate = async () => {
    setIsSubmitting(true);
    try {
      const studentRef = doc(db, "students", studentId);
      await updateDoc(studentRef, {
        status: 'inactive',
        statusChangeDate: format(new Date(), 'yyyy-MM-dd')
      });

      toast({
        title: "Muvaffaqiyatli!",
        description: `O'quvchi ${studentName} holati "faol emas" deb o'zgartirildi.`,
      });
      onStudentDeleted();
      setIsOpen(false);
    } catch (error) {
      console.error("Error deactivating student: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "O'quvchi holatini o'zgartirishda muammo yuz berdi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Harakatni tasdiqlaysizmi?</AlertDialogTitle>
          <AlertDialogDescription>
            Bu harakat o'quvchini tizimdan o'chirmaydi, balki uning holatini "faol emas" deb o'zgartiradi. O'quvchi <span className="font-semibold">{studentName}</span> ro'yxatlarda qoladi, lekin unga to'lov yoki davomat yozib bo'lmaydi.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>Bekor qilish</AlertDialogCancel>
          <AlertDialogAction
            disabled={isSubmitting}
            className={cn(buttonVariants({ variant: "destructive" }))}
            onClick={handleDeactivate}
          >
            {isSubmitting ? "O'zgartirilmoqda..." : "Ha, holatini o'zgartirish"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
