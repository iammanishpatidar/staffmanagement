'use client';

import {
  AudioWaveform,
  BookOpen,
  Bot,
  Command,
  Home,
  Frame,
  GalleryVerticalEnd,
  Map,
  PieChart,
  Settings2,
  SquareTerminal,
} from 'lucide-react';
import * as React from 'react';
import { usePathname } from 'next/navigation';

import { NavMain } from '@/components/nav-main';
import { NavProjects } from '@/components/nav-projects';
import { NavUser } from '@/components/nav-user';
import { TeamSwitcher } from '@/components/team-switcher';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from '@/components/ui/sidebar';

// Static data that doesn't change based on path
const staticData = {
  user: {
    name: 'shadcn',
    email: 'm@example.com',
    avatar: '/avatars/shadcn.jpg',
  },
  teams: [
    {
      name: 'Acme Inc',
      logo: GalleryVerticalEnd,
      plan: 'Enterprise',
    },
    {
      name: 'Acme Corp.',
      logo: AudioWaveform,
      plan: 'Startup',
    },
    {
      name: 'Evil Corp.',
      logo: Command,
      plan: 'Free',
    },
  ],
  projects: [
    {
      name: 'Design Engineering',
      url: '#',
      icon: Frame,
    },
    {
      name: 'Sales & Marketing',
      url: '#',
      icon: PieChart,
    },
    {
      name: 'Travel',
      url: '#',
      icon: Map,
    },
  ],
};

// Navigation data with dynamic active states
const getNavData = (pathname: string) => {
  // Helper function to check if a path is active
  const isPathActive = (itemUrl: string, currentPath: string) => {
    if (itemUrl === '#') return false;
    if (itemUrl === currentPath) return true;
    if (currentPath.startsWith(itemUrl) && itemUrl !== '/') return true;
    return false;
  };

  // Helper function to check if any sub-item is active (for parent items)
  const hasActiveSubItem = (items?: { url: string; title: string }[]) => {
    if (!items) return false;
    return items.some((item) => isPathActive(item.url, pathname));
  };

  return [
    {
      title: 'Dashboard',
      url: '/dashboard',
      icon: Home,
      isActive: isPathActive('/dashboard', pathname),
    },
    {
      title: 'Playground',
      url: '/playground',
      icon: SquareTerminal,
      isActive:
        isPathActive('/playground', pathname) ||
        hasActiveSubItem([
          { title: 'History', url: '/playground/history' },
          { title: 'Starred', url: '/playground/starred' },
          { title: 'Settings', url: '/playground/settings' },
        ]),
      items: [
        {
          title: 'History',
          url: '/playground/history',
          isActive: isPathActive('/playground/history', pathname),
        },
        {
          title: 'Starred',
          url: '/playground/starred',
          isActive: isPathActive('/playground/starred', pathname),
        },
        {
          title: 'Settings',
          url: '/playground/settings',
          isActive: isPathActive('/playground/settings', pathname),
        },
      ],
    },
    {
      title: 'Models',
      url: '/models',
      icon: Bot,
      isActive:
        isPathActive('/models', pathname) ||
        hasActiveSubItem([
          { title: 'Genesis', url: '/models/genesis' },
          { title: 'Explorer', url: '/models/explorer' },
          { title: 'Quantum', url: '/models/quantum' },
        ]),
      items: [
        {
          title: 'Genesis',
          url: '/models/genesis',
          isActive: isPathActive('/models/genesis', pathname),
        },
        {
          title: 'Explorer',
          url: '/models/explorer',
          isActive: isPathActive('/models/explorer', pathname),
        },
        {
          title: 'Quantum',
          url: '/models/quantum',
          isActive: isPathActive('/models/quantum', pathname),
        },
      ],
    },
    {
      title: 'Documentation',
      url: '/docs',
      icon: BookOpen,
      isActive:
        isPathActive('/docs', pathname) ||
        hasActiveSubItem([
          { title: 'Introduction', url: '/docs/introduction' },
          { title: 'Get Started', url: '/docs/get-started' },
          { title: 'Tutorials', url: '/docs/tutorials' },
          { title: 'Changelog', url: '/docs/changelog' },
        ]),
      items: [
        {
          title: 'Introduction',
          url: '/docs/introduction',
          isActive: isPathActive('/docs/introduction', pathname),
        },
        {
          title: 'Get Started',
          url: '/docs/get-started',
          isActive: isPathActive('/docs/get-started', pathname),
        },
        {
          title: 'Tutorials',
          url: '/docs/tutorials',
          isActive: isPathActive('/docs/tutorials', pathname),
        },
        {
          title: 'Changelog',
          url: '/docs/changelog',
          isActive: isPathActive('/docs/changelog', pathname),
        },
      ],
    },
    {
      title: 'Settings',
      url: '/settings',
      icon: Settings2,
      isActive:
        isPathActive('/settings', pathname) ||
        hasActiveSubItem([
          { title: 'General', url: '/settings/general' },
          { title: 'Team', url: '/settings/team' },
          { title: 'Billing', url: '/settings/billing' },
          { title: 'Limits', url: '/settings/limits' },
        ]),
      items: [
        {
          title: 'General',
          url: '/settings/general',
          isActive: isPathActive('/settings/general', pathname),
        },
        {
          title: 'Team',
          url: '/settings/team',
          isActive: isPathActive('/settings/team', pathname),
        },
        {
          title: 'Billing',
          url: '/settings/billing',
          isActive: isPathActive('/settings/billing', pathname),
        },
        {
          title: 'Limits',
          url: '/settings/limits',
          isActive: isPathActive('/settings/limits', pathname),
        },
      ],
    },
  ];
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const navData = getNavData(pathname);

  return (
    <Sidebar collapsible='icon' {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={staticData.teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navData} />
        <NavProjects projects={staticData.projects} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={staticData.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
