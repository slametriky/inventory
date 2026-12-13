import { useCallback, useEffect, useState } from 'react';
import { History, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import LoadingSpinner from '@/components/LoadingSpinner';
import ConfirmDialog from '@/components/ConfirmDialog';
import { productsApi } from '@/api/products';
import { categoriesApi } from '@/api/categories';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { formatDate, formatNumber } from '@/lib/format';

const emptyForm = {
  name: '',
  categoryId: '',
};

export default function ProductsPage() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [movementTarget, setMovementTarget] = useState(null);
  const [movements, setMovements] = useState([]);
  const [movementLoading, setMovementLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, meta: pageMeta } = await productsApi.list({
        page,
        limit,
        search: query || undefined,
      });
      setItems(data ?? []);
      setMeta(pageMeta);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Gagal memuat barang',
        description: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [page, limit, query, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    categoriesApi
      .list({ page: 1, limit: 100 })
      .then(({ data }) => setCategories(data ?? []))
      .catch(() => setCategories([]));
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setDialogOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name ?? '',
      categoryId: item.categoryId ?? item.category?.id ?? '',
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        name: form.name.trim(),
        categoryId: form.categoryId,
      };

      if (editing) {
        await productsApi.update(editing.id, payload);
        toast({ variant: 'success', title: 'Barang diperbarui' });
      } else {
        await productsApi.create(payload);
        toast({ variant: 'success', title: 'Barang ditambahkan' });
      }
      setDialogOpen(false);
      load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productsApi.remove(deleteTarget.id);
      toast({ variant: 'success', title: 'Barang dihapus' });
      setDeleteTarget(null);
      if (items.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        load();
      }
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Gagal menghapus barang',
        description: err.message,
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const openMovements = async (item) => {
    setMovementTarget(item);
    setMovementLoading(true);
    try {
      const { data } = await productsApi.movements(item.id, {
        page: 1,
        limit: 50,
      });
      setMovements(data ?? []);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Gagal memuat riwayat stok',
        description: err.message,
      });
      setMovements([]);
    } finally {
      setMovementLoading(false);
    }
  };

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setQuery(search.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Barang</h1>
          <p className="text-sm text-muted-foreground">
            Kelola data barang beserta stok dan kategori.
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate} className="gap-2">
            <Plus className="h-4 w-4" />
            Tambah Barang
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Daftar Barang</CardTitle>
          <form onSubmit={submitSearch} className="flex w-full gap-2 sm:w-auto">
            <Input
              placeholder="Cari nama barang..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="sm:w-64"
            />
            <Button type="submit" variant="outline" size="icon">
              <Search className="h-4 w-4" />
            </Button>
          </form>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <LoadingSpinner />
          ) : items.length === 0 ? (
            <EmptyState
              title="Belum ada barang"
              description="Tambahkan barang untuk mulai mencatat transaksi stok."
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">#</TableHead>
                    <TableHead>Nama</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead className="text-right">Stok</TableHead>
                    <TableHead className="w-32 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item, index) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-muted-foreground">
                        {(page - 1) * limit + index + 1}
                      </TableCell>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.category?.name ?? '-'}</TableCell>
                      <TableCell className="text-right">
                        {formatNumber(item.stock)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Riwayat stok"
                            onClick={() => openMovements(item)}
                          >
                            <History className="h-4 w-4" />
                          </Button>
                          {isAdmin && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEdit(item)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeleteTarget(item)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                meta={meta}
                onPageChange={setPage}
                limit={limit}
                onLimitChange={(value) => {
                  setLimit(value);
                  setPage(1);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>
                {editing ? 'Ubah Barang' : 'Tambah Barang'}
              </DialogTitle>
              <DialogDescription>
                Stok barang dihitung otomatis dari transaksi masuk dan keluar.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="product-name">Nama Barang</Label>
                <Input
                  id="product-name"
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label>Kategori</Label>
                <Select
                  value={form.categoryId}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, categoryId: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {formError && (
                <p className="text-sm text-destructive sm:col-span-2">
                  {formError}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(movementTarget)}
        onOpenChange={(open) => !open && setMovementTarget(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Riwayat Stok</DialogTitle>
            <DialogDescription>
              {movementTarget?.name} — stok saat ini{' '}
              {formatNumber(movementTarget?.stock)}
            </DialogDescription>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Badge variant="outline">NORMAL</Badge>
                transaksi aktif
              </span>
              <span className="flex items-center gap-1">
                <Badge variant="secondary">DIBATALKAN</Badge>
                transaksi dibatalkan
              </span>
              <span className="flex items-center gap-1">
                <Badge variant="destructive">PEMBATALAN</Badge>
                pengembalian stok
              </span>
            </div>
          </DialogHeader>

          {movementLoading ? (
            <LoadingSpinner />
          ) : movements.length === 0 ? (
            <EmptyState
              title="Belum ada pergerakan stok"
              description="Riwayat akan muncul setelah ada transaksi masuk atau keluar."
            />
          ) : (
            <div className="max-h-80 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>No. Transaksi</TableHead>
                    <TableHead>Tipe</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((movement) => {
                    const isReversal =
                      movement.movementType === 'REVERSAL' ||
                      Boolean(movement.reversalOfId);
                    const isCanceled = Boolean(
                      movement.transaction?.isCanceled,
                    );

                    return (
                      <TableRow
                        key={movement.id}
                        className={isReversal ? 'bg-muted/40' : undefined}
                      >
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(movement.createdAt)}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {movement.transaction?.transactionNumber ?? '-'}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              movement.type === 'IN' ? 'success' : 'warning'
                            }
                          >
                            {movement.type}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {isReversal ? (
                            <Badge variant="destructive" className="gap-1">
                              <RotateCcw className="h-3 w-3" />
                              PEMBATALAN
                            </Badge>
                          ) : isCanceled ? (
                            <Badge variant="secondary">DIBATALKAN</Badge>
                          ) : (
                            <Badge variant="outline">NORMAL</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatNumber(movement.qty)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Barang"
        description={`Yakin ingin menghapus barang "${deleteTarget?.name ?? ''}"?`}
        confirmLabel="Hapus"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
