import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Boxes,
  LayoutDashboard,
  LogOut,
  Package,
  Tags,
  Truck,
  Users,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/categories', label: 'Kategori', icon: Tags },
  { to: '/products', label: 'Barang', icon: Package },
  { to: '/suppliers', label: 'Supplier', icon: Truck },
  { to: '/transactions', label: 'Transaksi', icon: ArrowLeftRight },
  { to: '/users', label: 'Pengguna', icon: Users, adminOnly: true },
];

export default function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-muted/30">
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-background md:flex">
        <div className="flex h-16 items-center gap-2 border-b px-6">
          <Boxes className="h-6 w-6 text-primary" />
          <div className="leading-tight">
            <p className="text-sm font-semibold">Inventory</p>
            <p className="text-xs text-muted-foreground">Manajemen Stok</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems
            .filter((item) => !item.adminOnly || isAdmin)
            .map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )
                }
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            ))}
        </nav>

        <div className="border-t p-3">
          <div className="mb-2 flex items-center justify-between rounded-md bg-muted/60 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {user?.name || 'Pengguna'}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user?.email || '-'}
              </p>
            </div>
            <Badge variant={isAdmin ? 'default' : 'secondary'}>
              {user?.role || '-'}
            </Badge>
          </div>
          <Button
            variant="outline"
            className="w-full justify-start gap-2"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
            Keluar
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b bg-background px-4 md:px-8">
          <div className="flex items-center gap-2 md:hidden">
            <Boxes className="h-5 w-5 text-primary" />
            <span className="text-sm font-semibold">Inventory</span>
          </div>
          <div className="hidden md:block">
            <p className="text-sm text-muted-foreground">
              Sistem Manajemen Stok Barang
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 md:hidden"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
            Keluar
          </Button>
        </header>

        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
