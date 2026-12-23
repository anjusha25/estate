import { useState } from 'react';
import { Building2, ChevronLeft, ChevronRight } from 'lucide-react';
import type { PropertyImage } from '@/types/property';
import { cn } from '@/utils/cn';

interface PropertyGalleryProps {
  images: PropertyImage[];
  title: string;
}

export function PropertyGallery({ images, title }: PropertyGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (images.length === 0) {
    return (
      <div className="flex aspect-[16/9] w-full flex-col items-center justify-center rounded-xl border border-border bg-primary-soft text-primary">
        <Building2 className="h-12 w-12 opacity-40" />
        <p className="mt-2 text-sm font-medium">No images provided for {title}</p>
      </div>
    );
  }

  const safeIndex = Math.min(activeIndex, images.length - 1);
  const current = images[safeIndex];

  const handlePrev = () => setActiveIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  const handleNext = () => setActiveIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-muted">
        <img
          src={current.url}
          alt={current.alt}
          className="h-full w-full object-cover"
        />

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous image"
              className="absolute top-1/2 left-3 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-slate-900/60 text-white transition-colors hover:bg-slate-900/80"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next image"
              className="absolute top-1/2 right-3 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-slate-900/60 text-white transition-colors hover:bg-slate-900/80"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute right-3 bottom-3 rounded-full bg-slate-900/70 px-2.5 py-1 text-xs font-medium text-white tabular-nums">
              {safeIndex + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
          {images.map((img, idx) => (
            <button
              key={`${img.url}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={cn(
                'aspect-[4/3] cursor-pointer overflow-hidden rounded-lg border-2 transition-all',
                idx === safeIndex
                  ? 'border-primary ring-2 ring-primary/20'
                  : 'border-transparent opacity-75 hover:opacity-100'
              )}
            >
              <img src={img.url} alt={img.alt} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
