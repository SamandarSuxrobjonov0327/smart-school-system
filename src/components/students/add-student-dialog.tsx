
"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { addDoc, collection, getDocs, query, getDoc, writeBatch, doc, where } from "firebase/firestore";
import { UserPlus, Wand2, Eye, EyeOff, Trash2 } from "lucide-react";
import { format, parse } from 'date-fns';
import { fetchSignInMethodsForEmail } from "firebase/auth";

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
  FormDescription
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { db, auth } from "@/lib/firebase";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import type { Class, StudentGroup, Student, Teacher } from "@/lib/types";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { capitalizeWords } from "@/lib/utils";


const studentSchema = z.object({
  firstName: z.string().min(1, "Ism kiritilishi shart"),
  lastName: z.string().min(1, "Familiya kiritilishi shart"),
  dateOfBirth: z.string().regex(/^\d{2}\.\d{2}\.\d{4}$/, "Sana kk.oo.yyyy formatida bo'lishi kerak"),
  destinationClassId: z.string().min(1, "O'quvchi qayerga qo'shilishi kerakligini tanlang"),
  parentEmail: z.string().email("Yaroqli email manzilini kiriting").optional().or(z.literal('')),
  parentPassword: z.string().min(6, "Parol kamida 6 belgidan iborat bo'lishi kerak").optional().or(z.literal('')),
  fatherName: z.string().min(1, "Otasining ismi kiritilishi shart"),
  motherName: z.string().min(1, "Onasining ismi kiritilishi shart"),
  phone1: z.string().min(1, "Kamida bitta raqam kiritilishi shart"),
  phone2: z.string().optional(),
  phone3: z.string().optional(),
  address: z.string().optional(),
  academicTrack: z.enum(['local', 'abroad']).optional(),
  majorSubject1: z.string().optional(),
  majorGroup1: z.string().optional(),
  majorSubject2: z.string().optional(),
  majorGroup2: z.string().optional(),
  compulsorySubject1: z.string().optional(),
  compulsoryGroup1: z.string().optional(),
  compulsorySubject2: z.string().optional(),
  compulsoryGroup2: z.string().optional(),
  compulsorySubject3: z.string().optional(),
  compulsoryGroup3: z.string().optional(),
}).refine(data => {
    const selectedClass = classes.find(c => c.id === data.destinationClassId);
    if(selectedClass?.level === 'high') {
        return data.academicTrack;
    }
    return true;
}, {
    message: "Yo'nalish tanlanishi shart",
    path: ["academicTrack"]
}).refine(data => {
     const selectedClass = classes.find(c => c.id === data.destinationClassId);
    if(selectedClass?.level === 'high') {
        return data.majorSubject1 && data.majorGroup1 && data.majorSubject2 && data.majorGroup2;
    }
    return true;
}, {
    message: "Ikkita asosiy fan va guruh tanlanishi shart.",
    path: ["majorGroup2"]
}).refine(data => {
    const selectedClass = classes.find(c => c.id === data.destinationClassId);
    if(selectedClass?.level !== 'high') return true;

    if (data.academicTrack === 'abroad') {
        // For abroad, 2 compulsory subjects are required
        return data.compulsorySubject1 && data.compulsoryGroup1 && data.compulsorySubject2 && data.compulsoryGroup2;
    }
    if (data.academicTrack === 'local') {
        // For local, at least 1 compulsory subject is required
        return data.compulsorySubject1 && data.compulsoryGroup1;
    }
    return true;
}, {
    message: "Yo'nalishga qarab majburiy fanlarni to'g'ri to'ldiring.",
    path: ["compulsoryGroup1"]
});


type StudentFormData = z.infer<typeof studentSchema>;

type AddStudentDialogProps = {
  classes: Class[];
  onStudentAdded: (student: Student) => void;
};

// This needs to be outside the component to be used in the schema refinement
let classes: Class[] = [];

