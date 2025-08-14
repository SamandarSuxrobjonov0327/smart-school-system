
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ParentDashboardPage() {
  return (
     <div className="flex flex-col min-h-screen bg-secondary">
      <header className="bg-background border-b p-4">
         <h1 className="text-xl font-bold font-headline">Zukko Parents Portal</h1>
      </header>
      <main className="flex-1 p-4 md:p-8">
        <PageHeader title={`Xush kelibsiz!`} />
      
      <Card>
        <CardHeader>
          <CardTitle>Sahifa ishlab chiqilmoqda</CardTitle>
          <CardDescription>
            Bu bo'limda siz farzandingizning davomati va boshqa ma'lumotlarini ko'rishingiz mumkin bo'ladi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>Hozirda ushbu sahifa ishlab chiqish jarayonida. Tez orada to'liq funksionallik bilan ishga tushadi.</p>
        </CardContent>
      </Card>
      </main>
    </div>
  );
}
