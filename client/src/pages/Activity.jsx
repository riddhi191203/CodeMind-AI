import { useEffect, useState } from "react";
import { Activity as ActivityIcon } from "lucide-react";

import ActivityList from "../components/ActivityList";
import PageHeader from "../components/ui/PageHeader";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import Skeleton from "../components/ui/Skeleton";
import MainLayout from "../layouts/MainLayout";
import { getActivity } from "../services/workspace.api";

function ActivityPage() {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getActivity()
      .then(({ data }) => setItems(data.items))
      .catch(() => setFailed(true));
  }, []);

  return (
    <MainLayout>
      <PageHeader title="Activity" subtitle="Your latest work across every tool." />

      {failed ? (
        <ErrorState>Could not load your activity. Refresh to try again.</ErrorState>
      ) : !items ? (
        <Skeleton />
      ) : items.length === 0 ? (
        <EmptyState icon={ActivityIcon} title="Nothing yet">Reports, snippets and project work will show here.</EmptyState>
      ) : (
        <div className="panel overflow-hidden">
          <ActivityList items={items} />
        </div>
      )}
    </MainLayout>
  );
}

export default ActivityPage;
