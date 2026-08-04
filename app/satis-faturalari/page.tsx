"use client";

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from "react";

type StockItem = {
  key: string;
  product: string;
  color: string;
  quantity: number;
  purchaseValue: number;
  updatedAt: string;
};

type SalesItem = {
  id: string;
  stockKey: string;
  product: string;
  color: string;
  quantity: number;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
  otherTaxes: number;
  unitCost: number;
};

type SalesInvoice = {
  id: string;
  customer: string;
  taxNumber: string;
  invoiceNumber: string;
  invoiceDate: string;
  description: string;
  items: Array<
    SalesItem & {
      calculations: ReturnType<typeof calculateLine>;
    }
  >;
  totals: InvoiceTotals;
  status: "active";
  createdAt: string;
};

type InvoiceTotals = {
  quantity: number;
  goodsTotal: number;
  discountTotal: number;
  vatBase: number;
  vatTotal: number;
  otherTaxes: number;
  payable: number;
  costTotal: number;
  profitTotal: number;
};

const initialItem: SalesItem = {
  id: "1",
  stockKey: "",
  product: "",
  color: "",
  quantity: 1,
  unitPrice: 0,
  discountRate: 0,
  vatRate: 10,
  otherTaxes: 0,
  unitCost: 0,
};

const currency = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 2,
});

