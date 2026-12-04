'use client';

import { useParams } from 'next/navigation';
import { CategoryForm } from '@/components/forms';

export default function EditPage() {
  const { id } = useParams<{ id: string }>();
  return <CategoryForm id={id} />;
}
