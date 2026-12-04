import Link from "next/link";
import { ArrowRight, Banknote, Boxes, CreditCard, PackageCheck, Search, ShieldCheck, Star, Truck } from "lucide-react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "How to order",
  description: "Ordering from Darl Creates in four steps: pick a product and customize it, check out with your address, pay via GCash and submit the reference, then follow it until delivery.",
  path: "/how-to-order",
});

/**
 * The how-to-order guide: a public, fully static page that mirrors the real flow in lib/shop (order-lifecycle).
 * No database reads, so it prerenders in the build.
 */
export default function HowToOrderPage() {
  const steps = [
    {
      icon: Boxes,
      title: "1. Pick a product and make it yours",
      body: "Browse the shop and open any product. Spin the real model in 3D, choose its colours (or a ready-made design), add your name or text, and pick a size if it offers one. The price updates live as you customize.",
      cta: { label: "Browse the shop", href: "/products" },
    },
    {
      icon: Search,
      title: "2. Check out with your address",
      body: "Sign in with Google, review your cart, and check out. Pick your delivery address from the province, city and barangay lists — everything else, from the shipping fee to your order number DC-YYYYMMDD-XXXXXX, is worked out for you, and the exact total shows before you place the order.",
      cta: { label: "Go to the cart", href: "/cart" },
    },
    {
      icon: Banknote,
      title: "3. Pay via GCash and submit the reference",
      body: "Send the order total via GCash (the number is on your order page), then submit the reference number from your GCash receipt. Each reference is verified by hand against the payment — once it clears, your order is confirmed in the email we send you.",
      cta: null,
    },
    {
      icon: PackageCheck,
      title: "4. We print it and ship it",
      body: "Your order goes to production — you can follow every step under My Orders. When it ships, you get the tracking number by email, and it stays on your order page until the parcel arrives.",
      cta: { label: "My Orders", href: "/orders" },
    },
  ];

  return (
    <main className="flex-1">
      <div className="mx-auto max-w-3xl space-y-10 px-6 py-12">
        <header className="space-y-3">
          <p className="text-sm font-semibold text-primary">How to order</p>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">From a sketch in your head to a thing in your hand</h1>
          <p className="text-lg text-muted-foreground">
            Made to order in the Philippines: you customize it, we print it, a person checks the payment by hand, and it ships to you with tracking. Four steps, all visible on your order page.
          </p>
        </header>

        <ol className="space-y-4" aria-label="The four steps">
          {steps.map(({ icon: Icon, title, body, cta }) => (
            <li key={title} className="rounded-2xl border-2 border-border bg-card p-6 transition-colors hover:border-primary/60">
              <div className="flex items-start gap-4">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground" aria-hidden>
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 space-y-2">
                  <h2 className="text-lg font-bold">{title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
                  {cta && (
                    <Link href={cta.href} className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                      {cta.label}
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <section aria-labelledby="promise" className="space-y-3 rounded-2xl bg-muted/60 p-6">
          <h2 id="promise" className="text-lg font-bold">What you can count on</h2>
          <ul className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
            <li className="flex items-start gap-2">
              <CreditCard className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>The total you see at checkout is the total you pay — item prices and the shipping fee are final before you order.</span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>Payments are checked one by one, and the status history of your order cannot be edited, so every step on your order page really happened.</span>
            </li>
            <li className="flex items-start gap-2">
              <Truck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>Most items are printed and shipped within a few days of payment verification. Delivery fees follow the <Link className="underline hover:text-foreground" href="/shipping">shipping rates</Link> by province and weight.</span>
            </li>
          </ul>
        </section>

        <section aria-labelledby="after" className="space-y-2">
          <h2 id="after" className="text-lg font-bold">After it arrives</h2>
          <p className="text-sm text-muted-foreground">
            <Star className="mr-1.5 inline size-4 text-primary" aria-hidden />
            You can review each product once — reviews are read by a person before they show on the shop.
          </p>
          <p className="text-sm text-muted-foreground">
            Anything unclear along the way? Your order page lists every step with a note, or just reply to any email from us.
          </p>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/products" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90">
            Start browsing
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link href="/shipping" className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline">
            Check the shipping rates first
          </Link>
        </div>
      </div>
    </main>
  );
}
