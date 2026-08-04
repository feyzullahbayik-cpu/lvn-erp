"use client";

import { ChangeEvent, useMemo, useState } from "react";

type InvoiceItem = {
  id: string;
  product: string;
  color: string;
  quantity: number;
  unit: "Adet";
  unitPrice: number;
  discountRate: number;
  vatRate: number;
  otherTaxes: number;
};

type StockItem = {
  key: string;
  product: string;
  color: string;
  quantity: number;
  purchaseValue: number;
  updatedAt: string;
};

const createEmptyItem = (): InvoiceItem => ({
  id: crypto.randomUUID(),
  product: "",
  color: "",
  quantity: 1,
  unit: "Adet",
  unitPrice: 0,
  discountRate: 0,
  vatRate: 10,
  otherTaxes: 0,
});

const currency = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 2,
});

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function calculateLine(item: InvoiceItem) {
  const gross = roundMoney(Number(item.quantity) * Number(item.unitPrice));
  const discount = roundMoney(
    gross * (Number(item.discountRate) / 100),
  );
  const vatBase = roundMoney(gross - discount);
  const vat = roundMoney(vatBase * (Number(item.vatRate) / 100));
  const otherTaxes = roundMoney(Number(item.otherTaxes) || 0);
  const total = roundMoney(vatBase + vat + otherTaxes);

  return {
    gross,
    discount,
    vatBase,
    vat,
    otherTaxes,
    total,
  };
}