export function AddStudentDialog({ classes: propClasses, onStudentAdded }: AddStudentDialogProps) {
  classes = propClasses;
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [majorGroups, setMajorGroups] = useState<StudentGroup[]>([]);
  const [compulsoryGroups, setCompulsoryGroups] = useState<StudentGroup[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const { toast } = useToast();
  const { t } = useTranslation();

  const form = useForm<StudentFormData>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      dateOfBirth: "",
      destinationClassId: "",
      parentEmail: "",
      parentPassword: "",
      fatherName: "",
      motherName: "",
      phone1: "",
      phone2: "",
      phone3: "",
      address: "",
    },
  });
  
  useEffect(() => {
    const fetchData = async () => {
        if (isOpen) {
            try {
                const [groupsSnapshot, teachersSnapshot] = await Promise.all([
                     getDocs(collection(db, "studentGroups")),
                     getDocs(collection(db, "teachers"))
                ]);
                const allGroups = groupsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudentGroup));
                setMajorGroups(allGroups.filter(g => g.type === 'major'));
                setCompulsoryGroups(allGroups.filter(g => g.type === 'compulsory'));

                const teacherData = teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
                setTeachers(teacherData);
            } catch (error) {
                console.error("Error fetching data for dialog:", error);
            }
        }
    }
    fetchData();
  }, [isOpen]);

  const watchedDestinationClassId = form.watch("destinationClassId");
  const watchedAcademicTrack = form.watch("academicTrack");
  const watchedMajorSubject1 = form.watch("majorSubject1");
  const watchedMajorSubject2 = form.watch("majorSubject2");
  const watchedCompulsorySubject1 = form.watch("compulsorySubject1");
  const watchedCompulsorySubject2 = form.watch("compulsorySubject2");

  const selectedClass = classes.find(c => c.id === watchedDestinationClassId);
  const isHighSchool = selectedClass?.level === 'high';

  const majorSubjectsList = [...new Set(majorGroups.map(g => g.subject))];
  
  const selectedMajorSubjects = [watchedMajorSubject1, watchedMajorSubject2].filter(Boolean);
  
  const availableCompulsorySubjects = [...new Set(compulsoryGroups.map(g => g.subject))]
    .filter(s => !selectedMajorSubjects.includes(s));
  
  const getTeacherName = (teacherId: string) => {
    const teacher = teachers.find(t => t.id === teacherId);
    return teacher ? capitalizeWords(`${teacher.firstName} ${teacher.lastName}`) : 'Noma\'lum';
  }

  // Effect to handle default subjects for 'abroad' track
  useEffect(() => {
    if (watchedAcademicTrack === 'abroad') {
        const defaultSubjects = ["Ingliz tili", "Matematika"];
        const englishGroup = compulsoryGroups.find(g => g.subject === defaultSubjects[0]);
        const mathGroup = compulsoryGroups.find(g => g.subject === defaultSubjects[1]);
        
        form.setValue('compulsorySubject1', englishGroup ? defaultSubjects[0] : undefined);
        form.setValue('compulsoryGroup1', englishGroup?.id);
        form.setValue('compulsorySubject2', mathGroup ? defaultSubjects[1] : undefined);
        form.setValue('compulsoryGroup2', mathGroup?.id);
        form.setValue('compulsorySubject3', undefined);
        form.setValue('compulsoryGroup3', undefined);

    } else if (watchedAcademicTrack === 'local') {
         form.setValue('compulsorySubject1', undefined);
         form.setValue('compulsoryGroup1', undefined);
         form.setValue('compulsorySubject2', undefined);
         form.setValue('compulsoryGroup2', undefined);
         form.setValue('compulsorySubject3', undefined);
         form.setValue('compulsoryGroup3', undefined);
    }
  }, [watchedAcademicTrack, form, compulsoryGroups]);


  const handleDateInputChange = (e: React.ChangeEvent<HTMLInputElement>, fieldChange: (value: string) => void) => {
    let value = e.target.value.replace(/[^\d]/g, '');
    if (value.length > 8) value = value.slice(0, 8);
    if (value.length > 4) value = `${value.slice(0, 2)}.${value.slice(2, 4)}.${value.slice(4)}`;
    else if (value.length > 2) value = `${value.slice(0, 2)}.${value.slice(2)}`;
    fieldChange(value);
  };
  
  const generateCredentials = async () => {
    setIsGenerating(true);
    const fatherName = form.getValues("fatherName");
    const dob = form.getValues("dateOfBirth");

    if (!fatherName) {
        toast({ variant: "destructive", title: "Otasining ismini kiriting!", description: "Avtomatik to'ldirish uchun avval otasining F.I.Sh. kiritilishi kerak." });
        setIsGenerating(false);
        return;
    }
     if (!dob.match(/^\d{2}\.\d{2}\.\d{4}$/)) {
        toast({ variant: "destructive", title: "Tug'ilgan sanani kiriting!", description: "Avtomatik to'ldirish uchun avval o'quvchining tug'ilgan sanasi to'g'ri formatda kiritilishi kerak." });
        setIsGenerating(false);
        return;
    }

    const transliterate = (text: string) => {
        const map: {[key: string]: string} = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'x', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya', 'ў': 'u', 'қ': 'q', 'ғ': 'g', 'ҳ': 'h' };
        return text.toLowerCase().split('').map(char => map[char] || char).join('').replace(/[^a-z0-9]/g, '');
    };
    
    const baseLogin = transliterate(fatherName);
    const randomNumber = Math.floor(1000 + Math.random() * 9000);
    const generatedEmail = `${baseLogin}${randomNumber}@zukko.uz`;
    
    try {
        const methods = await fetchSignInMethodsForEmail(auth, generatedEmail);
        if (methods.length > 0) {
            toast({ variant: "destructive", title: "Email band!", description: "Bu email allaqachon mavjud. Iltimos, qayta urinib ko'ring."});
        } else {
            const dobDate = parse(dob, 'dd.MM.yyyy', new Date());
            form.setValue("parentEmail", generatedEmail);
            form.setValue("parentPassword", format(dobDate, 'ddMMyyyy'));
            toast({ title: "Muvaffaqiyatli!", description: "Email va parol avtomatik to'ldirildi." });
        }
    } catch(error) {
        console.error("Error checking email:", error);
        toast({ variant: "destructive", title: "Xatolik!", description: "Emailni tekshirishda xatolik yuz berdi."});
    } finally {
        setIsGenerating(false);
    }
  };

  const onSubmit = async (data: StudentFormData) => {
    if (!data.parentEmail || !data.parentPassword) {
        toast({
            variant: "destructive",
            title: "Xatolik!",
            description: "Ota-ona uchun email va parol kiritilishi shart. Avtomatik to'ldirish tugmasidan foydalaning.",
        });
        return;
    }

    setIsSubmitting(true);
    const batch = writeBatch(db);

    try {
      const phoneNumbers = [data.phone1, data.phone2, data.phone3].filter(Boolean) as string[];

      const studentDocRef = doc(collection(db, "students"));

      const studentData: any = {
        classId: data.destinationClassId,
        firstName: data.firstName,
        lastName: data.lastName,
        dateOfBirth: data.dateOfBirth,
        fatherName: data.fatherName,
        motherName: data.motherName,
        phoneNumbers: phoneNumbers,
        address: data.address,
        parentEmail: data.parentEmail,
        admissionDate: format(new Date(), 'yyyy-MM-dd'),
        avatarUrl: `https://placehold.co/100x100.png`,
        status: data.destinationClassId === 'waiting_list' ? 'waiting_list' : 'active',
      };

      if (isHighSchool) {
        studentData.isFlexSchedule = true;
        studentData.academicTrack = data.academicTrack;
        const majorSubjects = [data.majorSubject1, data.majorSubject2].filter(Boolean);
        let compulsorySubjects = [data.compulsorySubject1, data.compulsorySubject2, data.compulsorySubject3].filter(Boolean);
       
        studentData.majorSubjects = majorSubjects;
        studentData.compulsorySubjects = compulsorySubjects;

        let majorGroupIds = [data.majorGroup1, data.majorGroup2];
        let compulsoryGroupIds = [data.compulsoryGroup1, data.compulsoryGroup2, data.compulsoryGroup3];
        let allGroupIds = [...majorGroupIds, ...compulsoryGroupIds];
        
        allGroupIds = allGroupIds.filter(Boolean) as string[];
        studentData.groupIds = allGroupIds;

        // Update groups
        for (const groupId of allGroupIds) {
            const groupRef = doc(db, "studentGroups", groupId);
            const groupSnap = await getDoc(groupRef);
            if(groupSnap.exists()) {
                const groupData = groupSnap.data() as StudentGroup;
                const newStudentIds = [...(groupData.studentIds || []), studentDocRef.id];
                batch.update(groupRef, { studentIds: newStudentIds });
            }
        }
      }

      batch.set(studentDocRef, studentData);
      await batch.commit();
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `Yangi o'quvchi ${data.firstName} ${data.lastName} tizimga qo'shildi.`,
      });
      
      const newStudentDoc = await getDoc(studentDocRef);
      const newStudent = { id: newStudentDoc.id, ...newStudentDoc.data() } as Student;

      onStudentAdded(newStudent);
      setIsOpen(false);
      form.reset();
    } catch (error) {
      console.error("Error adding student: ", error);
      toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "O'quvchini qo'shishda xatolik yuz berdi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
            <UserPlus className="mr-2 h-4 w-4" />
            {t('add_student_button')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Yangi o'quvchi qo'shish</DialogTitle>
          <DialogDescription>
            Yangi o'quvchining va ota-onasining ma'lumotlarini to'liq kiriting.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
            <ScrollArea className="max-h-[70vh] pr-6">
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={form.control} name="firstName" render={({ field }) => (
                        <FormItem><FormLabel>Ism</FormLabel><FormControl><Input placeholder="Ali" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="lastName" render={({ field }) => (
                        <FormItem><FormLabel>Familiya</FormLabel><FormControl><Input placeholder="Valiyev" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="dateOfBirth" render={({ field }) => (
                        <FormItem><FormLabel>Tug'ilgan sana</FormLabel><FormControl><Input placeholder="kk.oo.yyyy" {...field} onChange={(e) => handleDateInputChange(e, field.onChange)} /></FormControl><FormMessage /></FormItem>
                    )} />
                    
                    <FormField
                      control={form.control}
                      name="destinationClassId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Qayerga joylashtirish</FormLabel>
                           <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Tanlang..." />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="waiting_list">Kutish zali</SelectItem>
                              {classes.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                  {c.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                </div>

                {isHighSchool && (
                    <div className="space-y-4 border-t pt-4">
                        <h3 className="font-medium">Yuqori sinf ma'lumotlari</h3>
                        <FormField
                            control={form.control}
                            name="academicTrack"
                            render={({ field }) => (
                                <FormItem className="space-y-3">
                                <FormLabel>O'qish yo'nalishi</FormLabel>
                                <FormControl>
                                    <RadioGroup
                                    onValueChange={(value) => {
                                        field.onChange(value as 'local' | 'abroad');
                                        // Reset all subjects when track changes
                                        form.setValue('majorSubject1', undefined);
                                        form.setValue('majorGroup1', undefined);
                                        form.setValue('majorSubject2', undefined);
                                        form.setValue('majorGroup2', undefined);
                                    }}
                                    value={field.value}
                                    className="flex space-x-4"
                                    >
                                    <FormItem className="flex items-center space-x-2 space-y-0">
                                        <FormControl><RadioGroupItem value="local" /></FormControl>
                                        <FormLabel className="font-normal">O'zbekiston OTM</FormLabel>
                                    </FormItem>
                                    <FormItem className="flex items-center space-x-2 space-y-0">
                                        <FormControl><RadioGroupItem value="abroad" /></FormControl>
                                        <FormLabel className="font-normal">Xorijiy OTM</FormLabel>
                                    </FormItem>
                                    </RadioGroup>
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />

                        {watchedAcademicTrack && (
                            <div className="space-y-4">
                                <div>
                                    <h4 className="text-sm font-medium mb-2">Asosiy fanlar (2 ta tanlang)</h4>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <FormField control={form.control} name="majorSubject1" render={({field}) => (
                                                <FormItem>
                                                    <FormLabel className="text-xs">1-asosiy fan</FormLabel>
                                                    <Select onValueChange={(value) => {field.onChange(value); form.setValue('majorGroup1', undefined);}} value={field.value}>
                                                        <FormControl><SelectTrigger><SelectValue placeholder="Fanni tanlang"/></SelectTrigger></FormControl>
                                                        <SelectContent>{majorSubjectsList.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                                    </Select>
                                                </FormItem>
                                            )}/>
                                            <FormField control={form.control} name="majorGroup1" render={({field}) => (
                                                <FormItem>
                                                    <Select onValueChange={field.onChange} value={field.value} disabled={!watchedMajorSubject1}>
                                                        <FormControl><SelectTrigger><SelectValue placeholder="Guruhni tanlang"/></SelectTrigger></FormControl>
                                                        <SelectContent>{majorGroups.filter(g => g.subject === watchedMajorSubject1).map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({getTeacherName(g.teacherId)})</SelectItem>)}</SelectContent>
                                                    </Select>
                                                    <FormMessage/>
                                                </FormItem>
                                            )}/>
                                        </div>
                                        <div className="space-y-2">
                                            <FormField control={form.control} name="majorSubject2" render={({field}) => (
                                                <FormItem>
                                                    <FormLabel className="text-xs">2-asosiy fan</FormLabel>
                                                    <Select onValueChange={(value) => {field.onChange(value); form.setValue('majorGroup2', undefined);}} value={field.value}>
                                                        <FormControl><SelectTrigger><SelectValue placeholder="Fanni tanlang"/></SelectTrigger></FormControl>
                                                        <SelectContent>{majorSubjectsList.filter(s => s !== watchedMajorSubject1).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                                    </Select>
                                                </FormItem>
                                            )}/>
                                            <FormField control={form.control} name="majorGroup2" render={({field}) => (
                                                <FormItem>
                                                    <Select onValueChange={field.onChange} value={field.value} disabled={!watchedMajorSubject2}>
                                                        <FormControl><SelectTrigger><SelectValue placeholder="Guruhni tanlang"/></SelectTrigger></FormControl>
                                                        <SelectContent>{majorGroups.filter(g => g.subject === watchedMajorSubject2).map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({getTeacherName(g.teacherId)})</SelectItem>)}</SelectContent>
                                                    </Select>
                                                    <FormMessage/>
                                                </FormItem>
                                            )}/>
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-sm font-medium mb-2">Majburiy fanlar</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div className="space-y-2">
                                            <FormField control={form.control} name="compulsorySubject1" render={({field}) => (
                                                <FormItem>
                                                    <FormLabel className="text-xs">1-majburiy fan</FormLabel>
                                                    <Select onValueChange={(value) => {field.onChange(value); form.setValue('compulsoryGroup1', undefined);}} value={field.value}>
                                                        <FormControl><SelectTrigger><SelectValue placeholder="Fanni tanlang"/></SelectTrigger></FormControl>
                                                        <SelectContent>{availableCompulsorySubjects.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                                    </Select>
                                                </FormItem>
                                            )}/>
                                            <FormField control={form.control} name="compulsoryGroup1" render={({field}) => (
                                                <FormItem>
                                                    <Select onValueChange={field.onChange} value={field.value} disabled={!watchedCompulsorySubject1}>
                                                        <FormControl><SelectTrigger><SelectValue placeholder="Guruhni tanlang"/></SelectTrigger></FormControl>
                                                        <SelectContent>{compulsoryGroups.filter(g => g.subject === watchedCompulsorySubject1).map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({getTeacherName(g.teacherId)})</SelectItem>)}</SelectContent>
                                                    </Select>
                                                </FormItem>
                                            )}/>
                                        </div>
                                        <div className="space-y-2">
                                            <FormField control={form.control} name="compulsorySubject2" render={({field}) => (
                                                <FormItem>
                                                    <FormLabel className="text-xs">2-majburiy fan</FormLabel>
                                                    <Select onValueChange={(value) => {field.onChange(value); form.setValue('compulsoryGroup2', undefined);}} value={field.value}>
                                                        <FormControl><SelectTrigger><SelectValue placeholder="Fanni tanlang"/></SelectTrigger></FormControl>
                                                        <SelectContent>{availableCompulsorySubjects.filter(s => s !== watchedCompulsorySubject1).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                                    </Select>
                                                </FormItem>
                                            )}/>
                                            <FormField control={form.control} name="compulsoryGroup2" render={({field}) => (
                                                <FormItem>
                                                    <Select onValueChange={field.onChange} value={field.value} disabled={!watchedCompulsorySubject2}>
                                                        <FormControl><SelectTrigger><SelectValue placeholder="Guruhni tanlang"/></SelectTrigger></FormControl>
                                                        <SelectContent>{compulsoryGroups.filter(g => g.subject === watchedCompulsorySubject2).map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({getTeacherName(g.teacherId)})</SelectItem>)}</SelectContent>
                                                    </Select>
                                                </FormItem>
                                            )}/>
                                        </div>
                                        {watchedAcademicTrack === 'local' && (
                                            <div className="space-y-2">
                                                <FormField control={form.control} name="compulsorySubject3" render={({field}) => (
                                                    <FormItem>
                                                        <FormLabel className="text-xs">3-majburiy fan</FormLabel>
                                                        <Select onValueChange={(value) => {field.onChange(value); form.setValue('compulsoryGroup3', undefined);}} value={field.value}>
                                                            <FormControl><SelectTrigger><SelectValue placeholder="Fanni tanlang"/></SelectTrigger></FormControl>
                                                            <SelectContent>{availableCompulsorySubjects.filter(s => s !== watchedCompulsorySubject1 && s !== watchedCompulsorySubject2).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                                                        </Select>
                                                    </FormItem>
                                                )}/>
                                                <FormField control={form.control} name="compulsoryGroup3" render={({field}) => (
                                                    <FormItem>
                                                        <Select onValueChange={field.onChange} value={field.value} disabled={!form.getValues('compulsorySubject3')}>
                                                            <FormControl><SelectTrigger><SelectValue placeholder="Guruhni tanlang"/></SelectTrigger></FormControl>
                                                            <SelectContent>{compulsoryGroups.filter(g => g.subject === form.getValues('compulsorySubject3')).map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({getTeacherName(g.teacherId)})</SelectItem>)}</SelectContent>
                                                        </Select>
                                                    </FormItem>
                                                )}/>
                                            </div>
                                        )}
                                    </div>
                                    <FormMessage>{form.formState.errors.compulsoryGroup1?.message}</FormMessage>
                                </div>
                            </div>
                        )}
                    </div>
                )}


                <div className="border-t pt-4 mt-2">
                    <div className="flex justify-between items-center mb-2">
                        <h4 className="text-sm font-medium">Ota-ona uchun kirish ma'lumotlari</h4>
                        <Button type="button" variant="outline" size="sm" onClick={generateCredentials} disabled={isGenerating}>
                            <Wand2 className="mr-2 h-4 w-4"/>
                            {isGenerating ? "Tekshirilmoqda..." : "Avtomatik to'ldirish"}
                        </Button>
                    </div>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField control={form.control} name="parentEmail" render={({ field }) => (
                            <FormItem><FormLabel>Ota-onaning Emaili</FormLabel><FormControl><Input type="email" placeholder="parent@example.com" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                         <FormField control={form.control} name="parentPassword" render={({ field }) => (
                            <FormItem>
                                <FormLabel>Ota-ona uchun vaqtinchalik parol</FormLabel>
                                <div className="relative">
                                    <FormControl>
                                        <Input type={showPassword ? "text" : "password"} {...field} />
                                    </FormControl>
                                    <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7" onClick={() => setShowPassword(!showPassword)}>
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        <span className="sr-only">{showPassword ? "Parolni yashirish" : "Parolni ko'rsatish"}</span>
                                    </Button>
                                </div>
                                <FormMessage />
                            </FormItem>
                        )} />
                    </div>
                </div>

                 <div className="border-t pt-4 mt-2">
                    <h4 className="text-sm font-medium mb-2">Bog'lanish ma'lumotlari</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField control={form.control} name="fatherName" render={({ field }) => (
                            <FormItem><FormLabel>Otasining F.I.Sh.</FormLabel><FormControl><Input placeholder="Valiyev Anvar" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="motherName" render={({ field }) => (
                            <FormItem><FormLabel>Onasining F.I.Sh.</FormLabel><FormControl><Input placeholder="Valiyeva Dilnoza" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="phone1" render={({ field }) => (
                            <FormItem><FormLabel>Telefon raqam 1</FormLabel><FormControl><Input placeholder="+998901234567" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={form.control} name="phone2" render={({ field }) => (
                            <FormItem><FormLabel>Telefon raqam 2 (ixtiyoriy)</FormLabel><FormControl><Input placeholder="+998917654321" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                         <FormField control={form.control} name="phone3" render={({ field }) => (
                            <FormItem><FormLabel>Telefon raqam 3 (ixtiyoriy)</FormLabel><FormControl><Input placeholder="+998931112233" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <div className="md:col-span-2">
                            <FormField control={form.control} name="address" render={({ field }) => (
                                <FormItem><FormLabel>Manzil</FormLabel><FormControl><Textarea placeholder="Toshkent sh., Yunusobod t., 19-kvartal, 25-uy, 3-xonadon" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                        </div>
                    </div>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>Bekor qilish</Button>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting ? "Qo'shilmoqda..." : "O'quvchini qo'shish"}
                    </Button>
                </div>
              </form>
            </ScrollArea>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
