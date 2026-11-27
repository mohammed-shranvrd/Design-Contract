import type { Block, DocModel, Inline } from "../doc/types";

function Inlines({ items }: { items: Inline[] }) {
  return (
    <>
      {items.map((it, i) =>
        "strong" in it && it.strong ? <strong key={i}>{it.text}</strong> : <span key={i}>{it.text}</span>,
      )}
    </>
  );
}

function BlockView({ b }: { b: Block }) {
  if (b.t === "p") {
    const tone = b.tone === "note" ? "note" : "";
    if (b.label) {
      return (
        <p className={tone}>
          <span className="label num">{b.label}</span>
          <Inlines items={b.content} />
        </p>
      );
    }
    return (
      <p className={tone}>
        <Inlines items={b.content} />
      </p>
    );
  }
  if (b.t === "table") {
    return (
      <div className="doc-table-wrap">
      <table>
        <thead>
          <tr>
            {(b.head ?? []).map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {b.rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((c, ci) => (
                <td key={ci} className={b.numericCols?.includes(ci) ? "num" : undefined}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    );
  }
  // kv
  return (
    <dl className="kv">
      {b.rows.map((r, i) => (
        <div key={i} style={{ display: "contents" }}>
          <dt>{r[0]}</dt>
          <dd style={{ margin: 0 }}>{r[1]}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DocView({ doc, hideTitle = false }: { doc: DocModel; hideTitle?: boolean }) {
  return (
    <div className="doc">
      {!hideTitle && (
        <header style={{ textAlign: "center", marginBottom: "1rem" }}>
          <h1>{doc.title}</h1>
          {doc.subtitle && <div style={{ color: "#475569" }}>{doc.subtitle}</div>}
        </header>
      )}
      {doc.meta && doc.meta.length > 0 && (
        <dl className="kv" style={{ gridTemplateColumns: "9rem 1fr" }}>
          {doc.meta.map((m, i) => (
            <div key={i} style={{ display: "contents" }}>
              <dt>{m[0]}</dt>
              <dd style={{ margin: 0 }} className={m[1].match(/[0-9]/) ? "num" : undefined}>
                {m[1]}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {doc.summary?.map((b, i) => (
        <BlockView key={`s${i}`} b={b} />
      ))}
      {doc.preamble?.map((b, i) => (
        <BlockView key={`p${i}`} b={b} />
      ))}
      {doc.articles.map((a) => (
        <section key={a.key} style={{ marginBottom: "0.4rem" }}>
          <h2
            className={a.origin === "edited" || a.origin === "custom" ? "article-title edited" : "article-title"}
          >
            ماده {a.num} — {a.title}
            {a.origin === "edited" ? " (ویرایش‌شده توسط ارائه‌دهنده)" : a.origin === "custom" ? " (بند اختصاصی)" : ""}
          </h2>
          {a.blocks.map((b, i) => (
            <BlockView key={i} b={b} />
          ))}
        </section>
      ))}
      {doc.closing?.map((b, i) => (
        <BlockView key={`c${i}`} b={b} />
      ))}
      {doc.choice && (
        <section style={{ marginTop: "0.6rem" }}>
          <h2>گزینه پرداخت انتخاب‌شده توسط کارفرما</h2>
          <p>
            <strong>{doc.choice.label}</strong>
          </p>
          <ul>
            {doc.choice.lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
