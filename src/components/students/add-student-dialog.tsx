
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { addDoc, collection, getDocs, query, getDoc } from "firebase/firestore";
import { UserPlus, Wand2, Eye, EyeOff } from "lucide-react";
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
import type { Class, Teacher, TimetableEntry, Student } from "@/lib/types";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Checkbox } from "../ui/checkbox";
import { Separator } from "../ui/separator";
import { Badge } from "../ui/badge";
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
  majorSubjects: z.array(z.string()).optional(),
  compulsorySubjects: z.array(z.string()).optional(),
  optionalCompulsorySubject: z.string().optional(),
  isFlexSchedule: z.boolean().default(false).optional(),
}).refine(data => {
    if (data.academicTrack === 'local') {
        return data.majorSubjects && data.majorSubjects.length === 2;
    }
    return true;
}, {
    message: "Ikkita asosiy fanni tanlashingiz kerak.",
    path: ["majorSubjects"],
});


type StudentFormData = z.infer<typeof studentSchema>;

type AddStudentDialogProps = {
  classes: Class[];
  onStudentAdded: (student: Student) => void;
};

const allMajors = {
    abroad: ["Matematika", "Ingliz tili"],
    local: ["Matematika", "Ingliz tili", "Fizika", "Kimyo", "Biologiya", "Tarix", "Ona tili"]
};

const allCompulsory = {
    local: ["Ona tili", "Tarix", "Ingliz tili", "Matematika"]
};

