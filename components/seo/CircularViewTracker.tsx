'use client';

import { useEffect } from 'react';
import { trackGa4Event } from '../../lib/analytics/ga4';

export default function CircularViewTracker({
  circularId,
  category,
  title,
}: {
  circularId: string;
  category?: string;
  title?: string;
}) {
  useEffect(() => {
    trackGa4Event('circular_view', {
      circular_id: circularId,
      category: category || 'other',
      title: title || '',
    });
  }, [circularId, category, title]);

  return null;
}
