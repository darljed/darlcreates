import Link from "next/link";
import { Plus, Box } from "lucide-react";
import { adminListProducts } from "@/lib/admin";
import { formatPHP } from "@/lib/money";
import { fileUrl } from "@/lib/storage-url";
import { Button } from "@/components/ui/button";
import { DeleteProductButton } from "@/components/admin/delete-product-button";
import { DataTable, EmptyState, PageHeader, Td, Th, Tr } from "@/components/shell/ui";

export const metadata = { title: "Products · Admin" };

// Admin pages are per-request and RBAC-gated; they may block on navigation.
// (A layout's `instant = false` does not cover its child pages.)
export const instant = false;

const STATUS_STYLE: Record<string, string> = {
  published: "bg-green-600 text-white",
  draft: "bg-accent text-accent-foreground",
  archived: "bg-muted text-muted-foreground",
};

export default async function AdminProductsPage() {
  const all = await adminListProducts();
  const services = all.filter((p) => p.isService);
  const products = all.filter((p) => !p.isService);

  return (
    <div>
      <PageHeader
        title="Products"
        actions={
          <Button asChild size="sm" className="bg-primary text-primary-foreground">
            <Link href="/admin/ai">
              <Plus className="mr-1 size-4" /> New product
            </Link>
          </Button>
        }
      />

      {services.length > 0 && (
        <section className="mb-5" aria-label="Services">
          <h2 className="mb-2 text-sm font-bold">Services</h2>
          {services.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border bg-card p-3">
              <div>
                <Link href={`/admin/products/${s.id}`} className="font-semibold hover:text-primary">{s.name}</Link>
                <p className="text-xs text-muted-foreground">Standalone service at /{s.designer ?? "clicker"}. Not in the product grid and cannot be deleted. From {formatPHP(s.basePriceCents)}.</p>
              </div>
              <span className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${STATUS_STYLE[s.status] ?? ""}`}>{s.status}</span>
            </div>
          ))}
        </section>
      )}

      {products.length === 0 ? (
        <EmptyState>No products yet.</EmptyState>
      ) : (
        <DataTable>
          <thead>
            <tr>
              <Th className="w-14"><span className="sr-only">Photo</span></Th>
              <Th>Name</Th>
              <Th>Category</Th>
              <Th>Base price</Th>
              <Th>3D model</Th>
              <Th>Status</Th>
              <Th className="w-12"><span className="sr-only">Delete</span></Th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <Tr key={p.id}>
                <Td className="w-14 !py-1.5">
                  {p.photoKey ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={fileUrl(p.photoKey) ?? ""} alt="" width={40} height={40} loading="lazy" className="size-10 border object-cover" />
                  ) : (
                    <span className="flex size-10 items-center justify-center border border-dashed text-[10px] text-muted-foreground" aria-label="No photo">none</span>
                  )}
                </Td>
                <Td>
                  <Link href={`/admin/ai?product=${p.id}`} title="Open in the Product studio" className="font-semibold hover:text-primary">
                    {p.name}
                  </Link>
                </Td>
                <Td label="Category" className="capitalize text-muted-foreground">{p.category}</Td>
                <Td label="Base price">{formatPHP(p.basePriceCents)}</Td>
                <Td label="3D model">
                  {p.stlKey ? (
                    <Box className="size-4 text-primary" aria-label="Has 3D model" />
                  ) : (
                    <span className="text-xs text-muted-foreground">none</span>
                  )}
                </Td>
                <Td label="Status">
                  <span className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${STATUS_STYLE[p.status] ?? ""}`}>
                    {p.status}
                  </span>
                </Td>
                <Td className="w-12 !py-1.5">
                  <DeleteProductButton productId={p.id} name={p.name} iconOnly />
                </Td>
              </Tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}
