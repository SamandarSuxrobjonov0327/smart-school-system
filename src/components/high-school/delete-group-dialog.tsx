
"use client";

import { useState } from "react";
import { doc, deleteDoc } from "firebase/firestore";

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

type DeleteGroupDialogProps = {
  groupId: string;
  groupName: string;
  onGroupDeleted: () => void;
  children: React.ReactNode;
};

export function DeleteGroupDialog({ groupId, groupName, onGroupDeleted, children }: DeleteGroupDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleDelete = async () => {
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, "studentGroups", groupId));
      toast({
        title: "Muvaffaqiyatli!",
        description: `Guruh "${groupName}" o'chirildi.`,
      });
      onGroupDeleted();
      setIsOpen(false);
    } catch (error) {
      console.error("Error deleting group: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "Guruhni o'chirishda muammo yuz berdi.",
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
            Bu harakatni bekor qilib bo'lmaydi. Bu{" "}
            <span className="font-semibold">"{groupName}"</span> guruhini ma'lumotlar bazasidan butunlay o'chirib yuboradi.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>Bekor qilish</AlertDialogCancel>
          <AlertDialogAction
            disabled={isSubmitting}
            className={cn(buttonVariants({ variant: "destructive" }))}
            onClick={handleDelete}
          >
            {isSubmitting ? "O'chirilmoqda..." : "Ha, o'chirish"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
