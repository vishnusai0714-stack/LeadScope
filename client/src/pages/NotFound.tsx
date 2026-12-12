import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button.js';
import { Card } from '../components/ui/card.js';
import { AlertCircle, ChevronRight } from 'lucide-react';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-6">
      <Card padding="lg" className="w-full max-w-md text-center">
        <div className="rounded-lg p-3 bg-surface-strong text-muted mx-auto mb-6">
          <AlertCircle className="h-8 w-8" aria-hidden="true" />
        </div>
        <h2 className="font-display text-[32px] leading-none text-ink mb-2">Page not found</h2>
        <p className="mb-6 text-muted">The page you&apos;re looking for doesn&apos;t exist.</p>
        <Button variant="primary" onClick={() => navigate('/dashboard', { replace: true })}>
          Return to dashboard
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </Card>
    </div>
  );
}
