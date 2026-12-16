import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';

export interface PreviewImageItem {
  src: string;
  alt?: string;
}

interface ImagePreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  images: PreviewImageItem[];
  initialIndex?: number;
  title?: string;
}

export function ImagePreviewModal({
  open,
  onOpenChange,
  images,
  initialIndex = 0,
  title,
}: ImagePreviewModalProps) {
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    if (open) {
      setIndex(Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1)));
    }
  }, [open, initialIndex, images.length]);

  useEffect(() => {
    if (!open || images.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setIndex((i) => (i - 1 + images.length) % images.length);
      } else if (e.key === 'ArrowRight') {
        setIndex((i) => (i + 1) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, images.length]);

  const current = images[index];
  if (!current) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden bg-slate-950 border-slate-800 text-white [&>button]:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800/80 bg-slate-900/90">
          <DialogTitle className="text-sm font-semibold text-white truncate">
            {current.alt || title || 'Image Preview'}
          </DialogTitle>
          <div className="flex items-center gap-2 shrink-0">
            {images.length > 1 && (
              <span className="text-xs text-slate-400 font-mono">
                {index + 1} / {images.length}
              </span>
            )}
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative flex items-center justify-center bg-slate-950 p-3 sm:p-6 min-h-[260px] max-h-[80vh]">
          <img
            src={current.src}
            alt={current.alt || title || 'Preview'}
            className="max-h-[72vh] w-auto max-w-full object-contain rounded-lg select-none"
            referrerPolicy="no-referrer"
          />

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setIndex((i) => (i - 1 + images.length) % images.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center border border-white/10 transition-colors"
                aria-label="Previous image"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setIndex((i) => (i + 1) % images.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center border border-white/10 transition-colors"
                aria-label="Next image"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
