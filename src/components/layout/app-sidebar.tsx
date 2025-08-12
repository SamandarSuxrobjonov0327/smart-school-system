
"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Banknote, Bell, CalendarDays, ChefHat, ChevronDown, ClipboardCheck, Home, LayoutDashboard, School, Settings, Users } from "lucide-react"
import { useState, useEffect } from "react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { mockUser } from "@/lib/mock-data"
import { cn } from "@/lib/utils"

const menuItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  {
    label: "Akademik",
    isCollapsible: true,
    items: [
      { href: "/teachers", label: "Teachers", icon: Users },
      { href: "/classes", label: "Classes", icon: School },
      { href: "/attendance", label: "Attendance", icon: ClipboardCheck },
      { href: "/timetable", label: "Timetable", icon: CalendarDays },
    ],
  },
  {
    label: "Operatsion",
    isCollapsible: true,
    items: [
        { href: "/payroll", label: "Payroll", icon: Banknote },
        { href: "/kitchen-schedule", label: "Kitchen Schedule", icon: ChefHat },
    ]
  },
  { href: "/settings", label: "Settings", icon: Settings },
]

function CollapsibleMenu({ item }: { item: typeof menuItems[number] }) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setIsOpen(true);
  }, []);
  
  const handleLinkClick = () => {
    if (isMobile) {
      setOpenMobile(false)
    }
  }

  if (!item.isCollapsible || !item.items) return null;

  return (
    <Collapsible defaultOpen={false} key={item.label} open={isOpen} onOpenChange={setIsOpen} className="w-full">
      <CollapsibleTrigger asChild>
        <div className={cn('flex items-center justify-between w-full text-xs font-headline uppercase text-muted-foreground px-4 py-2 cursor-pointer', state === 'collapsed' ? 'hidden' : '')}>
          {item.label}
          <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-200", isOpen && "rotate-180")} />
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        {item.items.map((subItem) => (
          <SidebarMenuItem key={subItem.href}>
            <Link href={subItem.href} onClick={handleLinkClick}>
              <SidebarMenuButton
                isActive={usePathname() === subItem.href}
                tooltip={subItem.label}
                className="justify-start"
              >
                <subItem.icon />
                <span>{subItem.label}</span>
              </SidebarMenuButton>
            </Link>
          </SidebarMenuItem>
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}


export function AppSidebar() {
  const pathname = usePathname()
  const { state, isMobile, setOpenMobile } = useSidebar()

  const isActive = (href: string) => {
    return pathname === href
  }
  
  const handleLinkClick = () => {
    if (isMobile) {
      setOpenMobile(false)
    }
  }

  return (
    <Sidebar>
      <SidebarHeader className="h-16 flex items-center p-4">
        <Link href="/" className="flex items-center gap-2" onClick={handleLinkClick}>
           <div className="bg-primary rounded-lg p-2 flex items-center justify-center">
            <School className="w-6 h-6 text-primary-foreground" />
           </div>
          <span className={cn('font-headline text-xl font-bold', state === 'collapsed' && 'hidden')}>Zukko</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {menuItems.map((item) =>
            item.isCollapsible ? (
              <CollapsibleMenu key={item.label} item={item} />
            ) : (
              <SidebarMenuItem key={item.href}>
                <Link href={item.href} onClick={handleLinkClick}>
                  <SidebarMenuButton isActive={isActive(item.href)} tooltip={item.label} className="justify-start">
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </Link>
              </SidebarMenuItem>
            )
          )}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <div className={cn('p-4 flex items-center justify-between gap-2 transition-all', state === 'collapsed' ? 'flex-col' : '')}>
           <Avatar className={cn(state === 'collapsed' ? 'w-8 h-8' : 'w-10 h-10')}>
              <AvatarImage src={mockUser.avatarUrl} alt={mockUser.name} />
              <AvatarFallback>{mockUser.name.charAt(0)}</AvatarFallback>
            </Avatar>
            <div className={cn('flex-grow', state === 'collapsed' && 'hidden')}>
                <p className="font-semibold text-sm">{mockUser.name}</p>
                <p className="text-xs text-muted-foreground">{mockUser.email}</p>
            </div>
            <Button variant="ghost" size="icon" className={cn('rounded-full', state === 'collapsed' && 'hidden')}>
                <ChevronDown className="w-4 h-4" />
            </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
