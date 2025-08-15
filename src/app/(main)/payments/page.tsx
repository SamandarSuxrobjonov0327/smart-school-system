
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function PaymentsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="To'lovlar" />
      <Card>
        <CardHeader>
          <CardTitle>Sahifa ishlab chiqilmoqda</CardTitle>
          <CardDescription>
            Bu bo'limda siz o'quvchilarning to'lovlari, qarzdorliklari va chegirmalarini boshqarishingiz mumkin bo'ladi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>Hozirda ushbu sahifa ishlab chiqish jarayonida. Tez orada to'liq funksionallik bilan ishga tushadi.</p>
        </CardContent>
      </Card>
    </div>
  );
}
