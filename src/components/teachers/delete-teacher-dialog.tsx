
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

type DeleteTeacherDialogProps = {
  teacherId: string;
  teacherName: string;
  onTeacherDeleted: () => void;
  children: React.ReactNode;
};

export function DeleteTeacherDialog({ teacherId, teacherName, onTeacherDeleted, children }: DeleteTeacherDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleDelete = async () => {
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, "teachers", teacherId));
      toast({
        title: "Success!",
        description: `Teacher ${teacherName} has been deleted.`,
      });
      onTeacherDeleted();
      setIsOpen(false);
    } catch (error) {
      console.error("Error deleting teacher: ", error);
      toast({
        variant: "destructive",
        title: "Error!",
        description: "There was a problem deleting the teacher.",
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
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the teacher record for <span className="font-semibold">{teacherName}</span> from the database.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={isSubmitting}
            className={cn(buttonVariants({ variant: "destructive" }))}
            onClick={handleDelete}
          >
            {isSubmitting ? "Deleting..." : "Yes, delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
