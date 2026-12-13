import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowDownToLine,
  ArrowUpFromLine,
  Package,
  Tags,
  Truck,
} from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import LoadingSpinner from '@/components/LoadingSpinner';
import { categoriesApi } from '@/api/categories';
import { productsApi } from '@/api/products';
import { suppliersApi } from '@/api/suppliers';
import { transactionsApi } from '@/api/transactions';
import { formatDate } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    categories: 0,
    products: 0,
    suppliers: 0,
    transactions: 0,
  });
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      try {
        const [categories, products, suppliers, transactions] =
          await Promise.all([
            categoriesApi.list({ page: 1, limit: 1 }),
            productsApi.list({ page: 1, limit: 1 }),
            suppliersApi.list({ page: 1, limit: 1 }),
            transactionsApi.list({ page: 1, limit: 5 }),
          ]);

        if (!active) return;

        setStats({
          categories: categories.meta?.total ?? 0,
          products: products.meta?.total ?? 0,
          suppliers: suppliers.meta?.total ?? 0,
          transactions: transactions.meta?.total ?? 0,
        });
        setRecent(transactions.data ?? []);
      } catch {
        if (active) setRecent([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, []);

  const cards = [
    { label: 'Kategori', value: stats.categories, icon: Tags, to: '/categories' },
    { label: 'Barang', value: stats.products, icon: Package, to: '/products' },
    { label: 'Supplier', value: stats.suppliers, icon: Truck, to: '/suppliers' },
    {
      label: 'Transaksi',
      value: stats.transactions,
      icon: ArrowLeftRight,
      to: '/transactions',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Selamat datang{user?.name ? `, ${user.name}` : ''}. Berikut ringkasan
          data inventori.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.label} to={card.to}>
            <Card className="transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.label}
                </CardTitle>
                <card.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{card.value}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Transaksi Terbaru</CardTitle>
          <Button asChild variant="outline" size="sm">
            <Link to="/transactions">Lihat semua</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingSpinner />
          ) : recent.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Belum ada transaksi tercatat.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>No. Transaksi</TableHead>
                  <TableHead>Tipe</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((trx) => (
                  <TableRow key={trx.id}>
                    <TableCell className="font-mono text-xs">
                      {trx.transactionNumber}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={trx.type === 'IN' ? 'success' : 'warning'}
                        className="gap-1"
                      >
                        {trx.type === 'IN' ? (
                          <ArrowDownToLine className="h-3 w-3" />
                        ) : (
                          <ArrowUpFromLine className="h-3 w-3" />
                        )}
                        {trx.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(trx.transactionDate)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={trx.isCanceled ? 'destructive' : 'outline'}
                      >
                        {trx.isCanceled ? 'CANCELED' : 'NORMAL'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
