import { Compass } from "lucide-react";
import { Link } from "react-router-dom";
import EmptyState from "../components/EmptyState.jsx";

export default function NotFoundPage() {
  return (
    <div className="py-12">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The route you requested does not exist in OpsPulse."
        action={
          <Link
            to="/"
            className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            Back to Dashboard
          </Link>
        }
      />
    </div>
  );
}
