export function ConditionalView({ loading, error, data }) {
  if (loading) {
    return <div>Loading...</div>;
  }
  if (error) {
    return <div className="err">{error}</div>;
  }
  return <div>{data}</div>;
}
