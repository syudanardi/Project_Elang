import { Card, PageHeader } from "@/components/ui/shell";
import { AdminLoginForm } from "@/components/admin/admin-login-form";

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <PageHeader
          title="Admin login"
          description="Email and password for store staff and owners."
          phase="Phase 1"
        />
        <AdminLoginForm />
      </Card>
    </div>
  );
}
