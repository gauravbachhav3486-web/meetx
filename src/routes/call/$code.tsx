import { createFileRoute } from "@tanstack/react-router";
import { CallPage } from "@/components/meetx/call-view";

export const Route = createFileRoute("/call/$code")({
  component: CallRoute,
});

function CallRoute() {
  const { code } = Route.useParams();
  return <CallPage code={code} />;
}
