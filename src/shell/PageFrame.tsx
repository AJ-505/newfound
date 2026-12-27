import type { CSSProperties, ReactNode } from 'react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '#/components/ui/sidebar'

export function PageFrame({
  children,
  controls,
}: {
  children: ReactNode
  controls?: ReactNode
}) {
  return (
    <SidebarProvider style={{ '--sidebar-width': '220px' } as CSSProperties}>
      <Sidebar collapsible="offcanvas">
        <SidebarHeader>
          <a className="brand" href="/">
            <span className="mark" aria-hidden="true" />
            <span className="word">Newfound</span>
          </a>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Browse</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <a href="/">Discover</a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        {controls ? <SidebarFooter>{controls}</SidebarFooter> : null}
      </Sidebar>
      <SidebarInset>
        <header className="mobile-bar">
          <span className="brand">
            <span className="mark" aria-hidden="true" />
            <span className="word">Newfound</span>
          </span>
          <SidebarTrigger />
        </header>
        <main className="studio">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  )
}
