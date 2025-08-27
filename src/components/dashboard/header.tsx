"use client";
import { Bell, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { collection, query, where, onSnapshot, getDoc, doc } from "firebase/firestore";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { SidebarTrigger } from "@/components/ui/sidebar";
import { NotificationsPanel } from "@/components/dashboard/notifications-panel";
import { ThemeToggle } from "./theme-toggle";
import { LanguageToggle } from "./language-toggle";
import { useTranslation } from "@/hooks/use-translation";
import { db, auth } from "@/lib/firebase";


export function Header() {
  const { t } = useTranslation();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
        if (user) {
            let role: 'admin' | 'teacher' | 'parent' = 'parent';
            if (user.email === 'samandarsuhrobjonov@gmail.com') {
                role = 'admin';
            } else {
                const teacherDoc = await getDoc(doc(db, "teachers", user.uid));
                if (teacherDoc.exists()) {
                    role = 'teacher';
                }
            }

            const q = role === 'admin' 
                ? query(collection(db, "notifications"), where("read", "==", false))
                : query(collection(db, "notifications"), where("userId", "in", [user.uid, null]));

            const unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
                const unread = snapshot.docs.filter(d => {
                  const data = d.data();
                  // For teachers/parents, we need to check both their own unread and global unread
                  if (role !== 'admin') {
                     // This condition seems complex but it is correct for Firestore's SDK behavior.
                     // The query returns docs where userId is in [user.uid, null]
                     // We then filter client-side for the 'read' status.
                    return !data.read;
                  }
                  // Admin query already filters by read: false
                  return true;
                }).length;
                setUnreadCount(unread);
            });
            return () => unsubscribeSnapshot();
        } else {
            setUnreadCount(0);
        }
    });
    return () => unsubscribeAuth();
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background/80 px-4 backdrop-blur-sm md:px-6">
        <SidebarTrigger className="md:hidden"/>
        <div className="relative flex-1 md:grow-0">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder={t('search_placeholder')}
              className="w-full rounded-lg bg-card pl-8 md:w-[200px] lg:w-[320px]"
            />
        </div>

      <div className="ml-auto flex items-center gap-2">
        <LanguageToggle />
        <ThemeToggle />
        <Popover>
            <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full relative">
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1 right-1 flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-primary/90 text-primary-foreground text-[8px] items-center justify-center">{unreadCount}</span>
                        </span>
                    )}
                    <span className="sr-only">Toggle notifications</span>
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-96 p-0">
                <NotificationsPanel />
            </PopoverContent>
        </Popover>

      </div>
    </header>
  );
}
