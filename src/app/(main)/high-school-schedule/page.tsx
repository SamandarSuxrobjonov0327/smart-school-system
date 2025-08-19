
"use client";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PlusCircle } from "lucide-react";


export default function HighSchoolSchedulePage() {

    // This is a placeholder page. More logic will be added in subsequent steps.

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title="Yuqori sinflar dars jadvali">
                <Button>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Yangi guruh yaratish
                </Button>
            </PageHeader>

            <Card>
                <CardHeader>
                    <CardTitle>O'quv guruhlari</CardTitle>
                    <CardDescription>
                        Moslashuvchan dars jadvali uchun tuzilgan barcha o'quv guruhlari ro'yxati.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center justify-center h-48 border-2 border-dashed rounded-lg">
                        <p className="text-muted-foreground">Hozircha guruhlar mavjud emas.</p>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
