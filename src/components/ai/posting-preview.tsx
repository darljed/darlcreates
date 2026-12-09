"use client";
/* eslint-disable @next/next/no-img-element */

/**
 * Product studio → the posting preview: what the product page will look like to a customer, rendered live from the
 * draft (the first picture is the cover the shop would show). Decorative buttons only — nothing here is the shop.
 */

import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DraftPayload } from "@/lib/ai/draft-types";

export type PreviewImage = { url: string; alt: string; kind: "real" | "ai"; isCover: boolean };

export function PostingPreview({ name, price, payload, images, shopName, pricePlaceholder = "price to set", blurbPlaceholder = "The description the AI writes (or yours) shows here." }: {
  name: string;
  /** The price as the owner typed it, e.g. "249" (empty until they or the AI set one). */
  price: string;
  payload: DraftPayload;
  images: PreviewImage[];
  shopName: string;
  /** Shown when no price is set (a product chat without a proposal still shows the shop's price state). */
  pricePlaceholder?: string;
  /** Shown when there is no proposed copy yet. */
  blurbPlaceholder?: string;
}) {
  const main = images[0];
  const rest = images.slice(1, 5);
  const blurb = [payload.copy?.tagline, payload.copy?.description].filter(Boolean).join(" — ");
  const desc = blurb.length > 260 ? `${blurb.slice(0, 257)}…` : blurb;

  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="flex items-center gap-3 border-b bg-card px-3 py-1.5 text-[11px] font-bold text-muted-foreground">
        <span className="text-[13px] font-extrabold text-primary">{shopName}</span>
        <span>Shop</span><span>My Orders</span><span>Cart</span>
        <span className="ml-auto font-normal">preview — not the live shop</span>
      </div>
      <div className="grid gap-3 bg-card p-3 sm:grid-cols-[150px_1fr]">
        <div className="space-y-1.5">
          <div className="relative aspect-square w-full overflow-hidden rounded-lg border bg-muted">
            {main ? <img src={main.url} alt={main.alt} className="size-full object-cover" /> : <div className="grid size-full place-items-center text-muted-foreground/40"><ImageIcon className="size-7" aria-hidden /></div>}
            {main?.isCover && <span className="absolute bottom-1.5 left-1.5 rounded bg-foreground px-1.5 py-0.5 text-[9px] font-bold text-background">cover</span>}
          </div>
          {(rest.length > 0 || images.length > 5) && (
            <div className="flex flex-wrap gap-1">
              {rest.map((im, i) => (
                <img key={`${im.url}-${i}`} src={im.url} alt={im.alt} className={cn("size-9 rounded-md border object-cover", !im.isCover && "opacity-90")} />
              ))}
              {images.length > 5 && <span className="grid size-9 place-items-center rounded-md border bg-muted text-[10px] font-bold text-muted-foreground">+{images.length - 5}</span>}
            </div>
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-[10px] tracking-wide text-amber-600">★★★★★ <span className="font-medium text-muted-foreground">new</span></p>
          <h3 className="truncate text-lg font-extrabold leading-tight">{name || "Untitled product"}</h3>
          <p className="text-sm font-extrabold text-primary">{price.trim() ? `₱${price.trim()}` : pricePlaceholder}</p>
          {desc ? <p className="text-xs leading-relaxed text-muted-foreground">{desc}</p> : <p className="text-xs italic text-muted-foreground/70">{blurbPlaceholder}</p>}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] text-muted-foreground">
            {payload.copy?.tags.slice(0, 5).map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 font-semibold">{t}</span>)}
          </div>
          <span className="mt-1.5 inline-block rounded-full bg-primary px-3.5 py-1.5 text-[11px] font-bold text-primary-foreground">Add to cart</span>
        </div>
      </div>
      {payload.images.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t bg-muted/40 px-3 py-1.5 text-[10px] text-muted-foreground">
          <span className="rounded-full bg-background px-2 py-0.5 font-bold text-foreground">{images.length} picture{images.length === 1 ? "" : "s"}</span>
          <span className="rounded-full bg-background px-2 py-0.5">{payload.photoKeys.length} real · {payload.images.length} AI</span>
          <span className="ml-auto">tick which ones go on the product below</span>
        </div>
      )}
    </div>
  );
}
