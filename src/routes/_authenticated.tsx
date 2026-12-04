import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { Center, Loader } from "@mantine/core";
import { useEffect, useState } from "react";
import { session, useSession } from "@/features/auth/session";
import { clinicalWorkflowRepository, repository } from "@/infrastructure/repositories";
import { AppLayout } from "@/shared/ui/AppLayout";

export const Route = createFileRoute("/_authenticated")({
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const [ready, setReady] = useState(false);
  const user = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    session.restore();
    repository.restore();
    clinicalWorkflowRepository.restore();
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready && !user) navigate({ to: "/" });
  }, [ready, user, navigate]);

  if (!ready || !user) {
    return (
      <Center mih="100vh">
        <Loader />
      </Center>
    );
  }
  return (
    <AppLayout user={user}>
      <Outlet />
    </AppLayout>
  );
}
