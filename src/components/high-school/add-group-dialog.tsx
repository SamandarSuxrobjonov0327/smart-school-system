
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import type { Teacher } from "@/lib/types";
import { capitalizeWords } from "@/lib/utils";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";

const groupSchema = z.object({
  name: z.string().min(1, "Guruh nomi kiritilishi shart"),
  subject: z.string().min(1, "Fan tanlanishi shart"),
  teacherId: z.string().min(1, "O'qituvchi tanlanishi shart"),
  type: z.enum(['major', 'compulsory'], { required_error: "Guruh turini tanlang" }),
});

type GroupFormData = z.infer<typeof groupSchema>;

type AddGroupDialogProps = {
  teachers: Teacher[];
  allSubjects: string[];
  onGroupAdded: () => void;
};

export function AddGroupDialog({ teachers, allSubjects, onGroupAdded }: AddGroupDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<GroupFormData>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      name: "",
      subject: "",
      teacherId: "",
    },
  });

  const onSubmit = async (data: GroupFormData) => {
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, "studentGroups"), {
        name: data.name,
        subject: data.subject,
        teacherId: data.teacherId,
        type: data.type,
        studentIds: [],
        lessons: []
      });
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `Yangi "${data.name}" guruhi yaratildi.`,
      });
      onGroupAdded();
      setIsOpen(false);
      form.reset();
    } catch (error) {
      console.error("Error adding group: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "Guruh yaratishda xatolik yuz berdi.",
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
          Yangi guruh yaratish
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Yangi o'quv guruhi yaratish</DialogTitle>
          <DialogDescription>
            Guruh nomini kiriting va unga fan hamda o'qituvchi biriktiring.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Guruh Nomi</FormLabel>
                  <FormControl>
                    <Input placeholder="Masalan: Ilg'or Matematika" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Fan</FormLabel>
                   <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Fanni tanlang" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {allSubjects.length === 0 ? (
                        <SelectItem value="no-subjects" disabled>
                          Mavjud fanlar yo'q
                        </SelectItem>
                      ) : (
                        allSubjects.map((subject) => (
                          <SelectItem key={subject} value={subject}>
                            {subject}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="teacherId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>O'qituvchi</FormLabel>
                   <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="O'qituvchini tanlang" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {teachers.length === 0 ? (
                        <SelectItem value="no-teachers" disabled>
                          O'qituvchilar mavjud emas
                        </SelectItem>
                      ) : (
                        teachers.map((teacher) => (
                          <SelectItem key={teacher.id} value={teacher.id}>
                            {capitalizeWords(teacher.firstName)} {capitalizeWords(teacher.lastName)}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <FormLabel>Guruh turi</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="flex space-x-4"
                    >
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="major" />
                        </FormControl>
                        <FormLabel className="font-normal">Asosiy fan</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="compulsory" />
                        </FormControl>
                        <FormLabel className="font-normal">Majburiy fan</FormLabel>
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
                  {isSubmitting ? "Yaratilmoqda..." : "Yaratish"}
                </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
