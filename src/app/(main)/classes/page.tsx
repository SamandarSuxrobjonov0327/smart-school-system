
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import Link from "next/link";
import { PlusCircle, Users } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/firebase";
import type { Class, Teacher, Student } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";

export default function ClassesPage() {
    const [classes, setClasses] = useState<Class[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            try {
                const [classesSnapshot, teachersSnapshot, studentsSnapshot] = await Promise.all([
                    getDocs(collection(db, "classes")),
                    getDocs(collection(db, "teachers")),
                    getDocs(collection(db, "students"))
                ]);
                
                const classesData = classesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class));
                const teachersData = teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
                const studentsData = studentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));

                setClasses(classesData);
                setTeachers(teachersData);
                setStudents(studentsData);

            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, []);

    const getTeacherName = (teacherId: string) => {
        const teacher = teachers.find(t => t.id === teacherId);
        return teacher ? `${teacher.firstName} ${teacher.lastName}` : 'N/A';
    }

    const getStudentCount = (classId: string) => {
        return students.filter(s => s.classId === classId).length;
    }

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title="Classes">
                <Button>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Create New Class
                </Button>
            </PageHeader>
            
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {isLoading ? (
                    Array.from({ length: 4 }).map((_, i) => (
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
                    ))
                ) : (
                    classes.map((c) => (
                        <Card key={c.id}>
                            <CardHeader>
                                <CardTitle className="font-headline">{c.name}</CardTitle>
                                <CardDescription>Class Teacher: {getTeacherName(c.teacherId)}</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-center text-muted-foreground">
                                    <Users className="w-4 h-4 mr-2" />
                                    <span>{getStudentCount(c.id)} students</span>
                                </div>
                            </CardContent>
                            <CardFooter>
                                <Button asChild className="w-full">
                                    <Link href={`/classes/${c.id}`}>View Class</Link>
                                </Button>
                            </CardFooter>
                        </Card>
                    ))
                )}
            </div>
        </div>
    );
}
