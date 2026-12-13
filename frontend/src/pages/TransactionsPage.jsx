import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Ban,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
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
import { transactionsApi } from '@/api/transactions';
import { productsApi } from '@/api/products';
import { suppliersApi } from '@/api/suppliers';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { formatDate, formatNumber } from '@/lib/format';

const emptyItem = () => ({ productId: '', qty: '1' });

const emptyForm = () => ({
  type: 'IN',
  supplierId: '',
  notes: '',
  items: [emptyItem()],
});

export default function TransactionsPage() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [detailTarget, setDetailTarget] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [canceling, setCanceling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, meta: pageMeta } = await transactionsApi.list({
        page,
        limit,
        search: query || undefined,
        type: typeFilter === 'ALL' ? undefined : typeFilter,
        isCanceled:
          statusFilter === 'ALL' ? undefined : statusFilter === 'CANCELED',
      });
      setItems(data ?? []);
      setMeta(pageMeta);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Gagal memuat transaksi',
        description: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [page, limit, query, typeFilter, statusFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  // Backend membatasi `limit` maksimal 100, jadi ambil bertahap per halaman.
  const fetchAll = useCallback(async (api) => {
    const collected = [];
    let currentPage = 1;
    let totalPages = 1;

    do {
      const { data, meta: pageMeta } = await api.list({
        page: currentPage,
        limit: 100,
      });
      collected.push(...(data ?? []));
      totalPages = pageMeta?.totalPages ?? 1;
      currentPage += 1;
    } while (currentPage <= totalPages);

    return collected;
  }, []);

  const loadOptions = useCallback(async () => {
    const [productResult, supplierResult] = await Promise.allSettled([
      fetchAll(productsApi),
      fetchAll(suppliersApi),
    ]);

    if (productResult.status === 'fulfilled') {
      setProducts(productResult.value);
    } else {
      setProducts([]);
      toast({
        variant: 'destructive',
        title: 'Gagal memuat daftar barang',
        description: productResult.reason?.message,
      });
    }

    if (supplierResult.status === 'fulfilled') {
      setSuppliers(supplierResult.value);
    } else {
      setSuppliers([]);
      toast({
        variant: 'destructive',
        title: 'Gagal memuat daftar supplier',
        description: supplierResult.reason?.message,
      });
    }
  }, [fetchAll, toast]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const productMap = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError('');
    setDialogOpen(true);
  };

  const openEdit = async (trx) => {
    setFormError('');
    setEditing(trx);
    setDialogOpen(true);
    try {
      const { data } = await transactionsApi.detail(trx.id);
      setEditing(data);
      setForm({
        type: data.type,
        supplierId: data.supplierId ?? '',
        notes: data.notes ?? '',
        items: (data.details ?? []).map((item) => ({
          productId: item.productId,
          qty: String(item.qty),
        })),
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Gagal memuat detail transaksi',
        description: err.message,
      });
      setDialogOpen(false);
    }
  };

  const openDetail = async (trx) => {
    setDetailTarget(trx);
    setDetailLoading(true);
    try {
      const { data } = await transactionsApi.detail(trx.id);
      setDetailTarget(data);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Gagal memuat detail transaksi',
        description: err.message,
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const updateItem = (index, patch) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    }));
  };

  const addItem = () => {
    setForm((prev) => ({ ...prev, items: [...prev.items, emptyItem()] }));
  };

  const removeItem = (index) => {
    setForm((prev) => ({
      ...prev,
      items:
        prev.items.length === 1
          ? prev.items
          : prev.items.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        type: form.type,
        notes: form.notes.trim() || undefined,
        items: form.items
          .filter((item) => item.productId)
          .map((item) => ({
            productId: item.productId,
            qty: Number(item.qty || 0),
          })),
      };

      if (form.type === 'IN') {
        payload.supplierId = form.supplierId || undefined;
      }

      if (payload.items.length === 0) {
        setFormError('Minimal satu barang harus dipilih.');
        setSaving(false);
        return;
      }

      if (editing) {
        await transactionsApi.update(editing.id, payload);
        toast({ variant: 'success', title: 'Transaksi diperbarui' });
      } else {
        await transactionsApi.create(payload);
        toast({ variant: 'success', title: 'Transaksi dibuat' });
      }
      setDialogOpen(false);
      load();
      loadOptions();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCanceling(true);
    try {
      await transactionsApi.cancel(cancelTarget.id);
      toast({ variant: 'success', title: 'Transaksi dibatalkan' });
      setCancelTarget(null);
      load();
      loadOptions();
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Gagal membatalkan transaksi',
        description: err.message,
      });
      setCancelTarget(null);
    } finally {
      setCanceling(false);
    }
  };

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setQuery(search.trim());
  };

  const typeBadge = (type) => (
    <Badge variant={type === 'IN' ? 'success' : 'warning'} className="gap-1">
      {type === 'IN' ? (
        <ArrowDownToLine className="h-3 w-3" />
      ) : (
        <ArrowUpFromLine className="h-3 w-3" />
      )}
      {type}
    </Badge>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Transaksi</h1>
          <p className="text-sm text-muted-foreground">
            Catat barang masuk dan keluar. Nomor serta tanggal transaksi dibuat
            otomatis oleh sistem.
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" />
          Transaksi Baru
        </Button>
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <CardTitle className="text-base">Daftar Transaksi</CardTitle>
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <form onSubmit={submitSearch} className="flex flex-1 gap-2">
              <Input
                placeholder="Cari nomor transaksi..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Button type="submit" variant="outline" size="icon">
                <Search className="h-4 w-4" />
              </Button>
            </form>
            <Select
              value={typeFilter}
              onValueChange={(value) => {
                setPage(1);
                setTypeFilter(value);
              }}
            >
              <SelectTrigger className="lg:w-40">
                <SelectValue placeholder="Tipe" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Tipe</SelectItem>
                <SelectItem value="IN">Masuk (IN)</SelectItem>
                <SelectItem value="OUT">Keluar (OUT)</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setPage(1);
                setStatusFilter(value);
              }}
            >
              <SelectTrigger className="lg:w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="NORMAL">Normal</SelectItem>
                <SelectItem value="CANCELED">Dibatalkan</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <LoadingSpinner />
          ) : items.length === 0 ? (
            <EmptyState
              title="Belum ada transaksi"
              description="Buat transaksi baru untuk mencatat pergerakan stok."
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">#</TableHead>
                    <TableHead>No. Transaksi</TableHead>
                    <TableHead>Tipe</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-32 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((trx, index) => (
                    <TableRow key={trx.id}>
                      <TableCell className="text-muted-foreground">
                        {(page - 1) * limit + index + 1}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {trx.transactionNumber}
                      </TableCell>
                      <TableCell>{typeBadge(trx.type)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {trx.supplier?.name ?? '-'}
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
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Detail"
                            onClick={() => openDetail(trx)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {isAdmin && !trx.isCanceled && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Ubah"
                                onClick={() => openEdit(trx)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Batalkan"
                                onClick={() => setCancelTarget(trx)}
                              >
                                <Ban className="h-4 w-4 text-destructive" />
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
        <DialogContent className="max-w-3xl">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>
                {editing ? 'Ubah Transaksi' : 'Transaksi Baru'}
              </DialogTitle>
              <DialogDescription>
                Supplier wajib diisi untuk transaksi masuk (IN) dan tidak
                digunakan pada transaksi keluar (OUT).
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Tipe Transaksi</Label>
                  <Select
                    value={form.type}
                    onValueChange={(value) =>
                      setForm((prev) => ({
                        ...prev,
                        type: value,
                        supplierId: value === 'OUT' ? '' : prev.supplierId,
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="IN">Masuk (IN)</SelectItem>
                      <SelectItem value="OUT">Keluar (OUT)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>
                    Supplier
                    {form.type === 'IN' && (
                      <span className="text-destructive"> *</span>
                    )}
                  </Label>
                  <Select
                    value={form.supplierId}
                    disabled={form.type === 'OUT'}
                    onValueChange={(value) =>
                      setForm((prev) => ({ ...prev, supplierId: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={
                          form.type === 'OUT'
                            ? 'Tidak diperlukan'
                            : 'Pilih supplier'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {suppliers.map((supplier) => (
                        <SelectItem key={supplier.id} value={supplier.id}>
                          {supplier.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Daftar Barang</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={addItem}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Baris
                  </Button>
                </div>

                {form.items.map((item, index) => (
                  <div key={index} className="flex items-end gap-2">
                    <div className="flex-1 space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Barang
                      </Label>
                      <Select
                        value={item.productId}
                        disabled={products.length === 0}
                        onValueChange={(value) =>
                          updateItem(index, { productId: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue
                            placeholder={
                              products.length === 0
                                ? 'Belum ada barang'
                                : 'Pilih barang'
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((product) => (
                            <SelectItem key={product.id} value={product.id}>
                              {product.name} — stok {formatNumber(product.stock)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="w-28 space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Qty
                      </Label>
                      <Input
                        type="number"
                        min="1"
                        value={item.qty}
                        onChange={(e) =>
                          updateItem(index, { qty: e.target.value })
                        }
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={form.items.length === 1}
                      onClick={() => removeItem(index)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <Label htmlFor="trx-notes">Catatan</Label>
                <Textarea
                  id="trx-notes"
                  value={form.notes}
                  maxLength={2000}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="Opsional"
                />
              </div>

              {formError && (
                <p className="text-sm text-destructive">{formError}</p>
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
        open={Boolean(detailTarget)}
        onOpenChange={(open) => !open && setDetailTarget(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detail Transaksi</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {detailTarget?.transactionNumber}
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <LoadingSpinner />
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-muted-foreground">Tipe</p>
                  <div className="mt-1">{typeBadge(detailTarget?.type)}</div>
                </div>
                <div>
                  <p className="text-muted-foreground">Status</p>
                  <div className="mt-1">
                    <Badge
                      variant={
                        detailTarget?.isCanceled ? 'destructive' : 'outline'
                      }
                    >
                      {detailTarget?.isCanceled ? 'CANCELED' : 'NORMAL'}
                    </Badge>
                  </div>
                </div>
                <div>
                  <p className="text-muted-foreground">Tanggal</p>
                  <p className="mt-1">
                    {formatDate(detailTarget?.transactionDate)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Supplier</p>
                  <p className="mt-1">{detailTarget?.supplier?.name ?? '-'}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-muted-foreground">Catatan</p>
                  <p className="mt-1">{detailTarget?.notes || '-'}</p>
                </div>
              </div>

              <Separator />

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Barang</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(detailTarget?.details ?? []).map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        {item.product?.name ??
                          productMap.get(item.productId)?.name ??
                          '-'}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {item.product?.category?.name ?? '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatNumber(item.qty)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Batalkan Transaksi"
        description={`Transaksi ${cancelTarget?.transactionNumber ?? ''} akan dibatalkan dan stok dikembalikan ke kondisi sebelumnya. Data transaksi tetap tersimpan.`}
        confirmLabel="Batalkan Transaksi"
        loading={canceling}
        onConfirm={handleCancel}
      />
    </div>
  );
}
