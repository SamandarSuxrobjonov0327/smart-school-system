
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
import type { Student } from "@/lib/types";
import { Checkbox } from "../ui/checkbox";

const feeSchema = z.object({
    baseFee: z.coerce.number().min(0, "To'lov manfiy bo'lishi mumkin emas.").default(0),
    hasDormitory: z.boolean().default(false),
    dormitoryFee: z.coerce.number().min(0).optional(),
    hasDiscount: z.boolean().default(false),
    discountPercentage: z.coerce.number().min(0).max(100).optional(),
    discountAmount: z.coerce.number().min(0).optional(),
});


type FeeFormData = z.infer<typeof feeSchema>;

type EditStudentFeeDialogProps = {
  student: Student;
  onStudentUpdated: () => void;
  children: React.ReactNode;
};

export function EditStudentFeeDialog({ student, onStudentUpdated, children }: EditStudentFeeDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

   const getInitialFormValues = (): FeeFormData => {
    const baseFee = student.baseFee ?? 0;
    const hasDormitory = student.hasDormitory ?? false;
    const dormitoryFee = student.dormitoryFee ?? 0;
    const hasDiscount = !!student.discountType;

    let discountPercentage: number | undefined = undefined;
    let discountAmount: number | undefined = undefined;

    if (hasDiscount) {
      const totalForDiscount = baseFee + (hasDormitory ? dormitoryFee : 0);
      if (student.discountType === 'percentage' && typeof student.discountValue === 'number') {
        discountPercentage = student.discountValue;
        if (totalForDiscount > 0) {
          discountAmount = Math.round((totalForDiscount * discountPercentage) / 100);
        }
      } else if (student.discountType === 'amount' && typeof student.discountValue === 'number') {
        discountAmount = student.discountValue;
        if (totalForDiscount > 0) {
          const percentage = (discountAmount / totalForDiscount) * 100;
          discountPercentage = parseFloat(percentage.toFixed(2));
        }
      }
    }

    return {
      baseFee,
      hasDormitory,
      dormitoryFee: dormitoryFee || undefined,
      hasDiscount,
      discountPercentage,
      discountAmount,
    };
  };

  const form = useForm<FeeFormData>({
    resolver: zodResolver(feeSchema),
    defaultValues: getInitialFormValues(),
  });
  
  useEffect(() => {
      if(isOpen) {
          form.reset(getInitialFormValues());
      }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, student]);

  const watchedValues = form.watch();

  const handlePercentageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const percentage = parseFloat(e.target.value);
    form.setValue("discountPercentage", isNaN(percentage) ? undefined : percentage);
    
    const baseFee = Number(form.getValues("baseFee")) || 0;
    const dormitoryFee = form.getValues("hasDormitory") ? (Number(form.getValues("dormitoryFee")) || 0) : 0;
    const totalFee = baseFee + dormitoryFee;
    
    if (!isNaN(percentage) && totalFee > 0) {
      const amount = (totalFee * percentage) / 100;
      form.setValue("discountAmount", Math.round(amount));
    } else {
       form.setValue("discountAmount", undefined);
    }
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const amount = parseFloat(e.target.value);
    form.setValue("discountAmount", isNaN(amount) ? undefined : amount);
    
    const baseFee = Number(form.getValues("baseFee")) || 0;
    const dormitoryFee = form.getValues("hasDormitory") ? (Number(form.getValues("dormitoryFee")) || 0) : 0;
    const totalFee = baseFee + dormitoryFee;
    
    if (!isNaN(amount) && totalFee > 0) {
      const percentage = (amount / totalFee) * 100;
      form.setValue("discountPercentage", parseFloat(percentage.toFixed(2)));
    } else {
        form.setValue("discountPercentage", undefined);
    }
  };

  const onSubmit = async (data: FeeFormData) => {
    setIsSubmitting(true);
    try {
      const studentRef = doc(db, "students", student.id);
      
      const baseFee = data.baseFee || 0;
      const dormitoryFee = data.hasDormitory ? (data.dormitoryFee || 0) : 0;
      
      let finalDiscountAmount = 0;
      let finalDiscountType: 'percentage' | 'amount' | null = null;
      let finalDiscountValue: number | null = null;

      if (data.hasDiscount) {
         if (typeof data.discountAmount === 'number' && data.discountAmount > 0) {
            finalDiscountAmount = data.discountAmount;
            finalDiscountType = 'amount';
            finalDiscountValue = finalDiscountAmount;
         } else if (typeof data.discountPercentage === 'number' && data.discountPercentage > 0) {
             finalDiscountType = 'percentage';
             finalDiscountValue = data.discountPercentage;
             finalDiscountAmount = Math.round(((baseFee + dormitoryFee) * data.discountPercentage) / 100);
         }
      }
      
      const finalMonthlyFee = baseFee + dormitoryFee - finalDiscountAmount;

      const updateData: Partial<Student> = {
          baseFee: baseFee,
          hasDormitory: data.hasDormitory,
          dormitoryFee: data.hasDormitory ? dormitoryFee : null,
          discountType: finalDiscountType,
          discountValue: finalDiscountValue,
          monthlyFee: finalMonthlyFee >= 0 ? finalMonthlyFee : 0,
      };

      await updateDoc(studentRef, updateData);
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `${student.firstName}ning to'lov ma'lumotlari yangilandi.`,
      });
      onStudentUpdated();
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating student fee: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "To'lov ma'lumotlarini yangilashda xatolik yuz berdi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const calculateFinalFee = () => {
    const baseFee = Number(watchedValues.baseFee) || 0;
    const dormitoryFee = watchedValues.hasDormitory ? (Number(watchedValues.dormitoryFee) || 0) : 0;
    let discountAmount = 0;

    if (watchedValues.hasDiscount) {
      const percentage = Number(watchedValues.discountPercentage) || 0;
      const amount = Number(watchedValues.discountAmount) || 0;
      if (amount > 0) {
        discountAmount = amount;
      } else if (percentage > 0) {
        discountAmount = Math.round(((baseFee + dormitoryFee) * percentage) / 100);
      }
    }

    const finalFee = baseFee + dormitoryFee - discountAmount;
    return finalFee >= 0 ? finalFee : 0;
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>To'lovni tahrirlash: {student.firstName}</DialogTitle>
          <DialogDescription>
            O'quvchining oylik to'lovini va chegirmalarni belgilang.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
             <FormField
              control={form.control}
              name="baseFee"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Asosiy oylik to'lov (so'mda)</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="2000000" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
             <div className="space-y-4 rounded-md border p-4">
                <FormField
                control={form.control}
                name="hasDormitory"
                render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between">
                        <FormLabel>Yotoqxonada qolish</FormLabel>
                        <FormControl>
                            <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            />
                        </FormControl>
                    </FormItem>
                )}
                />
                {watchedValues.hasDormitory && (
                    <FormField
                        control={form.control}
                        name="dormitoryFee"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Yotoqxona uchun to'lov</FormLabel>
                            <FormControl>
                                <Input type="number" placeholder="300000" {...field} value={field.value ?? ''} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                    />
                )}
            </div>
            
            <div className="space-y-4 rounded-md border p-4">
                <FormField
                control={form.control}
                name="hasDiscount"
                render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between">
                        <FormLabel>Chegirma qo'llash</FormLabel>
                        <FormControl>
                            <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            />
                        </FormControl>
                    </FormItem>
                )}
                />

                {watchedValues.hasDiscount && (
                    <div className="grid grid-cols-2 gap-4 pt-2">
                        <FormField
                            control={form.control}
                            name="discountPercentage"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Foiz (%)</FormLabel>
                                <FormControl>
                                    <Input type="number" placeholder="20" {...field} value={field.value ?? ''} onChange={handlePercentageChange} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                            />
                        <FormField
                            control={form.control}
                            name="discountAmount"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Summasi</FormLabel>
                                <FormControl>
                                    <Input type="number" placeholder="400000" {...field} value={field.value ?? ''} onChange={handleAmountChange} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                )}
            </div>

            <div className="mt-4 p-4 border rounded-lg bg-secondary">
                <p className="text-sm text-muted-foreground">Yakuniy oylik to'lov</p>
                <p className="text-xl font-bold">
                    {calculateFinalFee().toLocaleString('uz-UZ')} so'm
                </p>
            </div>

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

    