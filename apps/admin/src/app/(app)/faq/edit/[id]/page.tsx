'use client';

import { useParams } from 'next/navigation';
import { FaqForm } from '@/components/forms';

export default function EditPage() {
  const { id } = useParams<{ id: string }>();
  return <FaqForm id={id} />;
}
