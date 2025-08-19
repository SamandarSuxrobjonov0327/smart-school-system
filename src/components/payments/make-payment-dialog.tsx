
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { doc, updateDoc, addDoc, collection, serverTimestamp } from "firebase/firestore";
import { format } from 'date-fns';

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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/hooks/use-translation";

type StudentPaymentDetails = Student & {
    totalDebt: number;
    status: 'paid' | 'unpaid' | 'partial';
    className?: string;
};


const paymentSchema = z.object({
  amount: z.coerce.number().positive("Summa musbat bo'lishi kerak"),
  paymentMethod: z.enum(['cash', 'click', 'transfer', 'terminal'], {
      required_error: "To'lov usulini tanlashingiz kerak."
  }),
  receivedBy: z.enum(['admin', 'director'], {
      required_error: "Qabul qiluvchini tanlashingiz kerak."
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
  const { t } = useTranslation();

  const form = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: student.totalDebt > 0 ? student.totalDebt : undefined,
      receivedBy: 'admin',
    },
  });
  
  useEffect(() => {
      if (isOpen) {
          form.reset({
             amount: student.totalDebt > 0 ? student.totalDebt : undefined,
             paymentMethod: undefined,
             receivedBy: 'admin',
          })
      }
  }, [isOpen, student, form]);


  const onSubmit = async (data: PaymentFormData) => {
    setIsSubmitting(true);
    try {
      const currentMonthYear = format(new Date(), 'yyyy-MM');
      const studentRef = doc(db, "students", student.id);

      // Create a transaction record
      await addDoc(collection(db, "transactions"), {
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        classId: student.classId,
        className: student.className || "N/A",
        amount: data.amount,
        paymentMethod: data.paymentMethod,
        receivedBy: data.receivedBy,
        date: format(new Date(), 'yyyy-MM-dd'),
        status: 'pending',
        createdAt: serverTimestamp(),
        type: 'student_payment'
      });

      // Update student's balance
      // If the student's balance wasn't updated for the current month, we might need to reset it.
      // However, the main page handles the carry-over logic. Here we just add to the current balance.
      const studentDoc = await doc(db, "students", student.id).get();
      const currentStudentData = studentDoc.data() as Student;
      let newBalance = currentStudentData.balance || 0;
      let newPreviousDebt = currentStudentData.previousDebt || 0;
      
      // Check if we need to reset the balance for the new month
      if (currentStudentData.balanceLastUpdated !== currentMonthYear) {
          const debtFromLastPeriod = (currentStudentData.monthlyFee || 0) - newBalance;
          if(debtFromLastPeriod > 0) {
              newPreviousDebt += debtFromLastPeriod;
          }
          newBalance = 0; // Reset balance for the new month
      }

      newBalance += data.amount;

      await updateDoc(studentRef, {
        balance: newBalance,
        previousDebt: newPreviousDebt,
        balanceLastUpdated: currentMonthYear,
      });

      onPaymentMade(student.id, data.amount);
      
      toast({
        title: t('payment_success_title'),
        description: t('payment_success_description')
            .replace('{studentName}', `${capitalizeWords(student.firstName)} ${capitalizeWords(student.lastName)}`)
            .replace('{amount}', data.amount.toLocaleString('uz-UZ'))
      });
      
      setIsOpen(false);
      form.reset();
    } catch (error) {
      console.error("Error making payment: ", error);
      toast({
        variant: "destructive",
        title: t('toast_error_title'),
        description: t('payment_error_description'),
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
          <DialogTitle>{t('make_payment_title')}</DialogTitle>
          <DialogDescription>
            {t('make_payment_description').replace('{studentName}', `${capitalizeWords(student.firstName)} ${capitalizeWords(student.lastName)}`)}
          </DialogDescription>
        </DialogHeader>
         <div className="space-y-1 text-sm">
            <p className="text-muted-foreground">{t('current_debt_label')}</p>
            <p className="font-semibold text-lg text-destructive">{student.totalDebt.toLocaleString('uz-UZ')} so'm</p>
        </div>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('payment_amount_label')}</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder={t('payment_amount_placeholder')} {...field} />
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
                  <FormLabel>{t('payment_method_label')}</FormLabel>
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
                        <FormLabel className="font-normal">{t('payment_method_cash')}</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="click" />
                        </FormControl>
                        <FormLabel className="font-normal">{t('payment_method_click')}</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="transfer" />
                        </FormControl>
                        <FormLabel className="font-normal">{t('payment_method_transfer')}</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="terminal" />
                        </FormControl>
                        <FormLabel className="font-normal">{t('payment_method_terminal')}</FormLabel>
                      </FormItem>
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="receivedBy"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('received_by_label')}</FormLabel>
                   <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t('received_by_placeholder')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                        <SelectItem value="admin">{t('role_admin')}</SelectItem>
                        <SelectItem value="director">{t('role_director')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>{t('cancel_button')}</Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? t('confirming_button') : t('confirm_payment_button')}
                </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
