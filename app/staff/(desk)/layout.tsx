import { redirect } from "next/navigation";
import { isStaffRequest } from "@/lib/auth";
import { StaffNav } from "@/components/StaffNav";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  if (!(await isStaffRequest())) redirect("/staff/login");
  return (
    <div>
      <StaffNav />
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
