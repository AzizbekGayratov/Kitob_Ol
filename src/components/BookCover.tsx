import { cn } from "@/lib/format";

// Cloth-like colours for books without a photo.
const palettes = [
  ["#7A2E2E", "#F3E3D3"],
  ["#2F4B5E", "#E7EEF2"],
  ["#2F5D46", "#E6F0E9"],
  ["#5B3F6E", "#EFE7F3"],
  ["#8A5A1F", "#F7ECDA"],
  ["#3E3E46", "#ECECEE"],
  ["#A23B3C", "#F9E6E4"],
];

/**
 * A book's first photo, or a drawn cover with its title when it has none.
 * The drawn cover sizes its text to its own width (cqw units), so it reads
 * the same as a small thumbnail and as a large cover.
 */
export function BookCover({
  title,
  author,
  image,
  className,
}: {
  title: string;
  author: string;
  image?: string;
  className?: string;
}) {
  if (image)
    return (
      <div className={cn("overflow-hidden bg-paper", className)}>
        <img src={image} alt={title} className="h-full w-full object-cover" loading="lazy" />
      </div>
    );
  const [bg, fg] = palettes[[...title].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5) % palettes.length];
  return (
    <div className={cn("relative overflow-hidden", className)} style={{ background: bg, color: fg, containerType: "inline-size" }}>
      <span className="absolute inset-y-0 left-[6%] w-px bg-white/15" />
      <div className="absolute inset-0 flex flex-col justify-between" style={{ padding: "11cqw 9cqw 9cqw 13cqw" }}>
        <span className="line-clamp-5 font-serif font-semibold leading-snug" style={{ fontSize: "10.5cqw" }}>
          {title}
        </span>
        <span className="line-clamp-2 uppercase tracking-wider opacity-80" style={{ fontSize: "6cqw" }}>
          {author}
        </span>
      </div>
    </div>
  );
}
