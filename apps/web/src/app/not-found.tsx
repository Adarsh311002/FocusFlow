import { Link } from '@tanstack/react-router';

import { useAuth } from '../features/auth/auth-context';
import { buttonClass, Eyebrow } from '../ui/primitives';

/** An address that is not a page: say so plainly and offer the way back. */
export function NotFoundPage() {
  const { status } = useAuth();
  const signedIn = status === 'authenticated';
  return (
    <section aria-labelledby="not-found-heading" className="mx-auto max-w-xl space-y-6 py-16">
      <Eyebrow>( Lost in the forest )</Eyebrow>
      <h2 id="not-found-heading" className="font-display text-6xl md:text-7xl">
        This path <em className="text-focus">leads nowhere.</em>
      </h2>
      <p className="text-muted">
        There is no page at this address. It may have moved, or the link may be mistyped.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link to={signedIn ? '/dashboard' : '/'} className={buttonClass('primary')}>
          {signedIn ? 'Back to your dashboard' : 'Back to the start'}
        </Link>
        {!signedIn && (
          <Link to="/login" className={buttonClass('ghost')}>
            Sign in
          </Link>
        )}
      </div>
    </section>
  );
}