export function AddStudentDialog({ classes, onStudentAdded }: AddStudentDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [allSubjects, setAllSubjects] = useState<string[]>([]);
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
      majorSubjects: [],
      compulsorySubjects: [],
      optionalCompulsorySubject: "",
      isFlexSchedule: false,
    },
  });
  
  useEffect(() => {
    const fetchSubjects = async () => {
        if (isOpen) {
            try {
                const [teachersSnap, timetableSnap] = await Promise.all([
                    getDocs(query(collection(db, "teachers"))),
                    getDocs(query(collection(db, "timetables")))
                ]);
                const teachers = teachersSnap.docs.map(doc => doc.data() as Teacher);
                const timetable = timetableSnap.docs.map(doc => doc.data() as TimetableEntry);

                const subjectsFromTimetable = [...new Set(timetable.map(e => capitalizeWords(e.subject)))];
                const subjectsFromTeachers = [...new Set(teachers.flatMap(t => (t.subjects || []).map(s => capitalizeWords(s))))];
                
                const allSubjectsSet = new Set([...subjectsFromTimetable, ...subjectsFromTeachers]);
                setAllSubjects(Array.from(allSubjectsSet).sort());
            } catch (error) {
                console.error("Error fetching all subjects:", error);
            }
        }
    }
    fetchSubjects();
  }, [isOpen]);

  const watchedDestinationClassId = form.watch("destinationClassId");
  const watchedAcademicTrack = form.watch("academicTrack");
  const watchedMajorSubjects = form.watch("majorSubjects");
  const watchedOptionalCompulsory = form.watch("optionalCompulsorySubject");

  const selectedClass = classes.find(c => c.id === watchedDestinationClassId);
  const isHighSchool = selectedClass?.level === 'high';

  useEffect(() => {
    form.setValue('majorSubjects', []);
    form.setValue('compulsorySubjects', []);
    form.setValue('optionalCompulsorySubject', "");

    if (watchedAcademicTrack === 'abroad') {
      form.setValue('majorSubjects', ['Ingliz tili', 'Matematika']);
    }
  }, [watchedAcademicTrack, form]);
  
  useEffect(() => {
      if (watchedAcademicTrack === 'local' && watchedMajorSubjects) {
          const compulsory = allCompulsory.local;
          const finalCompulsory = compulsory.filter(s => !watchedMajorSubjects.includes(s));
          form.setValue('compulsorySubjects', finalCompulsory);
      } else if (watchedAcademicTrack === 'abroad') {
          const baseCompulsory = ['Ingliz tili', 'Matematika'];
          const optional = watchedOptionalCompulsory && watchedOptionalCompulsory !== 'none' ? [watchedOptionalCompulsory] : [];
          form.setValue('compulsorySubjects', [...baseCompulsory, ...optional]);
      }
  }, [watchedMajorSubjects, watchedAcademicTrack, watchedOptionalCompulsory, form]);
  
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
    try {
      const phoneNumbers = [data.phone1, data.phone2, data.phone3].filter(Boolean) as string[];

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
        studentData.academicTrack = data.academicTrack;
        studentData.majorSubjects = data.majorSubjects;
        studentData.compulsorySubjects = data.compulsorySubjects;
        studentData.isFlexSchedule = data.isFlexSchedule;
      }

      const docRef = await addDoc(collection(db, "students"), studentData);
      
      toast({
        title: "Muvaffaqiyatli!",
        description: `Yangi o'quvchi ${data.firstName} ${data.lastName} tizimga qo'shildi.`,
      });
      
      const newStudentDoc = await getDoc(docRef);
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
                                    onValueChange={field.onChange}
                                    defaultValue={field.value}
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
                        {watchedAcademicTrack === 'local' && (
                            <FormField
                                control={form.control}
                                name="majorSubjects"
                                render={() => (
                                    <FormItem>
                                        <div className="mb-4">
                                            <FormLabel className="text-base">Asosiy fanlar (2 ta tanlang)</FormLabel>
                                        </div>
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                            {(allMajors.local || []).map((subject) => (
                                            <FormField
                                                key={subject}
                                                control={form.control}
                                                name="majorSubjects"
                                                render={({ field }) => (
                                                    <FormItem key={subject} className="flex flex-row items-start space-x-3 space-y-0">
                                                        <FormControl>
                                                        <Checkbox
                                                            checked={field.value?.includes(subject)}
                                                            disabled={!field.value?.includes(subject) && field.value?.length === 2}
                                                            onCheckedChange={(checked) => {
                                                                return checked
                                                                ? field.onChange([...(field.value || []), subject])
                                                                : field.onChange(field.value?.filter((value) => value !== subject))
                                                            }}
                                                        />
                                                        </FormControl>
                                                        <FormLabel className="font-normal">{subject}</FormLabel>
                                                    </FormItem>
                                                )}
                                            />
                                            ))}
                                        </div>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        )}
                        {watchedAcademicTrack === 'abroad' && (
                            <div>
                                <FormItem>
                                    <FormLabel className="text-base">Asosiy fanlar</FormLabel>
                                    <div className="flex gap-2 pt-2">
                                        {allMajors.abroad.map(s => <Badge key={s}>{s}</Badge>)}
                                    </div>
                                </FormItem>
                            </div>
                        )}
                        
                        <Separator className="my-4" />

                        {watchedAcademicTrack === 'local' && form.getValues('compulsorySubjects')?.length > 0 && (
                             <FormItem>
                                <div className="mb-4">
                                    <FormLabel className="text-base">Majburiy fanlar</FormLabel>
                                    <FormDescription>
                                        Ushbu fanlar avtomatik tanlandi.
                                    </FormDescription>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {form.getValues('compulsorySubjects')?.map((subject) => (
                                        <Badge key={subject} variant="secondary">{subject}</Badge>
                                    ))}
                                </div>
                            </FormItem>
                        )}
                        
                        {watchedAcademicTrack === 'abroad' && (
                             <FormItem>
                                <div className="mb-4">
                                    <FormLabel className="text-base">Majburiy fanlar</FormLabel>
                                    <FormDescription>
                                        Matematika va Ingliz tili avtomatik tanlandi. Qo'shimcha bitta fan tanlashingiz mumkin (ixtiyoriy).
                                    </FormDescription>
                                </div>
                                <div className="flex flex-wrap items-center gap-4">
                                     <div className="flex gap-2">
                                        <Badge variant="secondary">Matematika</Badge>
                                        <Badge variant="secondary">Ingliz tili</Badge>
                                    </div>
                                    <FormField
                                        control={form.control}
                                        name="optionalCompulsorySubject"
                                        render={({ field }) => (
                                            <FormItem>
                                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger className="w-[200px]">
                                                            <SelectValue placeholder="Qo'shimcha fan..." />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        <SelectItem value="none">- Hech qaysi -</SelectItem>
                                                        {allSubjects.filter(s => !allMajors.abroad.includes(s)).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            </FormItem>
                        )}


                         <FormField
                            control={form.control}
                            name="isFlexSchedule"
                            render={({ field }) => (
                                <FormItem className="flex flex-row items-center space-x-3 space-y-0 rounded-md border p-4 mt-4">
                                <FormControl>
                                    <Checkbox
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                    />
                                </FormControl>
                                <div className="space-y-1 leading-none">
                                    <FormLabel>
                                        Moslashuvchan dars jadvali
                                    </FormLabel>
                                    <FormDescription>
                                        Bu o'quvchi uchun alohida dars jadvali tuziladi.
                                    </FormDescription>
                                </div>
                                </FormItem>
                            )}
                            />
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
