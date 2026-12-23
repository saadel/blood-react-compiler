export function NestedCard({ title, body, footer }) {
  return (
    <section className="card">
      <div className="header">
        <h2>{title}</h2>
      </div>
      <p>{body}</p>
      <footer>{footer}</footer>
    </section>
  );
}
