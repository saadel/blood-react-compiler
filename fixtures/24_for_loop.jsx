export function SumLoop({ nums }) {
  let total = 0;
  for (let i = 0; i < nums.length; i++) {
    total = total + nums[i];
  }
  return <span>{total}</span>;
}
