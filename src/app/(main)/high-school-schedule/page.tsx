
"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { onAuthStateChanged, User } from "firebase/auth";
import { useRouter } from "next/navigation";

import { db, auth } from "@/lib/firebase";
import type { StudentGroup, Student, Teacher, Class } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AddGroupDialog } from "@/components/high-school/add-group-dialog";
import { Button } from "@/components/ui/button";
import { Users, BookOpen, Edit } from "lucide-react";
import { capitalizeWords } from "@/lib/utils";
import { EditGroupDialog } from "@/components/high-school/edit-group-dialog";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function HighSchoolSchedulePage() {
    const [groups, setGroups] = useState<StudentGroup[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [classes, setClasses] = useState<Class[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [editingGroup, setEditingGroup] = useState<StudentGroup | null>(null);
    const [subjectFilter, setSubjectFilter] = useState<string>("all");
    const router = useRouter();
    const [user, setUser] = useState<User | null>(null);

    const fetchData = useCallback(async () => {
        // No flicker on refetch
        try {
            const [groupsSnap, studentsSnap, teachersSnap, classesSnap] = await Promise.all([
                getDocs(collection(db, "studentGroups")),
                getDocs(collection(db, "students")), // Fetch all students
                getDocs(collection(db, "teachers")),
                getDocs(collection(db, "classes"))
            ]);
            
            const classesData = classesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class));
            const highSchoolClassIds = new Set(classesData.filter(c => c.level === 'high').map(c => c.id));
            
            const allStudents = studentsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
            const highSchoolStudents = allStudents.filter(s => highSchoolClassIds.has(s.classId));


            setGroups(groupsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudentGroup)).sort((a,b) => a.name.localeCompare(b.name)));
            setStudents(highSchoolStudents);
            setTeachers(teachersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher)));
            setClasses(classesData);


        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            if (currentUser) {
                setUser(currentUser);
                if (currentUser.email !== 'samandarsuhrobjonov@gmail.com') {
                    // Redirect non-admin users
                    router.push('/teacher/dashboard'); 
                } else {
                    fetchData();
                }
            } else {
                // If no user, redirect to login
                router.push('/login');
            }
        });
        return () => unsubscribe();
    }, [fetchData, router]);
    
    const getTeacherName = (teacherId: string) => {
        const teacher = teachers.find(t => t.id === teacherId);
        return teacher ? capitalizeWords(`${teacher.firstName} ${teacher.lastName}`) : 'N/A';
    }
    
    const getTeacherSubjects = () => {
        const subjects = new Set<string>();
        teachers.forEach(t => {
            (t.subjects || []).forEach(s => subjects.add(capitalizeWords(s)));
        });
        return Array.from(subjects).sort();
    }
    
    const handleCloseDialog = () => {
        setEditingGroup(null);
        fetchData();
    }
    
    const highSchoolClasses = classes.filter(c => c.level === 'high');

    const allGroupSubjects = ["all", ...Array.from(new Set(groups.map(g => g.subject)))];

    const filteredGroups = subjectFilter === "all" 
        ? groups 
        : groups.filter(g => g.subject === subjectFilter);
        
    if (!user || user.email !== 'samandarsuhrobjonov@gmail.com') {
        return (
             <div className="flex justify-center items-center h-screen">
                <p>Ruxsat yo'q...</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title="Yuqori sinflar dars jadvali">
                <div className="flex items-center gap-4">
                     <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Fan bo'yicha filter" />
                        </SelectTrigger>
                        <SelectContent>
                           {allGroupSubjects.map(subject => (
                                <SelectItem key={subject} value={subject}>
                                    {subject === 'all' ? "Barcha fanlar" : subject}
                                </SelectItem>
                           ))}
                        </SelectContent>
                    </Select>
                    <AddGroupDialog teachers={teachers} allSubjects={getTeacherSubjects()} onGroupAdded={fetchData} />
                </div>
            </PageHeader>

            {isLoading ? (
                 <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <Card key={i}>
                            <CardHeader> <Skeleton className="h-6 w-3/4" /> <Skeleton className="h-4 w-1/2" /> </CardHeader>
                            <CardContent> <Skeleton className="h-4 w-1/4" /> </CardContent>
                            <CardFooter> <Skeleton className="h-10 w-full" /> </CardFooter>
                        </Card>
                    ))}
                 </div>
            ) : filteredGroups.length === 0 ? (
                <Card>
                    <CardHeader>
                        <CardTitle>O'quv guruhlari topilmadi</CardTitle>
                        <CardDescription>
                           {subjectFilter === 'all' 
                                ? "Hozircha moslashuvchan dars jadvali uchun tuzilgan guruhlar mavjud emas."
                                : `"${subjectFilter}" fani bo'yicha guruhlar topilmadi.`
                           }
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-center h-48 border-2 border-dashed rounded-lg">
                            <p className="text-muted-foreground">
                                {subjectFilter === 'all'
                                    ? "Birinchi guruhni yaratish uchun yuqoridagi tugmani bosing."
                                    : "Boshqa fanni tanlang yoki filterlarni tozalang."
                                }
                            </p>
                        </div>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredGroups.map(group => (
                        <Card key={group.id} className="flex flex-col">
                            <CardHeader>
                                <div className="flex justify-between items-start">
                                    <CardTitle className="font-headline">{capitalizeWords(group.name)}</CardTitle>
                                    {group.type && <Badge variant={group.type === 'major' ? 'default' : 'secondary'}>{group.type === 'major' ? 'Asosiy' : 'Majburiy'}</Badge>}
                                </div>
                                <CardDescription>{getTeacherName(group.teacherId)}</CardDescription>
                            </CardHeader>
                            <CardContent className="flex-grow space-y-4">
                                <div className="flex items-center text-muted-foreground">
                                    <BookOpen className="w-4 h-4 mr-2" />
                                    <span>{capitalizeWords(group.subject)}</span>
                                </div>
                                <div className="flex items-center text-muted-foreground">
                                    <Users className="w-4 h-4 mr-2" />
                                    <span>{group.studentIds?.length || 0} o'quvchi</span>
                                </div>
                            </CardContent>
                             <CardFooter>
                                <Button className="w-full" onClick={() => setEditingGroup(group)}>
                                    <Edit className="mr-2 h-4 w-4"/>
                                    Guruhni boshqarish
                                </Button>
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            )}
            
            {editingGroup && (
                 <EditGroupDialog 
                    key={editingGroup.id}
                    group={editingGroup} 
                    allTeachers={teachers} 
                    allStudents={students}
                    allSubjects={getTeacherSubjects()}
                    allClasses={highSchoolClasses}
                    onClose={handleCloseDialog}
                />
            )}
        </div>
    )
}
