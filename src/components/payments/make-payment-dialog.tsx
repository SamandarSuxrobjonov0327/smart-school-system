
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { addDoc, collection } from "firebase/firestore";
import { ClipboardPenLine } from "lucide-react";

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
import { capitalizeWords } from "@/lib/utils";
import type { Student } from "@/lib/types";

type StudentPaymentDetails = Student & {
    monthlyFee: number;
    paidAmount: number;
    remaining: number;
    status: 'paid' | 'unpaid' | 'partial';
};


const paymentSchema = z.object({
  amount: z.coerce.number().positive("Summa musbat bo'lishi kerak"),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

type MakePaymentDialogProps = {
  student: StudentPaymentDetails;
  onPaymentMade: () => void;
  children: React.ReactNode;
};

export function MakePaymentDialog({ student, onPaymentMade, children }: MakePaymentDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: student.remaining > 0 ? student.remaining : undefined,
    },
  });

  const onSubmit = async (data: PaymentFormData) => {
    setIsSubmitting(true);
    try {
      // In a real app, this would create a transaction record in a 'transactions' collection
      // and then update the student's balance.
      // For now, we just simulate it with a toast.

      // await addDoc(collection(db, "transactions"), {
      //   studentId: student.id,
      //   classId: student.classId,
      //   amount: data.amount,
      //   date: new Date().toISOString(),
      //   type: 'payment',
      // });
      
      toast({
        title: "To'lov muvaffaqiyatli!",
        description: `${capitalizeWords(student.firstName)} ${capitalizeWords(student.lastName)} uchun ${data.amount.toLocaleString('uz-UZ')} so'm to'lov qabul qilindi.`,
      });
      
      onPaymentMade(); // This will refetch the data to show updated balance
      setIsOpen(false);
      form.reset();
    } catch (error) {
      console.error("Error making payment: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "To'lovni amalga oshirishda xatolik yuz berdi.",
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
          <DialogTitle>To'lovni amalga oshirish</DialogTitle>
          <DialogDescription>
            {capitalizeWords(student.firstName)} {capitalizeWords(student.lastName)} uchun to'lov summasini kiriting.
          </DialogDescription>
        </DialogHeader>
         <div className="space-y-1 text-sm">
            <p className="text-muted-foreground">Joriy qarz</p>
            <p className="font-semibold text-lg text-destructive">{student.remaining.toLocaleString('uz-UZ')} so'm</p>
        </div>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>To'lov summasi</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="Summani kiriting" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Bekor qilish</Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Tasdiqlanmoqda..." : "To'lovni tasdiqlash"}
                </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

    