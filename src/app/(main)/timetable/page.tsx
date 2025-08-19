
"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import type { TimetableEntry, Class, Teacher, Student, Room } from "@/lib/types";
import { onAuthStateChanged, User } from "firebase/auth";
import { format } from 'date-fns';
import { uz } from 'date-fns/locale';
import { useRouter } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Edit, Users, BookOpen, Home } from "lucide-react";
import { ClassTimetable } from "@/components/timetable/class-timetable";
import { AnimatePresence, motion } from "framer-motion";
import { EditTimetableDialog } from "@/components/timetable/edit-timetable-dialog";
import { capitalizeWords } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

const timeSlots = [
    "08:20", "09:15", "10:10", "11:05",
    "12:50", "13:45", "14:40", "15:35"
];
const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];


export default function TimetablePage() {
    const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
    const [classes, setClasses] = useState<Class[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [rooms, setRooms] = useState<Room[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
    const [todayName, setTodayName] = useState<string | null>(null);
    const { t } = useTranslation();
    const router = useRouter();

    useEffect(() => {
        // Set date-dependent state only on the client
        setTodayName(daysOfWeek[new Date().getDay()]);
    }, []);

    const fetchData = useCallback(async () => {
        // Not setting isLoading to true here to avoid flicker
        try {
          const [timetableSnapshot, classesSnapshot, teachersSnapshot, studentsSnapshot, roomsSnapshot] = await Promise.all([
            getDocs(collection(db, "timetables")),
            getDocs(collection(db, "classes")),
            getDocs(collection(db, "teachers")),
            getDocs(collection(db, "students")),
            getDocs(collection(db, "rooms"))
          ]);

          setTimetable(timetableSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TimetableEntry)));
          setClasses(classesSnapshot.docs.map(doc => {
            const data = doc.data();
            return { id: doc.id, ...data, name: capitalizeWords(data.name)} as Class
          }).sort((a, b) => a.name.localeCompare(b.name)));
          setTeachers(teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher)));
          setStudents(studentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)));
          setRooms(roomsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Room)));

        } catch (error) {
          console.error("Error fetching timetable data: ", error);
        } finally {
          setIsLoading(false);
        }
      }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user: User | null) => {
            setCurrentUser(user);
            if (user) {
                if (user.email !== 'samandarsuhrobjonov@gmail.com') {
                    router.push('/teacher/dashboard');
                    return;
                }
                fetchData();
            } else {
                router.push('/login');
                setIsLoading(false);
            }
        });
        return () => unsubscribe();
    }, [fetchData, router]);
    
    
    const dailySchedule = useMemo(() => {
        if (isLoading || !todayName) return [];
        return timeSlots.map((slot, index) => {
            const period = index + 1;
            const lessons = timetable.filter(entry => entry.day === todayName && entry.period === period);
            return {
                time: slot,
                period: period,
                lessons: lessons.map(lesson => {
                    const classInfo = classes.find(c => c.id === lesson.classId);
                    const teacherInfo = teachers.find(t => t.id === lesson.teacherId);
                    const roomInfo = lesson.roomId ? rooms.find(r => r.id === lesson.roomId) : null;
                    return {
                        ...lesson,
                        className: classInfo?.name || 'N/A',
                        teacherName: teacherInfo ? `${capitalizeWords(teacherInfo.firstName)} ${capitalizeWords(teacherInfo.lastName)}` : 'N/A',
                        roomName: roomInfo ? `${roomInfo.number} - ${roomInfo.name}` : null
                    }
                })
            }
        });
    }, [isLoading, timetable, classes, teachers, rooms, todayName]);


    const getTeacherName = (teacherId: string) => {
        const teacher = teachers.find(t => t.id === teacherId);
        return teacher ? capitalizeWords(`${teacher.firstName} ${teacher.lastName}`) : 'N/A';
    }

    const getStudentCount = (classId: string) => {
        return students.filter(s => s.classId === classId).length;
    }
    
    const handleViewTimetable = (classId: string) => {
        setSelectedClassId(prevId => (prevId === classId ? null : classId));
    }
    
    const selectedClass = classes.find(c => c.id === selectedClassId);
    
    const getSortedSubjects = () => {
        const subjectsFromTimetable = [...new Set(timetable.map(e => capitalizeWords(e.subject)))];
        const subjectsFromTeachers = [...new Set(teachers.flatMap(t => (t.subjects || []).map(s => capitalizeWords(s))))];
        
        const allSubjectsSet = new Set([...subjectsFromTimetable, ...subjectsFromTeachers]);
        const allSubjectsArray = Array.from(allSubjectsSet);

        // Sort so that subjects already in the timetable appear first
        allSubjectsArray.sort((a, b) => {
            const aInTimetable = subjectsFromTimetable.includes(a);
            const bInTimetable = subjectsFromTimetable.includes(b);

            if (aInTimetable && !bInTimetable) return -1;
            if (!aInTimetable && bInTimetable) return 1;
            return a.localeCompare(b); // Sort alphabetically otherwise
        });

        return allSubjectsArray;
    }

    const allSubjects = getSortedSubjects();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('timetable_title')} />
      
       <Card>
        <CardHeader>
          <CardTitle>Bugungi darslar jadvali</CardTitle>
           {todayName ? (
                <CardDescription>
                    {`Bugun: ${capitalizeWords(format(new Date(), 'EEEE', { locale: uz }))}. Barcha sinflardagi bugungi darslar.`}
                </CardDescription>
            ) : (
                 <div className="pt-1.5">
                    <Skeleton className="h-4 w-64" />
                </div>
            )}
        </CardHeader>
        <CardContent>
            {isLoading ? (
                <div className="space-y-4">
                    {Array.from({length: 4}).map((_, i) => <Skeleton key={i} className="h-20 w-full"/>)}
                </div>
            ) : (
                 <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="w-[120px]">Vaqt / Soat</TableHead>
                            <TableHead>Darslar</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {dailySchedule.map(slot => (
                            <TableRow key={slot.period}>
                                <TableCell>
                                    <div className="font-medium">{slot.period}-soat</div>
                                    <div className="text-sm text-muted-foreground">{slot.time}</div>
                                </TableCell>
                                <TableCell>
                                    {slot.lessons.length === 0 ? (
                                        <div className="text-muted-foreground">Dars yo'q</div>
                                    ) : (
                                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                                            {slot.lessons.map(lesson => (
                                                <div key={lesson.id} className="p-2 border rounded-lg bg-secondary/50 space-y-1">
                                                    <p className="font-semibold text-primary">{capitalizeWords(lesson.subject)}</p>
                                                    <p className="text-sm font-medium">{capitalizeWords(lesson.className)}</p>
                                                    <p className="text-xs text-muted-foreground">{capitalizeWords(lesson.teacherName)}</p>
                                                    {lesson.roomName && (
                                                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1">
                                                            <Home className="h-3 w-3"/>
                                                            <span>{lesson.roomName}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}
        </CardContent>
      </Card>


      <Card>
        <CardHeader>
            <CardTitle>{t('select_class_title')}</CardTitle>
            <CardDescription>{t('select_class_description')}</CardDescription>
        </CardHeader>
        <CardContent>
            {isLoading ? (
                 <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <Card key={i}>
                            <CardHeader>
                                <Skeleton className="h-6 w-2/4" />
                                <Skeleton className="h-4 w-3/4" />
                            </CardHeader>
                            <CardContent>
                                <Skeleton className="h-4 w-1/3" />
                            </CardContent>
                            <CardFooter>
                                <Skeleton className="h-10 w-full" />
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            ) : classes.length === 0 ? (
                 <div className="text-center text-muted-foreground py-12">{t('no_classes_found_title')}</div>
            ) : (
                 <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {classes.map((c) => (
                        <Card key={c.id}>
                            <CardHeader>
                                <CardTitle className="font-headline">{c.name}</CardTitle>
                                <CardDescription>{t('class_teacher')}: {getTeacherName(c.teacherId)}</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-center text-muted-foreground">
                                    <Users className="w-4 h-4 mr-2" />
                                    <span>{getStudentCount(c.id)} {t('students_count')}</span>
                                </div>
                            </CardContent>
                            <CardFooter className="flex gap-2">
                                <Button 
                                    onClick={() => handleViewTimetable(c.id)} 
                                    className="w-full"
                                    variant={selectedClassId === c.id ? 'secondary' : 'default'}
                                >
                                    {selectedClassId === c.id ? t('hide_timetable_button') : t('view_timetable_button')}
                                </Button>
                                {selectedClassId === c.id && selectedClass && (
                                     <EditTimetableDialog
                                        classData={selectedClass}
                                        timetableEntries={timetable.filter(e => e.classId === selectedClassId)}
                                        teachers={teachers}
                                        allSubjects={allSubjects}
                                        rooms={rooms}
                                        onTimetableUpdated={fetchData}
                                      >
                                        <Button variant="outline" size="icon">
                                            <Edit className="h-4 w-4"/>
                                        </Button>
                                    </EditTimetableDialog>
                                )}
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            )}
        </CardContent>
      </Card>
      
        <AnimatePresence>
          {selectedClassId && selectedClass && (
              <motion.div
                  initial={{ opacity: 0, y: -20, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: 'auto' }}
                  exit={{ opacity: 0, y: -20, height: 0 }}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
              >
                  <ClassTimetable
                      classData={selectedClass}
                      timetableEntries={timetable.filter(e => e.classId === selectedClassId)}
                      teachers={teachers}
                      rooms={rooms}
                  />
              </motion.div>
          )}
        </AnimatePresence>
    </div>
  );
}

    
