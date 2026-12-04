'use client';

import { useParams } from 'next/navigation';
import { PageForm } from '@/components/forms';

export default function EditPage() {
  const { id } = useParams<{ id: string }>();
  return <PageForm id={id} />;
}
