
"use client";

import { useState, useEffect } from "react";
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
import { capitalizeWords } from "@/lib/utils";
import type { Student } from "@/lib/types";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type StudentPaymentDetails = Student & {
    monthlyFee: number;
    paidAmount: number;
    remaining: number;
    status: 'paid' | 'unpaid' | 'partial';
};


const paymentSchema = z.object({
  amount: z.coerce.number().positive("Summa musbat bo'lishi kerak"),
  paymentMethod: z.enum(['cash', 'click', 'transfer', 'terminal'], {
      required_error: "To'lov usulini tanlashingiz kerak."
  }),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

type MakePaymentDialogProps = {
  student: StudentPaymentDetails;
  onPaymentMade: (studentId: string, amount: number) => void;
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
  
  useEffect(() => {
      if (isOpen) {
          form.reset({
             amount: student.remaining > 0 ? student.remaining : undefined,
             paymentMethod: undefined,
          })
      }
  }, [isOpen, student, form]);


  const onSubmit = async (data: PaymentFormData) => {
    setIsSubmitting(true);
    try {
      const studentRef = doc(db, "students", student.id);
      const newPaidAmount = (student.balance || 0) + data.amount;

      await updateDoc(studentRef, {
        balance: newPaidAmount,
      });

      // Here you would also save the transaction details including data.paymentMethod
      // For now, we just update the student's balance

      onPaymentMade(student.id, data.amount);
      
      toast({
        title: "To'lov muvaffaqiyatli!",
        description: `${capitalizeWords(student.firstName)} ${capitalizeWords(student.lastName)} uchun ${data.amount.toLocaleString('uz-UZ')} so'm to'lov qabul qilindi.`,
      });
      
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
             <FormField
              control={form.control}
              name="paymentMethod"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <FormLabel>To'lov usuli</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="grid grid-cols-2 gap-4"
                    >
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="cash" />
                        </FormControl>
                        <FormLabel className="font-normal">Naqd</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="click" />
                        </FormControl>
                        <FormLabel className="font-normal">Click</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="transfer" />
                        </FormControl>
                        <FormLabel className="font-normal">Hisob raqam</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="terminal" />
                        </FormControl>
                        <FormLabel className="font-normal">Terminal</FormLabel>
                      </FormItem>
                    </RadioGroup>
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
