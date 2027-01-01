import { useEffect, useState } from "react";
import { Activity as ActivityIcon } from "lucide-react";

import ActivityList from "../components/ActivityList";
import PageHeader from "../components/ui/PageHeader";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import Skeleton from "../components/ui/Skeleton";
import MainLayout from "../layouts/MainLayout";
import { getActivity } from "../services/workspace.api";

const dayName = (value) => {
  const date = new Date(value);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(value).setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

// The list arrives newest first, so each day is one run of it.
const byDay = (items) =>
  items.reduce((groups, item) => {
    const day = dayName(item.at);
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] });
    groups.at(-1).items.push(item);
    return groups;
  }, []);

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
        <div className="space-y-5">
          {byDay(items).map((group) => (
            <section key={group.day} aria-label={group.day}>
              <h2 className="mb-2 text-xs font-semibold text-muted">{group.day}</h2>
              <div className="panel overflow-hidden">
                <ActivityList items={group.items} />
              </div>
            </section>
          ))}
        </div>
      )}
    </MainLayout>
  );
}

export default ActivityPage;
