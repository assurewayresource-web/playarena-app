import Image, { type ImageProps } from 'next/image';

/** A venue or event photo. Bundled ones (/images/…) are optimised; admin uploads (Supabase storage, or demo copies) load as they are. */
export function Photo(props: ImageProps) {
  const remote = typeof props.src === 'string' && !props.src.startsWith('/');
  return <Image {...props} alt={props.alt} unoptimized={remote || props.unoptimized} />;
}
