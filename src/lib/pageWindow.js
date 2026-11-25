/** Page numbers to show in a pager: 1 … (p-1) p (p+1) … last, with gap markers. */
export function pageWindow(page, pages) {
  const set = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const nums = [...set].sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) out.push(`gap${i}`);
    out.push(n);
  });
  return out;
}
