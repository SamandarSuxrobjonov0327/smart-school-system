
"use client";

import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { doc, updateDoc } from "firebase/firestore";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { ImagePlus, Loader2 } from "lucide-react";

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
import { db, storage, auth } from "@/lib/firebase";
import type { Teacher } from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";

const profileSchema = z.object({
  firstName: z.string().min(1, "Ism kiritilishi shart"),
  lastName: z.string().min(1, "Familiya kiritilishi shart"),
  phoneNumbers: z.string().min(1, "Telefon raqami kiritilishi shart"),
});

type ProfileFormData = z.infer<typeof profileSchema>;

type EditMyProfileDialogProps = {
  teacher: Teacher;
  onProfileUpdated: () => void;
  children: React.ReactNode;
};

export function EditMyProfileDialog({ teacher, onProfileUpdated, children }: EditMyProfileDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(teacher.avatarUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: teacher.firstName || "",
      lastName: teacher.lastName || "",
      phoneNumbers: Array.isArray(teacher.phoneNumbers) ? teacher.phoneNumbers.join(', ') : "",
    },
  });

  useEffect(() => {
    if (isOpen) {
        form.reset({
             firstName: teacher.firstName || "",
             lastName: teacher.lastName || "",
             phoneNumbers: Array.isArray(teacher.phoneNumbers) ? teacher.phoneNumbers.join(', ') : "",
        });
        setAvatarPreview(teacher.avatarUrl);
        setAvatarFile(null);
    }
  }, [isOpen, teacher, form]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const onSubmit = async (data: ProfileFormData) => {
    if (!auth.currentUser) return;
    setIsSubmitting(true);
    try {
      let newAvatarUrl = teacher.avatarUrl;

      if (avatarFile) {
        const filePath = `avatars/teachers/${auth.currentUser.uid}/${avatarFile.name}`;
        const fileRef = storageRef(storage, filePath);
        const snapshot = await uploadBytes(fileRef, avatarFile);
        newAvatarUrl = await getDownloadURL(snapshot.ref);
      }

      const teacherRef = doc(db, "teachers", auth.currentUser.uid);
      await updateDoc(teacherRef, {
        firstName: data.firstName,
        lastName: data.lastName,
        phoneNumbers: data.phoneNumbers.split(',').map(p => p.trim()),
        avatarUrl: newAvatarUrl,
      });

      toast({
        title: "Muvaffaqiyatli!",
        description: "Profilingiz ma'lumotlari yangilandi.",
      });
      onProfileUpdated();
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating profile: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "Profilni yangilashda xatolik yuz berdi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Profilni tahrirlash</DialogTitle>
          <DialogDescription>
            Shaxsiy ma'lumotlaringizni va profil rasmingizni yangilang.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
             <div className="flex flex-col items-center gap-4">
                <Avatar className="h-24 w-24">
                    <AvatarImage src={avatarPreview || undefined} />
                    <AvatarFallback>{teacher.firstName?.[0]}{teacher.lastName?.[0]}</AvatarFallback>
                </Avatar>
                <input
                    type="file"
                    accept="image/*"
                    ref={fileInputRef}
                    onChange={handleAvatarChange}
                    className="hidden"
                />
                <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
                    <ImagePlus className="mr-2 h-4 w-4"/>
                    Rasmni o'zgartirish
                </Button>
             </div>
            <FormField
              control={form.control}
              name="firstName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ism</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="lastName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Familiya</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phoneNumbers"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Telefon raqam(lar) (vergul bilan ajrating)</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Bekor qilish</Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                  {isSubmitting ? "Saqlanmoqda..." : "Saqlash"}
                </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
