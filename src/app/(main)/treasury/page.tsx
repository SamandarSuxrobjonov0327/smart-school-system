
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function TreasuryPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="G'azna" />
      <Card>
        <CardHeader>
          <CardTitle>Sahifa ishlab chiqilmoqda</CardTitle>
          <CardDescription>
            Bu bo'limda siz maktab g'aznasidagi kirim-chiqimlar, xarajatlar va boshqa moliyaviy operatsiyalarni boshqarishingiz mumkin bo'ladi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>Hozirda ushbu sahifa ishlab chiqish jarayonida. Tez orada to'liq funksionallik bilan ishga tushadi.</p>
        </CardContent>
      </Card>
    </div>
  );
}
