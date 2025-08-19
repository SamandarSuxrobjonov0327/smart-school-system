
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
import type { Room } from "@/lib/types";

const roomSchema = z.object({
  number: z.string().min(1, "Xona raqami kiritilishi shart"),
  name: z.string().min(1, "Xona nomi kiritilishi shart"),
});

type RoomFormData = z.infer<typeof roomSchema>;

type EditRoomDialogProps = {
  room: Room;
  onRoomUpdated: () => void;
  children: React.ReactNode;
};

export function EditRoomDialog({ room, onRoomUpdated, children }: EditRoomDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<RoomFormData>({
    resolver: zodResolver(roomSchema),
    defaultValues: {
      number: room.number,
      name: room.name,
    },
  });

  const onSubmit = async (data: RoomFormData) => {
    setIsSubmitting(true);
    try {
      const roomRef = doc(db, "rooms", room.id);
      await updateDoc(roomRef, data);
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `Xona ma'lumotlari "${data.number} - ${data.name}" ga o'zgartirildi.`,
      });
      onRoomUpdated();
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating room: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "Xona ma'lumotlarini yangilashda xatolik yuz berdi.",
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
          <DialogTitle>Xonani tahrirlash</DialogTitle>
          <DialogDescription>
            Xonaning raqami va nomini o'zgartiring.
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
                    <Input placeholder="Masalan: Fizika xonasi" {...field} />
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
