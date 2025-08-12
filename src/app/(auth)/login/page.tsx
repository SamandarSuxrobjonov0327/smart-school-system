
"use client";

import Link from "next/link"
import { School } from "lucide-react"
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";


export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('teacher');
  const [isLoading, setIsLoading] = useState(false);

  const router = useRouter();
  const { toast } = useToast();
  const { t } = useTranslation();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);

      toast({
        title: t('toast_success_title'),
        description: t('toast_login_success_description'),
      });

      if (role === 'parent') {
        router.push('/parent/dashboard');
      } else {
        router.push('/');
      }

    } catch (error: any) {
      console.error(error);
      toast({
        variant: "destructive",
        title: t('toast_error_title'),
        description: t('toast_login_error_description'),
      });
    } finally {
      setIsLoading(false);
    }
  }


  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="mx-auto max-w-sm w-full">
        <CardHeader>
            <div className="flex items-center justify-center mb-4">
                 <div className="bg-primary rounded-lg p-3 flex items-center justify-center">
                    <School className="w-8 h-8 text-primary-foreground" />
                </div>
            </div>
          <CardTitle className="text-2xl font-headline text-center">{t('login_title')}</CardTitle>
          <CardDescription className="text-center">
            {t('login_description')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin}>
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="email">{t('email_label')}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="m@example.com"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <div className="flex items-center">
                  <Label htmlFor="password">{t('password_label')}</Label>
                  <Link
                    href="#"
                    className="ml-auto inline-block text-sm underline"
                  >
                    {t('forgot_password_link')}
                  </Link>
                </div>
                <Input 
                  id="password" 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                  <Label htmlFor="role">{t('role_label')}</Label>
                  <Select value={role} onValueChange={setRole}>
                      <SelectTrigger id="role">
                          <SelectValue placeholder={t('select_role_placeholder')} />
                      </SelectTrigger>
                      <SelectContent>
                          <SelectItem value="admin">{t('role_admin')}</SelectItem>
                          <SelectItem value="teacher">{t('role_teacher')}</SelectItem>
                          <SelectItem value="parent">{t('role_parent')}</SelectItem>
                      </SelectContent>
                  </Select>
              </div>
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? t('logging_in_button') : t('login_button')}
              </Button>
            </div>
          </form>
          <div className="mt-4 text-center text-sm">
            {t('no_account_prompt')}{" "}
            <Link href="#" className="underline">
              {t('sign_up_link')}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
