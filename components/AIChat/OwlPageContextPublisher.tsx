'use client';

import { useEffect } from 'react';
import { publishOwlContext } from '../../lib/ai/page-context';
import type { OwlPageContext } from '../../lib/ai/types';

export default function OwlPageContextPublisher({
  context,
}: {
  context: OwlPageContext;
}) {
  useEffect(() => {
    publishOwlContext(context);
    return () => {
      publishOwlContext(null);
    };
  }, [JSON.stringify(context)]);

  return null;
}
