import Link from 'next/link';
import { BrandMark, Icon } from '@/components/StitchUI';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-sm bg-background px-md py-xl text-center text-on-background">
      <BrandMark size={48} />
      <p className="font-mono text-label-md text-secondary-text">404</p>
      <h1 className="font-headline text-headline-lg text-primary">We couldn’t find that page</h1>
      <p className="max-w-prose font-body text-body-md text-on-surface-variant">
        The link may have changed, or the page may no longer be available.
      </p>
      <Link
        href="/dashboard"
        className="mt-sm inline-flex min-h-[44px] items-center gap-xs rounded bg-primary px-md py-sm font-label text-label-lg text-on-primary transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
      >
        <Icon name="arrow_back" className="text-[18px]" />
        Return to CreditCompass
      </Link>
    </main>
  );
}
