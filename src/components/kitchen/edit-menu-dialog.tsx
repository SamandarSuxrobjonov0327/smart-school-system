
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { writeBatch, doc } from "firebase/firestore";

import { db } from "@/lib/firebase";
import type { KitchenMenu } from "@/lib/types";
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
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "../ui/scroll-area";

const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

const menuEntrySchema = z.object({
  breakfast: z.string().min(1, "Required"),
  lunch: z.string().min(1, "Required"),
  snack: z.string().min(1, "Required"),
  dinner: z.string().min(1, "Required"),
});

const menuFormSchema = z.object({
  ...daysOfWeek.reduce((acc, day) => {
    acc[day] = menuEntrySchema;
    return acc;
  }, {} as Record<string, typeof menuEntrySchema>),
});

type MenuFormData = z.infer<typeof menuFormSchema>;

type EditMenuDialogProps = {
  currentMenu: KitchenMenu[];
  onMenuUpdated: () => void;
  children: React.ReactNode;
};

export function EditMenuDialog({ currentMenu, onMenuUpdated, children }: EditMenuDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const getInitialValues = () => {
    const defaultValues: Partial<MenuFormData> = {};
    daysOfWeek.forEach(day => {
        const dayMenu = currentMenu.find(item => item.day === day);
        defaultValues[day] = {
            breakfast: dayMenu?.breakfast || "",
            lunch: dayMenu?.lunch || "",
            snack: dayMenu?.snack || "",
            dinner: dayMenu?.dinner || "",
        };
    });
    return defaultValues as MenuFormData;
  }

  const form = useForm<MenuFormData>({
    resolver: zodResolver(menuFormSchema),
    defaultValues: getInitialValues(),
  });
  
  useEffect(() => {
    if(isOpen) {
        form.reset(getInitialValues());
    }
  }, [isOpen, currentMenu, form]);

  const onSubmit = async (data: MenuFormData) => {
    setIsSubmitting(true);
    const batch = writeBatch(db);

    try {
      daysOfWeek.forEach(day => {
        const docRef = doc(db, "kitchenMenu", day);
        const dayData = {
          day: day,
          breakfast: data[day].breakfast,
          lunch: data[day].lunch,
          snack: data[day].snack,
          dinner: data[day].dinner,
        };
        batch.set(docRef, dayData);
      });

      await batch.commit();

      toast({
        title: "Success!",
        description: "The weekly menu has been updated.",
      });
      onMenuUpdated();
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating menu: ", error);
      toast({
        variant: "destructive",
        title: "Error!",
        description: "Failed to update the menu.",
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
          <DialogTitle>Edit Weekly Menu</DialogTitle>
          <DialogDescription>
            Update the meals for each day of the week.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <ScrollArea className="h-[60vh] p-1">
                <div className="space-y-6 pr-4">
                    {daysOfWeek.map(day => (
                        <div key={day} className="p-4 border rounded-lg">
                            <h3 className="text-lg font-semibold mb-4">{day}</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                <FormField
                                    control={form.control}
                                    name={`${day}.breakfast`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Breakfast</FormLabel>
                                            <FormControl>
                                                <Input placeholder="e.g., Oatmeal" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name={`${day}.lunch`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Lunch</FormLabel>
                                            <FormControl>
                                                <Input placeholder="e.g., Chicken Soup" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name={`${day}.snack`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Snack</FormLabel>
                                            <FormControl>
                                                <Input placeholder="e.g., Apple" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name={`${day}.dinner`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Dinner</FormLabel>
                                            <FormControl>
                                                <Input placeholder="e.g., Rice with beef" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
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