export default function IncomingInvoicesPage() {
  const [supplier, setSupplier] = useState("");
  const [taxNumber, setTaxNumber] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [scenario, setScenario] = useState("TEMELFATURA");
  const [invoiceType, setInvoiceType] = useState("SATIS");
  const [ettn, setEttn] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [items, setItems] = useState<InvoiceItem[]>([
    createEmptyItem(),
  ]);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<
    "success" | "error"
  >("success");

  const totals = useMemo(() => {
    return items.reduce(
      (result, item) => {
        const line = calculateLine(item);

        result.quantity += Number(item.quantity) || 0;
        result.goodsTotal += line.gross;
        result.discountTotal += line.discount;
        result.vatBase += line.vatBase;
        result.vatTotal += line.vat;
        result.otherTaxes += line.otherTaxes;
        result.payable += line.total;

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

  function updateItem(
    id: string,
    field: keyof InvoiceItem,
    value: string | number,
  ) {
    setItems((current) =>
      current.map((item) =>
        item.id === id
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
    setItems((current) => [...current, createEmptyItem()]);
  }

  function removeItem(id: string) {
    if (items.length === 1) {
      showMessage(
        "Faturada en az bir ürün satırı bulunmalıdır.",
        "error",
      );
      return;
    }

    setItems((current) =>
      current.filter((item) => item.id !== id),
    );
  }

  function handleDocument(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    setDocumentName(file?.name ?? "");
  }

  function updateStock(savedItems: InvoiceItem[]) {
    const currentStock: StockItem[] = JSON.parse(
      localStorage.getItem("lvnStock") ?? "[]",
    );

    const stockMap = new Map(
      currentStock.map((item) => [item.key, item]),
    );

    for (const item of savedItems) {
      const product = item.product.trim();
      const color = item.color.trim();

      const key = `${product.toLocaleLowerCase(
        "tr-TR",
      )}::${color.toLocaleLowerCase("tr-TR")}`;

      const line = calculateLine(item);
      const existing = stockMap.get(key);

      stockMap.set(key, {
        key,
        product,
        color,
        quantity:
          (existing?.quantity ?? 0) +
          Number(item.quantity),
        purchaseValue: roundMoney(
          (existing?.purchaseValue ?? 0) +
            line.vatBase,
        ),
        updatedAt: new Date().toISOString(),
      });
    }

    localStorage.setItem(
      "lvnStock",
      JSON.stringify(Array.from(stockMap.values())),
    );
  }

  function resetForm() {
    setSupplier("");
    setTaxNumber("");
    setInvoiceNumber("");
    setInvoiceDate(
      new Date().toISOString().slice(0, 10),
    );
    setScenario("TEMELFATURA");
    setInvoiceType("SATIS");
    setEttn("");
    setDocumentName("");
    setItems([createEmptyItem()]);
  }

  function saveInvoice() {
    if (!supplier.trim()) {
      showMessage(
        "Tedarikçi/cari unvanını yazın.",
        "error",
      );
      return;
    }

    if (!invoiceNumber.trim()) {
      showMessage(
        "Fatura numarasını yazın.",
        "error",
      );
      return;
    }

    const invalidItem = items.some(
      (item) =>
        !item.product.trim() ||
        Number(item.quantity) <= 0 ||
        Number(item.unitPrice) < 0,
    );

    if (invalidItem) {
      showMessage(
        "Ürün adı, miktar ve birim fiyat alanlarını kontrol edin.",
        "error",
      );
      return;
    }

    const invoice = {
      id: crypto.randomUUID(),
      supplier: supplier.trim(),
      taxNumber: taxNumber.trim(),
      invoiceNumber: invoiceNumber.trim(),
      invoiceDate,
      scenario,
      invoiceType,
      ettn: ettn.trim(),
      documentName,
      items: items.map((item) => ({
        ...item,
        calculations: calculateLine(item),
      })),
      totals: {
        ...totals,
        goodsTotal: roundMoney(totals.goodsTotal),
        discountTotal: roundMoney(
          totals.discountTotal,
        ),
        vatBase: roundMoney(totals.vatBase),
        vatTotal: roundMoney(totals.vatTotal),
        otherTaxes: roundMoney(totals.otherTaxes),
        payable: roundMoney(totals.payable),
      },
      createdAt: new Date().toISOString(),
    };

    const savedInvoices = JSON.parse(
      localStorage.getItem(
        "lvnIncomingInvoices",
      ) ?? "[]",
    );

    localStorage.setItem(
      "lvnIncomingInvoices",
      JSON.stringify([invoice, ...savedInvoices]),
    );

    updateStock(items);

    showMessage(
      `Fatura kaydedildi. Stoğa toplam ${totals.quantity} adet eklendi.`,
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
              LVN ERP / Alış İşlemleri
            </p>

            <h1 style={styles.title}>
              Gelen Mal Faturası
            </h1>

            <p style={styles.description}>
              e-Faturadaki alanları girin; miktarlar
              stoğa adet olarak eklenir.
            </p>
          </div>

          <a href="/" style={styles.backButton}>
            ← Dashboard
          </a>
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

        <section style={styles.card}>
          <div style={styles.sectionHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                Belge ve Fatura Bilgileri
              </h2>

              <p style={styles.sectionDescription}>
                Fotoğraf veya PDF yükleyebilirsiniz.
                Otomatik fatura okuma özelliğini daha
                sonra ekleyeceğiz.
              </p>
            </div>

            <label style={styles.fileButton}>
              Fotoğraf / PDF Seç

              <input
                type="file"
                accept="image/*,.pdf"
                onChange={handleDocument}
                style={{
                  display: "none",
                }}
              />
            </label>
          </div>

          {documentName && (
            <div style={styles.selectedFile}>
              Seçilen belge: {documentName}
            </div>
          )}

          <div style={styles.formGrid}>
            <Field label="Tedarikçi / Cari">
              <input
                style={styles.input}
                value={supplier}
                onChange={(event) =>
                  setSupplier(event.target.value)
                }
                placeholder="Örneğin: Yusuf Alkış"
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
                placeholder="Örneğin: TRN2026000000021"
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

            <Field label="Senaryo">
              <select
                style={styles.input}
                value={scenario}
                onChange={(event) =>
                  setScenario(event.target.value)
                }
              >
                <option value="TEMELFATURA">
                  TEMELFATURA
                </option>

                <option value="TICARIFATURA">
                  TICARIFATURA
                </option>

                <option value="EARSIVFATURA">
                  EARSIVFATURA
                </option>
              </select>
            </Field>

            <Field label="Fatura Tipi">
              <select
                style={styles.input}
                value={invoiceType}
                onChange={(event) =>
                  setInvoiceType(event.target.value)
                }
              >
                <option value="SATIS">SATIŞ</option>
                <option value="IADE">İADE</option>
                <option value="ISTISNA">İSTİSNA</option>
                <option value="TEVKIFAT">
                  TEVKİFAT
                </option>
              </select>
            </Field>

            <Field label="ETTN">
              <input
                style={styles.input}
                value={ettn}
                onChange={(event) =>
                  setEttn(event.target.value)
                }
                placeholder="Varsa ETTN numarası"
              />
            </Field>
          </div>
        </section>

        <section style={styles.card}>
          <div style={styles.sectionHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                Mal / Hizmet Satırları
              </h2>

              <p style={styles.sectionDescription}>
                Her ürün veya renk için ayrı satır
                ekleyin.
              </p>
            </div>

            <button
              type="button"
              onClick={addItem}
              style={styles.secondaryButton}
            >
              + Satır Ekle
            </button>
          </div>

          <div style={styles.items}>
            {items.map((item, index) => {
              const line = calculateLine(item);

              return (
                <article
                  key={item.id}
                  style={styles.itemCard}
                >
                  <div style={styles.itemHeader}>
                    <strong>
                      Satır {index + 1}
                    </strong>

                    <button
                      type="button"
                      onClick={() =>
                        removeItem(item.id)
                      }
                      style={styles.deleteButton}
                    >
                      Satırı Sil
                    </button>
                  </div>

                  <div style={styles.itemGrid}>
                    <Field label="Mal / Hizmet">
                      <input
                        style={styles.input}
                        value={item.product}
                        onChange={(event) =>
                          updateItem(
                            item.id,
                            "product",
                            event.target.value,
                          )
                        }
                        placeholder="Örneğin: Tişört"
                      />
                    </Field>

                    <Field label="Renk">
                      <input
                        style={styles.input}
                        value={item.color}
                        onChange={(event) =>
                          updateItem(
                            item.id,
                            "color",
                            event.target.value,
                          )
                        }
                        placeholder="Örneğin: Siyah"
                      />
                    </Field>

                    <Field label="Miktar">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        style={styles.input}
                        value={item.quantity}
                        onChange={(event) =>
                          updateItem(
                            item.id,
                            "quantity",
                            Number(
                              event.target.value,
                            ),
                          )
                        }
                      />
                    </Field>

                    <Field label="Birim">
                      <input
                        style={styles.input}
                        value="Adet"
                        readOnly
                      />
                    </Field>

                    <Field label="Birim Fiyat">
                      <input
                        type="number"
                        min="0"
                        step="0.000001"
                        style={styles.input}
                        value={item.unitPrice}
                        onChange={(event) =>
                          updateItem(
                            item.id,
                            "unitPrice",
                            Number(
                              event.target.value,
                            ),
                          )
                        }
                      />
                    </Field>

                    <Field label="İskonto Oranı (%)">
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
                            Number(
                              event.target.value,
                            ),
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
                            Number(
                              event.target.value,
                            ),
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
                            Number(
                              event.target.value,
                            ),
                          )
                        }
                      />
                    </Field>
                  </div>

                  <div style={styles.lineSummary}>
                    <SummaryChip
                      label="Mal/Hizmet Tutarı"
                      value={currency.format(
                        line.gross,
                      )}
                    />

                    <SummaryChip
                      label="İskonto"
                      value={currency.format(
                        line.discount,
                      )}
                    />

                    <SummaryChip
                      label="KDV Matrahı"
                      value={currency.format(
                        line.vatBase,
                      )}
                    />

                    <SummaryChip
                      label="KDV Tutarı"
                      value={currency.format(
                        line.vat,
                      )}
                    />

                    <SummaryChip
                      label="Satır Toplamı"
                      value={currency.format(
                        line.total,
                      )}
                      strong
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section style={styles.totalCard}>
          <TotalRow
            label="Mal / Hizmet Toplam Tutarı"
            value={currency.format(
              totals.goodsTotal,
            )}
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
            value={currency.format(
              totals.vatTotal,
            )}
          />

          <TotalRow
            label="Diğer Vergiler"
            value={currency.format(
              totals.otherTaxes,
            )}
          />

          <TotalRow
            label="Vergiler Dahil Toplam"
            value={currency.format(
              totals.payable,
            )}
          />

          <TotalRow
            label="Ödenecek Tutar"
            value={currency.format(
              totals.payable,
            )}
            grand
          />

          <div style={styles.quantitySummary}>
            Toplam stok girişi:{" "}
            <strong>
              {totals.quantity} adet
            </strong>
          </div>
        </section>

        <div style={styles.actions}>
          <button
            type="button"
            onClick={saveInvoice}
            style={styles.primaryButton}
          >
            Faturayı Kaydet ve Stoğa Ekle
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
  children: React.ReactNode;
}) {
  return (
    <label style={styles.label}>
      {label}
      {children}
    </label>
  );
}

function SummaryChip({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div style={styles.summaryChip}>
      <span>{label}</span>

      <strong
        style={
          strong
            ? styles.strongValue
            : undefined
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
        grand
          ? styles.grandRow
          : styles.totalRow
      }
    >
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

const styles: Record<
  string,
  React.CSSProperties
> = {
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
    marginBottom: 26,
    flexWrap: "wrap",
  },

  eyebrow: {
    margin: "0 0 8px",
    color: "#64748b",
    fontWeight: 700,
    fontSize: 13,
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

  backButton: {
    padding: "11px 16px",
    borderRadius: 10,
    backgroundColor: "#ffffff",
    border: "1px solid #dbe2ea",
    color: "#111827",
    textDecoration: "none",
    fontWeight: 700,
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
    gap: 20,
    marginBottom: 20,
    flexWrap: "wrap",
  },

  sectionTitle: {
    margin: 0,
    fontSize: 21,
    fontWeight: 800,
  },

  sectionDescription: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  fileButton: {
    padding: "11px 16px",
    borderRadius: 10,
    backgroundColor: "#111827",
    color: "#ffffff",
    fontWeight: 800,
    cursor: "pointer",
  },

  selectedFile: {
    marginBottom: 18,
    padding: "12px 14px",
    borderRadius: 10,
    backgroundColor: "#eff6ff",
    color: "#1d4ed8",
    fontWeight: 700,
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 18,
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

  secondaryButton: {
    padding: "11px 16px",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    color: "#111827",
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

  lineSummary: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(150px, 1fr))",
    gap: 12,
    marginTop: 18,
    paddingTop: 16,
    borderTop: "1px solid #e2e8f0",
  },

  summaryChip: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    color: "#64748b",
    fontSize: 12,
  },

  strongValue: {
    color: "#047857",
    fontSize: 16,
  },

  totalCard: {
    maxWidth: 620,
    marginLeft: "auto",
    padding: 22,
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

  grandRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
    padding: "16px 0 8px",
    color: "#111827",
    fontSize: 21,
  },

  quantitySummary: {
    marginTop: 16,
    padding: 14,
    borderRadius: 10,
    backgroundColor: "#ecfdf5",
    color: "#047857",
  },

  actions: {
    display: "flex",
    justifyContent: "flex-end",
    marginTop: 22,
  },

  primaryButton: {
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