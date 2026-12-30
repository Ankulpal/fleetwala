import { ChevronRight } from "lucide-react";
import { initials } from "@/lib/format";
import { useState, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
export type RecordItem = {
  id: string;
  name: string;
  columns: string[];
  state: string;
  detail: ReactNode;
};
export function Records({
  items,
  labels,
  admin = false,
}: {
  items: RecordItem[];
  labels: string[];
  admin?: boolean;
}) {
  const [id, setId] = useState("");
  const selected = items.find((r) => r.id === id);
  return (
    <section className="fw-panel fw-table">
      {admin && (
        <div className="fw-row p-6">
          <h2>Recent records</h2>
          <small>Showing {items.length} records</small>
        </div>
      )}
      <table>
        <thead>
          <tr>
            {[...labels, "Status", ""].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map(({ id, name, columns, state }, i) => (
            <tr key={id}>
              <td>
                <button className="fw-pair text-left" onClick={() => setId(id)}>
                  <span
                    className={
                      "fw-avatar " + ["indigo", "green", "gold"][i % 3]
                    }
                  >
                    {initials(name) || "FW"}
                  </span>
                  {name}
                </button>
              </td>
              {columns.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
              <td>
                <span
                  className={
                    "fw-tag " +
                    ([
                      "resolved",
                      "completed",
                      "scheduled",
                      "accepted",
                      "closed",
                    ].includes(state)
                      ? "green"
                      : ["cancelled", "declined", "no_show"].includes(state)
                        ? "rose"
                        : "gold")
                  }
                >
                  {state.replaceAll("_", " ")}
                </span>
              </td>
              <td>
                <button aria-label={"Open " + name} onClick={() => setId(id)}>
                  <ChevronRight size={17} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Dialog
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) setId("");
        }}
      >
        {selected && (
          <DialogContent>
            <DialogTitle>{selected.name}</DialogTitle>
            <DialogDescription>
              {selected.columns.join(" · ")}
            </DialogDescription>
            {selected.detail}
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
