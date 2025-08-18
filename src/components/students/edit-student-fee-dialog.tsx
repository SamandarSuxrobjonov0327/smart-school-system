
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
import { Separator } from "../ui/separator";

const feeSchema = z.object({
    baseFee: z.coerce.number().min(0, "To'lov manfiy bo'lishi mumkin emas."),
    hasDormitory: z.boolean(),
    dormitoryFee: z.coerce.number().min(0).optional(),
    hasDiscount: z.boolean(),
    discountPercentage: z.coerce.number().min(0).max(100).optional(),
    discountAmount: z.coerce.number().min(0).optional(),
}).refine(data => {
    if (data.hasDiscount) {
        // When discount is enabled, at least one of the discount fields must be a valid number
        return (typeof data.discountPercentage === 'number' && data.discountPercentage >= 0) || 
               (typeof data.discountAmount === 'number' && data.discountAmount >= 0);
    }
    return true;
}, {
    message: "Chegirma foiz yoki summa ko'rinishida ko'rsatilishi kerak.",
    path: ["discountPercentage"],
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

  const getInitialFormValues = () => {
    const baseFee = student.baseFee ?? student.monthlyFee ?? 0;
    const hasDormitory = student.hasDormitory ?? false;
    const dormitoryFee = student.dormitoryFee ?? 300000;
    const hasDiscount = !!student.discountType;
    let discountAmount, discountPercentage;

    if (student.discountType === 'amount') {
        discountAmount = student.discountValue;
        if (baseFee > 0) {
          discountPercentage = parseFloat(( (student.discountValue || 0) / (baseFee + (hasDormitory ? dormitoryFee : 0)) ) * 100).toFixed(2);
        }
    } else if (student.discountType === 'percentage') {
        discountPercentage = student.discountValue;
        if (baseFee > 0) {
           discountAmount = Math.round(((baseFee + (hasDormitory ? dormitoryFee : 0)) * (student.discountValue || 0)) / 100);
        }
    }
    
    return {
      baseFee,
      hasDormitory,
      dormitoryFee,
      hasDiscount,
      discountPercentage: discountPercentage ? parseFloat(discountPercentage as any) : undefined,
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
  }, [isOpen, student, form]);

  const watchHasDiscount = form.watch("hasDiscount");
  const watchHasDormitory = form.watch("hasDormitory");
  const watchBaseFee = form.watch("baseFee");
  const watchDormitoryFee = form.watch("dormitoryFee");

  useEffect(() => {
    if (!watchHasDiscount) {
      form.setValue("discountPercentage", undefined);
      form.setValue("discountAmount", undefined);
    }
  }, [watchHasDiscount, form]);

  const handlePercentageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const percentage = parseFloat(e.target.value);
    const baseFee = Number(form.getValues("baseFee")) || 0;
    const dormitoryFee = watchHasDormitory ? (Number(form.getValues("dormitoryFee")) || 0) : 0;
    const totalFee = baseFee + dormitoryFee;

    form.setValue("discountPercentage", isNaN(percentage) ? undefined : percentage);
    if (!isNaN(percentage) && totalFee > 0) {
      const amount = (totalFee * percentage) / 100;
      form.setValue("discountAmount", Math.round(amount));
    } else {
       form.setValue("discountAmount", undefined);
    }
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const amount = parseFloat(e.target.value);
    const baseFee = Number(form.getValues("baseFee")) || 0;
    const dormitoryFee = watchHasDormitory ? (Number(form.getValues("dormitoryFee")) || 0) : 0;
    const totalFee = baseFee + dormitoryFee;
    
    form.setValue("discountAmount", isNaN(amount) ? undefined : amount);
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
      
      const baseFee = Number(data.baseFee) || 0;
      const dormitoryFee = data.hasDormitory ? (Number(data.dormitoryFee) || 0) : 0;
      const totalBeforeDiscount = baseFee + dormitoryFee;
      
      let discountAmount = 0;
      let discountType: 'percentage' | 'amount' | null = null;
      let discountValue: number | null = null;

      if (data.hasDiscount) {
        discountAmount = Number(data.discountAmount) || 0;
        if (discountAmount > 0) {
            const discountPercentage = Number(data.discountPercentage) || 0;
            // Prefer saving as percentage if it makes sense, otherwise as amount
            if (discountPercentage > 0 && Math.round((totalBeforeDiscount * discountPercentage) / 100) === discountAmount) {
                discountType = 'percentage';
                discountValue = discountPercentage;
            } else {
                discountType = 'amount';
                discountValue = discountAmount;
            }
        }
      }
      
      const finalFee = totalBeforeDiscount - discountAmount;

      await updateDoc(studentRef, {
        baseFee: baseFee,
        hasDormitory: data.hasDormitory,
        dormitoryFee: data.hasDormitory ? dormitoryFee : null,
        discountType: discountValue ? discountType : null,
        discountValue: discountValue,
        monthlyFee: finalFee >= 0 ? finalFee : 0,
      });
      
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
    const baseFee = Number(form.getValues("baseFee")) || 0;
    const dormitoryFee = watchHasDormitory ? (Number(form.getValues("dormitoryFee")) || 0) : 0;
    const discountAmount = watchHasDiscount ? (Number(form.getValues("discountAmount")) || 0) : 0;

    const finalFee = baseFee + dormitoryFee - discountAmount;
    return finalFee >= 0 ? finalFee : 0;
  }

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
                    <Input type="number" placeholder="2000000" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="hasDormitory"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                   <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Yotoqxonada qolish</FormLabel>
                  </div>
                </FormItem>
              )}
            />

            {watchHasDormitory && (
                 <FormField
                    control={form.control}
                    name="dormitoryFee"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Yotoqxona uchun to'lov</FormLabel>
                        <FormControl>
                            <Input type="number" placeholder="300000" {...field} value={field.value ?? 0} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
            )}
            
            <Separator />
            
            <FormField
              control={form.control}
              name="hasDiscount"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                   <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Chegirma qo'llash</FormLabel>
                  </div>
                </FormItem>
              )}
            />

            {watchHasDiscount && (
                <div className="grid grid-cols-2 gap-4 p-4 border rounded-md">
                     <FormField
                        control={form.control}
                        name="discountPercentage"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Chegirma foizi (%)</FormLabel>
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
                            <FormLabel>Chegirma summasi</FormLabel>
                            <FormControl>
                                <Input type="number" placeholder="400000" {...field} value={field.value ?? ''} onChange={handleAmountChange} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>
            )}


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

    