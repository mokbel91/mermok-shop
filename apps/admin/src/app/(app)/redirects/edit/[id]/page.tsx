'use client';

import { useParams } from 'next/navigation';
import { RedirectForm } from '@/components/forms';

export default function EditPage() {
  const { id } = useParams<{ id: string }>();
  return <RedirectForm id={id} />;
}
