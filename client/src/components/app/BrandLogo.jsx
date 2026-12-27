/**
 * BrandLogo — TechShop transparent vector lockup
 * - variant="color": Full brand colors (/logo-text-color.svg) for white/light headers
 * - variant="light": Crisp white cutout (/logo-text-white.svg) for red/dark headers
 */
function BrandLogo({
  variant = 'color',
  className = 'h-[32px] w-auto',
  ariaLabel = 'TechShop',
}) {
  const src =
    variant === 'light' ? '/logo-text-white.svg' : '/logo-text-color.svg';

  return (
    <img
      src={src}
      alt={ariaLabel}
      draggable={false}
      className={`block shrink-0 select-none object-contain ${className}`}
    />
  );
}

export default BrandLogo;
