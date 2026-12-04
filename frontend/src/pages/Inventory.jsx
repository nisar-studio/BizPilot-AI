import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Package,
  Plus,
  Search,
  Pencil,
  X,
  AlertCircle,
  Loader2,
} from "lucide-react";

const STOCK_STATUS_META = {
  IN_STOCK: {
    label: "In Stock",
    pillClass:
      "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30",
  },
  LOW_STOCK: {
    label: "Low Stock",
    pillClass:
      "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30",
  },
  OUT_OF_STOCK: {
    label: "Out of Stock",
    pillClass:
      "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30",
  },
};

const EMPTY_FORM = {
  sku: "",
  name: "",
  category: "",
  colour: "",
  size: "",
  unit_price: "",
  stock_on_hand: "",
  reserved_quantity: "0",
  supplier_lead_days: "",
  stock_status: "IN_STOCK",
};

function formatINR(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

function inferStockStatus(onHand, reserved) {
  const available = Math.max(0, (Number(onHand) || 0) - (Number(reserved) || 0));
  if (available <= 0) return "OUT_OF_STOCK";
  if (available <= 10) return "LOW_STOCK";
  return "IN_STOCK";
}

export default function Inventory({
  products = [],
  loading = false,
  onAddProduct = async () => {},
  onUpdateProduct = async () => {},
}) {
  const safeProducts = useMemo(
    () => (Array.isArray(products) ? products : []),
    [products]
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  const [modalMode, setModalMode] = useState(null); // "add" | "edit" | null
  const [editingProduct, setEditingProduct] = useState(null);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [statusManuallySet, setStatusManuallySet] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const closeModal = useCallback(() => {
    if (submitting) return;
    setModalMode(null);
    setEditingProduct(null);
    setFormError("");
  }, [submitting]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && modalMode && !submitting) {
        closeModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalMode, submitting, closeModal]);

  const categories = useMemo(() => {
    const unique = new Set();
    safeProducts.forEach((p) => {
      if (p?.category && String(p.category).trim()) {
        unique.add(String(p.category).trim());
      }
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [safeProducts]);

  const summary = useMemo(() => {
    return safeProducts.reduce(
      (acc, p) => {
        acc.total += 1;
        if (p?.stock_status === "IN_STOCK") acc.inStock += 1;
        else if (p?.stock_status === "LOW_STOCK") acc.lowStock += 1;
        else if (p?.stock_status === "OUT_OF_STOCK") acc.outOfStock += 1;
        return acc;
      },
      { total: 0, inStock: 0, lowStock: 0, outOfStock: 0 }
    );
  }, [safeProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return safeProducts.filter((product) => {
      const categoryMatch =
        selectedCategory === "ALL" ||
        String(product?.category || "").trim() === selectedCategory;

      if (!categoryMatch) return false;
      if (!q) return true;

      const name = String(product?.name || "").toLowerCase();
      const sku = String(product?.sku || "").toLowerCase();
      const category = String(product?.category || "").toLowerCase();
      return name.includes(q) || sku.includes(q) || category.includes(q);
    });
  }, [safeProducts, searchQuery, selectedCategory]);

  const openAddModal = () => {
    setModalMode("add");
    setEditingProduct(null);
    setFormState(EMPTY_FORM);
    setStatusManuallySet(false);
    setFormError("");
  };

  const openEditModal = (product) => {
    setModalMode("edit");
    setEditingProduct(product);
    setFormState({
      sku: product?.sku ?? "",
      name: product?.name ?? "",
      category: product?.category ?? "",
      colour: product?.colour ?? "",
      size: product?.size ?? "",
      unit_price: product?.unit_price ?? "",
      stock_on_hand: product?.stock_on_hand ?? "",
      reserved_quantity: product?.reserved_quantity ?? 0,
      supplier_lead_days: product?.supplier_lead_days ?? "",
      stock_status: product?.stock_status ?? "IN_STOCK",
    });
    setStatusManuallySet(true);
    setFormError("");
  };

  const handleFieldChange = (field, value) => {
    setFormState((prev) => {
      const next = { ...prev, [field]: value };
      if (
        (field === "stock_on_hand" || field === "reserved_quantity") &&
        !statusManuallySet
      ) {
        next.stock_status = inferStockStatus(
          next.stock_on_hand,
          next.reserved_quantity
        );
      }
      return next;
    });
    if (field === "stock_status") {
      setStatusManuallySet(true);
    }
  };

  const computedAvailable = Math.max(
    0,
    (Number(formState.stock_on_hand) || 0) -
      (Number(formState.reserved_quantity) || 0)
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const sku = formState.sku.trim();
    const name = formState.name.trim();
    const category = formState.category.trim();
    const colour = formState.colour.trim();
    const size = formState.size.trim();

    if (!sku || !name || !category || !colour || !size) {
      setFormError("Please complete all required product details.");
      return;
    }

    const unit_price = Number(formState.unit_price);
    const stock_on_hand = Number(formState.stock_on_hand);
    const reserved_quantity = Number(formState.reserved_quantity || 0);
    const supplier_lead_days = Number(formState.supplier_lead_days);

    if (
      !Number.isFinite(unit_price) ||
      unit_price < 0 ||
      !Number.isFinite(stock_on_hand) ||
      stock_on_hand < 0 ||
      !Number.isFinite(reserved_quantity) ||
      reserved_quantity < 0 ||
      !Number.isFinite(supplier_lead_days) ||
      supplier_lead_days < 0
    ) {
      setFormError("Price, quantities, and lead time must be valid non-negative numbers.");
      return;
    }

    const available_quantity = Math.max(0, stock_on_hand - reserved_quantity);

    const payload = {
      sku,
      name,
      category,
      colour,
      size,
      unit_price,
      stock_on_hand,
      reserved_quantity,
      available_quantity,
      supplier_lead_days,
      stock_status: formState.stock_status || inferStockStatus(stock_on_hand, reserved_quantity),
    };

    try {
      setSubmitting(true);
      if (modalMode === "add") {
        await onAddProduct(payload);
      } else if (modalMode === "edit" && editingProduct) {
        await onUpdateProduct(editingProduct.id, payload);
      }
      setModalMode(null);
      setEditingProduct(null);
    } catch (err) {
      setFormError(
        err?.message || "Unable to save product. Please check the values and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-7xl space-y-6 py-2">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Inventory
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Track SKUs, stock availability, supplier lead times, and pricing.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Total SKUs
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {summary.total}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              In Stock
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
              {summary.inStock}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Low Stock
            </p>
            <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums dark:text-amber-400">
              {summary.lowStock}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Out of Stock
            </p>
            <p className="mt-1 text-2xl font-bold text-red-700 tabular-nums dark:text-rose-400">
              {summary.outOfStock}
            </p>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by product name, SKU, or category..."
                aria-label="Search inventory by name, SKU, or category"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 sm:w-56">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter by category"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-blue-500/30"
              >
                <option value="ALL">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Inventory Table Card */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-slate-500 dark:text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600 dark:text-blue-400" />
              <p className="text-sm font-medium">Loading inventory...</p>
            </div>
          ) : safeProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Package className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                No products in inventory
              </h2>
              <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                Add your first SKU to start tracking stock levels, reservations, and supplier lead times.
              </p>
              <button
                type="button"
                onClick={openAddModal}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <Search className="h-8 w-8 text-slate-400 dark:text-slate-500" />
              <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                No matching products
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Try adjusting your search term or category filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("ALL");
                }}
                className="mt-4 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="px-4 py-3.5">Name</th>
                    <th scope="col" className="px-4 py-3.5">SKU</th>
                    <th scope="col" className="px-4 py-3.5">Category</th>
                    <th scope="col" className="px-4 py-3.5">Colour</th>
                    <th scope="col" className="px-4 py-3.5">Size</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Unit Price (INR)</th>
                    <th scope="col" className="px-4 py-3.5 text-right">On Hand</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Reserved</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Available</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Lead Time (days)</th>
                    <th scope="col" className="px-4 py-3.5">Stock Status</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                  {filteredProducts.map((product) => {
                    const statusInfo = STOCK_STATUS_META[product?.stock_status] || {
                      label: product?.stock_status || "Unknown",
                      pillClass:
                        "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
                    };
                    const leadDays = Number(product?.supplier_lead_days ?? 0);
                    const onHand = Math.max(0, Number(product?.stock_on_hand ?? 0));
                    const reserved = Math.max(0, Number(product?.reserved_quantity ?? 0));
                    const available = Math.max(0, Number(product?.available_quantity ?? 0));
                    const denom = Math.max(onHand, available + reserved, 1);
                    const availPct = onHand === 0 && available === 0 ? 0 : Math.min(100, (available / denom) * 100);
                    const resPct = Math.min(100 - availPct, (reserved / denom) * 100);

                    return (
                      <tr
                        key={product.id ?? product.sku}
                        className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                          {product.name}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                          {product.sku}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-700 dark:text-slate-300">
                          {product.category}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-700 dark:text-slate-300">
                          {product.colour || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-700 dark:text-slate-300">
                          {product.size || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium text-slate-900 tabular-nums dark:text-slate-100">
                          {formatINR(product.unit_price)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right text-slate-700 tabular-nums dark:text-slate-300">
                          {onHand}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right text-slate-700 tabular-nums dark:text-slate-300">
                          {reserved}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <div className="font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                            {available}
                          </div>
                          <div className="ml-auto mt-1 flex h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            {availPct > 0 && (
                              <div
                                className={`h-full ${
                                  product?.stock_status === "LOW_STOCK"
                                    ? "bg-blue-600 dark:bg-blue-500"
                                    : "bg-emerald-500"
                                }`}
                                style={{ width: `${availPct}%` }}
                              />
                            )}
                            {resPct > 0 && (
                              <div
                                className="h-full bg-amber-400"
                                style={{ width: `${resPct}%` }}
                              />
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right text-slate-700 tabular-nums dark:text-slate-300">
                          {leadDays} {leadDays === 1 ? "day" : "days"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusInfo.pillClass}`}
                          >
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inventory-modal-title"
        >
          <div
            className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px]"
            onClick={closeModal}
          />

          <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <h2
                  id="inventory-modal-title"
                  className="text-lg font-semibold text-slate-900 dark:text-slate-100"
                >
                  {modalMode === "add" ? "Add Product" : "Edit Product"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {modalMode === "add"
                    ? "Enter SKU details, pricing, and current stock levels."
                    : `Updating ${editingProduct?.name || "product"} (${editingProduct?.sku || ""})`}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="max-h-[80vh] overflow-y-auto p-6">
              {formError && (
                <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Product Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => handleFieldChange("name", e.target.value)}
                    placeholder="e.g. Chanderi Silk Kurta Set"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    SKU <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.sku}
                    onChange={(e) => handleFieldChange("sku", e.target.value)}
                    placeholder="e.g. KV-KUR-104"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.category}
                    onChange={(e) => handleFieldChange("category", e.target.value)}
                    placeholder="e.g. Ethnic Wear"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Colour <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.colour}
                    onChange={(e) => handleFieldChange("colour", e.target.value)}
                    placeholder="e.g. Indigo"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Size <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.size}
                    onChange={(e) => handleFieldChange("size", e.target.value)}
                    placeholder="e.g. M, L, Free Size"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Unit Price (INR) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={formState.unit_price}
                    onChange={(e) => handleFieldChange("unit_price", e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Supplier Lead Time (days) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={formState.supplier_lead_days}
                    onChange={(e) =>
                      handleFieldChange("supplier_lead_days", e.target.value)
                    }
                    placeholder="e.g. 5"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Stock On Hand <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={formState.stock_on_hand}
                    onChange={(e) => handleFieldChange("stock_on_hand", e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Reserved Quantity
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={formState.reserved_quantity}
                    onChange={(e) =>
                      handleFieldChange("reserved_quantity", e.target.value)
                    }
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Available Quantity (Calculated)
                  </label>
                  <input
                    type="number"
                    readOnly
                    value={computedAvailable}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Stock Status
                  </label>
                  <select
                    value={formState.stock_status}
                    onChange={(e) => handleFieldChange("stock_status", e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-blue-500/30"
                  >
                    <option value="IN_STOCK">In Stock</option>
                    <option value="LOW_STOCK">Low Stock</option>
                    <option value="OUT_OF_STOCK">Out of Stock</option>
                  </select>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {modalMode === "add" ? "Save Product" : "Update Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
