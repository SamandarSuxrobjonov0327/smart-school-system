"use client";
import { Bell, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { collection, query, where, onSnapshot, getDoc, doc, orderBy, getDocs } from "firebase/firestore";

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

            if (role === 'admin') {
                const q = query(collection(db, "notifications"), where("read", "==", false));
                const unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
                    setUnreadCount(snapshot.size);
                });
                return () => unsubscribeSnapshot();
            } else if (role === 'teacher') {
                 // Create two separate queries
                const personalQuery = query(
                    collection(db, "notifications"),
                    where("userId", "==", user.uid),
                    where("read", "==", false)
                );
                const roleQuery = query(
                    collection(db, "notifications"),
                    where("targetRole", "==", "teacher"),
                    where("read", "==", false)
                );

                const unsubPersonal = onSnapshot(personalQuery, (personalSnapshot) => {
                     onSnapshot(roleQuery, (roleSnapshot) => {
                        const totalUnread = personalSnapshot.size + roleSnapshot.size;
                        setUnreadCount(totalUnread);
                    });
                });
                
                const unsubRole = onSnapshot(roleQuery, (roleSnapshot) => {
                    onSnapshot(personalQuery, (personalSnapshot) => {
                        const totalUnread = personalSnapshot.size + roleSnapshot.size;
                        setUnreadCount(totalUnread);
                    });
                });

                return () => {
                    unsubPersonal();
                    unsubRole();
                };
            }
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
