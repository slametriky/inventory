import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export const PAGE_SIZE_OPTIONS = [5, 10, 15, 20];

export default function Pagination({
  meta,
  onPageChange,
  limit,
  onLimitChange,
}) {
  const {
    page = 1,
    limit: metaLimit = 10,
    total = 0,
    totalPages = 1,
  } = meta ?? {};

  const activeLimit = limit ?? metaLimit;
  const activeTotalPages =
    total === 0 ? 0 : Math.ceil(total / activeLimit) || totalPages;

  const from = total === 0 ? 0 : (page - 1) * activeLimit + 1;
  const to = Math.min(page * activeLimit, total);

  const showPager = Boolean(meta) && total > 0;

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t pt-4 sm:flex-row">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted-foreground">
          Menampilkan {from}-{to} dari {total} data
        </p>
        {onLimitChange && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Baris</span>
            <Select
              value={String(activeLimit)}
              onValueChange={(value) => onLimitChange(Number(value))}
            >
              <SelectTrigger className="h-8 w-[72px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {showPager && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
            Sebelumnya
          </Button>
          <span className="text-sm text-muted-foreground">
            {page} / {activeTotalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= activeTotalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Berikutnya
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
