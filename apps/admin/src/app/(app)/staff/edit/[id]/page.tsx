'use client';

import { useParams } from 'next/navigation';
import { StaffForm } from '@/components/forms';

export default function EditPage() {
  const { id } = useParams<{ id: string }>();
  return <StaffForm id={id} />;
}
