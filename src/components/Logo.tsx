export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#05070F] font-black text-[#F5B301] ring-1 ring-[#F5B301]/50"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      OB
    </span>
  );
}
