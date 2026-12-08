import { PrintDesk } from "@/components/PrintDesk";

export default async function ReviewPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;
  return <PrintDesk ticketId={ticketId} />;
}
