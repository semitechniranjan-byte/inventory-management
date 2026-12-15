import SaleForm from "@/components/SaleForm";
import { PageHeader } from "@/components/ui";
import { billingProducts } from "@/lib/billing-products";

export default async function NewQuotation() {
  const products = await billingProducts();
  return (
    <>
      <PageHeader title="New quotation" subtitle="Give the customer a price estimate. Stock does not change until you make it a bill." />
      <SaleForm products={products} mode="quote" />
    </>
  );
}
