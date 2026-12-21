"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FlaskConical, PackagePlus, Pill } from "lucide-react";
import {
  advanceOrderStatus,
  ClinicOpsState,
  loadClinicOps,
  restockInventoryItem,
  subscribeClinicOps,
} from "@/lib/clinicOps";
import { money } from "@/lib/utilities";
import { toast } from "@/components/notifications/alerts";

export default function LabPharmacyPanel() {
  const [ops, setOps] = useState<ClinicOpsState>(() => ({ inventory: [], orders: [] }));
  const [tab, setTab] = useState<"orders" | "stock">("orders");

  useEffect(() => {
    setOps(loadClinicOps());
    return subscribeClinicOps(setOps);
  }, []);

  const lowStock = ops.inventory.filter((i) => i.stock <= i.lowThreshold);
  const pendingCount = ops.orders.filter((o) => o.status !== "dispensed").length;

  const handleAdvance = (id: string, next: "ready" | "dispensed") => {
    const res = advanceOrderStatus(id, next);
    setOps(res.state);
    if (res.lowStockNames.length) {
      toast("warning", "Low Stock Alert", res.lowStockNames.join(", "));
    } else {
      toast("success", next === "dispensed" ? "Dispensed & Stock Updated" : "Order Marked Ready");
    }
  };

  return (
    <section className="card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Pill className="h-5 w-5 text-primary" /> Lab &amp; Pharmacy Desk
          </h2>
          <p className="text-xs text-muted">
            Direct orders from consultations • Automatic stock deduction on dispense
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lowStock.length > 0 && (
            <span className="badge border-amber-400/50 bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs">
              <AlertTriangle className="h-3.5 w-3.5" /> {lowStock.length} low stock
            </span>
          )}
          <button
            type="button"
            onClick={() => setTab("orders")}
            className={tab === "orders" ? "btn-primary btn-sm" : "btn-ghost btn-sm"}
          >
            Orders ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setTab("stock")}
            className={tab === "stock" ? "btn-primary btn-sm" : "btn-ghost btn-sm"}
          >
            Stock ({ops.inventory.length})
          </button>
        </div>
      </div>

      {tab === "orders" ? (
        ops.orders.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">
            No lab or pharmacy orders yet. Orders appear automatically when a doctor issues a prescription.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Patient</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {ops.orders.slice(0, 12).map((o) => (
                  <tr key={o.id}>
                    <td>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold capitalize">
                        {o.type === "lab" ? (
                          <FlaskConical className="h-3.5 w-3.5 text-cyan-500" />
                        ) : (
                          <Pill className="h-3.5 w-3.5 text-primary" />
                        )}
                        {o.type}
                      </span>
                    </td>
                    <td>
                      <div className="font-semibold">{o.patientName}</div>
                      <div className="text-xs text-muted">{o.doctorName}{o.rxNumber ? ` • ${o.rxNumber}` : ""}</div>
                    </td>
                    <td className="text-xs">{o.items.map((i) => i.name).join(", ")}</td>
                    <td className="font-semibold">{money(o.totalAmount)}</td>
                    <td>
                      <span
                        className={`badge text-[10px] uppercase ${
                          o.status === "dispensed"
                            ? "badge-approved"
                            : o.status === "ready"
                              ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                              : "border-amber-400/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td>
                      {o.status === "pending" ? (
                        <button type="button" className="btn-ghost btn-sm text-xs" onClick={() => handleAdvance(o.id, "ready")}>
                          Mark Ready
                        </button>
                      ) : o.status === "ready" ? (
                        <button type="button" className="btn-primary btn-sm text-xs" onClick={() => handleAdvance(o.id, "dispensed")}>
                          {o.type === "pharmacy" ? "Dispense & Update Stock" : "Complete Lab"}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-ok">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Done
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ops.inventory.map((item) => {
            const isLow = item.stock <= item.lowThreshold;
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3.5 flex items-center justify-between gap-2 ${
                  isLow ? "border-amber-500/50 bg-amber-500/10" : "border-line/50 bg-surface/50"
                }`}
              >
                <div>
                  <p className="font-semibold text-sm">{item.name}</p>
                  <p className="text-xs text-muted">{money(item.unitPrice)} / pack</p>
                  <p className={`mt-1 text-xs font-bold ${isLow ? "text-amber-700 dark:text-amber-300" : "text-ok"}`}>
                    Stock: {item.stock}{isLow ? " (LOW)" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-ghost btn-sm text-xs shrink-0"
                  onClick={() => {
                    setOps(restockInventoryItem(item.id, 10));
                    toast("success", "Stock Updated", `Added 10 units of ${item.name}.`);
                  }}
                >
                  <PackagePlus className="h-3.5 w-3.5" /> +10
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
