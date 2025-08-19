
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

type DeleteRoomDialogProps = {
  roomId: string;
  roomName: string;
  onRoomDeleted: () => void;
  children: React.ReactNode;
};

export function DeleteRoomDialog({ roomId, roomName, onRoomDeleted, children }: DeleteRoomDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleDelete = async () => {
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, "rooms", roomId));
      toast({
        title: "Muvaffaqiyatli!",
        description: `Xona "${roomName}" o'chirildi.`,
      });
      onRoomDeleted();
      setIsOpen(false);
    } catch (error) {
      console.error("Error deleting room: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "Xonani o'chirishda muammo yuz berdi.",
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
          <AlertDialogTitle>Haqiqatan ham o'chirmoqchimisiz?</AlertDialogTitle>
          <AlertDialogDescription>
            Bu harakatni qaytarib bo'lmaydi. Bu <span className="font-semibold">"{roomName}"</span> xonasini ma'lumotlar bazasidan butunlay o'chirib yuboradi.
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