function getToday() {
  const now = new Date();
  const localDate = new Date(
    now.getTime() - now.getTimezoneOffset() * 60_000,
  );

  return localDate.toISOString().slice(0, 10);
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function createEmptyItem(): SalesItem {
  return {
    ...initialItem,
    id: crypto.randomUUID(),
  };
}

function calculateLine(item: SalesItem) {
  const quantity = Number(item.quantity) || 0;
  const unitPrice = Number(item.unitPrice) || 0;
  const discountRate = Number(item.discountRate) || 0;
  const vatRate = Number(item.vatRate) || 0;
  const otherTaxes = Number(item.otherTaxes) || 0;
  const unitCost = Number(item.unitCost) || 0;

  const gross = roundMoney(quantity * unitPrice);
  const discount = roundMoney(gross * (discountRate / 100));
  const vatBase = roundMoney(gross - discount);
  const vat = roundMoney(vatBase * (vatRate / 100));
  const total = roundMoney(vatBase + vat + otherTaxes);
  const cost = roundMoney(quantity * unitCost);
  const profit = roundMoney(vatBase - cost);

  return {
    gross,
    discount,
    vatBase,
    vat,
    otherTaxes,
    total,
    cost,
    profit,
  };
}

export default function SalesInvoicePage() {
  const [stock, setStock] = useState<StockItem[]>([]);
  const [customer, setCustomer] = useState("");
  const [taxNumber, setTaxNumber] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(getToday());
  const [description, setDescription] = useState("");
  const [items, setItems] = useState<SalesItem[]>([
    initialItem,
  ]);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<
    "success" | "error"
  >("success");

  useEffect(() => {
    loadStock();
  }, []);

  function loadStock() {
    const savedStock: StockItem[] = JSON.parse(
      localStorage.getItem("lvnStock") ?? "[]",
    );

    setStock(savedStock);
  }

  const stockMap = useMemo(() => {
    return new Map(
      stock.map((stockItem) => [stockItem.key, stockItem]),
    );
  }, [stock]);

  const requestedByStock = useMemo(() => {
    const requested = new Map<string, number>();

    for (const item of items) {
      if (!item.stockKey) {
        continue;
      }

      requested.set(
        item.stockKey,
        (requested.get(item.stockKey) ?? 0) +
          (Number(item.quantity) || 0),
      );
    }

    return requested;
  }, [items]);

  const totals = useMemo(() => {
    return items.reduce<InvoiceTotals>(
      (result, item) => {
        const line = calculateLine(item);

        result.quantity += Number(item.quantity) || 0;
        result.goodsTotal += line.gross;
        result.discountTotal += line.discount;
        result.vatBase += line.vatBase;
        result.vatTotal += line.vat;
        result.otherTaxes += line.otherTaxes;
        result.payable += line.total;
        result.costTotal += line.cost;
        result.profitTotal += line.profit;

        return result;
      },
      {
        quantity: 0,
        goodsTotal: 0,
        discountTotal: 0,
        vatBase: 0,
        vatTotal: 0,
        otherTaxes: 0,
        payable: 0,
        costTotal: 0,
        profitTotal: 0,
      },
    );
  }, [items]);

  function showMessage(
    text: string,
    type: "success" | "error",
  ) {
    setMessage(text);
    setMessageType(type);
  }

  function selectStock(itemId: string, stockKey: string) {
    const selectedStock = stockMap.get(stockKey);

    setItems((currentItems) =>
      currentItems.map((item) => {
        if (item.id !== itemId) {
          return item;
        }

        if (!selectedStock) {
          return {
            ...item,
            stockKey: "",
            product: "",
            color: "",
            unitCost: 0,
          };
        }

        const averageCost =
          selectedStock.quantity > 0
            ? selectedStock.purchaseValue /
              selectedStock.quantity
            : 0;

        return {
          ...item,
          stockKey: selectedStock.key,
          product: selectedStock.product,
          color: selectedStock.color,
          unitCost: roundMoney(averageCost),
        };
      }),
    );

    setMessage("");
  }

  function updateItem(
    itemId: string,
    field: keyof SalesItem,
    value: string | number,
  ) {
    setItems((currentItems) =>
      currentItems.map((item) =>
        item.id === itemId
          ? {
              ...item,
              [field]: value,
            }
          : item,
      ),
    );

    setMessage("");
  }

  function addItem() {
    setItems((currentItems) => [
      ...currentItems,
      createEmptyItem(),
    ]);
  }

  function removeItem(itemId: string) {
    if (items.length === 1) {
      showMessage(
        "Satış faturasında en az bir ürün satırı olmalıdır.",
        "error",
      );
      return;
    }

    setItems((currentItems) =>
      currentItems.filter((item) => item.id !== itemId),
    );
  }

  function resetForm() {
    setCustomer("");
    setTaxNumber("");
    setInvoiceNumber("");
    setInvoiceDate(getToday());
    setDescription("");
    setItems([createEmptyItem()]);
  }

  function saveInvoice() {
    if (!customer.trim()) {
      showMessage("Müşteri veya cari adını yazın.", "error");
      return;
    }

    if (!invoiceNumber.trim()) {
      showMessage("Fatura numarasını yazın.", "error");
      return;
    }

    const savedInvoices: SalesInvoice[] = JSON.parse(
      localStorage.getItem("lvnSalesInvoices") ?? "[]",
    );

    const duplicateInvoice = savedInvoices.some(
      (invoice) =>
        invoice.invoiceNumber
          .trim()
          .toLocaleLowerCase("tr-TR") ===
        invoiceNumber.trim().toLocaleLowerCase("tr-TR"),
    );

    if (duplicateInvoice) {
      showMessage(
        "Bu satış faturası numarası daha önce kaydedilmiş.",
        "error",
      );
      return;
    }

    const invalidItem = items.some(
      (item) =>
        !item.stockKey ||
        Number(item.quantity) <= 0 ||
        Number(item.unitPrice) < 0,
    );

    if (invalidItem) {
      showMessage(
        "Ürün, satış adedi ve birim fiyat alanlarını kontrol edin.",
        "error",
      );
      return;
    }

    for (const [stockKey, requestedQuantity] of requestedByStock) {
      const stockItem = stockMap.get(stockKey);

      if (!stockItem) {
        showMessage(
          "Seçilen ürün stokta bulunamadı.",
          "error",
        );
        return;
      }

      if (requestedQuantity > stockItem.quantity) {
        showMessage(
          `${stockItem.product} - ${stockItem.color} için stok yetersiz. Mevcut: ${stockItem.quantity} adet, istenen: ${requestedQuantity} adet.`,
          "error",
        );
        return;
      }
    }

    const updatedStock = stock.map((stockItem) => {
      const soldQuantity =
        requestedByStock.get(stockItem.key) ?? 0;

      if (soldQuantity <= 0) {
        return stockItem;
      }

      const averageCost =
        stockItem.quantity > 0
          ? stockItem.purchaseValue / stockItem.quantity
          : 0;

      const remainingQuantity =
        stockItem.quantity - soldQuantity;

      const remainingPurchaseValue = roundMoney(
        stockItem.purchaseValue -
          averageCost * soldQuantity,
      );

      return {
        ...stockItem,
        quantity: remainingQuantity,
        purchaseValue:
          remainingQuantity === 0
            ? 0
            : Math.max(0, remainingPurchaseValue),
        updatedAt: new Date().toISOString(),
      };
    });

    const invoice: SalesInvoice = {
      id: crypto.randomUUID(),
      customer: customer.trim(),
      taxNumber: taxNumber.trim(),
      invoiceNumber: invoiceNumber.trim(),
      invoiceDate,
      description: description.trim(),
      items: items.map((item) => ({
        ...item,
        calculations: calculateLine(item),
      })),
      totals: {
        quantity: totals.quantity,
        goodsTotal: roundMoney(totals.goodsTotal),
        discountTotal: roundMoney(
          totals.discountTotal,
        ),
        vatBase: roundMoney(totals.vatBase),
        vatTotal: roundMoney(totals.vatTotal),
        otherTaxes: roundMoney(totals.otherTaxes),
        payable: roundMoney(totals.payable),
        costTotal: roundMoney(totals.costTotal),
        profitTotal: roundMoney(totals.profitTotal),
      },
      status: "active",
      createdAt: new Date().toISOString(),
    };

    localStorage.setItem(
      "lvnSalesInvoices",
      JSON.stringify([invoice, ...savedInvoices]),
    );

    localStorage.setItem(
      "lvnStock",
      JSON.stringify(updatedStock),
    );

    setStock(updatedStock);

    showMessage(
      `Satış faturası kaydedildi. Stoktan toplam ${totals.quantity} adet düşüldü.`,
      "success",
    );

    resetForm();
  }

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <p style={styles.eyebrow}>
              LVN ERP / Satış İşlemleri
            </p>

            <h1 style={styles.title}>Satış Faturası</h1>

            <p style={styles.description}>
              Satılan ürünler stoktan adet olarak otomatik
              düşülür.
            </p>
          </div>

          <div style={styles.headerButtons}>
            <button
              type="button"
              onClick={loadStock}
              style={styles.secondaryButton}
            >
              Stoğu Yenile
            </button>

            <a href="/stok" style={styles.secondaryLink}>
              Stok
            </a>

            <a href="/" style={styles.secondaryLink}>
              Dashboard
            </a>
          </div>
        </header>

        {message && (
          <div
            style={{
              ...styles.message,
              ...(messageType === "error"
                ? styles.errorMessage
                : styles.successMessage),
            }}
          >
            {message}
          </div>
        )}

        {stock.filter((item) => item.quantity > 0).length ===
          0 && (
          <div style={styles.warning}>
            Stokta satılabilir ürün bulunmuyor. Önce gelen
            mal faturası kaydedin.
          </div>
        )}

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>
            Müşteri ve Fatura Bilgileri
          </h2>

          <div style={styles.formGrid}>
            <Field label="Müşteri / Cari">
              <input
                style={styles.input}
                value={customer}
                onChange={(event) =>
                  setCustomer(event.target.value)
                }
                placeholder="Müşteri veya firma adı"
              />
            </Field>

            <Field label="VKN / TCKN">
              <input
                style={styles.input}
                value={taxNumber}
                onChange={(event) =>
                  setTaxNumber(event.target.value)
                }
                placeholder="Vergi veya T.C. kimlik numarası"
              />
            </Field>

            <Field label="Fatura Numarası">
              <input
                style={styles.input}
                value={invoiceNumber}
                onChange={(event) =>
                  setInvoiceNumber(event.target.value)
                }
                placeholder="Örneğin: SAT-2026-001"
              />
            </Field>

            <Field label="Fatura Tarihi">
              <input
                type="date"
                style={styles.input}
                value={invoiceDate}
                onChange={(event) =>
                  setInvoiceDate(event.target.value)
                }
              />
            </Field>
          </div>

          <Field label="Açıklama">
            <textarea
              style={{
                ...styles.input,
                minHeight: 85,
                resize: "vertical",
              }}
              value={description}
              onChange={(event) =>
                setDescription(event.target.value)
              }
              placeholder="Faturayla ilgili açıklama"
            />
          </Field>
        </section>

        <section style={styles.card}>
          <div style={styles.sectionHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                Satış Ürünleri
              </h2>

              <p style={styles.sectionDescription}>
                Stoktaki ürünlerden seçim yapın.
              </p>
            </div>

            <button
              type="button"
              onClick={addItem}
              style={styles.primarySmallButton}
            >
              + Satır Ekle
            </button>
          </div>

          <div style={styles.items}>
            {items.map((item, index) => {
              const selectedStock = stockMap.get(
                item.stockKey,
              );

              const availableQuantity =
                selectedStock?.quantity ?? 0;

              const totalRequested =
                requestedByStock.get(item.stockKey) ?? 0;

              const remainingQuantity =
                availableQuantity - totalRequested;

              const line = calculateLine(item);

              const hasStockError =
                Boolean(item.stockKey) &&
                remainingQuantity < 0;

              return (
                <article
                  key={item.id}
                  style={styles.itemCard}
                >
                  <div style={styles.itemHeader}>
                    <strong>Satır {index + 1}</strong>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      style={styles.deleteButton}
                    >
                      Satırı Sil
                    </button>
                  </div>

                  <div style={styles.itemGrid}>
                    <Field label="Ürün / Renk">
                      <select
                        style={styles.input}
                        value={item.stockKey}
                        onChange={(event) =>
                          selectStock(
                            item.id,
                            event.target.value,
                          )
                        }
                      >
                        <option value="">
                          Ürün seçin
                        </option>

                        {stock
                          .filter(
                            (stockItem) =>
                              stockItem.quantity > 0,
                          )
                          .map((stockItem) => (
                            <option
                              key={stockItem.key}
                              value={stockItem.key}
                            >
                              {stockItem.product} -{" "}
                              {stockItem.color ||
                                "Renk belirtilmedi"}{" "}
                              ({stockItem.quantity} adet)
                            </option>
                          ))}
                      </select>
                    </Field>

                    <Field label="Mevcut Stok">
                      <input
                        style={styles.readOnlyInput}
                        value={`${availableQuantity} adet`}
                        readOnly
                      />
                    </Field>

                    <Field label="Satış Adedi">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        style={
                          hasStockError
                            ? styles.errorInput
                            : styles.input
                        }
                        value={item.quantity}
                        onChange={(event) =>
                          updateItem(
                            item.id,
                            "quantity",
                            Number(event.target.value),
                          )
                        }
                      />
                    </Field>

                    <Field label="Satış Sonrası Kalan">
                      <input
                        style={
                          hasStockError
                            ? styles.errorInput
                            : styles.readOnlyInput
                        }
                        value={`${remainingQuantity} adet`}
                        readOnly
                      />
                    </Field>

                    <Field label="Birim Satış Fiyatı">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        style={styles.input}
                        value={item.unitPrice}
                        onChange={(event) =>
                          updateItem(
                            item.id,
                            "unitPrice",
                            Number(event.target.value),
                          )
                        }
                      />
                    </Field>

                    <Field label="İskonto (%)">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        style={styles.input}
                        value={item.discountRate}
                        onChange={(event) =>
                          updateItem(
                            item.id,
                            "discountRate",
                            Number(event.target.value),
                          )
                        }
                      />
                    </Field>

                    <Field label="KDV Oranı">
                      <select
                        style={styles.input}
                        value={item.vatRate}
                        onChange={(event) =>
                          updateItem(
                            item.id,
                            "vatRate",
                            Number(event.target.value),
                          )
                        }
                      >
                        <option value={0}>%0</option>
                        <option value={1}>%1</option>
                        <option value={10}>%10</option>
                        <option value={20}>%20</option>
                      </select>
                    </Field>

                    <Field label="Diğer Vergiler">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        style={styles.input}
                        value={item.otherTaxes}
                        onChange={(event) =>
                          updateItem(
                            item.id,
                            "otherTaxes",
                            Number(event.target.value),
                          )
                        }
                      />
                    </Field>
                  </div>

                  {hasStockError && (
                    <div style={styles.stockError}>
                      Satış miktarı mevcut stoktan fazla.
                    </div>
                  )}

                  <div style={styles.lineSummary}>
                    <Summary
                      label="Net Satış"
                      value={currency.format(line.vatBase)}
                    />

                    <Summary
                      label="KDV"
                      value={currency.format(line.vat)}
                    />

                    <Summary
                      label="Fatura Toplamı"
                      value={currency.format(line.total)}
                    />

                    <Summary
                      label="Maliyet"
                      value={currency.format(line.cost)}
                    />

                    <Summary
                      label="Tahmini Kâr"
                      value={currency.format(line.profit)}
                      positive={line.profit >= 0}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section style={styles.totalCard}>
          <TotalRow
            label="Toplam Satış Adedi"
            value={`${totals.quantity.toLocaleString(
              "tr-TR",
            )} adet`}
          />

          <TotalRow
            label="Mal / Hizmet Toplamı"
            value={currency.format(totals.goodsTotal)}
          />

          <TotalRow
            label="Toplam İskonto"
            value={currency.format(
              totals.discountTotal,
            )}
          />

          <TotalRow
            label="KDV Matrahı"
            value={currency.format(totals.vatBase)}
          />

          <TotalRow
            label="Hesaplanan KDV"
            value={currency.format(totals.vatTotal)}
          />

          <TotalRow
            label="Ödenecek Tutar"
            value={currency.format(totals.payable)}
            grand
          />

          <div style={styles.profitGrid}>
            <div>
              <span style={styles.profitLabel}>
                Satılan Ürün Maliyeti
              </span>

              <strong style={styles.profitValue}>
                {currency.format(totals.costTotal)}
              </strong>
            </div>

            <div>
              <span style={styles.profitLabel}>
                Tahmini Brüt Kâr
              </span>

              <strong
                style={{
                  ...styles.profitValue,
                  color:
                    totals.profitTotal >= 0
                      ? "#047857"
                      : "#b91c1c",
                }}
              >
                {currency.format(totals.profitTotal)}
              </strong>
            </div>
          </div>
        </section>

        <div style={styles.saveArea}>
          <button
            type="button"
            onClick={saveInvoice}
            style={styles.saveButton}
          >
            Satış Faturasını Kaydet ve Stoktan Düş
          </button>
        </div>
      </div>
    </main>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label style={styles.label}>
      {label}
      {children}
    </label>
  );
}

function Summary({
  label,
  value,
  positive,
}: {
  label: string;
  value: string;
  positive?: boolean;
}) {
  return (
    <div style={styles.summary}>
      <span>{label}</span>

      <strong
        style={
          positive === undefined
            ? undefined
            : {
                color: positive ? "#047857" : "#b91c1c",
              }
        }
      >
        {value}
      </strong>
    </div>
  );
}

function TotalRow({
  label,
  value,
  grand = false,
}: {
  label: string;
  value: string;
  grand?: boolean;
}) {
  return (
    <div
      style={
        grand ? styles.grandTotalRow : styles.totalRow
      }
    >
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    padding: "32px 20px 60px",
    backgroundColor: "#f3f6fb",
    color: "#111827",
    fontFamily: "Arial, sans-serif",
  },

  container: {
    width: "100%",
    maxWidth: 1250,
    margin: "0 auto",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 20,
    marginBottom: 25,
    flexWrap: "wrap",
  },

  headerButtons: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  eyebrow: {
    margin: "0 0 8px",
    color: "#64748b",
    fontSize: 13,
    fontWeight: 700,
  },

  title: {
    margin: 0,
    fontSize: 34,
    fontWeight: 800,
  },

  description: {
    margin: "8px 0 0",
    color: "#64748b",
  },

  secondaryLink: {
    padding: "11px 16px",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    color: "#111827",
    textDecoration: "none",
    fontWeight: 700,
  },

  secondaryButton: {
    padding: "11px 16px",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    color: "#111827",
    fontWeight: 700,
    cursor: "pointer",
  },

  message: {
    marginBottom: 20,
    padding: "15px 18px",
    borderRadius: 12,
    fontWeight: 700,
  },

  successMessage: {
    backgroundColor: "#ecfdf5",
    border: "1px solid #a7f3d0",
    color: "#047857",
  },

  errorMessage: {
    backgroundColor: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
  },

  warning: {
    marginBottom: 20,
    padding: "15px 18px",
    borderRadius: 12,
    backgroundColor: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#c2410c",
    fontWeight: 700,
  },

  card: {
    marginBottom: 22,
    padding: 24,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    border: "1px solid #dfe5ec",
    boxShadow:
      "0 7px 24px rgba(15, 23, 42, 0.05)",
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 18,
    marginBottom: 20,
    flexWrap: "wrap",
  },

  sectionTitle: {
    margin: "0 0 19px",
    fontSize: 21,
    fontWeight: 800,
  },

  sectionDescription: {
    margin: "-12px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 17,
    marginBottom: 18,
  },

  label: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    color: "#334155",
    fontSize: 14,
    fontWeight: 700,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px 13px",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    color: "#111827",
    fontSize: 15,
    outline: "none",
  },

  readOnlyInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px 13px",
    borderRadius: 10,
    border: "1px solid #e2e8f0",
    backgroundColor: "#f1f5f9",
    color: "#334155",
    fontSize: 15,
  },

  errorInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px 13px",
    borderRadius: 10,
    border: "1px solid #ef4444",
    backgroundColor: "#fef2f2",
    color: "#b91c1c",
    fontSize: 15,
  },

  items: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
  },

  itemCard: {
    padding: 20,
    borderRadius: 14,
    border: "1px solid #e2e8f0",
    backgroundColor: "#f8fafc",
  },

  itemHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 17,
  },

  itemGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(175px, 1fr))",
    gap: 16,
  },

  primarySmallButton: {
    padding: "11px 16px",
    borderRadius: 10,
    border: "none",
    backgroundColor: "#111827",
    color: "#ffffff",
    fontWeight: 800,
    cursor: "pointer",
  },

  deleteButton: {
    border: "none",
    backgroundColor: "transparent",
    color: "#dc2626",
    fontWeight: 700,
    cursor: "pointer",
  },

  stockError: {
    marginTop: 14,
    padding: "11px 13px",
    borderRadius: 9,
    backgroundColor: "#fef2f2",
    color: "#b91c1c",
    fontWeight: 700,
  },

  lineSummary: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(150px, 1fr))",
    gap: 13,
    marginTop: 18,
    paddingTop: 16,
    borderTop: "1px solid #e2e8f0",
  },

  summary: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    color: "#64748b",
    fontSize: 12,
  },

  totalCard: {
    maxWidth: 650,
    marginLeft: "auto",
    padding: 23,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    border: "1px solid #dfe5ec",
    boxShadow:
      "0 7px 24px rgba(15, 23, 42, 0.05)",
  },

  totalRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
    padding: "10px 0",
    borderBottom: "1px solid #e5e7eb",
    color: "#475569",
  },

  grandTotalRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
    padding: "16px 0",
    color: "#111827",
    fontSize: 21,
  },

  profitGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 15,
    marginTop: 16,
    padding: 17,
    borderRadius: 12,
    backgroundColor: "#f8fafc",
  },

  profitLabel: {
    display: "block",
    marginBottom: 7,
    color: "#64748b",
    fontSize: 13,
    fontWeight: 700,
  },

  profitValue: {
    fontSize: 21,
  },

  saveArea: {
    display: "flex",
    justifyContent: "flex-end",
    marginTop: 22,
  },

  saveButton: {
    padding: "15px 22px",
    borderRadius: 12,
    border: "none",
    backgroundColor: "#111827",
    color: "#ffffff",
    fontSize: 15,
    fontWeight: 800,
    cursor: "pointer",
  },
};