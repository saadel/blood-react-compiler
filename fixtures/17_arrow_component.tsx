export const ArrowCard = ({ heading, sub }: { heading: string; sub: string }) => {
  return (
    <article>
      <h2>{heading}</h2>
      <p>{sub}</p>
    </article>
  );
};
