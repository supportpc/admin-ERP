'use client';

import { Link } from '@/lib/router';

export default function NotFound() {
  return (
    <div className="not-found">
      <h1>404</h1>
      <p className="muted">This page does not exist or was moved.</p>
      <Link to="/" className="btn btn-primary">Back to dashboard</Link>
    </div>
  );
}
