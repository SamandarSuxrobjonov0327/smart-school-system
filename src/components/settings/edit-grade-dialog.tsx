
"use client";

import { useState } from "react";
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
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import type { SalaryGrade } from "@/lib/types";

const gradeSchema = z.object({
  level: z.coerce.number().min(1, "Level is required"),
  name: z.string().min(1, "Grade name is required"),
  rate: z.coerce.number().min(1, "Rate is required"),
});

type GradeFormData = z.infer<typeof gradeSchema>;

type EditGradeDialogProps = {
  grade: SalaryGrade;
  onGradeUpdated: () => void;
  children: React.ReactNode;
};

export function EditGradeDialog({ grade, onGradeUpdated, children }: EditGradeDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<GradeFormData>({
    resolver: zodResolver(gradeSchema),
    defaultValues: {
      level: grade.level,
      name: grade.name,
      rate: grade.rate,
    },
  });

  const onSubmit = async (data: GradeFormData) => {
    setIsSubmitting(true);
    try {
      const gradeRef = doc(db, "salaryGrades", grade.id);
      await updateDoc(gradeRef, data);
      
      toast({
        title: "Success!",
        description: `Grade ${data.name} has been updated.`,
      });
      onGradeUpdated();
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating grade: ", error);
      toast({
        variant: "destructive",
        title: "Error!",
        description: "Failed to update the grade.",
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Salary Grade</DialogTitle>
          <DialogDescription>
            Update the details for the salary grade.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
            <FormField
              control={form.control}
              name="level"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Level</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="1" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Grade Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., 1-daraja" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="rate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rate (per student/lesson)</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="25000" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Save Changes"}
                </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
