export const PageHead = ({ eyebrow, title, children }) => (
  <div className="page-head"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{children && <p className="lead">{children}</p>}</div>
);

export const Empty = ({ children }) => <p className="empty">{children}</p>;

export const Field = ({ label, children }) => <label className="field"><span>{label}</span>{children}</label>;

export const Meter = ({ value, label }) => (
  <progress max="100" value={Math.min(100, Math.max(0, value))} aria-label={label} />
);
