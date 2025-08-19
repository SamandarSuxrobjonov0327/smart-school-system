
"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";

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

export default function HighSchoolSchedulePage() {
    const [groups, setGroups] = useState<StudentGroup[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [classes, setClasses] = useState<Class[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [editingGroup, setEditingGroup] = useState<StudentGroup | null>(null);

    const fetchData = useCallback(async () => {
        // No flicker on refetch
        try {
            const [groupsSnap, studentsSnap, teachersSnap, classesSnap] = await Promise.all([
                getDocs(collection(db, "studentGroups")),
                getDocs(query(collection(db, "students"), where("isFlexSchedule", "==", true))),
                getDocs(collection(db, "teachers")),
                getDocs(collection(db, "classes"))
            ]);

            setGroups(groupsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudentGroup)).sort((a,b) => a.name.localeCompare(b.name)));
            setStudents(studentsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)));
            setTeachers(teachersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher)));
            setClasses(classesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));


        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                fetchData();
            } else {
                setIsLoading(false);
            }
        });
        return () => unsubscribe();
    }, [fetchData]);
    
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

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title="Yuqori sinflar dars jadvali">
                <AddGroupDialog teachers={teachers} allSubjects={getTeacherSubjects()} onGroupAdded={fetchData} />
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
            ) : groups.length === 0 ? (
                <Card>
                    <CardHeader>
                        <CardTitle>O'quv guruhlari topilmadi</CardTitle>
                        <CardDescription>
                            Hozircha moslashuvchan dars jadvali uchun tuzilgan guruhlar mavjud emas.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-center h-48 border-2 border-dashed rounded-lg">
                            <p className="text-muted-foreground">Birinchi guruhni yaratish uchun yuqoridagi tugmani bosing.</p>
                        </div>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {groups.map(group => (
                        <Card key={group.id} className="flex flex-col">
                            <CardHeader>
                                <CardTitle className="font-headline">{capitalizeWords(group.name)}</CardTitle>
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
