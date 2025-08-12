
"use client";

import { useState, useEffect, useCallback } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { writeBatch, doc, collection, deleteDoc } from "firebase/firestore";

import { db } from "@/lib/firebase";
import type { KitchenDuty, Teacher } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "../ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";

const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const mealTimes = ["breakfast", "lunch", "snack", "dinner"];

const dutyEntrySchema = z.object({
  teacher1Id: z.string().optional(),
  teacher2Id: z.string().optional(),
});

const dutyFormSchema = z.object({
  ...daysOfWeek.reduce((acc, day) => {
    acc[day] = z.object({
        ...mealTimes.reduce((mealAcc, meal) => {
            mealAcc[meal] = dutyEntrySchema;
            return mealAcc;
        }, {} as Record<string, typeof dutyEntrySchema>)
    });
    return acc;
  }, {} as Record<string, z.ZodObject<any>>),
});

type DutyFormData = z.infer<typeof dutyFormSchema>;

type EditDutyDialogProps = {
  currentDuties: KitchenDuty[];
  teachers: Teacher[];
  onDutyUpdated: () => void;
  children: React.ReactNode;
};

export function EditDutyDialog({ currentDuties, teachers, onDutyUpdated, children }: EditDutyDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const getInitialValues = useCallback(() => {
    const defaultValues: Partial<DutyFormData> = {};
    daysOfWeek.forEach(day => {
        defaultValues[day] = { breakfast: {}, lunch: {}, snack: {}, dinner: {} };
        mealTimes.forEach(meal => {
            const duty = currentDuties.find(d => d.day === day && d.meal === meal);
            defaultValues[day]![meal] = {
                teacher1Id: duty?.teacherIds[0] || undefined,
                teacher2Id: duty?.teacherIds[1] || undefined,
            };
        });
    });
    return defaultValues as DutyFormData;
  }, [currentDuties]);


  const form = useForm<DutyFormData>({
    resolver: zodResolver(dutyFormSchema),
    defaultValues: getInitialValues(),
  });
  
  useEffect(() => {
    if(isOpen) {
        form.reset(getInitialValues());
    }
  }, [isOpen, currentDuties, form, getInitialValues]);


  const onSubmit = async (data: DutyFormData) => {
    setIsSubmitting(true);
    const batch = writeBatch(db);

    try {
      daysOfWeek.forEach(day => {
        mealTimes.forEach(meal => {
            const docId = `${day}_${meal}`;
            const docRef = doc(db, "kitchenDuties", docId);
            const teacher1Id = data[day][meal].teacher1Id;
            const teacher2Id = data[day][meal].teacher2Id;

            const teacherIds = [teacher1Id, teacher2Id].filter(id => id && id !== "none") as string[];
            
            if (teacherIds.length > 0) {
                 batch.set(docRef, {
                    day: day,
                    meal: meal,
                    teacherIds: teacherIds,
                });
            } else {
                // If no teachers are selected, we can delete the record if it exists
                // We have to check if it exists first which is not possible with batch writes alone.
                // For simplicity, we just delete. If it doesn't exist, it's a no-op.
                 batch.delete(docRef);
            }
        });
      });
      
      await batch.commit();

      toast({
        title: "Success!",
        description: "The weekly duty roster has been updated.",
      });
      onDutyUpdated();
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating duty roster: ", error);
      toast({
        variant: "destructive",
        title: "Error!",
        description: "Failed to update the duty roster.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Edit Teacher Duty Roster</DialogTitle>
          <DialogDescription>
            Assign two teachers for each mealtime supervision.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <ScrollArea className="h-[60vh] p-1">
              <div className="space-y-6 pr-4">
                {daysOfWeek.map(day => (
                  <div key={day} className="p-4 border rounded-lg">
                    <h3 className="text-lg font-semibold mb-4">{day}</h3>
                     <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-1/4">Meal</TableHead>
                                <TableHead>Duty Teacher 1</TableHead>
                                <TableHead>Duty Teacher 2</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {mealTimes.map(meal => (
                                <TableRow key={meal}>
                                    <TableCell className="capitalize font-medium">{meal}</TableCell>
                                    <TableCell>
                                        <FormField
                                            control={form.control}
                                            name={`${day}.${meal}.teacher1Id`}
                                            render={({ field }) => (
                                                <FormItem>
                                                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                                                        <FormControl>
                                                            <SelectTrigger>
                                                                <SelectValue placeholder="Select Teacher" />
                                                            </SelectTrigger>
                                                        </FormControl>
                                                        <SelectContent>
                                                            <SelectItem value="none">- None -</SelectItem>
                                                            {teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.firstName} {t.lastName}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </FormItem>
                                            )}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <FormField
                                            control={form.control}
                                            name={`${day}.${meal}.teacher2Id`}
                                            render={({ field }) => (
                                                <FormItem>
                                                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                                                        <FormControl>
                                                            <SelectTrigger>
                                                                <SelectValue placeholder="Select Teacher" />
                                                            </SelectTrigger>
                                                        </FormControl>
                                                        <SelectContent>
                                                            <SelectItem value="none">- None -</SelectItem>
                                                            {teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.firstName} {t.lastName}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </FormItem>
                                            )}
                                        />
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                     </Table>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <DialogFooter className="pt-6">
              <DialogClose asChild>
                <Button type="button" variant="ghost">Cancel</Button>
              </DialogClose>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
