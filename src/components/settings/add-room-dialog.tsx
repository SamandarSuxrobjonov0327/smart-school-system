
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { addDoc, collection } from "firebase/firestore";
import { PlusCircle } from "lucide-react";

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

const roomSchema = z.object({
  number: z.string().min(1, "Xona raqami kiritilishi shart"),
  name: z.string().min(1, "Xona nomi kiritilishi shart"),
});

type RoomFormData = z.infer<typeof roomSchema>;

type AddRoomDialogProps = {
  onRoomAdded: () => void;
};

export function AddRoomDialog({ onRoomAdded }: AddRoomDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<RoomFormData>({
    resolver: zodResolver(roomSchema),
    defaultValues: {
      number: "",
      name: "",
    },
  });

  const onSubmit = async (data: RoomFormData) => {
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, "rooms"), data);
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `Yangi xona "${data.number} - ${data.name}" tizimga qo'shildi.`,
      });
      onRoomAdded();
      setIsOpen(false);
      form.reset();
    } catch (error) {
      console.error("Error adding room: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "Xona qo'shishda xatolik yuz berdi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          Yangi xona qo'shish
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Yangi xona qo'shish</DialogTitle>
          <DialogDescription>
            Tizimga yangi xona raqami va nomini kiriting.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
            <FormField
              control={form.control}
              name="number"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Xona Raqami</FormLabel>
                  <FormControl>
                    <Input placeholder="Masalan: 305" {...field} />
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
                  <FormLabel>Xona Nomi</FormLabel>
                  <FormControl>
                    <Input placeholder="Masalan: Fizika laboratoriyasi" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Bekor qilish</Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Qo'shilmoqda..." : "Xonani qo'shish"}
                </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
