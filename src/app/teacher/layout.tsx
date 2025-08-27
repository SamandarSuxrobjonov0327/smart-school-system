
import { ClientSidebarProvider } from "@/components/layout/client-sidebar-provider"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { Header } from "@/components/layout/header"

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ClientSidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <div className="flex flex-1 flex-col overflow-auto">
          <Header />
          <main className="flex-1 p-4 md:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </ClientSidebarProvider>
  )
}
