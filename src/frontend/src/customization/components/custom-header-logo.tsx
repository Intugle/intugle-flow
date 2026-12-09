import IntugleIcon from "@/assets/IntugleIcon.svg?react";

/**
 * Seam for the mark inside the header's home button.
 *
 * The button around it owns the navigation and the accessible name, so this
 * renders decoration only and stays `aria-hidden`.
 */
export function CustomHeaderLogo({ className }: { className?: string }) {
  return <IntugleIcon className={className} aria-hidden="true" />;
}

export default CustomHeaderLogo;
