import { PrintDesk } from "@/components/PrintDesk";

export default async function ReprintPage({ params }: { params: Promise<{ recordId: string }> }) {
  const { recordId } = await params;
  return <PrintDesk recordId={recordId} />;
}
